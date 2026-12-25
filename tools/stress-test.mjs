// tools/stress-test.mjs — stress test room online: 6 kursi serentak (Hadi + 5 bot).
//
// Skrip ini menyalakan server sendiri (PORT 8091, MAX_SEATS 8), membuat room
// sebagai host, mendudukkan 5 bot, memulai permainan, lalu membuka SATU stream
// SSE per kursi dan memainkan giliran masing-masing secara paralel — persis
// seperti 6 pemain di 6 perangkat berbeda.
//
// Hasil: docs/stress-test-report.md (ringkasan) dan docs/stress-test-log.txt (jejak).
//
// Jalankan: node tools/stress-test.mjs

import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { chooseAction } from '../engine/src/bot.ts'
import { ranking } from '../engine/src/engine.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const PORT = Number(process.env.PORT || 8091)
const base = `http://127.0.0.1:${PORT}`
const MONTHS = Number(process.env.MONTHS || 3)
const MAX_MS = Number(process.env.MAX_MS || 240000)
const STALL_MS = 20000
const MAX_ACTIONS = 3000

const SEATS = [
  ['Hadi', 'normal'],
  ['Klas', 'normal'],
  ['Rex', 'sultan'],
  ['Roro', 'normal'],
  ['Sinta', 'pemula'],
  ['Bimo', 'normal']
]

const log = []
const t0 = Date.now()
const ts = () => ((Date.now() - t0) / 1000).toFixed(2) + 's'
function say(line) {
  const s = `[${ts()}] ${line}`
  log.push(s)
  console.log(s)
}

async function post(pathname, body) {
  const r = await fetch(base + pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  return { status: r.status, data: await r.json().catch(() => ({})) }
}

// ---------- server ----------

const srv = spawn(process.execPath, [path.join(ROOT, 'server', 'server.mjs')], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT), MAX_SEATS: '8' },
  stdio: ['ignore', 'pipe', 'pipe']
})
srv.stdout.on('data', (d) => say('server: ' + String(d).trim()))
srv.stderr.on('data', (d) => say('server! ' + String(d).trim()))

async function waitServer() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(base + '/')
      if (r.ok) return true
    } catch { /* belum siap */ }
    await new Promise((r) => setTimeout(r, 150))
  }
  return false
}

// ---------- shared state ----------

const stats = SEATS.map(([name], seat) => ({
  seat, name, actions: 0, rejected: 0, fallback: 0, errors: [], latencies: [], streams: 0
}))
let lastActivity = Date.now()
let ended = false
let stalled = false
let code = ''
const tokens = []
const acs = []

// ---------- client ----------

async function client(seat, token, name, level) {
  const st = stats[seat]
  let lastVersion = -1
  const ac = new AbortController()
  acs.push(ac)
  let res
  try {
    res = await fetch(`${base}/api/rooms/${code}/stream?seat=${seat}&token=${encodeURIComponent(token)}`, { signal: ac.signal })
  } catch (e) {
    st.errors.push('stream gagal: ' + e.message)
    return
  }
  if (!res.ok) { st.errors.push('stream HTTP ' + res.status); return }
  st.streams++
  say(`seat ${seat} ${name} (${level}) tersambung ke stream`)

  const dec = new TextDecoder()
  let buf = ''
  try {
    for await (const chunk of res.body) {
      if (ended) break
      buf += dec.decode(chunk, { stream: true })
      let i
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const frame = buf.slice(0, i)
        buf = buf.slice(i + 2)
        const line = frame.split('\n').find((l) => l.startsWith('data: '))
        if (!line) continue
        let snap
        try { snap = JSON.parse(line.slice(6)) } catch { continue }
        lastActivity = Date.now()

        if (snap.phase === 'ended') { ended = true; return }
        if (snap.phase !== 'playing' || !snap.state) continue
        if (snap.version <= lastVersion) continue
        lastVersion = snap.version
        if (st.actions >= MAX_ACTIONS) { ended = true; return }

        const g = snap.state
        const cur = g.players[g.current]
        if (!cur || cur.id !== 'p' + seat) continue

        const intent = chooseAction(g, level)
        if (!intent) continue
        const a = Date.now()
        let r
        try {
          r = await post(`/api/rooms/${code}/intent`, { seat, token, intent })
        } catch (e) {
          st.errors.push(`intent ${intent.type} gagal: ${e.message}`)
          continue
        }
        st.latencies.push(Date.now() - a)
        st.actions++
        if (!r.data.ok) {
          st.rejected++
          st.errors.push(`${intent.type}: ${r.data.error}`)
          say(`seat ${seat} ${name} DITOLAK ${intent.type}: ${r.data.error}`)
          if (intent.type !== 'roll' && intent.type !== 'end_turn') {
            const b = await post(`/api/rooms/${code}/intent`, { seat, token, intent: { type: 'end_turn' } })
            st.actions++
            st.fallback++
            if (!b.data.ok) {
              st.errors.push(`end_turn cadangan: ${b.data.error}`)
              say(`seat ${seat} ${name} cadangan end_turn DITOLAK: ${b.data.error}`)
            }
          }
        }
      }
    }
  } catch (e) {
    if (!ended) st.errors.push('stream putus: ' + e.message)
  }
}

// ---------- watchdog ----------

const watch = setInterval(() => {
  if (ended || stalled) return
  if (Date.now() - lastActivity > STALL_MS) {
    stalled = true
    ended = true
    say(`MACET: tidak ada aktivitas selama ${STALL_MS / 1000} detik`)
    for (const ac of acs) { try { ac.abort() } catch { /* */ } }
  }
}, 2000)

// ---------- run ----------

let final = null
try {
  const ready = await waitServer()
  if (!ready) throw new Error('server tidak siap di ' + base)
  say(`server siap di ${base} (MAX_SEATS=8)`)

  // 1. host membuat room
  const created = await post('/api/rooms', { name: SEATS[0][0] })
  if (!created.data.ok) throw new Error('gagal membuat room: ' + JSON.stringify(created.data))
  code = created.data.code
  tokens[0] = created.data.token
  say(`room ${code} dibuat oleh ${SEATS[0][0]} (seat 0, host)`)

  // 2. lima bot bergabung
  for (let seat = 1; seat < SEATS.length; seat++) {
    const [name] = SEATS[seat]
    const j = await post(`/api/rooms/${code}/join`, { name })
    if (!j.data.ok) throw new Error(`seat ${seat} gagal gabung: ${JSON.stringify(j.data)}`)
    tokens[seat] = j.data.token
    say(`seat ${seat} ${name} gabung`)
  }

  // 3. host mengatur lama main, lalu memulai
  const set = await post(`/api/rooms/${code}/settings`, {
    seat: 0, token: tokens[0], maxMonths: MONTHS, brutal: false
  })
  if (!set.data.ok) throw new Error('gagal set pengaturan: ' + JSON.stringify(set.data))
  say(`pengaturan: ${MONTHS} bulan, brutal mati`)

  const started = await post(`/api/rooms/${code}/start`, { seat: 0, token: tokens[0] })
  if (!started.data.ok) throw new Error('gagal mulai: ' + JSON.stringify(started.data))
  say(`${SEATS.length} kursi mulai bermain`)

  // 4. enam klien paralel
  const clients = SEATS.map(([name, level], seat) => client(seat, tokens[seat], name, level))
  const timeout = new Promise((r) => setTimeout(() => r('timeout'), MAX_MS))
  const res = await Promise.race([Promise.all(clients), timeout])
  if (res === 'timeout') {
    stalled = true
    say(`BATAS WAKTU ${MAX_MS / 1000} detik tercapai`)
    for (const ac of acs) { try { ac.abort() } catch { /* */ } }
  }

  // 5. snapshot akhir
  const fin = await fetch(`${base}/api/rooms/${code}?seat=0&token=${encodeURIComponent(tokens[0])}`)
  const fj = await fin.json().catch(() => ({}))
  final = fj.snapshot ?? null
} catch (e) {
  say('GAGAL: ' + e.message)
  stalled = true
} finally {
  clearInterval(watch)
  try { srv.kill() } catch { /* */ }
}

// ---------- laporan ----------

const dur = (Date.now() - t0) / 1000
const g = final?.state ?? null
const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')
const latAll = stats.flatMap((s) => s.latencies).sort((a, b) => a - b)
const latAvg = latAll.length ? latAll.reduce((a, b) => a + b, 0) / latAll.length : 0
const latP95 = latAll.length ? latAll[Math.floor(latAll.length * 0.95)] : 0
const latMax = latAll.length ? latAll[latAll.length - 1] : 0
const totalActions = stats.reduce((a, s) => a + s.actions, 0)
const totalRejected = stats.reduce((a, s) => a + s.rejected, 0)
const errors = stats.flatMap((s) => s.errors.map((e) => `seat ${s.seat} ${s.name}: ${e}`))

let verdict = 'LULUS'
if (!g) verdict = 'GAGAL — permainan tidak pernah mulai'
else if (stalled) verdict = 'GAGAL — permainan tidak selesai (macet)'
else if (totalRejected > 0) verdict = 'LULUS dengan catatan — ada aksi ditolak'
else if (g.phase !== 'GAME_END') verdict = 'GAGAL — berhenti sebelum akhir'

const rankRows = g
  ? ranking(g).map((p, i) => {
      const full = g.players.find((q) => q.id === p.id)
      return `| ${i + 1} | ${p.name} | ${rp(p.money)} | ${p.heart} | ${rp(p.debt)} | ${p.credit ? rp(p.credit) : '—'} | ${full ? full.fails : 0}× | ${rp(p.score)} |`
    })
  : []

const seatRows = stats.map((s) =>
  `| ${s.seat} | ${s.name} | ${SEATS[s.seat][1]} | ${s.streams} | ${s.actions} | ${s.rejected} | ${s.fallback} | ${s.latencies.length ? Math.round(s.latencies.reduce((a, b) => a + b, 0) / s.latencies.length) + ' ms' : '—'} |`
)

const report = `# Stress test room online — Tanggal Tua

Dijalankan ${new Date().toISOString()} (waktu lokal ${new Date().toLocaleString('id-ID')}).

**Hasil: ${verdict}**

## Konfigurasi

- Room: ${code || '(tidak ada)'} — ${SEATS.length} kursi serentak, kapasitas server 8
- Lama permainan: ${MONTHS} bulan, Brutal mati
- Server: Node polos di port ${PORT}, satu stream SSE per kursi (6 stream bersamaan)
- Pemain: ${SEATS.map(([n, l]) => `${n} (${l})`).join(', ')}
- Durasi total: ${dur.toFixed(1)} detik · ${totalActions} aksi terkirim · ${totalRejected} ditolak
- Latensi aksi (HTTP intent): rata-rata ${Math.round(latAvg)} ms · p95 ${latP95} ms · terburuk ${latMax} ms

## Per kursi

| Seat | Nama | Tingkat | Stream | Aksi | Ditolak | Cadangan | Latensi rata-rata |
|---|---|---|---|---|---|---|---|
${seatRows.join('\n')}

## Hasil akhir

${g ? `Fase akhir: **${g.phase}** · ${g.turn} giliran · ${g.log.length} baris log` : 'Tidak ada state akhir.'}

${g ? `| # | Pemain | Uang | Hati | Hutang | Cicilan sisa | Gagal bayar | Skor |
|---|---|---|---|---|---|---|---|
${rankRows.join('\n')}` : ''}

## Kesalahan yang tercatat

${errors.length ? errors.map((e) => '- ' + e).join('\n') : '- Tidak ada.'}

${stalled ? '## Macet\nPermainan berhenti sebelum selesai; lihat jejak di docs/stress-test-log.txt.\n' : ''}
## Catatan metode

Enam klien berjalan di satu proses Node, tetapi masing-masing memakai stream SSE dan
permintaan HTTP sendiri, dan server memproses semua aksi seperti pemain sungguhan.
Yang tidak diuji: latensi jaringan nyata, perangkat berbeda, dan putus-sambung stream.
`

writeFileSync(path.join(ROOT, 'docs', 'stress-test-report.md'), report, 'utf8')
writeFileSync(path.join(ROOT, 'docs', 'stress-test-log.txt'), log.join('\n') + '\n', 'utf8')
console.log('\n=== ' + verdict + ' ===')
console.log(report)
process.exit(0)
