// Engine Tanggal Tua — reducer deterministik.
// Semua perubahan state lewat applyIntent(); tidak ada RNG di luar state.
//
// Prinsip ekonomi (pemilik, 23 Des 2026): semua pemain mulai dengan modal dan
// gaji yang sama (seperti Monopoli); tidak ada tagihan/cicilan bawaan di awal.
// Pengeluaran rutin lahir dari PILIHAN pemain: kredit aset (assets.ts) dan
// pinjol — ditambah biaya hidup tetap dan kartu tagihan di papan.

import { makeRng, nextInt, shuffle } from './rng.ts'
import type {
  AssetId,
  Card,
  Effect,
  GameState,
  Intent,
  PlayerState,
  Result,
  StartupCategory
} from './types.ts'
import { PINJOL_RATES, deck, STARTUP_CHOICES, LIVING_BASE } from './cards.ts'
import { JOBS, jobById, GAJI_STANDAR } from './jobs.ts'
import { BOARD_SIZE, tileAt, tileDate } from './board.ts'
import { ASSET_BY_ID, ASSET_PRICES, ASSETS, assetName, creditPlan } from './assets.ts'

/** Batas saldo yang dulu memotong hati. Dihapus 26 Des 2026: dengan biaya
 * hidup tetap Rp6,4 jt semua pemain mendarat di angka yang sama, jadi aturan
 * ini cuma menghukum semua orang tanpa memberi pilihan. */
export const MIN_PRINCIPAL_PAY = 200_000
/** Setoran arisan: dulu Rp100rb (receh untuk gaji Rp6,5 jt), kini Rp300rb. */
export const ARISAN_SETOR = 300_000
/** Pool cair setelah 3 setoran. */
export const ARISAN_TARGET = 900_000
/** Denda sekali gagal menutup cicilan, ditagih di gajian berikutnya.
 * 30 Des 2026: naik 150rb → 300rb (dulu hampir tidak pernah jalan). */
export const LATE_FEE = 300_000
export const HEART_MAX = 10
export const MAX_LOANS = 2
export const BRUTAL_STEP = 200_000
/** Biaya hidup bawaan (paket kost + ojol + warteg) pada gaji acuan Rp6,5 jt.
 * 30 Des 2026: fondasi diturunkan (LIVING_BASE 4,25 → 3,2 jt) supaya paket
 * bawaan tidak lagi 98% gaji — sisanya ±Rp1,15 jt tiap gajian. */
export const LIVING_COST = 5_350_000
/** Bobot hati di skor akhir: Rp200 rb per poin (tuning sim 26 Des 2026). */
export const HEART_VALUE = 200_000
/** Denda gagal bayar berjenjang (30 Des 2026): ke-1 Rp300rb, ke-2 Rp500rb,
 * ke-3 dst Rp700rb; total denda selama permainan dibatasi Rp5 jt. */
export const FAIL_PENALTY = 300_000
export const FAIL_PENALTY_STEPS = [300_000, 500_000, 700_000]
export const FAIL_PENALTY_CAP = 5_000_000
/** Total denda skor untuk n kali gagal bayar (kumulatif, berjenjang, dibatasi). */
export function failPenalty(fails: number): number {
  let total = 0
  for (let i = 1; i <= fails; i++) total += FAIL_PENALTY_STEPS[Math.min(i, 3) - 1]
  return Math.min(FAIL_PENALTY_CAP, total)
}
/** Kartu risiko profesi diundi mulai gajian ke-2, lalu tiap 3 gajian. */
export const PROFESSION_RISK_EVERY = 3
/** Bunga pinjol setelah restrukturisasi (hati habis). */
export const RESTRUCTURE_RATE = 0.05

export { ASSET_PRICES, ASSET_BY_ID, ASSETS } from './assets.ts'
export { STARTUP_CHOICES, LIVING_BASE } from './cards.ts'

/** Pilihan awal bawaan kalau pemain tidak memilih: kost + ojol + warteg. */
export const DEFAULT_STARTUP: Record<StartupCategory, string> = {
  tempat_tinggal: 'st_kost',
  transportasi: 'tr_ojol',
  makan: 'mk_warteg'
}

/** Opsi pilihan awal berdasarkan id. */
export function startupOption(id: string) {
  for (const list of Object.values(STARTUP_CHOICES)) {
    const opt = list.find((c) => c.id === id)
    if (opt) return opt
  }
  return null
}

/** Pekerjaan dasar untuk aturan transportasi: guru_pns/guru_pppk/… → 'guru'. */
export function baseJobId(id: string): string {
  return id.startsWith('guru_') ? 'guru' : id
}

/** Opsi pilihan awal yang boleh dipilih untuk pekerjaan ini. */
export function allowedOptions(cat: StartupCategory, jobId: string) {
  const base = baseJobId(jobId)
  return (STARTUP_CHOICES[cat] ?? []).filter((o) => !o.onlyJobs || o.onlyJobs.includes(base))
}

/**
 * Biaya hidup menyesuaikan penghasilan (28 Des 2026): tabel pilihan awal
 * dihitung untuk gaji Rp6,5 jt. Yang berpenghasilan lebih besar hidup lebih
 * mewah; yang lebih kecil hidup lebih sederhana — jadi semua profesi bisa main.
 */
export function scaleLiving(base: number, gaji: number): number {
  return Math.max(500_000, Math.round((base * gaji) / GAJI_STANDAR / 50_000) * 50_000)
}

export interface SetupOptions {
  players: {
    id: string
    name: string
    jobId?: string
    /** Status guru (guru_pns / guru_pppk / guru_honorer / guru_swasta) → jobId panggilan. */
    status?: string
    startup?: Partial<Record<StartupCategory, string>>
  }[]
  seed: number
  maxMonths?: number
  brutal?: boolean
}

function rngOf(s: GameState) {
  return { s: s.rng }
}

function log(s: GameState, playerId: string, text: string) {
  s.log.push({ turn: s.turn, playerId, text })
  s.lastEvent = text
}

function currentPlayer(s: GameState): PlayerState {
  return s.players[s.current]
}

export function setup(opts: SetupOptions): GameState {
  const r = makeRng(opts.seed)
  const ids = shuffle(r, opts.players.map((p) => p.id))
  const order = ids.map((id) => opts.players.find((p) => p.id === id)!)
  const players: PlayerState[] = order.map((p) => {
    // Status guru (guru_pns/guru_pppk/guru_honorer/guru_swasta) menggantikan jobId 'guru'.
    const wantJob = p.status ?? p.jobId
    const job = wantJob ? jobById(wantJob) : JOBS[nextInt(r, JOBS.length)]
    // Pilihan awal perantau: tempat tinggal, transportasi, makan & biaya hidup.
    const picks = { ...DEFAULT_STARTUP, ...(p.startup ?? {}) }
    let living = LIVING_BASE
    let modal = job.uangAwal
    // Tingkat kesulitan: hati awal mengikuti pekerjaan (29 Des 2026).
    let heart = job.heartAwal ?? 5
    let heartDelta = 0
    const chosen: string[] = []
    for (const cat of ['tempat_tinggal', 'transportasi', 'makan'] as StartupCategory[]) {
      const list = allowedOptions(cat, job.id)
      const opt = list.find((c) => c.id === picks[cat])
        ?? list.find((c) => c.id === DEFAULT_STARTUP[cat])
        ?? list[0]
      if (!opt) continue
      living += opt.monthly
      modal -= opt.money
      heart += opt.heart
      heartDelta += opt.heart
      chosen.push(opt.id)
    }
    // Biaya hidup diskalakan dengan penghasilan: tabel dihitung untuk gaji Rp6,5 jt.
    living = scaleLiving(living, job.gaji)
    const heartAfter = Math.max(1, Math.min(HEART_MAX, heart))
    return {
      id: p.id,
      name: p.name,
      jobId: job.id,
      money: Math.max(0, modal),
      heart: heartAfter,
      fails: 0,
      position: 0,
      laps: 0,
      assets: [],
      loans: [],
      installments: [],
      arisanPaid: 0,
      doublesUsed: 0,
      livingCost: Math.max(1_000_000, living),
      startupChoices: chosen,
      // Buku besar: bagian hati yang berasal dari pilihan hidup (setelah clamp).
      lifestyleHeart: heartAfter - (job.heartAwal ?? 5)
    }
  })
  // Satu kartu kebijakan pemerintah per gajian, diundi sekali di awal.
  const maxMonths = opts.maxMonths ?? 3
  const policies = shuffle(r, deck('kebijakan').map((c) => c.id)).slice(0, Math.min(maxMonths, deck('kebijakan').length))
  const s: GameState = {
    seed: opts.seed,
    rng: r.s,
    phase: 'AWAIT_ROLL',
    turn: 1,
    current: 0,
    players,
    dice: [],
    pendingCard: null,
    pool: 0,
    month: 1,
    maxMonths,
    brutal: opts.brutal ?? false,
    policies,
    log: [],
    lastEvent: 'Permainan dimulai.'
  }
  log(s, players[0].id, `${players[0].name} mulai lebih dulu.`)
  return s
}

function clone(s: GameState): GameState {
  return {
    ...s,
    players: s.players.map((p) => ({
      ...p,
      assets: [...p.assets],
      loans: p.loans.map((l) => ({ ...l })),
      installments: p.installments.map((i) => ({ ...i }))
    })),
    dice: [...s.dice],
    policies: [...(s.policies ?? [])],
    pendingCard: s.pendingCard
      ? { cardId: s.pendingCard.cardId, drawn: s.pendingCard.drawn }
      : null,
    log: [...s.log]
  }
}

export function totalDebt(p: PlayerState): number {
  return p.loans.reduce((a, l) => a + l.principal, 0)
}

export function assetValue(p: PlayerState): number {
  return p.assets.reduce((a, id) => a + (ASSET_PRICES[id] ?? 0), 0)
}

export function totalCredit(p: PlayerState): number {
  return (p.installments ?? []).reduce((a, i) => a + i.remaining, 0)
}

/**
 * Ekuitas aset: harga pasar dikurangi sisa cicilan barang itu sendiri.
 * Aset tunai = harga penuh; aset kredit = DP dikurangi bunga yang belum dibayar,
 * jadi bunga kredit benar-benar mengurangi skor.
 */
export function assetEquity(p: PlayerState): number {
  return p.assets.reduce((a, id) => {
    const inst = (p.installments ?? []).find((x) => x.asset === id)
    return a + (ASSET_PRICES[id] ?? 0) - (inst ? inst.remaining : 0)
  }, 0)
}

/** Kekayaan bersih: kas + ekuitas aset − hutang pinjol. */
export function netWorth(p: PlayerState): number {
  return p.money + assetEquity(p) - totalDebt(p)
}

// Skor akhir = kekayaan bersih + hati berbobot − denda gagal bayar berjenjang.
// Keputusan pemilik 26 Des 2026: peringkat dari kekayaan bersih, bukan kas mentah.
export function score(p: PlayerState): number {
  return netWorth(p) + p.heart * HEART_VALUE - failPenalty(p.fails)
}

export function monthOf(s: GameState, p: PlayerState = currentPlayer(s)): number {
  return p.laps + 1
}

// ---------- efek ----------

// Restrukturisasi (hati habis) — pengganti musibah berat 30 Des 2026.
// Hati kembali ke 2, semua pinjol digabung jadi SATU pinjaman berbunga 5%/bln,
// cicilan barang ditunda satu gajian (gracePaydays), denda telat dihapus.
// Tidak memanggil payMoney supaya tidak terjadi rekursi gagal bayar -> hati habis.
function restrukturisasi(s: GameState, p: PlayerState) {
  p.heart = 2
  p.lateFees = 0
  const total = p.loans.reduce((a, l) => a + l.principal, 0)
  if (total > 0) p.loans = [{ id: `restruktur_${s.turn}`, principal: total, rate: RESTRUCTURE_RATE }]
  if (p.installments.length > 0) p.gracePaydays = (p.gracePaydays ?? 0) + 1
  log(s, p.id, `${p.name} kehabisan hati — restrukturisasi: hati kembali ke 2${total > 0 ? `, pinjol digabung jadi satu Rp${total.toLocaleString('id-ID')} bunga 5%/bln` : ''}${p.installments.length > 0 ? ', cicilan ditunda 1 gajian' : ''}.`)
}

export function payMoney(s: GameState, p: PlayerState, amount: number): number {
  if (amount >= 0) {
    p.money += amount
    return 0
  }
  const need = -amount
  if (p.money >= need) {
    p.money -= need
    return 0
  }
  // Kekurangan: jual aset 50%, lalu gagal bayar (hati -2).
  // Yang dibayar hanya sebesar kekurangan; sisa hasil jual tetap jadi milik pemain.
  const owed = need - p.money
  p.money = 0
  let raised = 0
  // Jual yang termurah dulu supaya kerugian sesedikit mungkin.
  const order = [...p.assets].sort((x, y) => ASSET_PRICES[x] - ASSET_PRICES[y])
  for (const id of order) {
    if (raised >= owed) break
    const idx = p.assets.indexOf(id)
    if (idx >= 0) {
      const cash = Math.floor(ASSET_PRICES[id] / 2)
      p.assets.splice(idx, 1)
      const inst = p.installments.find((x) => x.asset === id)
      if (inst) {
        // Sama seperti jual manual: sisa kredit barang itu dipotong dari hasil
        // jual. Tanpa ini, kredit -> 1 cicilan -> biarkan tagihan menjualnya
        // berarti untung dari bunga yang belum dibayar.
        p.installments = p.installments.filter((x) => x !== inst)
        const net = cash - inst.remaining
        if (net > 0) {
          raised += net
          log(s, p.id, `${p.name} menjual ${assetName(id)} (Rp${cash.toLocaleString('id-ID')}) — Rp${inst.remaining.toLocaleString('id-ID')} dipakai melunasi sisa kredit.`)
        } else {
          log(s, p.id, `${p.name} menjual ${assetName(id)} (Rp${cash.toLocaleString('id-ID')}) — seluruhnya habis melunasi sisa kredit Rp${inst.remaining.toLocaleString('id-ID')}.`)
        }
        log(s, p.id, `Cicilan ${assetName(id)} dihentikan — barangnya sudah terjual.`)
      } else {
        raised += cash
        log(s, p.id, `${p.name} menjual ${assetName(id)} (Rp${cash.toLocaleString('id-ID')}) untuk menutup tagihan.`)
      }
    }
  }
  const used = Math.min(raised, owed)
  p.money = raised - used
  const short = owed - used
  if (short > 0) {
    p.money -= short // tercatat minus, tertutup di gajian berikutnya
    // Satu giliran = satu hitungan gagal bayar. Kekurangan beruntun (biaya hidup,
    // kebijakan, bunga, cicilan) di giliran yang sama tidak menghukum hati lagi.
    if (p.lastFailTurn === s.turn) {
      log(s, p.id, `${p.name} kurang Rp${short.toLocaleString('id-ID')} lagi — masih gagal bayar yang sama giliran ini.`)
      return short
    }
    p.lastFailTurn = s.turn
    p.fails += 1
    p.heart = Math.max(0, p.heart - 2)
    log(s, p.id, `${p.name} gagal bayar Rp${short.toLocaleString('id-ID')} (ke-${p.fails}). Hati -2.`)
    if (p.heart <= 0) restrukturisasi(s, p)
  }
  return short
}

function addHeart(s: GameState, p: PlayerState, delta: number) {
  p.heart = Math.min(HEART_MAX, p.heart + delta)
  if (p.heart <= 0) restrukturisasi(s, p)
}

function addDebt(s: GameState, p: PlayerState, principal: number, rate = 0.15) {
  if (p.loans.length >= MAX_LOANS) {
    log(s, p.id, `${p.name} tidak bisa ambil pinjol lagi (maksimal ${MAX_LOANS}).`)
    return
  }
  p.loans.push({ id: `loan_${s.turn}_${p.loans.length}`, principal, rate })
  p.money += principal
  log(s, p.id, `${p.name} mengambil pinjaman Rp${principal.toLocaleString('id-ID')} (bunga ${Math.round(rate * 100)}%/bulan).`)
}

// Ambil barang secara kredit: bayar DP sekarang, sisanya dicicil tiap gajian.
function takeCredit(s: GameState, p: PlayerState, assetId: AssetId): boolean {
  const def = ASSET_BY_ID[assetId]
  if (!def) return false
  if (p.assets.includes(assetId)) return false
  const plan = creditPlan(def)
  if (p.money < plan.dp) return false
  p.money -= plan.dp
  p.assets.push(assetId)
  p.installments.push({ asset: assetId, monthly: plan.monthly, monthsLeft: plan.tenor, remaining: plan.total })
  log(s, p.id, `${p.name} ambil ${def.name} kredit: DP Rp${plan.dp.toLocaleString('id-ID')}, cicilan Rp${plan.monthly.toLocaleString('id-ID')}/bulan × ${plan.tenor} bulan.`)
  return true
}

function applyEffect(s: GameState, p: PlayerState, e: Effect) {
  if (e.kind === 'money') payMoney(s, p, e.value)
  else if (e.kind === 'heart') addHeart(s, p, e.value)
  else if (e.kind === 'debt') addDebt(s, p, e.value)
  else if (e.kind === 'move') p.position = (p.position + e.value + BOARD_SIZE) % BOARD_SIZE
  else if (e.kind === 'asset' && e.asset && !p.assets.includes(e.asset)) {
    p.assets.push(e.asset)
    log(s, p.id, `${p.name} dapat ${assetName(e.asset)}.`)
  } else if (e.kind === 'credit' && e.asset) {
    takeCredit(s, p, e.asset)
  }
}

function applyEffects(s: GameState, p: PlayerState, effects: Effect[] = []) {
  for (const e of effects) applyEffect(s, p, e)
}

// ---------- kebijakan pemerintah ----------
// Satu kartu per gajian (lihat GameState.policies). Berlaku untuk SEMUA pemain
// sekaligus saat masing-masing gajian, bukan hanya yang mendarat di satu petak.

export function policyById(id: string): Card | null {
  return deck('kebijakan').find((c) => c.id === id) ?? null
}

/** Efek yang berlaku untuk pemain ini: tanpa syarat aset, atau asetnya dimiliki. */
export function applicableEffects(p: PlayerState, effects: Effect[] = []): Effect[] {
  return effects.filter((e) => !e.needsAsset || e.needsAsset.some((id) => p.assets.includes(id)))
}

/** Angka kebijakan untuk pemain ini: berapa uang dan hati yang kena. */
export function policyImpact(p: PlayerState, card: Card): { money: number; heart: number } {
  const eff = applicableEffects(p, card.effects ?? [])
  let money = 0
  let heart = 0
  for (const e of eff) {
    if (e.kind === 'money') money += e.value
    else if (e.kind === 'heart') heart += e.value
  }
  return { money, heart }
}

/** Kebijakan untuk gajian ke-{lap} (lap 1 = gajian pertama pemain). */
export function policyForLap(s: GameState, lap: number): Card | null {
  const id = s.policies?.[lap - 1]
  return id ? policyById(id) : null
}

/** Kebijakan yang akan kena pemain ini pada gajian berikutnya (null kalau sudah selesai). */
export function nextPolicy(s: GameState, p: PlayerState): Card | null {
  if (p.laps >= s.maxMonths) return null
  return policyForLap(s, p.laps + 1)
}

function applyPolicy(s: GameState, p: PlayerState, card: Card) {
  const eff = applicableEffects(p, card.effects ?? [])
  if (eff.length === 0) {
    log(s, p.id, `Kebijakan: ${card.title} — ${p.name} tidak kena.`)
    return
  }
  const imp = policyImpact(p, card)
  for (const e of eff) applyEffect(s, p, e)
  const bits: string[] = []
  if (imp.money < 0) bits.push(`kena Rp${Math.abs(imp.money).toLocaleString('id-ID')}`)
  else if (imp.money > 0) bits.push(`dapat Rp${imp.money.toLocaleString('id-ID')}`)
  if (imp.heart < 0) bits.push(`hati −${Math.abs(imp.heart)}`)
  else if (imp.heart > 0) bits.push(`hati +${imp.heart}`)
  log(s, p.id, `Kebijakan: ${card.title} — ${p.name} ${bits.join(', ')}.`)
}

// ---------- gajian ----------

// Potongan tiap gajian HANYA dari pilihan pemain:
// bunga + pokok pinjol dan cicilan barang kredit — ditambah biaya hidup tetap
// yang sama untuk semua orang.
export function monthlyBill(month: number, brutal: boolean, living: number = LIVING_COST) {
  const inflation = brutal ? (month - 1) * BRUTAL_STEP : 0
  return { living, inflation, total: living + inflation }
}

function payday(s: GameState): boolean {
  const p = currentPlayer(s)
  const job = jobById(p.jobId)
  // Gajian adalah penutup bulan yang baru saja selesai: lap 1 = bulan 1.
  const month = Math.max(1, p.laps)
  const bill = monthlyBill(month, s.brutal, p.livingCost ?? LIVING_COST)
  // Penghasilan TIDAK TETAP (ojol, pedagang): diundi tiap gajian, kelipatan 50rb.
  let income = job.gaji
  let variable = false
  if (job.variable) {
    const r = rngOf(s)
    const steps = Math.floor((job.variable.max - job.variable.min) / 50_000) + 1
    income = job.variable.min + nextInt(r, steps) * 50_000
    s.rng = r.s
    variable = true
  }
  p.money += income
  if (variable) {
    log(s, p.id, `${p.name} gajian Rp${income.toLocaleString('id-ID')} (bulan ${month}) — ${job.name}, penghasilan tidak tetap.`)
  } else {
    log(s, p.id, `${p.name} gajian Rp${income.toLocaleString('id-ID')} (bulan ${month}).`)
  }
  // Ojol: bensin & servis motor tiap gajian (biaya operasional profesi).
  if (job.operasional) {
    payMoney(s, p, -job.operasional)
    log(s, p.id, `Bensin & servis motor Rp${job.operasional.toLocaleString('id-ID')} dibayar.`)
  }

  payMoney(s, p, -bill.total)
  log(s, p.id, `Biaya hidup Rp${bill.total.toLocaleString('id-ID')} dibayar${bill.inflation ? ` (termasuk inflasi Rp${bill.inflation.toLocaleString('id-ID')})` : ''}.`)

  // Kebijakan pemerintah bulan ini: kena semua pemain, termasuk yang tidak lempar dadu.
  const pol = policyForLap(s, p.laps)
  if (pol) applyPolicy(s, p, pol)

  // Kartu risiko profesi: mulai gajian ke-2, lalu tiap 3 gajian (2, 5, 8, …).
  if (p.laps >= 2 && (p.laps - 2) % PROFESSION_RISK_EVERY === 0) {
    const base = baseJobId(p.jobId)
    const own = deck('musibah').filter((c) => c.onlyJobs && (c.onlyJobs.includes(base) || c.onlyJobs.includes(p.jobId)))
    if (own.length > 0) {
      const r = rngOf(s)
      const card = own[nextInt(r, own.length)]
      s.rng = r.s
      applyEffects(s, p, card.effects)
      log(s, p.id, `Risiko profesi: ${card.title}`)
    }
  }

  if (p.loans.length > 0) {
    let interest = 0
    for (const l of p.loans) interest += Math.round((l.principal * l.rate) / 1000) * 1000
    payMoney(s, p, -interest)
    log(s, p.id, `Bunga pinjol Rp${interest.toLocaleString('id-ID')} dibayar.`)
    let left = MIN_PRINCIPAL_PAY
    for (const l of p.loans) {
      if (left <= 0) break
      const take = Math.min(l.principal, left)
      l.principal -= take
      left -= take
    }
    p.loans = p.loans.filter((l) => l.principal > 0)
  }

  // Denda telat dari gajian sebelumnya ditagih lebih dulu.
  if ((p.lateFees ?? 0) > 0) {
    const fee = p.lateFees ?? 0
    p.lateFees = 0
    payMoney(s, p, -fee)
    log(s, p.id, `Denda telat cicilan Rp${fee.toLocaleString('id-ID')} dibayar.`)
  }

  // Restrukturisasi menunda cicilan barang satu gajian (gracePaydays).
  if ((p.gracePaydays ?? 0) > 0) {
    p.gracePaydays = (p.gracePaydays ?? 0) - 1
    log(s, p.id, `Restrukturisasi: cicilan barang ditunda gajian ini (sisa tunda ${p.gracePaydays}).`)
  } else {
  for (const inst of [...p.installments]) {
    if (!p.assets.includes(inst.asset)) {
      p.installments = p.installments.filter((x) => x !== inst)
      continue
    }
    const due = Math.min(inst.monthly, inst.remaining)
    // Denda telat dihitung SETELAH aset dijual paksa: kalau hasil jual menutup
    // cicilannya, tidak ada denda. Denda hanya untuk kekurangan yang nyata.
    const short = payMoney(s, p, -due)
    if (short > 0) {
      p.lateFees = (p.lateFees ?? 0) + LATE_FEE
      log(s, p.id, `Cicilan ${assetName(inst.asset)} belum tertutup — denda telat Rp${LATE_FEE.toLocaleString('id-ID')} masuk gajian berikutnya.`)
    }
    if (!p.assets.includes(inst.asset)) continue
    inst.remaining -= due
    inst.monthsLeft -= 1
    log(s, p.id, `Cicilan ${assetName(inst.asset)} Rp${due.toLocaleString('id-ID')} dibayar (sisa Rp${Math.max(0, inst.remaining).toLocaleString('id-ID')}).`)
    if (inst.remaining <= 0) {
      p.installments = p.installments.filter((x) => x !== inst)
      log(s, p.id, `${assetName(inst.asset)} lunas.`)
    }
  }
  }

  if (p.laps >= s.maxMonths) {
    log(s, p.id, `${p.name} sudah menyelesaikan ${s.maxMonths} bulan.`)
    if (s.players.every((q) => q.laps >= s.maxMonths)) {
      s.phase = 'GAME_END'
      log(s, p.id, 'Semua pemain selesai. Permainan berakhir.')
    }
    return true
  }
  return false
}

// ---------- petak ----------

// Kartu ber-`requires` hanya ikut diundi kalau pemain memiliki aset itu.
// Kartu ber-`onlyJobs` (risiko profesi) hanya ikut untuk pekerjaan itu.
export function cardPool(kind: string, p: PlayerState): Card[] {
  const base = baseJobId(p.jobId)
  return deck(kind).filter((c) => {
    if (c.requires && !p.assets.includes(c.requires)) return false
    if (c.onlyJobs && !c.onlyJobs.includes(base) && !c.onlyJobs.includes(p.jobId)) return false
    return true
  })
}

function drawFrom(s: GameState, kind: string, p: PlayerState): Card {
  const r = rngOf(s)
  const pool = cardPool(kind, p)
  const card = pool[nextInt(r, pool.length)]
  s.rng = r.s
  return card
}

function resolveTile(s: GameState) {
  const p = currentPlayer(s)
  const kind = tileAt(p.position)
  const day = tileDate(p.position)
  log(s, p.id, `${p.name} mendarat di ${kind} (tanggal ${day}).`)

  switch (kind) {
    case 'belanja': {
      const card = drawFrom(s, 'dilema', p)
      s.pendingCard = { cardId: card.id, drawn: card }
      s.phase = 'AWAIT_CARD'
      return
    }
    case 'tagihan': {
      const card = drawFrom(s, 'tagihan', p)
      applyEffects(s, p, card.effects)
      log(s, p.id, `Tagihan: ${card.title}`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'kejadian': {
      const r = rngOf(s)
      const isMusibah = nextInt(r, 2) === 0
      s.rng = r.s
      const card = drawFrom(s, isMusibah ? 'musibah' : 'rezeki', p)
      applyEffects(s, p, card.effects)
      log(s, p.id, `${isMusibah ? 'Musibah' : 'Rezeki'}: ${card.title}`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'sosial': {
      if (p.money >= ARISAN_SETOR) {
        p.money -= ARISAN_SETOR
        p.arisanPaid += ARISAN_SETOR
        s.pool += ARISAN_SETOR
        log(s, p.id, `${p.name} setor arisan Rp${ARISAN_SETOR.toLocaleString('id-ID')} (pool Rp${s.pool.toLocaleString('id-ID')}).`)
      } else {
        addHeart(s, p, -1)
        log(s, p.id, `${p.name} tidak sanggup setor arisan. Hati -1.`)
      }
      if (s.pool >= ARISAN_TARGET) {
        const card = drawFrom(s, 'arisan', p)
        const gets = card.id === 'ari_dapat' || card.id === 'ari_dapat_2'
        if (gets) {
          p.money += s.pool
          log(s, p.id, `Arisan: ${p.name} menang Rp${s.pool.toLocaleString('id-ID')}!`)
          s.pool = 0
        } else {
          applyEffects(s, p, card.effects)
          log(s, p.id, `Arisan: ${card.title}`)
        }
      }
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'warung': {
      payMoney(s, p, -50_000)
      addHeart(s, p, 1)
      log(s, p.id, `${p.name} mampir warung: hati +1, Rp50.000.`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'bank': {
      log(s, p.id, `${p.name} di bank — bisa ambil pinjol, lunasi, atau beli aset.`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'gajian':
    default:
      s.phase = 'AWAIT_ACTION'
  }
}

function nextTurn(s: GameState) {
  const p = currentPlayer(s)
  const isDouble = s.dice.length === 2 && s.dice[0] === s.dice[1]
  if (isDouble && p.doublesUsed < 1 && p.laps < s.maxMonths) {
    p.doublesUsed += 1
    s.phase = 'AWAIT_ROLL'
    log(s, p.id, `${p.name} dapat dadu kembar — lempar lagi.`)
    return
  }
  p.doublesUsed = 0
  // Pemain yang bulannya sudah selesai dilewati; giliran pindah ke yang belum.
  const n = s.players.length
  for (let i = 1; i <= n; i++) {
    const idx = (s.current + i) % n
    if (s.players[idx].laps < s.maxMonths) {
      s.current = idx
      s.turn += 1
      s.month = monthOf(s)
      s.phase = 'AWAIT_ROLL'
      return
    }
  }
  s.phase = 'GAME_END'
  log(s, p.id, 'Semua pemain selesai. Permainan berakhir.')
}

// ---------- aksi ----------

function err(s: GameState, msg: string): Result {
  return { ok: false, state: s, error: msg }
}

export function applyIntent(state: GameState, playerId: string, intent: Intent): Result {
  if (state.phase === 'GAME_END') return err(state, 'Permainan sudah selesai.')
  const s = clone(state)
  const p = currentPlayer(s)
  if (p.id !== playerId) return err(state, 'Bukan giliran pemain ini.')

  switch (intent.type) {
    case 'roll': {
      if (s.phase !== 'AWAIT_ROLL') return err(state, 'Fase tidak memungkinkan lempar dadu.')
      const r = rngOf(s)
      const a = nextInt(r, 6) + 1
      const b = nextInt(r, 6) + 1
      s.rng = r.s
      s.dice = [a, b]
      const steps = a + b
      const passedStart = p.position + steps >= BOARD_SIZE
      p.position = (p.position + steps) % BOARD_SIZE
      log(s, p.id, `${p.name} melempar ${a}+${b} = ${steps}.`)
      let finished = false
      if (passedStart) {
        p.laps += 1
        log(s, p.id, `${p.name} melewati Tanggal 25.`)
        finished = payday(s)
      }
      if (s.phase !== 'GAME_END') {
        // Gajian terakhir = bulan pemain itu habis: petak tidak diproses lagi
        // (tidak ada tagihan sesudah garis akhir) dan giliran langsung pindah.
        if (finished) nextTurn(s)
        else resolveTile(s)
      }
      return { ok: true, state: s }
    }
    case 'choose_option': {
      if (s.phase !== 'AWAIT_CARD' || !s.pendingCard) return err(state, 'Tidak ada kartu yang menunggu pilihan.')
      const card = s.pendingCard.drawn
      const opt = card.options?.[intent.optionIndex]
      if (!opt) return err(state, 'Pilihan tidak tersedia.')
      applyEffects(s, p, opt.effects)
      log(s, p.id, `${p.name} memilih "${opt.label}" pada ${card.title}.`)
      s.pendingCard = null
      s.phase = 'AWAIT_ACTION'
      return { ok: true, state: s }
    }
    case 'take_loan': {
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      if (p.loans.length >= MAX_LOANS) return err(state, 'Pinjol maksimal 2 aktif.')
      const pool = deck('pinjol')
      const card = pool[intent.deckIndex % pool.length]
      const principal = (card.effects ?? []).find((e) => e.kind === 'debt')?.value ?? 0
      addDebt(s, p, principal, PINJOL_RATES[card.id] ?? 0.15)
      return { ok: true, state: s }
    }
    case 'repay_loan': {
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      const amount = Math.max(0, intent.amount)
      if (amount <= 0) return err(state, 'Jumlah pelunasan tidak valid.')
      if (p.money < amount) return err(state, 'Uang tidak cukup untuk melunasi.')
      p.money -= amount
      let left = amount
      for (const l of p.loans) {
        if (left <= 0) break
        const take = Math.min(l.principal, left)
        l.principal -= take
        left -= take
      }
      p.loans = p.loans.filter((l) => l.principal > 0)
      log(s, p.id, `${p.name} melunasi pinjol Rp${amount.toLocaleString('id-ID')}.`)
      return { ok: true, state: s }
    }
    case 'sell_asset': {
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      const def = ASSET_BY_ID[intent.asset]
      if (!def) return err(state, 'Aset tidak dikenal.')
      const idx = p.assets.indexOf(intent.asset)
      if (idx < 0) return err(state, 'Aset tidak dimiliki.')
      p.assets.splice(idx, 1)
      const cash = Math.floor(ASSET_PRICES[intent.asset] / 2)
      const inst = p.installments.find((x) => x.asset === intent.asset)
      if (inst) {
        p.installments = p.installments.filter((x) => x !== inst)
        const net = cash - inst.remaining
        if (net > 0) p.money += net
        log(s, p.id, `${p.name} menjual ${def.name} Rp${cash.toLocaleString('id-ID')} — dipakai melunasi sisa kredit Rp${inst.remaining.toLocaleString('id-ID')}.`)
      } else {
        p.money += cash
        log(s, p.id, `${p.name} menjual ${def.name} Rp${cash.toLocaleString('id-ID')}.`)
      }
      return { ok: true, state: s }
    }
    case 'buy_asset': {
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      const def = ASSET_BY_ID[intent.asset]
      if (!def) return err(state, 'Aset tidak dikenal.')
      if (p.assets.includes(intent.asset)) return err(state, 'Aset sudah dimiliki.')
      if (intent.credit) {
        const plan = creditPlan(def)
        if (p.money < plan.dp) return err(state, `Uang muka ${def.name} Rp${plan.dp.toLocaleString('id-ID')} belum cukup.`)
        takeCredit(s, p, intent.asset)
        return { ok: true, state: s }
      }
      const price = ASSET_PRICES[intent.asset]
      if (p.money < price) return err(state, 'Uang tidak cukup membeli aset.')
      p.money -= price
      p.assets.push(intent.asset)
      log(s, p.id, `${p.name} membeli ${def.name} Rp${price.toLocaleString('id-ID')}.`)
      return { ok: true, state: s }
    }
    case 'change_startup': {
      // Keputusan pemilik 28–29 Des 2026: mulai bulan ke-2 pemain merasakan
      // akibat pilihan awalnya, lalu boleh ganti preferensi SEKALI TIAP BULAN
      // (pindah Rp200rb tiap kali). Jatah dihitung per lap: setelah ganti di
      // bulan ke-n, tidak bisa ganti lagi sampai gajian berikutnya.
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      if (p.laps < 1) return err(state, 'Ganti pilihan hidup baru bisa mulai bulan ke-2.')
      if (p.startupChangedLap === p.laps) return err(state, 'Kamu sudah ganti pilihan hidup bulan ini — tunggu gajian berikutnya.')
      const cur = p.startupChoices ?? []
      const picks = intent.picks ?? {}
      let living = LIVING_BASE
      let heartDelta = 0
      const next: string[] = []
      for (const cat of ['tempat_tinggal', 'transportasi', 'makan'] as StartupCategory[]) {
        const oldId = cur.find((id) => startupOption(id)?.category === cat)
        const want = picks[cat] ?? oldId
        const list = allowedOptions(cat, p.jobId)
        const opt = list.find((c) => c.id === want)
        if (!opt) return err(state, 'Pilihan ' + cat + ' tidak tersedia untuk pekerjaanmu.')
        living += opt.monthly
        heartDelta += opt.heart
        next.push(opt.id)
      }
      const cost = 200_000 // biaya pindah: transportasi/kontrak baru
      if (p.money < cost) return err(state, `Uang untuk pindah tidak cukup (Rp${cost.toLocaleString('id-ID')}).`)
      p.money -= cost
      p.startupChoices = next
      p.livingCost = scaleLiving(living, jobById(p.jobId).gaji)
      // Buku besar hati: selisih efek pilihan hidup lama → baru saja.
      // Tanpa lantai 1 yang menguntungkan (dulu hati 1 bisa naik gratis dengan
      // ayunan murah → mahal). Hati sampai 0 = restrukturisasi, bukan naik.
      const delta = heartDelta - (p.lifestyleHeart ?? 0)
      p.lifestyleHeart = heartDelta
      if (delta < 0) {
        p.heart += delta
        if (p.heart <= 0) restrukturisasi(s, p)
      } else {
        p.heart = Math.min(HEART_MAX, p.heart + delta)
      }
      p.startupChangedLap = p.laps
      log(s, p.id, `${p.name} mengganti pilihan hidup: ${next.map((id) => startupOption(id)?.label ?? id).join(', ')} (biaya pindah Rp${cost.toLocaleString('id-ID')}).`)
      return { ok: true, state: s }
    }
    case 'end_turn': {
      if (s.phase !== 'AWAIT_ACTION' && s.phase !== 'AWAIT_ROLL') {
        return err(state, 'Selesaikan kartu dulu.')
      }
      nextTurn(s)
      return { ok: true, state: s }
    }
    default:
      return err(state, 'Aksi tidak dikenal.')
  }
}

export function ranking(s: GameState) {
  return s.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      job: p.jobId,
      score: score(p),
      net: netWorth(p),
      heart: p.heart,
      debt: totalDebt(p),
      credit: totalCredit(p),
      money: p.money
    }))
    .sort((a, b) => b.score - a.score)
}

export function titles(s: GameState) {
  const r = ranking(s)
  const mostDebt = [...r].sort((a, b) => b.debt - a.debt)[0]
  const poorest = [...r].sort((a, b) => a.net - b.net)[0]
  const calmest = [...r].sort((a, b) => b.heart - a.heart)[0]
  return {
    sultan: r[0].name,
    tenang: calmest.name,
    pinjol: mostDebt.debt > 0 ? mostDebt.name : null,
    korban: poorest.name
  }
}
