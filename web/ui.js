// Tanggal Tua — lapisan UI/UX (M5).
// Dipisah dari app.js supaya logika permainan tetap tipis: onboarding 30 detik,
// strip ekonomi gajian, kartu terbaca dalam 1 detik, ikon papan, suara ringan,
// dan kartu bagikan 9:16 dari layar hasil.

import { deck } from './engine/cards.js'
import { monthlyBill, totalDebt, nextPolicy, policyImpact } from './engine/engine.js'
import { jobById } from './engine/jobs.js'
import { ASSET_BY_ID } from './engine/assets.js'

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

// ---------- ikon papan ----------

export const TILE_ICONS = {
  gajian: '💸',
  belanja: '🛍️',
  tagihan: '🧾',
  sosial: '🤝',
  kejadian: '🎲',
  bank: '🏦',
  warung: '🍜'
}

export const TILE_SHORT = {
  gajian: 'Gajian',
  belanja: 'Dilema',
  tagihan: 'Tagihan',
  sosial: 'Arisan',
  kejadian: 'Kejadian',
  bank: 'Bank',
  warung: 'Warung'
}

// Label petak yang aman di layar sempit: boleh turun baris, tapi di titik yang wajar.
const TILE_BREAK = {
  gajian: 'Ga<wbr>jian',
  belanja: 'Dile<wbr>ma',
  tagihan: 'Tagih<wbr>an',
  sosial: 'Ari<wbr>san',
  kejadian: 'Keja<wbr>dian',
  bank: 'Bank',
  warung: 'Wa<wbr>rung'
}

export function tileLabelHTML(kind) {
  return TILE_BREAK[kind] ?? esc(String(kind))
}

const CATS = {
  tagihan: { label: 'Tagihan', icon: '🧾' },
  musibah: { label: 'Musibah', icon: '😖' },
  rezeki: { label: 'Rezeki', icon: '🎉' },
  dilema: { label: 'Dilema', icon: '🤔' },
  arisan: { label: 'Arisan', icon: '🤝' },
  pinjol: { label: 'Pinjol', icon: '📱' },
  kebijakan: { label: 'Kebijakan', icon: '🏛️' }
}

export function legendHTML() {
  const items = [
    ['gajian', 'Gajian'],
    ['belanja', 'Dilema'],
    ['tagihan', 'Tagihan'],
    ['sosial', 'Arisan'],
    ['kejadian', 'Kejadian'],
    ['bank', 'Bank'],
    ['warung', 'Warung']
  ].map(([k, l]) => `<span class="lg"><i>${TILE_ICONS[k]}</i>${l}</span>`).join('')
  return `<div class="legend">${items}</div>`
}

// ---------- strip ekonomi tiap gajian ----------

// Kalimat ringkas efek satu kartu kebijakan untuk pemain ini.
export function policyText(card, p) {
  const imp = policyImpact(p, card)
  const bits = []
  if (imp.money < 0) bits.push('kena ' + rp(Math.abs(imp.money)))
  else if (imp.money > 0) bits.push('dapat ' + rp(imp.money))
  if (imp.heart !== 0) bits.push('hati ' + (imp.heart > 0 ? '+' : '−') + Math.abs(imp.heart))
  return bits.length ? bits.join(', ') : 'tidak kena'
}

export function ecoStrip(g, p) {
  const job = jobById(p.jobId)
  const month = Math.min(g.maxMonths, p.laps + 1)
  const bill = monthlyBill(month, g.brutal, p.livingCost)
  const debt = totalDebt(p)
  const bunga = p.loans.reduce((a, l) => a + Math.round((l.principal * l.rate) / 1000) * 1000, 0)
  const pokok = debt > 0 ? Math.min(200_000, debt) : 0
  const cicil = (p.installments || []).reduce((a, x) => a + Math.min(x.monthly, x.remaining), 0)
  const ops = job.operasional ?? 0
  // Kebijakan pemerintah bulan itu ikut dihitung: yang harus dibayar menambah
  // potongan, yang membawa uang (bansos) mengurangi potongan.
  const pol = nextPolicy(g, p)
  const polMoney = pol ? policyImpact(p, pol).money : 0
  const potong = bill.total + bunga + pokok + cicil + ops - polMoney
  const gajiTampil = job.variable ? Math.round((job.variable.min + job.variable.max) / 2) : job.gaji
  const sisa = gajiTampil - potong
  const minus = sisa < 0
  return `
    <div class="eco">
      <div class="cell plus"><b>+${rpShort(gajiTampil)}</b><span>${job.variable ? 'Gaji ±' : 'Gaji'}</span></div>
      <div class="cell minus"><b>−${rpShort(potong)}</b><span>Potongan</span></div>
      <div class="cell ${minus ? 'minus' : 'plus'}"><b>${rpShort(sisa)}</b><span>${job.variable ? 'Sisa ±' : 'Sisa/gajian'}</span></div>
      <div class="note">
        Biaya hidup ${rpShort(bill.total)}${bill.inflation ? ' (inflasi ' + rpShort(bill.inflation) + ')' : ''}
        ${ops ? ' · bensin & servis ' + rpShort(ops) : ''}
        ${bunga ? ' · bunga pinjol ' + rpShort(bunga) : ''}
        ${cicil ? ' · cicilan ' + rpShort(cicil) : ''}
        ${pol ? ' · kebijakan ' + (polMoney < 0 ? '−' + rpShort(-polMoney) : polMoney > 0 ? '+' + rpShort(polMoney) : 'tidak kena') : ''}
        ${job.variable ? ' · penghasilan tidak tetap (' + rpShort(job.variable.min) + '–' + rpShort(job.variable.max) + ')' : ''}
        ${minus ? ' · <b style="color:#b3341a">defisit: uang terkuras tiap gajian</b>' : ''}
      </div>
      ${pol ? `<div class="polnote"><b>🏛️ Kebijakan bulan ini</b> ${esc(pol.title)} · ${esc(policyText(pol, p))} <small>${(pol.effects || []).some((e) => e.needsAsset) ? '(hanya pemilik kendaraan)' : '(berlaku untuk semua pemain)'}</small></div>` : ''}
    </div>`
}

// ---------- kartu: terbaca dalam 1 detik ----------

export function findCard(title) {
  for (const name of ['tagihan', 'musibah', 'rezeki', 'arisan', 'dilema', 'kebijakan']) {
    const c = deck(name).find((x) => x.title === title)
    if (c) return c
  }
  return null
}

function amountLine(card) {
  const money = (card.effects || []).filter((e) => e.kind === 'money').reduce((a, e) => a + e.value, 0)
  const heart = (card.effects || []).filter((e) => e.kind === 'heart').reduce((a, e) => a + e.value, 0)
  const parts = []
  if (money) parts.push(`<b class="amt ${money < 0 ? 'minus' : 'plus'}">${money < 0 ? '−' : '+'}${rp(Math.abs(money))}</b>`)
  if (heart) parts.push(`<span class="hf ${heart < 0 ? 'minus' : 'plus'}">${heart > 0 ? '+' : ''}${heart} ♥</span>`)
  if (!parts.length) return ''
  return `<div class="amtline">${parts.join(' ')}</div>`
}

export function cardHead(card) {
  const cat = CATS[card.type] || CATS.dilema
  return `
    <div class="cardhead">
      <div class="big cat-${card.type}">${cat.icon}</div>
      <div style="min-width:0">
        <span class="cat cat-${card.type}">${cat.label}</span>
        <h2>${esc(card.title)}</h2>
      </div>
    </div>
    ${card.text ? `<p><small>${esc(card.text)}</small></p>` : ''}
    ${card.options ? '' : amountLine(card)}`
}

// ---------- slip gajian: persamaan, bukan paragraf ----------

export function payEquation(d) {
  const all = d.lines.join(' ')
  const num = (re, src = all) => {
    const m = src.match(re)
    return m ? Number(String(m[1]).replace(/[^\d]/g, '')) : 0
  }
  const gaji = num(/gajian Rp([\d.]+)/)
  const gaya = num(/Biaya hidup Rp([\d.]+)/)
  const bunga = num(/Bunga pinjol Rp([\d.]+)/)
  const ops = num(/Bensin & servis motor Rp([\d.]+)/)
  let cicil = 0
  for (const l of d.lines) {
    const m = l.match(/^Cicilan .*Rp([\d.]+) dibayar/)
    if (m) cicil += Number(m[1].replace(/[^\d]/g, ''))
  }
  // Kebijakan pemerintah bulan itu: "Kebijakan: <judul> — <nama> kena Rp150.000, hati −1."
  const polLine = d.policy ?? d.lines.find((l) => l.startsWith('Kebijakan: ')) ?? ''
  let polTitle = ''
  let polMoney = 0
  let polHeart = 0
  const pk = polLine.match(/^Kebijakan: (.+?) — .+? tidak kena\.$/)
  if (pk) polTitle = pk[1]
  const pm = polLine.match(/^Kebijakan: (.+?) — .+? (kena|dapat) Rp([\d.]+)(?:, hati ([+−-])(\d))?/)
  if (pm) {
    polTitle = pm[1]
    polMoney = (pm[2] === 'kena' ? -1 : 1) * Number(pm[3].replace(/[^\d]/g, ''))
    if (pm[4]) polHeart = pm[4] === '+' ? Number(pm[5]) : -Number(pm[5])
  }
  const potong = gaya + bunga + cicil + ops
  const sisa = gaji - potong + polMoney
  const row = (label, value, cls) => `
    <div class="eqrow ${cls}"><span>${label}</span><b>${value}</b></div>`
  return `
    <div class="eq">
      ${row('Gaji masuk', '+' + rp(gaji), 'plus')}
      ${row('Biaya hidup', '−' + rp(gaya), 'minus')}
      ${ops ? row('Bensin & servis motor', '−' + rp(ops), 'minus') : ''}
      ${bunga ? row('Bunga pinjol', '−' + rp(bunga), 'minus') : ''}
      ${cicil ? row('Cicilan barang', '−' + rp(cicil), 'minus') : ''}
      ${polTitle ? `<div class="eqrow pol"><span>🏛️ ${esc(polTitle)}</span><b>${polMoney === 0 && polHeart === 0 ? 'tidak kena' : (polMoney < 0 ? '−' : polMoney > 0 ? '+' : '') + (polMoney ? rp(Math.abs(polMoney)) : '') + (polHeart ? (polMoney ? ' · ' : '') + (polHeart > 0 ? '+' : '−') + Math.abs(polHeart) + ' ♥' : '')}</b></div>` : ''}
      <div class="eqrow total ${sisa < 0 ? 'minus' : 'plus'}"><span>Sisa bulan ini</span><b>${sisa < 0 ? '−' : '+'}${rp(Math.abs(sisa))}</b></div>
      <div class="eqnote">💡 Biaya hidup tergantung pilihan awalmu (tempat tinggal, transportasi, makan). Pilihan murah = sisa lebih banyak, tapi hati bisa turun.</div>
      ${polTitle ? '<div class="eqnote">🏛️ Kebijakan pemerintah — berlaku untuk semua pemain.</div>' : ''}
    </div>`
}

// ---------- onboarding 30 detik ----------

export function onboardHTML() {
  return `
    <span class="kind">Cara main · 30 detik</span>
    <h2>Uangmu tidak akan cukup. Itu intinya.</h2>
    <div class="ob">
      <div class="obstep"><span class="obno">1</span><div><b>Satu bulan = satu putaran papan.</b><br><small>Lempar 2 dadu. Petak 25 adalah gajian: gaji masuk, potongan keluar, bulan bertambah. Tiap gajian ada <b>kebijakan pemerintah</b> yang kena semua pemain.</small></div></div>
      <div class="obstep"><span class="obno">2</span><div><b>Profesi diundi, lalu pilih hidupmu.</b><br><small>Semua mulai sebagai perantau dengan modal Rp2 jt. Profesi kamu diundi sistem — tiap profesi beda penghasilan, hati awal, dan risiko. Lalu pilih tempat tinggal, transportasi, dan makan.</small></div></div>
      <div class="obstep"><span class="obno">3</span><div><b>Menang bukan yang paling kaya.</b><br><small>Skor = uang + aset − sisa cicilan − hutang + hati×Rp200.000 − denda gagal bayar berjenjang (300rb → 500rb → 700rb, maksimal Rp5 jt). Hati habis = restrukturisasi, bukan tamat.</small></div></div>
    </div>
    <button class="btn btn-primary btn-block" data-act="onboard-done" style="margin-top:14px">Mengerti, mulai</button>
    <button class="btn btn-ghost btn-block" data-act="onboard-rules" style="margin-top:8px">Baca aturan lengkap</button>`
}

const OB_KEY = 'tt.onboarded.v1'
export function isOnboarded() {
  try { return !!localStorage.getItem(OB_KEY) } catch { return true }
}
export function markOnboarded() {
  try { localStorage.setItem(OB_KEY, '1') } catch { /* privat */ }
}

// ---------- suara ringan (WebAudio, tanpa berkas) ----------

let soundFlag = null
let actx = null

export function soundOn() {
  if (soundFlag === null) {
    try { soundFlag = localStorage.getItem('tt.sound') !== '0' } catch { soundFlag = true }
  }
  return soundFlag
}
export function toggleSound() {
  soundFlag = !soundOn()
  try { localStorage.setItem('tt.sound', soundFlag ? '1' : '0') } catch { /* privat */ }
  if (soundFlag) sfx('tap')
  return soundFlag
}
function ctx() {
  if (!soundOn()) return null
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)()
    if (actx.state === 'suspended') actx.resume()
    return actx
  } catch { return null }
}
function tone(freq, dur, type = 'sine', gain = 0.05, when = 0) {
  const c = ctx()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  const t = c.currentTime + when
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.03)
}
export function sfx(name) {
  if (!soundOn()) return
  if (name === 'tap') tone(520, 0.08, 'triangle', 0.04)
  else if (name === 'dice') { tone(180, 0.06, 'square', 0.035); tone(240, 0.06, 'square', 0.03, 0.08); tone(150, 0.08, 'square', 0.03, 0.16) }
  else if (name === 'coin') { tone(988, 0.1, 'triangle', 0.05); tone(1319, 0.16, 'triangle', 0.045, 0.09) }
  else if (name === 'bad') { tone(392, 0.14, 'sawtooth', 0.04); tone(294, 0.22, 'sawtooth', 0.04, 0.12) }
  else if (name === 'good') { tone(523, 0.1, 'triangle', 0.045); tone(659, 0.1, 'triangle', 0.045, 0.09); tone(784, 0.18, 'triangle', 0.045, 0.18) }
  else if (name === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, i * 0.11)) }
}

export function sfxFor(kind) {
  if (kind === 'rezeki') return sfx('good')
  if (kind === 'musibah' || kind === 'tagihan') return sfx('bad')
  return sfx('tap')
}

// ---------- kartu bagikan 9:16 ----------

export function shareCanvas({ rows, chips, months, brutal, stats, facts }) {
  const W = 1080
  const H = 1920
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const x = cv.getContext('2d')
  if (!x) return false

  const font = (size, weight = 700) => `${weight} ${size}px ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif`

  // latar
  x.fillStyle = '#fff8ec'
  x.fillRect(0, 0, W, H)
  const grd = x.createRadialGradient(W * 0.2, H * 0.12, 40, W * 0.2, H * 0.12, W * 0.9)
  grd.addColorStop(0, 'rgba(255,201,60,.45)')
  grd.addColorStop(1, 'rgba(255,201,60,0)')
  x.fillStyle = grd
  x.fillRect(0, 0, W, H)
  // angka 25 besar di belakang
  x.save()
  x.globalAlpha = 0.16
  x.fillStyle = '#f0b41f'
  x.font = font(620, 800)
  x.textAlign = 'right'
  x.fillText('25', W + 30, H - 60)
  x.restore()

  const pad = 88
  x.textAlign = 'left'
  // judul
  x.fillStyle = '#1f2430'
  x.font = font(58, 800)
  x.fillText('TANGGAL TUA', pad, 150)
  x.fillStyle = '#5b6478'
  x.font = font(34, 500)
  x.fillText(`Slip akhir — ${months} bulan${brutal ? ' · Brutal' : ''}`, pad, 210)

  // juara
  const win = rows[0]
  x.fillStyle = '#fff'
  x.beginPath()
  x.roundRect(pad, 270, W - pad * 2, 330, 34)
  x.fill()
  x.strokeStyle = '#ffc93c'
  x.lineWidth = 6
  x.stroke()
  x.fillStyle = '#8a6a00'
  x.font = font(30, 800)
  x.fillText('SULTAN TANGGAL TUA', pad + 40, 340)
  x.fillStyle = '#1f2430'
  x.font = font(76, 800)
  x.fillText(clip(x, win.name, W - pad * 2 - 80, font(76, 800)), pad + 40, 430)
  x.fillStyle = '#3f9b52'
  x.font = font(56, 800)
  x.fillText(rp(win.score), pad + 40, 510)
  x.fillStyle = '#5b6478'
  x.font = font(30, 500)
  x.fillText(`${jobById(win.job).name} · hati ${win.heart}${win.debt ? ' · hutang ' + rpShort(win.debt) : ''}`, pad + 40, 566)

  // peringkat + pita ringkasan + gelar, ditata supaya kartu penuh tanpa lubang kosong
  const footTop = H - 250
  const rowH = rows.length <= 3 ? 96 : 84
  const bandH = stats && stats.length ? 132 : 0
  const ranksTop = 700
  const ranksH = 34 + rows.slice(0, 5).length * rowH
  const gelarH = 34 + chips.length * 70
  // Baris fakta (gajian vs biaya hidup) hanya kalau kartu masih longgar: ≤3 pemain.
  // Untuk 4–5 pemain ruangnya sudah penuh, jadi dilewati daripada menumpuk.
  const baseUsed = ranksH + bandH + gelarH
  const roomBase = footTop - ranksTop - baseUsed
  const factsRoom = facts && facts.length && rows.length <= 3 ? 34 + facts.length * 46 : 0
  const showFacts = factsRoom > 0 && (roomBase - factsRoom) / 3 >= 40
  const factsH = showFacts ? factsRoom : 0
  const used = baseUsed + factsH
  const gap = Math.max(40, Math.min(190, Math.round((footTop - ranksTop - used) / (showFacts ? 3 : 2))))
  let y = ranksTop

  x.fillStyle = '#5b6478'
  x.font = font(28, 800)
  x.fillText('PERINGKAT', pad, y)
  rows.slice(0, 5).forEach((r, i) => {
    y += rowH
    x.fillStyle = i === 0 ? '#fff3c9' : '#fff'
    x.beginPath()
    x.roundRect(pad, y - rowH + 12, W - pad * 2, rowH - 16, 18)
    x.fill()
    x.fillStyle = i === 0 ? '#8a6a00' : '#1f2430'
    x.font = font(38, 800)
    x.fillText(String(i + 1), pad + 26, y - 8)
    x.fillStyle = '#1f2430'
    x.font = font(38, 700)
    x.fillText(clip(x, r.name, 520, font(38, 700)), pad + 80, y - 8)
    x.textAlign = 'right'
    x.fillStyle = r.score < 0 ? '#e4572e' : '#3f9b52'
    x.fillText(rp(r.score), W - pad - 26, y - 8)
    x.textAlign = 'left'
  })

  // pita ringkasan: angka nyata dari permainan, bukan hiasan
  if (bandH) {
    y += gap
    const cellW = (W - pad * 2 - 20) / stats.length
    stats.slice(0, 3).forEach((s, i) => {
      const cx = pad + i * (cellW + 10)
      x.fillStyle = 'rgba(31, 36, 48, .06)'
      x.beginPath()
      x.roundRect(cx, y, cellW, bandH - 12, 20)
      x.fill()
      x.textAlign = 'center'
      x.fillStyle = '#1f2430'
      x.font = font(44, 800)
      x.fillText(clip(x, String(s.value), cellW - 30, font(44, 800)), cx + cellW / 2, y + 58)
      x.fillStyle = '#5b6478'
      x.font = font(24, 700)
      x.fillText(clip(x, String(s.label), cellW - 24, font(24, 700)), cx + cellW / 2, y + 94)
      x.textAlign = 'left'
    })
    y += bandH - 12
  }

  // baris fakta: gajian vs biaya hidup — angka nyata dari engine, bukan hiasan
  if (showFacts) {
    y += gap
    x.fillStyle = '#5b6478'
    x.font = font(28, 800)
    x.fillText('GAJIAN VS BIAYA HIDUP', pad, y)
    facts.forEach((f) => {
      y += 44
      x.fillStyle = '#1f2430'
      x.font = font(32, 700)
      x.fillText(clip(x, `${f.name} — ${f.job}`, 430, font(32, 700)), pad, y - 8)
      x.textAlign = 'right'
      x.fillStyle = '#5b6478'
      x.font = font(30, 600)
      x.fillText(clip(x, `${f.gajiText} / ${f.livingText}`, W - pad * 2 - 450, font(30, 600)), W - pad, y - 8)
      x.textAlign = 'left'
    })
  }

  // gelar
  y += gap
  x.fillStyle = '#5b6478'
  x.font = font(28, 800)
  x.fillText('GELAR', pad, y)
  chips.forEach((c) => {
    y += 70
    x.fillStyle = '#fff6d9'
    x.beginPath()
    x.roundRect(pad, y - 50, W - pad * 2, 60, 14)
    x.fill()
    x.fillStyle = '#4a3600'
    x.font = font(31, 800)
    x.fillText(clip(x, `${c.title} — ${c.who}`, W - pad * 2 - 40, font(31, 800)), pad + 20, y - 9)
  })

  // kaki
  x.fillStyle = '#1f2430'
  x.font = font(34, 800)
  x.fillText('Gajian 25. Foya-foya seminggu. Tanggal 1 panik.', pad, H - 150)
  x.fillStyle = '#5b6478'
  x.font = font(30, 500)
  x.fillText('Main gratis di browser, 2–5 pemain atau lawan bot.', pad, H - 100)
  // alamat situs — tanpa ini kartu yang dibagikan tidak mendatangkan pemain.
  // #6b5200 di atas #fff8ec = 7,3:1 (dulu #8a6a00 cuma 4,8:1 dan turun ke 4,0 di area angka "25")
  x.fillStyle = '#6b5200'
  x.font = font(40, 800)
  x.fillText('tanggal-tua.onrender.com', pad, H - 52)

  return cv
}

export function shareCard(data) {
  const cv = shareCanvas(data)
  if (!cv) return false
  const name = 'tanggal-tua-hasil.png'
  const text = data && data.text ? data.text : 'Tanggal Tua — hasil permainan'
  const toFile = (blob) => {
    try { return new File([blob], name, { type: 'image/png' }) } catch (e) { return null }
  }
  const download = (blob) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
  // HP: lembar bagikan (WhatsApp / IG / simpan ke Galeri), bukan unduh ke folder.
  // Hanya di perangkat sentuh — Chrome desktop juga melaporkan canShare=true.
  const mobile = (typeof navigator !== 'undefined')
    && ((navigator.userAgentData && navigator.userAgentData.mobile) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''))
  const canShare = mobile && typeof navigator.canShare === 'function' && typeof navigator.share === 'function'
  const done = (blob) => {
    if (!blob) return false
    const file = toFile(blob)
    if (canShare && file && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Tanggal Tua', text }).catch((e) => {
        if (e && e.name === 'AbortError') return   // pemain menekan Batal — jangan unduh
        download(blob)
      })
      return true
    }
    download(blob)
    return true
  }
  if (cv.toBlob) cv.toBlob(done, 'image/png')
  return true
}

/** Apakah tombol hasil akan membuka lembar bagikan (HP) atau mengunduh berkas (desktop)? */
export function canShareFiles() {
  const mobile = (typeof navigator !== 'undefined')
    && ((navigator.userAgentData && navigator.userAgentData.mobile) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || ''))
  return !!(mobile && typeof navigator.canShare === 'function' && typeof navigator.share === 'function')
}

function clip(ctx2, text, max, fontCss) {
  ctx2.font = fontCss
  let s = String(text)
  if (ctx2.measureText(s).width <= max) return s
  while (s.length > 3 && ctx2.measureText(s + '…').width > max) s = s.slice(0, -1)
  return s + '…'
}
