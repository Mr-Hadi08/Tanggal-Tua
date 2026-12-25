// Pemain bot untuk menguji room online: join sebagai pemain kedua lalu
// main otomatis sampai permainan selesai. Tanpa dependensi.
// node tools/online-test.mjs <CODE> <nama> [maksLangkah]

const base = 'http://127.0.0.1:8080'
const code = String(process.argv[2] || '').toUpperCase()
const name = String(process.argv[3] || 'Bot')
const maxSteps = Number(process.argv[4] || 200)

if (!code) {
  console.error('pakai: node tools/online-test.mjs <CODE> <nama>')
  process.exit(1)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function post(path, body) {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  return { status: r.status, data: await r.json().catch(() => ({})) }
}

const joined = await post('/api/rooms/' + code + '/join', { name })
if (!joined.data.ok) {
  console.error('gagal join:', joined.status, joined.data.error)
  process.exit(1)
}
const { seat, token } = joined.data
console.log(`[bot] join ${code} sebagai seat ${seat} (${name})`)

let seenLog = (joined.data.snapshot.state?.log ?? []).length
let steps = 0
let done = false

while (!done && steps < maxSteps) {
  const res = await fetch(`${base}/api/rooms/${code}?seat=${seat}&token=${token}`)
  const { snapshot } = await res.json()
  if (!snapshot) { console.error('snapshot kosong'); break }

  if (snapshot.phase === 'lobby') { await sleep(500); continue }
  if (snapshot.phase === 'ended') { console.log('[bot] permainan selesai'); done = true; break }

  const st = snapshot.state
  for (const e of st.log.slice(seenLog)) console.log('   log:', e.text)
  seenLog = st.log.length

  const cur = st.players[st.current]
  if (cur.id !== 'p' + seat) { await sleep(400); continue }

  let intent = null
  if (st.phase === 'AWAIT_ROLL') intent = { type: 'roll' }
  else if (st.phase === 'AWAIT_CARD') intent = { type: 'choose_option', optionIndex: 0 }
  else if (st.phase === 'AWAIT_ACTION') intent = { type: 'end_turn' }

  if (!intent) { await sleep(300); continue }
  const r = await post(`/api/rooms/${code}/intent`, { seat, token, intent })
  if (!r.data.ok) console.error('[bot] ditolak:', r.data.error)
  steps++
  await sleep(150)
}

const final = await (await fetch(`${base}/api/rooms/${code}?seat=${seat}&token=${token}`)).json()
const fps = final.snapshot?.state?.players ?? []
console.log('[bot] akhir:', fps.map((p) => `${p.name}=${p.money}`).join(' | '), 'fase', final.snapshot?.phase)
process.exit(0)
