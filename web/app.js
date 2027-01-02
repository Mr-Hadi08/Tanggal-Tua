// Tanggal Tua — UI pass-and-play (M2). Tanpa framework, tanpa dependensi.
// State permainan ada di engine; UI hanya mengirim intent.

import {
  setup,
  applyIntent,
  ranking,
  titles,
  score,
  totalDebt,
  monthOf,
  monthlyBill,
  ASSET_PRICES,
  ASSETS,
  ASSET_BY_ID,
  MAX_LOANS,
  ARISAN_TARGET,
  STARTUP_CHOICES,
  LIVING_BASE,
  allowedOptions,
  scaleLiving,
  sideJobFor,
  SIDE_JOB_EVERY,
  goalFor
} from './engine/engine.js'
import { BOARD, TILE_LABELS, tileDate } from './engine/board.js'
import { creditPlan } from './engine/assets.js'
import { JOBS, jobById } from './engine/jobs.js'
import { deck } from './engine/cards.js'
import { chooseAction } from './engine/bot.js'
import { TILE_ICONS, tileLabelHTML, legendHTML, ecoStrip, cardHead, findCard, payEquation, onboardHTML, isOnboarded, markOnboarded, soundOn, toggleSound, sfx, shareCard, canShareFiles } from './ui.js'

const COLORS = ['#3d7dd8', '#e4572e', '#3f9b52', '#8a63d2', '#17a2a2']

// Papan = cincin 8x8 (keliling 28 petak). Petak 0 di sudut kanan-bawah,
// lalu berjalan searah jarum jam: bawah ke kiri, kiri ke atas, atas ke kanan,
// kanan ke bawah. Sama seperti arah jalan Monopoli, tapi isinya kalender.
const RING = (() => {
  const out = []
  for (let c = 8; c >= 1; c--) out.push([8, c])   // 0..7  baris bawah
  for (let r = 7; r >= 1; r--) out.push([r, 1])   // 8..14 kolom kiri
  for (let c = 2; c <= 8; c++) out.push([1, c])   // 15..21 baris atas
  for (let r = 2; r <= 7; r++) out.push([r, 8])   // 22..27 kolom kanan
  return out
})()
const CORNERS = new Set([0, 7, 14, 21])
const STORE = 'tanggaltua.v3'

const app = document.getElementById('app')
const modal = document.getElementById('modal')

let S = {
  screen: 'home',       // home | setup | game | result
  players: [],          // {id,name,jobId}
  seed: 0,
  maxMonths: 3,
  brutal: false,
  game: null,           // GameState
  seenLog: 0,           // berapa baris log yang sudah ditampilkan
  lastPayday: null,     // {id, gaji, basic, routine, bunga, total}
  dice: null,           // {a,b,total}
  error: '',
  emoteOpen: false,     // panel reaksi emote terbuka
  net: null,            // { code, seat, token, name, es }
  joinCode: '',
  joinName: '',
  solo: { name: '', bots: 2, level: 'normal', months: 3, brutal: false },
  bots: null,           // { p1: 'normal', ... } saat main Solo vs AI
  startupDraft: null    // { queue: [id], index, picks: { id: { cat: optId } } }
}

// ---------- util ----------

const rp = (n) => {
  const neg = n < 0
  const s = Math.abs(Math.round(n)).toLocaleString('id-ID')
  return (neg ? '−Rp' : 'Rp') + s
}
const rpShort = (n) => {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1_000_000) return sign + (a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1).replace('.', ',') + 'jt'
  if (a >= 1_000) return sign + Math.round(a / 1_000) + 'rb'
  return sign + a
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const playerColor = (id) => COLORS[Math.max(0, S.players.findIndex((p) => p.id === id)) % COLORS.length]

function save() {
  if (S.net) return
  try {
    localStorage.setItem(STORE, JSON.stringify({
      screen: S.screen === 'result' ? 'result' : 'game',
      players: S.players, seed: S.seed, maxMonths: S.maxMonths, brutal: S.brutal,
      game: S.game, seenLog: S.seenLog, solo: S.solo, bots: S.bots
    }))
  } catch { /* mode privat: abaikan */ }
}

function load() {
  try {
    const raw = localStorage.getItem(STORE)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (!d?.game) return null
    return d
  } catch { return null }
}

function clearSave() {
  try { localStorage.removeItem(STORE) } catch { /* abaikan */ }
}

// ---------- toast ----------

let toastTimer = null
function toast(msg) {
  S.error = msg
  let el = document.getElementById('toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'toast'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.appendChild(el)
  }
  el.textContent = msg
  el.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    el.classList.remove('on')
    S.error = ''
    if (S.screen === 'game') render()
  }, 3200)
}

// ---------- modal ----------

function openModal(html) {
  modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`
  modal.hidden = false
  const first = modal.querySelector('button, [href], input, select')
  if (first) first.focus({ preventScroll: true })
}
function closeModal() {
  modal.hidden = true
  modal.innerHTML = ''
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.hidden) closeModal()
})

// ---------- render ----------

function render() {
  if (S.screen === 'home') return renderHome()
  if (S.screen === 'setup') return renderSetup()
  if (S.screen === 'startup') return renderStartup()
  if (S.screen === 'solo') return renderSolo()
  if (S.screen === 'online') return renderOnline()
  if (S.screen === 'lobby') return renderLobby()
  if (S.screen === 'game') return renderGame()
  if (S.screen === 'result') return renderResult()
}

function renderHome() {
  const saved = load()
  const rulesBtn = `
    <button class="btn btn-ghost" data-act="rules">Cara main</button>`

  app.innerHTML = `
    <div class="hero">
      <span class="tag">Party game · 2–5 pemain</span>
      <h1>Tanggal Tua</h1>
      <p class="pitch">Gajian tanggal 25. Foya-foya seminggu. Tanggal 1 panik. Berhasil nggak kamu bertahan sampai bulan depan?</p>
    </div>
    <div class="stack">
      <button class="btn btn-primary btn-block" data-act="new">Main sekarang — satu perangkat</button>
      <button class="btn btn-block" data-act="solo">Solo vs AI — lawan bot</button>
      <button class="btn btn-block" data-act="online">Main online — bareng teman</button>
      ${saved ? (saved.screen === 'result' || saved.game?.phase === 'GAME_END'
        ? `<button class="btn btn-block" data-act="continue">Lihat hasil terakhir</button>`
        : `<button class="btn btn-block" data-act="continue">Lanjutkan permainan — ${monthLabel(saved.game)}/${saved.maxMonths}</button>`) : ''}
      ${rulesBtn}
    </div>
    <p class="footnote">Satu perangkat, bergiliran. 20–35 menit. 13+.</p>
  `
}

// Lama permainan: 1–6 bulan. 6 bulan = 6 siklus gajian (maraton).
const MONTH_OPTS = [
  [1, 'Cepat — 1 bulan (±10 menit)'],
  [2, 'Normal — 2 bulan (±20–35 menit)'],
  [3, 'Panjang — 3 bulan (default)'],
  [4, 'Panjang+ — 4 bulan'],
  [5, 'Maraton — 5 bulan'],
  [6, 'Maraton — 6 bulan (±60–90 menit)']
]

/** Cicilan yang harus dibayar pemain ini tiap gajian. */
function cicilanBulan(p) {
  return (p.installments || []).reduce((a, x) => a + Math.min(x.monthly, x.remaining), 0)
}

function monthLabel(g) {
  const p = g.players[g.current]
  return 'bulan ' + Math.min(g.maxMonths, p.laps + 1)
}

function renderSetup() {
  const seats = S.players.map((p, i) => `
    <div class="seat">
      <label>
        <input value="${esc(p.name)}" data-name="${i}" maxlength="16" aria-label="Nama pemain ${i + 1}" placeholder="Nama pemain ${i + 1}">
      </label>
      <span class="pion" style="background:${COLORS[i]}">${i + 1}</span>
    </div>`).join('')

  app.innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <h1 class="screen-title">Siapa yang main?</h1>
      <button class="btn btn-ghost" data-act="home">Batal</button>
    </div>
    <div class="stack-lg">
      <div class="stack">${seats}
        <div class="row">
          <button class="btn btn-ghost" data-act="add" ${S.players.length >= 5 ? 'disabled' : ''}>+ Tambah pemain</button>
          <button class="btn btn-ghost" data-act="remove" ${S.players.length <= 2 ? 'disabled' : ''}>− Kurangi</button>
        </div>
      </div>
      <div class="card stack">
        <div class="field">
          <label for="dur">Lama permainan</label>
          <select id="dur" data-act="months">
            ${MONTH_OPTS.map(([v, l]) => `<option value="${v}" ${S.maxMonths === Number(v) ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <label class="row" style="gap:8px;align-items:flex-start">
          <input type="checkbox" data-act="brutal" ${S.brutal ? 'checked' : ''} style="width:auto;min-height:auto;margin-top:4px">
          <span><b>Mode Brutal</b><br><small>Biaya hidup naik Rp200.000 setiap gajian (inflasi).</small></span>
        </label>
      </div>
      <button class="btn btn-primary btn-block" data-act="start">Mulai main</button>
      <small style="text-align:center">Profesi diundi sistem saat mulai — tiap profesi beda penghasilan, hati awal, dan risiko. Nama boleh dikosongkan.</small>
    </div>
  `
}

/** Tombol kerja sampingan (v3.13): hanya muncul kalau profesi ini punya jalur
 *  dan sedang boleh diambil (1× tiap 3 gajian, mulai bulan ke-2). */
function sideJobButtonHTML(p) {
  const sj = sideJobFor(p.jobId)
  if (!sj || p.laps < 1) return ''
  if (p.sideJobLap != null && p.laps - p.sideJobLap < SIDE_JOB_EVERY) return ''
  return `<button class="btn" data-act="sidejob">${esc(sj.label)} (+${rpShort(sj.money)})</button>`
}

function renderGame() {
  const g = S.game
  if (!g) return renderHome()
  if (g.phase === 'GAME_END') { S.screen = 'result'; save(); return renderResult() }
  const turnPlayer = g.players[g.current]
  const p = S.net
    ? (g.players.find((q) => q.id === 'p' + S.net.seat) || turnPlayer)
    : (S.bots ? (g.players.find((q) => q.id === 'p0') || turnPlayer) : turnPlayer)
  const myTurn = S.bots ? turnPlayer.id === 'p0' : (!S.net || p.id === turnPlayer.id)
  const job = jobById(p.jobId)

  const tiles = Array.from({ length: BOARD.length }, (_, i) => {
    const kind = BOARD[i]
    const here = g.players.filter((q) => q.position === i)
    const pions = here.map((q) =>
      `<span class="pion ${q.id === p.id ? 'active' : ''}" style="background:${playerColor(q.id)}" title="${esc(q.name)}">${esc(q.name.trim().charAt(0).toUpperCase() || '?')}</span>`
    ).join('')
    const [row, col] = RING[i]
    const corner = CORNERS.has(i)
    return `<div class="tile t-${kind} ${here.length ? 'is-here' : ''} ${corner ? 'corner' : ''}" style="grid-row:${row};grid-column:${col}" role="listitem" tabindex="0" aria-label="${esc(TILE_LABELS[kind])} — tanggal ${tileDate(i)}" title="${esc(TILE_LABELS[kind])} — tanggal ${tileDate(i)}">
        <div class="d">${tileDate(i)}</div>
        <div class="k">${tileLabelHTML(kind)}</div>
        <span class="ic">${TILE_ICONS[kind]}</span>
        <div class="pions">${pions}</div>
      </div>`
  }).join('')

  const others = g.players.map((q) => {
    const on = q.id === turnPlayer.id
    return `<div class="prow ${on ? 'active' : ''}">
      <span class="pion" style="background:${playerColor(q.id)}">${esc(q.name.trim().charAt(0).toUpperCase() || '?')}</span>
      <span class="nm">${esc(q.name)}${on ? ' <small>(giliran)</small>' : ''}<span class="lbl">${esc(jobById(q.jobId).name)} · ${monthLabelOf(g, q)}</span></span>
      <span class="num" title="saldo">${rpShort(q.money)}</span>
      <span class="num" title="hati">${q.heart} ♥</span>
      <span class="num" title="hutang pinjol">${q.loans.length ? 'H ' + rpShort(totalDebt(q)) : '—'}</span>
      <span class="num" title="cicilan per gajian">${cicilanBulan(q) ? 'C ' + rpShort(cicilanBulan(q)) : '—'}</span>
    </div>`
  }).join('')

  const logLines = g.log.slice(-60).map((e) => {
    const c = playerColor(e.playerId)
    return `<li><span class="dot" style="background:${c}"></span><span>${esc(e.text)}</span></li>`
  }).join('')

  const phase = g.phase
  const debt = totalDebt(p)
  const loansFull = p.loans.length >= MAX_LOANS

  let primary = ''
  if (!myTurn) {
    primary = `<div class="card" style="text-align:center;font-weight:700">Menunggu ${esc(turnPlayer.name)}…</div>`
  } else if (phase === 'AWAIT_ROLL') primary = `<button class="btn btn-primary wide" data-act="roll">Lempar dadu</button>`
  else if (phase === 'AWAIT_CARD') primary = `<button class="btn btn-primary wide" data-act="showcard">Lihat kartu</button>`
  else if (phase === 'AWAIT_ACTION') primary = `<button class="btn btn-primary wide" data-act="end">Akhiri giliran</button>`

  const actions = phase === 'AWAIT_ACTION' && myTurn ? `
    <div class="actions">
      <button class="btn" data-act="loan" ${loansFull ? 'disabled' : ''}>Pinjol</button>
      <button class="btn" data-act="repay" ${debt ? '' : 'disabled'}>Lunasi</button>
      <button class="btn" data-act="assets">Aset</button>
      <button class="btn btn-ghost" data-act="wallet">Dompet</button>
      ${sideJobButtonHTML(p)}
      ${(p.laps >= 1 && p.startupChangedLap !== p.laps) ? '<button class="btn btn-ghost" data-act="changestart">Ganti pilihan hidup</button>' : ''}
    </div>` : ''

  // Reaksi hanya berguna kalau ada pemain lain yang bisa menjawab: di Solo vs AI bot tidak pernah membalas.
  const canEmote = !S.bots
  const emotes = ['😱', '😂', '💸', '🙏', '😭', '👏'].map((e) =>
    `<button class="emote-btn" data-emote="${e}" aria-label="Emote ${e}">${e}</button>`
  ).join('')

  app.innerHTML = `
    <h1 class="sr-only">Papan Tanggal Tua — ${esc(monthLabelOf(g, p))}, giliran ${esc(turnPlayer.name)}</h1>
    <div class="topbar">
      <div class="me">
        <div class="who">${esc(p.name)}<small>${esc(job.name)} · ${monthLabelOf(g, p)}</small></div>
        <div class="stats">
          <div class="stat"><b>${rpShort(p.money)}</b><span>Uang</span></div>
          <div class="stat"><b>${p.heart}</b><span>Hati</span></div>
        </div>
        <button class="snd" data-act="sound" aria-label="Suara">${soundOn() ? '🔊' : '🔇'}</button>
      </div>
    </div>

    <div class="stack-lg">
      ${ecoStrip(g, p)}
      <div class="board-wrap">
        <div class="board" role="list" aria-label="Papan Tanggal Tua — 28 petak tanggal">${tiles}
          <div class="board-center">
            <div class="bc-title">Tanggal Tua</div>
            <div class="bc-month">${esc(monthLabelOf(g, p))}</div>
            <div class="bc-dice">${g.dice && g.dice.length === 2 ? g.dice[0] + ' + ' + g.dice[1] + ' = ' + (g.dice[0] + g.dice[1]) : 'lempar dadu'}</div>
            <div class="bc-turn">${esc(turnPlayer.name)}</div>
            <div class="bc-pool">${g.pool > 0 ? 'Pool arisan ' + rpShort(g.pool) : ''}</div>
          </div>
        </div>
      </div>
      ${legendHTML()}

      <div class="players">${others}</div>

      <div>
        <div class="loghead">
          <b>Catatan kejadian</b>
          <div class="logtools">
            ${g.pool > 0 ? `<small class="poolp">Pool arisan ${rp(g.pool)}</small>` : ''}
            ${canEmote ? `<button class="emote-toggle" data-act="emote-tray" aria-expanded="${S.emoteOpen ? 'true' : 'false'}" aria-controls="emoteTray">😊 Reaksi</button>` : ''}
          </div>
        </div>
        ${canEmote && S.emoteOpen ? `<div class="emotes" id="emoteTray">${emotes}</div>` : ''}
        <div class="log" id="log"><ul>${logLines}</ul></div>
      </div>
    </div>

    <div class="actionbar">
      ${S.error ? `<div class="card" style="border-left:5px solid var(--merah);padding:9px 11px;font-size:.86rem">${esc(S.error)}</div>` : ''}
      ${primary}
      ${actions}
    </div>
  `

  const logEl = document.getElementById('log')
  if (logEl) logEl.scrollTop = logEl.scrollHeight
  void myTurn
}

function monthLabelOf(g, p) {
  return 'bulan ' + Math.min(g.maxMonths, p.laps + 1) + '/' + g.maxMonths
}

function renderResult() {
  const g = S.game
  const r = ranking(g)
  const t = titles(g)
  const rows = r.map((p, i) => `
    <div class="rank ${i === 0 ? 'first' : ''}">
      <div class="no">${i + 1}</div>
      <div>
        <div class="nm">${esc(p.name)}</div>
        <small>${esc(jobById(p.job).name)} · hati ${p.heart} · bersih ${rp(p.net)} · hutang ${rp(p.debt)}${p.credit ? ' · cicilan ' + rp(p.credit) : ''}${p.goal ? ` · target: ${esc(p.goal)} ${p.goalDone === true ? '✔ tercapai' : p.goalDone === false ? '✘ gagal' : ''}` : ''}</small>
      </div>
      <div class="sc">${rp(p.score)}</div>
    </div>`).join('')

  const chips = [
    ['Sultan Tanggal Tua', t.sultan, 'skor tertinggi'],
    ['Paling Tenang', t.tenang, 'hati paling utuh'],
    t.pinjol ? ['Anak Pinjol Sejati', t.pinjol, 'hutang terbanyak'] : null,
    ['Korban Gajian Mampir', t.korban, 'kekayaan paling sedikit']
  ].filter(Boolean).map(([title, who, why]) =>
    `<div class="title-chip"><b>${title}</b><span>${esc(who)} — ${why}</span></div>`
  ).join('')

  app.innerHTML = `
    <div class="hero" style="padding:18px">
      <span class="tag">${S.net ? 'Online · room ' + esc(S.net.code) : 'Selesai'}</span>
      <h1 style="font-size:1.9rem">Slip akhir</h1>
      <p class="pitch">${g.maxMonths} bulan terlewati. Yang selamat, selamat.</p>
    </div>
    <div class="stack-lg">
      <div class="podium">${rows}</div>
      <small style="text-align:center">Skor = kekayaan bersih (kas + aset − sisa cicilan − hutang) + hati × Rp200.000 − denda gagal bayar berjenjang (300rb → 500rb → 700rb, maksimal Rp5 jt).</small>
      <div>
        <b style="font-size:.9rem">Gelar</b>
        <div class="titles" style="margin-top:6px">${chips}</div>
      </div>
      <div class="stack">
        ${S.net
          ? (S.net.seat === S.net.hostSeat
              ? `<button class="btn btn-primary btn-block" data-act="again">Main lagi (room sama)</button>`
              : `<div class="card" style="text-align:center;font-weight:700">Menunggu host memulai lagi…</div>`)
          : `<button class="btn btn-primary btn-block" data-act="again">Main lagi (pemain sama)</button>`}
        <button class="btn btn-block" data-act="share-img">${canShareFiles() ? 'Bagikan kartu hasil' : 'Unduh kartu hasil (9:16)'}</button>
        <button class="btn btn-block" data-act="share">Salin hasil</button>
        ${S.net
          ? `<button class="btn btn-ghost btn-block" data-act="leave-room">Keluar dari room</button>`
          : `<button class="btn btn-ghost btn-block" data-act="home">Kembali ke beranda</button>`}
      </div>
    </div>
  `
}

// ---------- pilihan awal perantau ----------
const STARTUP_CATS = [
  ['tempat_tinggal', 'Tempat tinggal', '🏠'],
  ['transportasi', 'Transportasi', '🛵'],
  ['makan', 'Makan & biaya hidup lain', '🍚']
]

function renderStartup() {
  const d = S.startupDraft
  if (!d) return renderHome()
  const cur = S.players.find((x) => x.id === d.queue[d.index])
  if (!cur) return finishStartup()
  const picks = d.picks[cur.id] || {}
  const done = STARTUP_CATS.every(([c]) => picks[c])
  const job = jobById(cur.jobId || 'karyawan')
  const optsOf = (cat) => allowedOptions(cat, job.id)
  // Ringkasan dampak: makin banyak dipilih, makin jelas konsekuensinya.
  const chosen = STARTUP_CATS.map(([c]) => (optsOf(c) || []).find((o) => o.id === picks[c])).filter(Boolean)
  const livingRaw = LIVING_BASE + chosen.reduce((a, o) => a + o.monthly, 0)
  const livingNow = scaleLiving(livingRaw, job.gaji)
  const modalNow = 2_000_000 - chosen.reduce((a, o) => a + o.money, 0)
  const heartBase = job.heartAwal ?? 5
  const heartNow = Math.max(1, Math.min(10, heartBase + chosen.reduce((a, o) => a + o.heart, 0)))
  const sisaNow = job.gaji - livingNow
  const summary = chosen.length === 0 ? '' : '<div class="card" style="border-left:5px solid var(--biru)">' +
    '<b>Kalau pilih ini:</b><br><small>Modal tersisa <b>' + rp(modalNow) + '</b> · biaya hidup <b>' + rp(livingNow) + '/bln</b> · gaji <b>' + rp(job.gaji) + '</b> · sisa per gajian <b style="' + (sisaNow < 0 ? 'color:#b3341a' : '') + '">' + rp(sisaNow) + '</b> · hati <b>' + heartNow + '</b>' +
    (job.variable ? ' · penghasilan tidak tetap (' + rpShort(job.variable.min) + '–' + rpShort(job.variable.max) + ')' : '') +
    (sisaNow < 0 ? '<br><b style="color:var(--merah)">Defisit — tiap gajian kamu nombok.</b>' : '') + '</small></div>'
  const blocks = STARTUP_CATS.map(([cat, label, icon]) => {
    const opts = optsOf(cat).map((o) => {
      const on = picks[cat] === o.id
      const bits = []
      if (o.money) bits.push('DP ' + rp(o.money))
      if (o.monthly) bits.push((o.monthly > 0 ? '+' : '−') + rp(Math.abs(o.monthly)) + '/bln')
      if (o.heart) bits.push('hati ' + (o.heart > 0 ? '+' : '−') + Math.abs(o.heart))
      return `<button class="card row spread" data-startup="${cat}|${o.id}" style="text-align:left;width:100%;gap:8px;${on ? 'border:2px solid var(--biru);background:var(--paper)' : ''}">
        <span><b>${esc(o.label)}</b><br><small>${esc(o.text || '')}</small></span>
        <small style="text-align:right;white-space:nowrap">${esc(bits.join(' · '))}</small>
      </button>`
    }).join('')
    return `<div class="stack" style="gap:6px"><b style="font-size:.9rem">${icon} ${esc(label)}</b>${opts}</div>`
  }).join('')

  app.innerHTML = `
    <div class="row spread" style="margin-bottom:10px">
      <h1 class="screen-title">Pilih awal hidup</h1>
      <button class="btn btn-ghost" data-act="home">Batal</button>
    </div>
    <div class="stack-lg">
      <div class="card"><b>🎲 Profesi diundi: ${esc(cur.name)} — ${esc(job.name)}</b> (gaji ${rp(job.gaji)}${job.variable ? ' · tidak tetap ' + rpShort(job.variable.min) + '–' + rpShort(job.variable.max) : ''} · hati awal ${heartBase}${job.operasional ? ' · bensin & servis ' + rpShort(job.operasional) : ''}) · perantau dengan modal Rp2.000.000.<br>
      <small>${job.risiko ? '<b>Risiko profesi:</b> ' + esc(job.risiko) + '<br>' : ''}Tentukan tempat tinggal, transportasi, dan makan. Tiap pilihan memotong uang awal, menambah biaya hidup tiap gajian, dan sebagian mengubah hati.${job.id === 'ojol' ? ' Ojol wajib pakai motor — tidak bisa sepeda.' : ''}</small></div>
      ${summary}
      ${blocks}
      ${chosen.length === STARTUP_CATS.length ? summary.replace('Kalau pilih ini:', 'Pilihanmu:') : ''}
      <button class="btn btn-primary btn-block" data-act="startup-next" ${done ? '' : 'disabled'}>${d.index + 1 < d.queue.length ? 'Lanjut — pemain berikutnya' : 'Mulai permainan'}</button>
    </div>`
}

function finishStartup() {
  const d = S.startupDraft
  if (!d) return
  const players = S.players.map((p) => ({ id: p.id, name: p.name, jobId: p.jobId || undefined, startup: d.picks[p.id] || p.startup || undefined }))
  S.game = setup({ players, seed: S.seed, maxMonths: S.maxMonths, brutal: S.brutal })
  S.players = players
  S.startupDraft = null
  S.seenLog = 0
  S.screen = 'game'
  save()
  render()
  if (!isOnboarded()) { openModal(onboardHTML()); return }
  scheduleBots(400)
}

// ---------- aksi permainan ----------

function run(intent, actorId) {
  if (S.net) { netIntent(intent); return false }
  const g = S.game
  const id = actorId ?? g.players[g.current].id
  const before = g
  const r = applyIntent(g, id, intent)
  if (!r.ok) { toast(r.error ?? 'Aksi tidak bisa dilakukan.'); return false }
  S.game = r.state
  const paid = detectPayday(before, r.state)
  const b4 = before.players.find((q) => q.id === id)
  const af = r.state.players.find((q) => q.id === id)
  if (!paid && b4 && af && af.money !== b4.money) {
    const delta = af.money - b4.money
    floatAmt(delta)
    sfx(delta < 0 ? 'bad' : 'good')
  }
  detectEvent(before, r.state)
  save()
  scheduleBots(800)
  return true
}

// Deteksi slip gajian dari log baru supaya bisa ditampilkan sebagai modal.
function detectPayday(before, after) {
  const fresh = after.log.slice(before.log.length)
  const gajian = fresh.find((e) => e.text.includes('gajian Rp'))
  if (!gajian) return null
  const pid = gajian.playerId
  const p = after.players.find((q) => q.id === pid)
  const lines = fresh.filter((e) => e.playerId === pid && e.text.includes('Rp'))
  S.lastPayday = {
    player: p.name,
    job: jobById(p.jobId).name,
    lines: lines.map((e) => e.text),
    policy: fresh.find((e) => e.playerId === pid && e.text.startsWith('Kebijakan: '))?.text ?? null,
    month: p.laps
  }
  sfx('coin')
  return S.lastPayday
}

function showEvent(ev) {
  const c = findCard(ev.title) || { type: ev.kind, title: ev.title, text: '' }
  openModal(`
    ${cardHead(c)}
    <p><small>${esc(ev.who)} kena. Cek dompet kalau perlu.</small></p>
    <button class="btn btn-primary btn-block" data-act="closesheet" style="margin-top:12px">Lanjut</button>
  `)
}

function floatAmt(delta) {
  const el = document.createElement('div')
  el.className = 'float-amt ' + (delta < 0 ? 'minus' : 'plus')
  el.textContent = (delta < 0 ? '−' : '+') + rp(Math.abs(delta))
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 1150)
}

// Kartu tagihan / musibah / rezeki yang baru jatuh → tampilkan sebagai kartu besar.
function detectEvent(before, after) {
  S.revealEvent = null
  const fresh = after.log.slice(before.log.length)
  for (const e of fresh) {
    const m = e.text.match(/^(Tagihan|Musibah|Rezeki): (.+)$/)
    if (m) {
      const who = after.players.find((q) => q.id === e.playerId)?.name || ''
      S.revealEvent = { kind: m[1].toLowerCase(), title: m[2], who }
    }
  }
}

function showPayday() {
  const d = S.lastPayday
  S.lastPayday = null
  if (!d) return false
  openModal(`
    <span class="kind">Slip gajian · bulan ${d.month}</span>
    <h2>${esc(d.player)} — gajian</h2>
    <p><small>${esc(d.job)} · tanggal 25</small></p>
    <div style="margin:12px 0">${payEquation(d)}</div>
    <button class="btn btn-primary btn-block" data-act="closesheet">Lanjut</button>
  `)
  return true
}

function showCard() {
  const g = S.game
  const c = g.pendingCard?.drawn
  if (!c) return
  const opts = (c.options ?? []).map((o, i) => {
    const eff = o.effects.map((e) => {
      if (e.kind === 'money') return `${e.value < 0 ? '−' : '+'}${rp(Math.abs(e.value))}`
      if (e.kind === 'heart') return `${e.value < 0 ? '−' : '+'}${Math.abs(e.value)} hati`
      if (e.kind === 'debt') return `utang ${rp(e.value)}`
      if (e.kind === 'move') return `mundur ${Math.abs(e.value)} petak`
      if (e.kind === 'asset') return 'dapat ' + (ASSET_BY_ID[e.asset]?.name ?? e.asset)
      if (e.kind === 'deposit') return `tabungan ${rp(e.value)} (+10% di gajian berikutnya)`
      if (e.kind === 'credit') {
        const d = ASSET_BY_ID[e.asset]
        return d ? 'kredit ' + d.name + ' (DP ' + rpShort(creditPlan(d).dp) + ', ' + rpShort(creditPlan(d).monthly) + '/bln)' : 'kredit'
      }
      return ''
    }).filter(Boolean).join(' · ')
    const money = o.effects.filter((e) => e.kind === 'money').reduce((a, e) => a + e.value, 0)
    const heart = o.effects.filter((e) => e.kind === 'heart').reduce((a, e) => a + e.value, 0)
    const big = []
    if (money) big.push(`<b class="amt ${money < 0 ? 'minus' : 'plus'}">${money < 0 ? '−' : '+'}${rp(Math.abs(money))}</b>`)
    if (heart) big.push(`<span class="hf ${heart < 0 ? 'minus' : 'plus'}">${heart > 0 ? '+' : ''}${heart} ♥</span>`)
    const rest = o.effects.filter((e) => e.kind !== 'money' && e.kind !== 'heart').map((e) => {
      if (e.kind === 'debt') return `utang ${rp(e.value)}`
      if (e.kind === 'move') return `mundur ${Math.abs(e.value)} petak`
      if (e.kind === 'asset') return 'dapat ' + (ASSET_BY_ID[e.asset]?.name ?? e.asset)
      if (e.kind === 'deposit') return `tabungan ${rp(e.value)} (+10% di gajian berikutnya)`
      if (e.kind === 'credit') {
        const d = ASSET_BY_ID[e.asset]
        return d ? 'kredit ' + d.name + ' (DP ' + rpShort(creditPlan(d).dp) + ', ' + rpShort(creditPlan(d).monthly) + '/bln)' : 'kredit'
      }
      return ''
    }).filter(Boolean).join(' · ')
    return `<button class="opt" data-opt="${i}"><b>${esc(o.label)}</b><span>${big.join(' ')}${big.length && rest ? ' · ' : ''}${esc(rest || (big.length ? '' : 'tanpa biaya'))}</span></button>`
  }).join('')

  openModal(`
    ${cardHead(c)}
    <div style="margin-top:12px">${opts}</div>
  `)
}

function chooseOption(i) {
  closeModal()
  if (run({ type: 'choose_option', optionIndex: i })) {
    if (!showPayday()) render()
  }
}

function showChangeStartup() {
  const g = S.game
  const p = meOf(g)
  const cur = p.startupChoices || []
  const draft = S.chstartDraft || {}
  const cats = [
    ['tempat_tinggal', 'Tempat tinggal', '🏠'],
    ['transportasi', 'Transportasi', '🛵'],
    ['makan', 'Makan', '🍚']
  ]
  const labelOf = (id) => { for (const list of Object.values(STARTUP_CHOICES)) { const o = list.find((c) => c.id === id); if (o) return o.label } return id }
  const blocks = cats.map(([cat, label, icon]) => {
    const curId = cur.find((id) => allowedOptions(cat, p.jobId).some((o) => o.id === id)) ?? cur.find((id) => (STARTUP_CHOICES[cat] || []).some((o) => o.id === id))
    const sel = draft[cat] ?? curId
    const opts = allowedOptions(cat, p.jobId).map((o) => {
      const on = sel === o.id
      const bits = []
      if (o.monthly) bits.push((o.monthly > 0 ? '+' : '−') + rpShort(Math.abs(o.monthly)) + '/bln')
      if (o.heart) bits.push('hati ' + (o.heart > 0 ? '+' : '−') + Math.abs(o.heart))
      return `<button class="card row spread" data-chstart="${cat}|${o.id}" style="text-align:left;width:100%;gap:8px;${on ? 'border:2px solid var(--biru);background:var(--paper)' : ''}">
        <span><b>${esc(o.label)}</b>${o.id === curId ? ' <small>(sekarang)</small>' : ''}<br><small>${esc(o.text || '')}</small></span>
        <small style="text-align:right;white-space:nowrap">${esc(bits.join(' · '))}</small>
      </button>`
    }).join('')
    return `<div class="stack" style="gap:6px"><b style="font-size:.9rem">${icon} ${esc(label)}</b>${opts}</div>`
  }).join('')
  // Hitung dampak pilihan yang sedang di-draft.
  const pickedNow = cats.map(([cat]) => draft[cat] ?? cur.find((id) => allowedOptions(cat, p.jobId).some((o) => o.id === id)) ?? cur.find((id) => (STARTUP_CHOICES[cat] || []).some((o) => o.id === id)))
  const allNow = pickedNow.map((id) => { for (const list of Object.values(STARTUP_CHOICES)) { const o = list.find((c) => c.id === id); if (o) return o } return null }).filter(Boolean)
  const livingNow = scaleLiving(LIVING_BASE + allNow.reduce((a, o) => a + o.monthly, 0), jobById(p.jobId).gaji)
  const job = jobById(p.jobId)
  const sisaNow = job.gaji - livingNow
  openModal(`
    <span class="kind">Ganti pilihan hidup · 1× tiap bulan</span>
    <h2>Pilihan hidupmu masih cocok?</h2>
    <p><small>Biaya pindah Rp200.000. Pilih baru, atau tutup saja kalau mau tetap. Bisa ganti lagi bulan depan (sekali tiap bulan).</small></p>
    <div class="card" style="border-left:5px solid var(--biru)"><small>Biaya hidup <b>${rp(livingNow)}/bln</b> · gaji <b>${rp(job.gaji)}</b> · sisa per gajian <b style="${sisaNow < 0 ? 'color:#b3341a' : ''}">${rp(sisaNow)}</b></small></div>
    ${blocks}
    <button class="btn btn-primary btn-block" data-act="chstart-save" style="margin-top:12px">Pindah sekarang (Rp200.000)</button>
    <button class="btn btn-ghost btn-block" data-act="chstart-cancel" style="margin-top:8px">Tetap seperti sekarang</button>
  `)
}

function showWallet() {
  const g = S.game
  const p = meOf(g)
  const job = jobById(p.jobId)
  const bill = monthlyBill(Math.min(g.maxMonths, p.laps + 1), g.brutal, p.livingCost)
  const loans = p.loans.length
    ? p.loans.map((l) => `<div class="row spread" style="font-size:.88rem"><span>Pinjol ${rp(l.principal)}</span><small>bunga ${Math.round(l.rate * 100)}%/bln</small></div>`).join('')
    : `<small>Tanpa pinjol. Bagus.</small>`
  const assets = p.assets.length
    ? p.assets.map((a) => `<span class="pion" style="background:var(--biru);width:auto;border-radius:6px;padding:2px 8px;font-size:.72rem">${esc(ASSET_BY_ID[a]?.name ?? a)}</span>`).join(' ')
    : `<small>Belum punya aset.</small>`
  const installs = (p.installments || []).length
    ? p.installments.map((x) => `<div class="row spread" style="font-size:.86rem"><span>Cicilan ${esc(ASSET_BY_ID[x.asset]?.name ?? x.asset)}</span><small>${rp(x.monthly)}/bln · sisa ${rp(x.remaining)}</small></div>`).join('')
    : '<small>Tanpa cicilan barang.</small>'

  openModal(`
    <span class="kind">Dompet</span>
    <h2>${esc(p.name)}</h2>
    <div class="stack" style="margin:12px 0 16px">
      <div class="row spread"><span>Uang</span><b>${rp(p.money)}</b></div>
      <div class="row spread"><span>Hati</span><b>${p.heart} / 10</b></div>
      <div class="row spread"><span>Total hutang</span><b>${rp(totalDebt(p))}</b></div>
      <div class="row spread"><span>Gagal bayar</span><b>${p.fails}×</b></div>
      <hr style="border:0;border-top:1.5px solid var(--line);width:100%">
      <div><b style="font-size:.86rem">Biaya hidup bulan ini</b>
        <div class="row spread" style="font-size:.86rem;margin-top:4px"><span>Biaya hidup</span><b>−${rp(bill.total)}</b></div>
        ${job.operasional ? `<div class="row spread" style="font-size:.86rem"><span>Bensin &amp; servis motor</span><b>−${rp(job.operasional)}</b></div>` : ''}
        <div class="row spread" style="font-size:.86rem"><span>Gaji</span><b>+${rp(job.gaji)}${job.variable ? ' (' + rpShort(job.variable.min) + '–' + rpShort(job.variable.max) + ', tidak tetap)' : ''}</b></div>
        <div class="row spread" style="font-size:.86rem"><span>Sisa sebelum kartu</span><b>${rp(job.gaji - bill.total - (job.operasional || 0))}</b></div>
        <small>Pilihan awalmu: ${(p.startupChoices || []).map((id) => { for (const list of Object.values(STARTUP_CHOICES)) { const o = list.find((c) => c.id === id); if (o) return o.label } return id }).join(', ') || 'bawaan'}${bill.inflation ? ' · inflasi ' + rp(bill.inflation) : ''}</small>
      </div>
      <hr style="border:0;border-top:1.5px solid var(--line);width:100%">
      <div><b style="font-size:.86rem">Pinjol</b><div class="stack" style="gap:4px;margin-top:4px">${loans}</div></div>
      <div><b style="font-size:.86rem">Aset</b><div style="margin-top:4px">${assets}</div></div>
      <div><b style="font-size:.86rem">Cicilan barang</b><div class="stack" style="gap:4px;margin-top:4px">${installs}</div></div>
      <div class="row spread"><span>Skor sekarang</span><b>${rp(score(p))}</b></div>
    </div>
    <button class="btn btn-primary btn-block" data-act="closesheet">Tutup</button>
  `)
}

function showAssets() {
  const g = S.game
  const p = meOf(g)
  const money = p.money
  const rows = ASSETS.map((a) => {
    const owned = p.assets.includes(a.id)
    const inst = (p.installments || []).find((x) => x.asset === a.id)
    const sell = Math.floor(a.price / 2)
    const plan = creditPlan(a)
    if (owned) {
      return `<div class="card row spread" style="padding:11px;gap:8px">
      <div><b>${esc(a.name)}</b><br><small>${inst ? 'dicicil ' + rpShort(inst.monthly) + '/bln · sisa ' + rp(inst.remaining) : 'lunas'}</small></div>
      <div class="row" style="gap:6px;flex-shrink:0">
        <button class="btn btn-warn" data-sell="${a.id}">Jual ${rpShort(sell)}</button>
      </div>
    </div>`
    }
    const canCash = money >= a.price
    const canCredit = money >= plan.dp
    return `<div class="card row spread" style="padding:11px;gap:8px">
      <div><b>${esc(a.name)}</b><br><small>${rp(a.price)} · DP ${rpShort(plan.dp)} · ${rpShort(plan.monthly)}/bln × ${plan.tenor} bln</small></div>
      <div class="row" style="gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end">
        <button class="btn" data-buy="${a.id}" ${canCash ? '' : 'disabled'}>${canCash ? 'Tunai ' + rpShort(a.price) : 'Tunai kurang ' + rpShort(a.price - money)}</button>
        <button class="btn" data-kredit="${a.id}" ${canCredit ? '' : 'disabled'}>${canCredit ? 'Kredit DP ' + rpShort(plan.dp) : 'Kredit kurang ' + rpShort(plan.dp - money)}</button>
      </div>
    </div>`
  }).join('')
  openModal(`
    <span class="kind">Aset</span>
    <h2>Toko barang</h2>
    <p><small>Harga standar pasar. Tunai kalau uangnya ada; kalau tidak, kredit: DP 20% sekarang, sisanya dicicil tiap gajian dengan bunga 1,2–2%/bulan dan tenor 12–60 bulan. Cicilan yang tidak tertutup kena denda telat Rp300.000 di gajian berikutnya. Jual dapat 50% harga (dipakai melunasi sisa kredit).</small></p>
    <div class="stack" style="margin:12px 0 16px">${rows}</div>
    <button class="btn btn-ghost btn-block" data-act="closesheet">Tutup</button>
  `)
}

function showLoans() {
  const pool = deck('pinjol')
  const rows = pool.map((c, i) => {
    const principal = (c.effects ?? []).find((e) => e.kind === 'debt')?.value ?? 0
    return `<button class="opt" data-loan="${i}"><b>${esc(c.title)} — ${rp(principal)}</b><span>${esc(c.text ?? '')}</span></button>`
  }).join('')
  openModal(`
    <span class="kind">Pinjol</span>
    <h2>Butuh uang cepat?</h2>
    <p><small>Maksimal 2 pinjol aktif. Bunga dipotong tiap gajian.</small></p>
    <div style="margin-top:12px">${rows}</div>
    <button class="btn btn-ghost btn-block" data-act="closesheet">Nanti saja</button>
  `)
}

function showRepay() {
  const g = S.game
  const p = meOf(g)
  const debt = totalDebt(p)
  const max = Math.min(debt, p.money)
  openModal(`
    <span class="kind">Lunasi</span>
    <h2>Bayar pinjol</h2>
    <p><small>Hutang ${rp(debt)} · uang ${rp(p.money)}</small></p>
    <div class="field" style="margin:12px 0">
      <label for="amt">Jumlah</label>
      <input id="amt" type="number" inputmode="numeric" min="1000" step="1000" max="${max}" value="${max > 0 ? max : ''}">
    </div>
    <button class="btn btn-primary btn-block" data-repay="1" ${max <= 0 ? 'disabled' : ''}>Bayar</button>
    <button class="btn btn-ghost btn-block" data-act="closesheet" style="margin-top:8px">Batal</button>
  `)
}

function showRules() {
  openModal(`
    <span class="kind">Cara main</span>
    <h2>Lima menit, cukup</h2>
    <div class="rules">
      <ul>
        <li>Lempar 2 dadu, pion jalan di <b>kalender sebulan</b>. Petak 25 adalah gajian.</li>
        <li><b>Petak</b>: belanja (kartu dilema), tagihan, kejadian (musibah/rezeki), arisan, bank, warung.</li>
        <li><b>Lewat tanggal 25</b>: gaji masuk, lalu yang dipotong hanya biaya hidup (sesuai pilihan awalmu: tempat tinggal + transportasi + makan), bunga pinjol, dan cicilan barang. Tidak ada tagihan wajib otomatis.</li>
        <li><b>Profesi diundi sistem</b> — kamu tidak memilih, dan tiap profesi punya penghasilan, hati awal, dan risiko sendiri. Penghasilan mengikuti riset 2026: ASN Rp6,5 jt (hati awal 7) · karyawan Rp5,4 jt (hati 5, UMP DKI) · guru PNS Rp5,8 jt (hati 6) · guru PPPK Rp4,6 jt (hati 6) · guru swasta Rp3,0 jt (hati 4) · guru honorer Rp1,0 jt (hati 3, rata-rata BPS 2025) · ojol Rp3,5–6,8 jt tidak tetap, potong bensin &amp; servis Rp800rb (hati 4) · pedagang Rp2,5–4,5 jt tidak tetap (hati 4). Semua mulai dengan uang Rp2 jt, tanpa cicilan — modalnya sama, penghasilannya tidak.</li>
        <li><b>Uang kurang?</b> Aset dijual otomatis 50%. Masih kurang → <b>gagal bayar</b>: hati −2 dan denda skor berjenjang (ke-1 Rp300rb, ke-2 Rp500rb, ke-3 dst Rp700rb; total paling banyak Rp5 jt). Gagal bayar dihitung sekali per giliran.</li>
        <li><b>Hati</b> 0–10. Hati habis → <b>restrukturisasi</b>: hati kembali ke 2, pinjol digabung jadi satu berbunga 5%/bulan, cicilan barang ditunda satu gajian.</li>
        <li><b>Pinjol</b> maksimal 2 aktif, bunga 8–15% per bulan.</li>
        <li><b>Barang</b> berharga pasar (HP Rp3,5 jt, motor Rp18 jt, rumah Rp350 jt). Beli tunai kalau ada uang; kalau tidak, <b>kredit</b>: DP 20% sekarang, sisanya dicicil 12–60 bulan dengan bunga 1,2–2%/bulan. Cicilan yang tidak tertutup kena <b>denda telat Rp300.000</b> di gajian berikutnya. Jual dapat 50% harga (dipakai melunasi sisa kredit).</li>
        <li><b>Risiko profesi</b>: mulai gajian ke-2, lalu tiap 3 gajian (bulan 2, 5, 8, …) profesi mengundi satu kartu risikonya sendiri.</li>
        <li><b>Arisan</b>: setor Rp300.000 tiap mendarat, pool cair di Rp900.000. 2 dari 6 kartu membuat satu pemain membawa pulang semuanya.</li>
        <li><b>Kebijakan pemerintah</b>: tiap gajian pemerintah mengeluarkan satu kebijakan — BBM naik, subsidi BBM dicabut, tarif listrik naik, LPG 3 kg langka, pajak kendaraan naik, bansos cair, BBM turun. Berlaku untuk <b>semua pemain</b> saat masing-masing gajian, bukan hanya yang mendarat di satu petak. Sebagian hanya kena pemilik kendaraan (motor / motor anak). Lihat di strip atas papan sebelum gajian dan di slip gajian.</li>
        <li>Selesai setelah setiap pemain melewati gajian sebanyak <b>lama permainan</b> (1–6 bulan · <b>default 3</b>). <b>Skor = kekayaan bersih</b> (kas + aset − sisa cicilan − hutang) <b>+ hati × Rp200.000</b> − denda gagal bayar berjenjang. Aset kredit dihitung seharga pasar dikurangi sisa cicilannya, jadi bunga kredit benar-benar memotong skor.</li>
      </ul>
      <h3>Tips</h3>
      <ul>
        <li>Transportasi mengikuti profesi: ojol wajib motor (tidak bisa sepeda). Mulai bulan ke-2 kamu boleh <b>ganti pilihan hidup sekali tiap bulan</b> (biaya pindah Rp200rb).</li>
        <li>Pilihan hidupmu menentukan sisa tiap gajian. Sisa rutin ±Rp1,5 jt kalau pilih standar — lebih kalau hemat, lebih tipis kalau nyaman.</li>
        <li>Kredit itu mahal: sepeda Rp1,5 jt kalau dicicil 12 bulan jadi ±Rp1,79 jt. Beli tunai kalau bisa.</li>
        <li>Satu poin hati = Rp200.000 di skor. Hati habis = restrukturisasi (bukan tamat).</li>
        <li>Arisan Rp300rb itu pilihan: menolong saat pool cair ke kamu, menyiksa saat kamu yang kepepet.</li>
      </ul>
    </div>
    <button class="btn btn-primary btn-block" data-act="closesheet" style="margin-top:14px">Mengerti</button>
  `)
}

// ---------- event ----------

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act],[data-opt],[data-loan],[data-buy],[data-kredit],[data-sell],[data-repay],[data-emote],[data-startup],[data-chstart]')
  if (!t) return
  const act = t.dataset.act

  if (t.dataset.chstart) {
    const [cat, id] = t.dataset.chstart.split('|')
    S.chstartDraft = { ...(S.chstartDraft || {}), [cat]: id }
    return showChangeStartup()
  }
  if (act === 'chstart-save') {
    const d = S.chstartDraft || {}
    closeModal()
    S.chstartDraft = null
    if (run({ type: 'change_startup', picks: d })) render()
    return
  }
  if (act === 'chstart-cancel') { S.chstartDraft = null; closeModal(); render(); return }

  if (t.dataset.startup) {
    const [cat, id] = t.dataset.startup.split('|')
    const d = S.startupDraft
    if (!d) return
    const cur = d.queue[d.index]
    d.picks[cur] = { ...(d.picks[cur] || {}), [cat]: id }
    render()
    return
  }

  if (act === 'sound') { toggleSound(); render(); return }
  if (act === 'onboard-done') { markOnboarded(); closeModal(); render(); scheduleBots(500); return }
  if (act === 'onboard-rules') { showRules(); return }

  if (act === 'emote-tray') { S.emoteOpen = !S.emoteOpen; render(); return }

  if (t.dataset.emote) {
    S.emoteOpen = false
    if (S.net) { netEmote(t.dataset.emote); render(); return }
    const g = S.game
    if (g) {
      g.log.push({ turn: g.turn, playerId: g.players[g.current].id, text: `${g.players[g.current].name} ${t.dataset.emote}` })
      save(); render()
    }
    return
  }

  if (act === 'solo') { stopBots(); S.screen = 'solo'; return render() }
  if (act === 'solo-start') return startSolo()
  if (act === 'startup-next') {
    const d = S.startupDraft
    if (!d) return
    const cur = d.queue[d.index]
    const picks = d.picks[cur] || {}
    if (!STARTUP_CATS.every(([c]) => picks[c])) return toast('Pilih ketiganya dulu.')
    if (d.index + 1 < d.queue.length) { d.index += 1; render(); return }
    return finishStartup()
  }
  if (act === 'online') { S.screen = 'online'; S.joinCode = ''; S.error = ''; return render() }
  if (act === 'do-create') return doCreate()
  if (act === 'do-join') return doJoin()
  if (act === 'copy-link') return copyLink()
  if (act === 'net-start') return netStart()
  if (act === 'net-again') return netAgain()
  if (act === 'leave-room') return leaveRoom()
  if (act === 'rules') return showRules()
  if (act === 'home') { if (S.net) return leaveRoom(); stopBots(); S.bots = null; S.screen = 'home'; S.error = ''; render(); return }

  if (act === 'new') {
    stopBots(); S.bots = null
    S.players = [{ id: 'p0', name: 'Pemain 1', jobId: 'karyawan' }, { id: 'p1', name: 'Pemain 2', jobId: 'karyawan' }]
    S.seed = Math.floor(Math.random() * 2 ** 31)
    S.maxMonths = 3
    S.brutal = false
    S.screen = 'setup'
    return render()
  }
  if (act === 'continue') {
    const d = load()
    if (!d) return toast('Tidak ada permainan tersimpan.')
    S.players = d.players; S.seed = d.seed; S.maxMonths = d.maxMonths
    S.brutal = d.brutal; S.game = d.game; S.seenLog = d.seenLog ?? 0
    S.screen = d.screen === 'result' || d.game.phase === 'GAME_END' ? 'result' : 'game'
    S.bots = d.bots ?? null
    S.solo = d.solo ?? S.solo
    render()
    if (S.screen === 'game') scheduleBots(700)
    return
  }
  if (act === 'add') {
    S.players.push({ id: 'p' + S.players.length, name: 'Pemain ' + (S.players.length + 1), jobId: 'karyawan' })
    return render()
  }
  if (act === 'remove') { S.players.pop(); return render() }

  if (act === 'start') {
    // Profesi diundi sistem (29 Des 2026) — pemain tidak memilih.
    const players = S.players.map((p, i) => ({
      id: 'p' + i,
      name: (p.name || '').trim() || 'Pemain ' + (i + 1),
      jobId: rollJob()
    }))
    S.players = players
    S.startupDraft = { queue: players.map((p) => p.id), index: 0, picks: {} }
    S.screen = 'startup'
    render()
    return
  }

  if (act === 'roll') {
    S.dice = null
    sfx('dice')
    if (run({ type: 'roll' })) {
      if (!showPayday()) {
        render()
        if (S.revealEvent) { const ev = S.revealEvent; S.revealEvent = null; showEvent(ev) }
      }
    }
    return
  }
  if (act === 'showcard') return showCard()
  if (act === 'end') {
    if (run({ type: 'end_turn' })) {
      if (!showPayday()) {
        if (S.game.phase === 'GAME_END') { S.screen = 'result'; save() }
        render()
      }
    }
    return
  }
  if (act === 'wallet') return showWallet()
  if (act === 'sidejob') {
    if (run({ type: 'side_job' })) render()
    return
  }
  if (act === 'changestart') return showChangeStartup()
  if (act === 'assets') return showAssets()
  if (act === 'loan') return showLoans()
  if (act === 'repay') return showRepay()
  if (act === 'closesheet') {
    closeModal()
    if (S.revealEvent) {
      const ev = S.revealEvent
      S.revealEvent = null
      render()
      return showEvent(ev)
    }
    if (S.game && S.game.phase === 'GAME_END') { S.screen = 'result'; save(); return render() }
    render()
    scheduleBots(500)
    return
  }

  if (t.dataset.opt) return chooseOption(Number(t.dataset.opt))
  if (t.dataset.loan) {
    const i = Number(t.dataset.loan)
    closeModal()
    if (run({ type: 'take_loan', deckIndex: i })) {
      if (!showPayday()) render()
    }
    return
  }
  if (t.dataset.buy) {
    closeModal()
    if (run({ type: 'buy_asset', asset: t.dataset.buy })) render()
    return
  }
  if (t.dataset.kredit) {
    closeModal()
    if (run({ type: 'buy_asset', asset: t.dataset.kredit, credit: true })) render()
    return
  }
  if (t.dataset.sell) {
    closeModal()
    if (run({ type: 'sell_asset', asset: t.dataset.sell })) render()
    return
  }
  if (t.dataset.repay) {
    const amt = Number(document.getElementById('amt')?.value ?? 0)
    closeModal()
    if (run({ type: 'repay_loan', amount: amt })) render()
    return
  }

  if (act === 'again') {
    if (S.net) { netAgain(); return }
    S.seed = Math.floor(Math.random() * 2 ** 31)
    S.game = setup({ players: S.players, seed: S.seed, maxMonths: S.maxMonths, brutal: S.brutal })
    S.screen = 'game'
    save(); render(); scheduleBots(600); return
  }
  if (act === 'share-img') {
    const g = S.game
    const r = ranking(g)
    const t = titles(g)
    const chips = [
      ['Sultan Tanggal Tua', t.sultan],
      ['Paling Tenang', t.tenang],
      t.pinjol ? ['Anak Pinjol Sejati', t.pinjol] : null,
      ['Korban Gajian Mampir', t.korban]
    ].filter(Boolean).map(([title, who]) => ({ title, who }))
    const fails = g.players.reduce((a, q) => a + (q.fails || 0), 0)
    const aset = g.players.reduce((a, q) => a + (q.assets || []).length, 0)
    const debt = g.players.reduce((a, q) => a + totalDebt(q), 0)
    const stats = [
      { label: 'gagal bayar', value: String(fails) },
      { label: 'barang dimiliki', value: String(aset) },
      { label: 'hutang pinjol', value: debt ? rpShort(debt) : '—' }
    ]
    // Baris fakta: gajian vs biaya hidup tiap pemain — angka dari engine, bukan karangan.
    // Penghasilan tidak tetap (ojol, pedagang) ditulis sebagai rentang, bukan rata-rata:
    // satu angka rata-rata akan menyesatkan. Ojol juga menanggung bensin & servis.
    const facts = r.map((q) => {
      const pl = g.players.find((z) => z.id === q.id)
      const jb = jobById(q.job)
      const gajiText = jb.variable
        ? `${rpShort(jb.variable.min)}–${rpShort(jb.variable.max)}`
        : rpShort(jb.gaji)
      const livingText = pl
        ? rpShort(pl.livingCost) + (jb.operasional ? ' + ' + rpShort(jb.operasional) : '')
        : '—'
      return { name: q.name, job: jb.name, gajiText, livingText }
    })
    const textShare = 'Tanggal Tua — hasil ' + g.maxMonths + ' bulan:\n' +
      r.map((p, i) => `${i + 1}. ${p.name} (${jobById(p.job).name}) — ${rp(p.score)}`).join('\n') +
      '\nMain gratis di tanggal-tua.onrender.com'
    const ok = shareCard({ rows: r, chips, months: g.maxMonths, brutal: g.brutal, stats, text: textShare, facts })
    if (!ok) toast('Browser ini tidak bisa membuat gambar.')
    else { sfx('win'); toast('Kartu hasil diunduh — gambar 9:16 siap dibagikan.') }
    return
  }
  if (act === 'share') {
    const g = S.game
    const r = ranking(g)
    const txt = 'Tanggal Tua — hasil ' + g.maxMonths + ' bulan:\n' +
      r.map((p, i) => `${i + 1}. ${p.name} (${jobById(p.job).name}) — ${rp(p.score)}`).join('\n') +
      '\nMain gratis di tanggal-tua.onrender.com'
    const done = () => toast('Hasil disalin. Tinggal tempel.')
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(done, () => toast('Gagal menyalin.'))
    else toast('Browser ini tidak mengizinkan salin otomatis.')
    return
  }
  if (act === 'endgame') { S.screen = 'result'; save(); render(); return }
})

// input nama pemain & pengaturan
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.dataset?.name !== undefined && el.dataset.name !== '') {
    const i = Number(el.dataset.name)
    if (S.players[i]) S.players[i].name = el.value
  }
})
document.addEventListener('change', (e) => {
  const el = e.target
  if (el.dataset?.act === 'months') { S.maxMonths = Number(el.value); render() }
  if (el.dataset?.act === 'brutal') { S.brutal = el.checked; render() }
})

// ---------- boot ----------

render()

// dipakai renderResult/renderGame
window.__tt = { S, rp, score, monthOf }

// ---------- online (M3) ----------
// Semua status permainan ada di server; browser hanya membuka stream SSE
// dan mengirim intent. Tidak ada state game yang disimpan di perangkat.

async function postJson(pathname, body) {
  const r = await fetch(pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || 'Permintaan gagal (' + r.status + ')')
  return data
}

function meOf(g) {
  if (S.net) return g.players.find((q) => q.id === 'p' + S.net.seat) || g.players[g.current]
  return g.players[g.current]
}

function renderOnline() {
  let savedName = ''
  try { savedName = localStorage.getItem('tt.name') || '' } catch { /* privat */ }
  const pre = S.joinCode || ''
  app.innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <h1 class="screen-title">Main online</h1>
      <button class="btn btn-ghost" data-act="home">Batal</button>
    </div>
    <div class="stack-lg">
      <div class="card stack">
        <div class="field">
          <label for="oname">Nama kamu</label>
          <input id="oname" maxlength="16" placeholder="Nama" value="${esc(S.joinName || savedName)}">
        </div>
        <div class="field">
          <label for="ocode">Kode room (kosongkan kalau mau buat room baru)</label>
          <input id="ocode" maxlength="6" placeholder="mis. K7M2QX" value="${esc(pre)}" style="text-transform:uppercase;letter-spacing:.12em;font-weight:700">
        </div>
      </div>
      <button class="btn btn-primary btn-block" data-act="do-join">Gabung room</button>
      <button class="btn btn-block" data-act="do-create">Buat room baru — saya host</button>
      <small style="text-align:center">Teman-temanmu membuka alamat yang sama dari perangkat masing-masing, lalu memasukkan kode room.</small>
    </div>`
}

function renderLobby() {
  const n = S.net
  if (!n) return renderOnline()
  const isHost = n.seat === n.hostSeat
  const players = n.players || []
  const list = players.map((q) => `
    <div class="prow ${q.seat === n.seat ? 'active' : ''}">
      <span class="pion" style="background:${COLORS[q.seat % COLORS.length]}">${esc(String(q.name).trim().charAt(0).toUpperCase() || '?')}</span>
      <span class="nm">${esc(q.name)}${q.seat === n.hostSeat ? ' <small>(host)</small>' : ''}${q.seat === n.seat ? ' <small>(kamu)</small>' : ''}<span class="lbl">${q.connected ? 'tersambung' : 'belum tersambung'}</span></span>
    </div>`).join('')

  app.innerHTML = `
    <div class="hero" style="padding:16px">
      <span class="tag">Room online</span>
      <h1 style="font-size:2rem;letter-spacing:.12em">${esc(n.code)}</h1>
      <p class="pitch">Bagikan kode ini ke teman. Mereka buka alamat yang sama, pilih "Main online", lalu gabung dengan kode ini.</p>
      <button class="btn btn-block" data-act="copy-link">Salin link undangan</button>
    </div>
    <div class="stack-lg">
      <div>
        <b style="font-size:.9rem">Pemain (${players.length}/${n.maxSeats || players.length})</b>
        <div class="players" style="margin-top:6px">${list}</div>
      </div>
      <div class="card stack">
        <div class="field">
          <label for="lmon">Lama permainan</label>
          <select id="lmon" data-net-act="months" ${isHost ? '' : 'disabled'}>
            ${MONTH_OPTS.map(([v, l]) => `<option value="${v}" ${n.settings.maxMonths === Number(v) ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <label class="row" style="gap:8px;align-items:flex-start">
          <input type="checkbox" data-net-act="brutal" ${n.settings.brutal ? 'checked' : ''} ${isHost ? '' : 'disabled'} style="width:auto;min-height:auto;margin-top:4px">
          <span><b>Mode Brutal</b><br><small>Biaya hidup naik Rp200.000 setiap gajian (inflasi).</small></span>
        </label>
        ${isHost ? '' : '<small>Hanya host yang bisa mengubah pengaturan.</small>'}
      </div>
      ${isHost
        ? `<button class="btn btn-primary btn-block" data-act="net-start" ${players.length < 2 ? 'disabled' : ''}>Mulai permainan</button>
           ${players.length < 2 ? '<small style="text-align:center">Butuh minimal 2 pemain.</small>' : ''}`
        : '<div class="card" style="text-align:center;font-weight:700">Menunggu host memulai…</div>'}
      <button class="btn btn-ghost btn-block" data-act="leave-room">Keluar dari room</button>
    </div>`
}

async function doCreate() {
  const name = (document.getElementById('oname')?.value || '').trim() || 'Host'
  try {
    const d = await postJson('/api/rooms', { name })
    startNet(d.code, d.seat, d.token, name)
  } catch (err) {
    toast(err.message || 'Gagal membuat room.')
  }
}

async function doJoin() {
  const name = (document.getElementById('oname')?.value || '').trim() || 'Pemain'
  const code = (document.getElementById('ocode')?.value || '').trim().toUpperCase()
  if (code.length < 4) return toast('Isi kode room dulu.')
  try {
    const d = await postJson('/api/rooms/' + encodeURIComponent(code) + '/join', { name })
    startNet(code, d.seat, d.token, name)
  } catch (err) {
    toast(err.message || 'Gagal gabung room.')
  }
}

function startNet(code, seat, token, name) {
  if (S.net?.es) S.net.es.close()
  S.net = { code, seat, token, name, hostSeat: 0, players: [], phase: 'lobby', settings: { maxMonths: 2, brutal: false }, es: null, logLen: null }
  S.joinCode = ''
  try { localStorage.setItem('tt.name', name) } catch { /* privat */ }
  try { sessionStorage.setItem('tt.room', JSON.stringify({ code, seat, token, name })) } catch { /* privat */ }
  S.screen = 'lobby'
  connectStream()
  render()
}

function connectStream() {
  const n = S.net
  if (!n) return
  const es = new EventSource('/api/rooms/' + encodeURIComponent(n.code) + '/stream?seat=' + n.seat + '&token=' + encodeURIComponent(n.token))
  n.es = es
  es.onopen = () => render()
  es.onmessage = (ev) => {
    try { applySnapshot(JSON.parse(ev.data)) } catch (err) { console.error('snapshot rusak', err) }
  }
  es.onerror = () => { /* EventSource menyambung ulang sendiri */ }
}

function applySnapshot(snap) {
  const n = S.net
  if (!n) return
  n.hostSeat = snap.hostSeat
  n.maxSeats = snap.maxSeats || n.maxSeats
  n.players = snap.players || []
  n.phase = snap.phase
  n.settings = snap.settings || n.settings
  S.players = n.players.map((q) => ({ id: 'p' + q.seat, name: q.name }))

  if (snap.state) {
    const prevLen = n.logLen == null ? snap.state.log.length : n.logLen
    const fresh = snap.state.log.slice(prevLen)
    S.game = snap.state
    n.logLen = snap.state.log.length
    const mine = 'p' + n.seat
    const gj = fresh.find((e) => e.playerId === mine && e.text.includes('gajian Rp'))
    if (gj) {
      const me = snap.state.players.find((q) => q.id === mine)
      const lines = fresh.filter((e) => e.playerId === mine && e.text.includes('Rp'))
      S.lastPayday = { player: me.name, job: jobById(me.jobId).name, lines: lines.map((e) => e.text), month: me.laps }
    }
  } else if (snap.phase === 'lobby') {
    S.game = null
    n.logLen = null
  }

  if (snap.phase === 'lobby') { S.screen = 'lobby'; closeModal() }
  else if (snap.phase === 'playing') S.screen = 'game'
  else if (snap.phase === 'ended') S.screen = 'result'

  render()
  if (S.lastPayday) showPayday()
  else if (S.screen === 'game' && !isOnboarded() && modal.hidden) openModal(onboardHTML())
}

async function netIntent(intent) {
  const n = S.net
  if (!n) return false
  try {
    const d = await postJson('/api/rooms/' + encodeURIComponent(n.code) + '/intent', {
      seat: n.seat, token: n.token, intent
    })
    if (!d.ok) { toast(d.error || 'Aksi ditolak.'); return false }
    if (d.snapshot) applySnapshot(d.snapshot)
    return true
  } catch (err) {
    toast(err.message || 'Koneksi gagal.')
    return false
  }
}

async function netEmote(emote) {
  const n = S.net
  if (!n) return
  try {
    await postJson('/api/rooms/' + encodeURIComponent(n.code) + '/emote', { seat: n.seat, token: n.token, emote })
  } catch (err) { toast(err.message) }
}

async function netSettings(patch) {
  const n = S.net
  if (!n) return
  try {
    await postJson('/api/rooms/' + encodeURIComponent(n.code) + '/settings', { seat: n.seat, token: n.token, ...patch })
  } catch (err) { toast(err.message) }
}

async function netStart() {
  const n = S.net
  if (!n) return
  try {
    await postJson('/api/rooms/' + encodeURIComponent(n.code) + '/start', { seat: n.seat, token: n.token })
  } catch (err) { toast(err.message) }
}

async function netAgain() {
  const n = S.net
  if (!n) return
  try {
    await postJson('/api/rooms/' + encodeURIComponent(n.code) + '/again', { seat: n.seat, token: n.token })
  } catch (err) { toast(err.message) }
}

function copyLink() {
  const n = S.net
  if (!n) return
  const url = location.origin + '/?room=' + n.code
  const done = () => toast('Link disalin.')
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => toast('Gagal menyalin. Kodenya: ' + n.code))
  else toast('Kodenya: ' + n.code)
}

function leaveRoom() {
  if (S.net?.es) S.net.es.close()
  S.net = null
  S.game = null
  S.screen = 'home'
  try { sessionStorage.removeItem('tt.room') } catch { /* privat */ }
  try { history.replaceState(null, '', '/') } catch { /* abaikan */ }
  render()
}

document.addEventListener('change', (e) => {
  const el = e.target
  if (el.dataset?.netAct === 'months') return netSettings({ maxMonths: Number(el.value) })
  if (el.dataset?.netAct === 'brutal') return netSettings({ brutal: el.checked })
})

// ---------- boot ----------

try {
  const room = new URLSearchParams(location.search).get('room')
  if (room) { S.screen = 'online'; S.joinCode = room.toUpperCase() }
  const saved = JSON.parse(sessionStorage.getItem('tt.room') || 'null')
  if (saved && saved.code && (!room || saved.code === room.toUpperCase())) {
    startNet(saved.code, saved.seat, saved.token, saved.name)
  }
} catch { /* abaikan */ }

render()

// dipakai renderResult/renderGame
window.__tt = { S, rp, score, monthOf }


// ---------- Solo vs AI (M4) ----------
// Bot memakai chooseAction() dari engine. Satu intent dijalankan tiap ±0,7 detik
// supaya pion terlihat bergerak. p0 = manusia, p1..p4 = bot.

let botTimer = null
let botStalls = 0

function stopBots() {
  if (botTimer) { clearTimeout(botTimer); botTimer = null }
}

function scheduleBots(delay = 750) {
  stopBots()
  if (S.net || !S.bots || !S.game) return
  if (S.game.phase === 'GAME_END') return
  const cur = S.game.players[S.game.current]
  if (!cur || cur.id === 'p0') return
  botTimer = setTimeout(botStep, delay)
}

function botStep() {
  botTimer = null
  // Jangan bergerak selama pemain sedang membaca modal (kartu, dompet, toko).
  if (modal && !modal.hidden) { botTimer = setTimeout(botStep, 500); return }
  const g = S.game
  if (!g || !S.bots || S.net || g.phase === 'GAME_END') return
  const cur = g.players[g.current]
  if (!cur || cur.id === 'p0') return
  const level = S.bots[cur.id] || 'normal'
  const intent = chooseAction(g, level)
  let r = applyIntent(g, cur.id, intent)
  if (!r.ok) {
    r = applyIntent(g, cur.id, { type: 'end_turn' })
    if (!r.ok) {
      botStalls += 1
      console.warn('bot berhenti:', cur.name, intent, r.error)
      if (botStalls === 1) toast('Bot berhenti: ' + r.error)
      return
    }
  }
  botStalls = 0
  const logFrom = g.log.length
  S.game = r.state
  if (S.game.phase === 'GAME_END') { S.screen = 'result'; save(); render(); return }
  save()
  render()
  // Bot kena kebijakan pemerintah → kabari pemain sekali lewat toast.
  const pol = S.game.log.slice(logFrom).find((e) => e.text.startsWith('Kebijakan: '))
  if (pol) {
    const title = pol.text.slice('Kebijakan: '.length).split(' — ')[0]
    toast('🏛️ Kebijakan: ' + title)
  }
  scheduleBots()
}

function renderSolo() {
  const so = S.solo
  const LEVELS = [
    ['pemula', 'Pemula — pilihan pertama, tanpa belanja aset'],
    ['normal', 'Normal — pilih paling untung, irit kalau uang tipis'],
    ['sultan', 'Sultan — saat hati ≤ 3 selalu utamakan hati']
  ]
  const optLevels = LEVELS.map(([id, d]) => `<option value="${id}" ${so.level === id ? 'selected' : ''}>${d}</option>`).join('')
  const optBots = [1, 2, 3, 4].map((n) => `<option value="${n}" ${so.bots === n ? 'selected' : ''}>${n} bot</option>`).join('')
  const optMonths = MONTH_OPTS
    .map(([v, l]) => `<option value="${v}" ${so.months === Number(v) ? 'selected' : ''}>${l}</option>`).join('')
  let savedName = so.name
  try { savedName = savedName || localStorage.getItem('tt.name') || '' } catch { /* privat */ }

  app.innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <h1 class="screen-title">Solo vs AI</h1>
      <button class="btn btn-ghost" data-act="home">Batal</button>
    </div>
    <div class="stack-lg">
      <div class="card stack">
        <div class="field">
          <label for="sname">Nama kamu</label>
          <input id="sname" maxlength="16" value="${esc(savedName)}" placeholder="Nama">
        </div>
        <div class="field">
          <label for="sbots">Jumlah bot</label>
          <select id="sbots">${optBots}</select>
        </div>
        <div class="field">
          <label for="slevel">Tingkat bot</label>
          <select id="slevel">${optLevels}</select>
        </div>
        <div class="field">
          <label for="smon">Lama permainan</label>
          <select id="smon">${optMonths}</select>
        </div>
        <label class="row" style="gap:8px;align-items:flex-start">
          <input id="sbrutal" type="checkbox" ${so.brutal ? 'checked' : ''} style="width:auto;min-height:auto;margin-top:4px">
          <span><b>Mode Brutal</b><br><small>Biaya hidup naik Rp200.000 setiap gajian (inflasi).</small></span>
        </label>
      </div>
      <button class="btn btn-primary btn-block" data-act="solo-start">Mulai lawan bot</button>
      <small style="text-align:center">Bot main sendiri saat gilirannya. Profesi diundi sistem untuk kamu dan tiap bot — gaji, hati awal, dan risiko ikut profesi masing-masing.</small>
    </div>`
}

const BOT_NAMES = ['Bot Ani', 'Bot Budi', 'Bot Cici', 'Bot Dodi']
// Pilihan awal bot di Solo vs AI: biar tidak semua seragam seperti pemain.
const BOT_STARTUP = [
  { tempat_tinggal: 'st_kost', transportasi: 'tr_ojol', makan: 'mk_warteg' },
  { tempat_tinggal: 'st_kontrakan', transportasi: 'tr_motor_bekas', makan: 'mk_warteg' },
  { tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' },
  { tempat_tinggal: 'st_kost', transportasi: 'tr_motor_bekas', makan: 'mk_warteg' }
]
// Profesi bot di Solo: sekarang diundi sistem lewat rollJob().

/** Profesi diundi sistem — pemain tidak memilih profesi (keputusan pemilik 29 Des 2026). */
function rollJob() {
  const ids = JOBS.map((j) => j.id)
  return ids[Math.floor(Math.random() * ids.length)] || 'karyawan'
}

function startSolo() {
  const name = (document.getElementById('sname')?.value || '').trim() || 'Kamu'
  const n = Math.min(4, Math.max(1, Number(document.getElementById('sbots')?.value || 2)))
  const level = document.getElementById('slevel')?.value || 'normal'
  const months = Number(document.getElementById('smon')?.value || 3)
  const brutal = !!document.getElementById('sbrutal')?.checked
  S.solo = { name, bots: n, level, months, brutal }
  try { localStorage.setItem('tt.name', name) } catch { /* privat */ }

  // Profesi diundi sistem (29 Des 2026): pemain dan bot tidak memilih profesi.
  const players = [{ id: 'p0', name, jobId: rollJob() }, ...BOT_NAMES.slice(0, n).map((bn, i) => ({ id: 'p' + (i + 1), name: bn, jobId: rollJob(), startup: BOT_STARTUP[(i + 1) % BOT_STARTUP.length] }))]
  // Bot dengan profesi ojol tidak boleh dapat sepeda.
  for (const p of players.slice(1)) {
    if (p.jobId === 'ojol' && p.startup.transportasi === 'tr_sepeda') p.startup = { ...p.startup, transportasi: 'tr_motor_bekas' }
  }
  const bots = {}
  for (const b of players.slice(1)) bots[b.id] = level

  stopBots()
  S.bots = bots
  S.players = players
  S.seed = Math.floor(Math.random() * 2 ** 31)
  S.maxMonths = months
  S.brutal = brutal
  S.startupDraft = { queue: ['p0'], index: 0, picks: {} }
  S.screen = 'startup'
  render()
}
