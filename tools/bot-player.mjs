// Klien bot untuk stress test room online.
// Bergabung ke room lewat HTTP, lalu memainkan gilirannya sendiri saat
// snapshot SSE menunjukkan giliran kursinya tiba.
//
// node tools/bot-player.mjs <CODE> <nama> [level] [seat] [token]
//   level: pemula | normal | sultan (default normal)
//   seat/token: kalau sudah punya kursi (mode host), isi ini supaya tidak join lagi
//
// Penting: kunci giliran = versi snapshot, bukan (turn, fase), karena beberapa
// aksi (take_loan, buy_asset, set_lifestyle) tidak mengubah fase.

import { chooseAction } from '../engine/src/bot.ts'

const base = 'http://127.0.0.1:8080'
const code = String(process.argv[2] || '').toUpperCase()
const name = String(process.argv[3] || 'Bot')
const level = String(process.argv[4] || 'normal')
const seatArg = process.argv[5] !== undefined ? Number(process.argv[5]) : null
const tokenArg = process.argv[6] || null
const maxTurns = Number(process.env.MAX_TURNS || 400)

if (!code) { console.error('pakai: node tools/bot-player.mjs <CODE> <nama> [level]'); process.exit(1) }

async function post(path, body) {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  return { status: r.status, data: await r.json().catch(() => ({})) }
}

let seat = seatArg
let token = tokenArg

if (seat === null || !token) {
  const joined = await post('/api/rooms/' + code + '/join', { name })
  if (!joined.data.ok) { console.error(`[${name}] gagal join: ${joined.status} ${joined.data.error}`); process.exit(1) }
  seat = joined.data.seat
  token = joined.data.token
  console.log(`[${name}] join ${code} sebagai seat ${seat}`)
}

let turns = 0
let lastVersion = -1
let lastLogLen = 0
let done = false

async function act(snap) {
  const st = snap.state
  if (!st || snap.phase !== 'playing') return
  const me = 'p' + seat
  const cur = st.players[st.current]
  if (cur.id !== me) return

  // Cegah aksi ganda: satu aksi per versi snapshot.
  if (snap.version <= lastVersion) return
  lastVersion = snap.version

  if (st.log.length > lastLogLen) {
    for (const e of st.log.slice(lastLogLen)) {
      if (e.playerId === me || e.text.includes('gajian') || e.text.includes('menang')) console.log(`[${name}] ${e.text}`)
    }
    lastLogLen = st.log.length
  }

  const intent = chooseAction(st, level)
  if (!intent) return
  let r = await post(`/api/rooms/${code}/intent`, { seat, token, intent })
  turns++
  if (!r.data.ok) {
    console.error(`[${name}] ditolak: ${r.data.error} (${intent.type})`)
    if (intent.type !== 'roll' && intent.type !== 'end_turn') {
      r = await post(`/api/rooms/${code}/intent`, { seat, token, intent: { type: 'end_turn' } })
      turns++
    }
  }
}

const url = `${base}/api/rooms/${code}/stream?seat=${seat}&token=${encodeURIComponent(token)}`
const ac = new AbortController()
const res = await fetch(url, { signal: ac.signal })
if (!res.ok) {
  console.error(`[${name}] stream gagal ${res.status}`)
  process.exit(1)
}

const decoder = new TextDecoder()
let buf = ''
let acting = false
try {
  for await (const chunk of res.body) {
    if (done) break
    buf += decoder.decode(chunk, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      const line = frame.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      let snap
      try { snap = JSON.parse(line.slice(6)) } catch { continue }
      if (snap.phase === 'ended') {
        const fps = snap.state.players.map((p) => `${p.name}=${p.money}`)
        console.log(`[${name}] SELESAI. ${fps.join(' | ')}`)
        done = true
        break
      }
      if (acting) continue
      acting = true
      try { await act(snap) } catch (e) { console.error(`[${name}] error act: ${e.message}`) }
      acting = false
      if (turns >= maxTurns) { console.log(`[${name}] batas ${maxTurns} aksi`); done = true; break }
    }
  }
} catch (e) {
  if (!done) console.error(`[${name}] stream error: ${e.message}`)
}
ac.abort()
console.log(`[${name}] keluar (aksi: ${turns})`)
process.exit(0)
