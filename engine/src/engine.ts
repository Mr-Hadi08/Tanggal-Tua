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
import { PINJOL_RATES, deck, STARTUP_CHOICES, LIVING_BASE, BANK_TABUNGAN } from './cards.ts'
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
export const LATE_FEE = 500_000
/** Denda telat paling sering sekali tiap 2 gajian (v3.9: dari 3 gajian, Rp500rb). */
export const LATE_FEE_EVERY = 2
export const HEART_MAX = 10
export const MAX_LOANS = 2
export const BRUTAL_STEP = 200_000
/** Biaya hidup bawaan (paket kost + ojol + warteg) pada gaji acuan Rp6,5 jt.
 * 30 Des 2026: fondasi diturunkan (LIVING_BASE 4,25 → 3,2 jt) supaya paket
 * bawaan tidak lagi 98% gaji — sisanya ±Rp1,15 jt tiap gajian. */
export const LIVING_COST = 5_350_000
/** Bobot hati di skor akhir: Rp200 rb per poin (kembali ke 200rb, 29 Des 2026).
 *  Percobaan menaikkan ke Rp400rb (v2.2) membuat bot mengejar gaya hidup mahal
 *  demi hati: 200 seed × 6 kursi 12 bulan → gagal bayar 8.190 (dari 4.743),
 *  skor negatif 595/1200 (dari 305), median Rp255rb (dari Rp10,55 jt). */
export const HEART_VALUE = 200_000
/** Penalti skor tiap restrukturisasi (hati habis). Restrukturisasi maksimal
 * 1× per permainan, lalu masuk masa tenggang 2 gajian tanpa kredit/pinjol baru. */
export const RESTRUCTURE_PENALTY = 1_000_000
export const RESTRUCTURE_CREDIT_BLOCK = 2
/** Masa tenggang restrukturisasi: dalam sekian gajian setelahnya hati ditahan
 *  di 1 (tidak ada restrukturisasi beruntun). Tanpa ini hati 2 → satu gagal
 *  bayar (−2) → hati 0 → restrukturisasi lagi tiap bulan (sim v2.1: 7,6×
 *  restrukturisasi per pemain, skor rata2 −Rp9 jt). */
export const RESTRUCTURE_COOLDOWN = 3
/** Numpang saudara: penalti hati berkala DIHAPUS 30 Des 2026.
 *  Ablation 200 seed × 6 kursi 12 bulan (29 Des): penalti hati −1 tiap 2
 *  gajian justru membuat skor lebih buruk (gagal bayar 6.146 vs 4.634 tanpa
 *  penalti; median Rp4,46 jt vs Rp10,69 jt) dan tanpa penalti pun 1.125/1.200
 *  pemain tetap berakhir di paket termurah. Harga paket termurah harus datang
 *  dari aturan lain (wajib ganti/randomisasi preferensi tiap bulan). */
export const NUMPANG_HEART_EVERY = 0
/** Denda gagal bayar berjenjang (30 Des 2026): ke-1 Rp300rb, ke-2 Rp500rb,
 * ke-3 dst Rp700rb; total denda selama permainan dibatasi Rp5 jt. */
export const FAIL_PENALTY = 500_000
export const FAIL_PENALTY_STEPS = [500_000, 800_000, 1_200_000]
export const FAIL_PENALTY_CAP = 8_000_000
/** Total denda skor untuk n kali gagal bayar (kumulatif, berjenjang, dibatasi). */
export function failPenalty(fails: number): number {
  let total = 0
  for (let i = 1; i <= fails; i++) total += FAIL_PENALTY_STEPS[Math.min(i, 3) - 1]
  return Math.min(FAIL_PENALTY_CAP, total)
}
/** Kartu risiko profesi diundi mulai gajian ke-2, lalu tiap 3 gajian. */
export const PROFESSION_RISK_EVERY = 3

// ---------- penghasilan sampingan (v3.13, keputusan pemilik 2 Jan 2027) ----------
// Review 5 bot: guru honorer (skor −Rp9,65 jt, gagal bayar 11,85×) dan ojol
// (−Rp3,18 jt, 11,73×) hampir selalu kalah, dan satu-satunya tambahan uang
// datang dari kartu "rezeki" acak. Kini kerja sampingan jadi KEPUTUSAN: sekali
// tiap 3 gajian, uang masuk, hati −1. ASN tidak punya jalur ini.
export const SIDE_JOB_EVERY = 3
export const SIDE_JOB_HEART = -1
export const SIDE_JOB: Record<string, { label: string; money: number }> = {
  guru_pns: { label: 'Les privat', money: 800_000 },
  guru_pppk: { label: 'Les privat', money: 700_000 },
  guru_swasta: { label: 'Les privat', money: 600_000 },
  guru_honorer: { label: 'Les privat', money: 500_000 },
  karyawan: { label: 'Lembur sampingan', money: 700_000 },
  ojol: { label: 'Narik jam sibuk', money: 600_000 },
  pedagang: { label: 'Jualan online', money: 500_000 }
}
export function sideJobFor(jobId: string) {
  return SIDE_JOB[jobId] ?? null
}

// ---------- target hidup per kursi (v3.13) ----------
// Tiap profesi punya tujuan sendiri yang dinilai di akhir permainan: capai
// dapat bonus Rp1,5 jt, gagal kena penalti Rp300rb. Ini memberi arah, bukan
// cuma angka di tabel.
export const GOAL_BONUS = 1_500_000
export const GOAL_PENALTY = 300_000
export interface GoalDef {
  text: string
  check: (p: PlayerState) => boolean
}
export const GOALS: Record<string, GoalDef> = {
  guru_pns: { text: 'Naik pangkat tanpa gagal bayar', check: (p) => p.fails === 0 && netWorth(p) >= 2_000_000 },
  guru_pppk: { text: 'Kontrak PPPK diperpanjang (tanpa gagal bayar)', check: (p) => p.fails === 0 },
  guru_swasta: { text: 'Dapat jam mengajar penuh', check: (p) => p.fails === 0 && netWorth(p) >= 1_000_000 },
  guru_honorer: { text: 'Lolos seleksi PPPK (tanpa gagal bayar)', check: (p) => p.fails === 0 },
  asn: { text: 'Pensiun tenang: bebas hutang', check: (p) => p.fails === 0 && totalDebt(p) === 0 },
  karyawan: { text: 'Naik jabatan: punya laptop sendiri', check: (p) => p.assets.includes('laptop') },
  ojol: { text: 'Punya motor sendiri', check: (p) => p.assets.includes('motor') },
  pedagang: { text: 'Buka cabang: kekayaan bersih Rp8 jt', check: (p) => netWorth(p) >= 8_000_000 }
}
export function goalFor(jobId: string): GoalDef | null {
  return GOALS[jobId] ?? null
}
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
  // Saldo kas berjalan ikut dicatat: reviewer 29 Des 2026 mengeluh log 1.425
  // baris "tidak bisa diaudit" karena nominal uang tidak pernah tampil.
  const pl = s.players.find((q) => q.id === playerId)
  s.log.push({ turn: s.turn, playerId, text, ...(pl ? { money: pl.money, heart: pl.heart } : {}) })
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
    // Lantai hati 2 (30 Des 2026, review 5 bot v3.2): dulu guru swasta + paket
    // termurah mulai dengan hati 1, lalu satu musibah −1 langsung memicu
    // restrukturisasi sebelum gajian pertama (Rex). Paket termurah tetap berat,
    // tapi pemain tidak lagi kalah sebelum lempar dadu.
    const heartAfter = Math.max(2, Math.min(HEART_MAX, heart))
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

// Skor akhir = kekayaan bersih + hati berbobot + gengsi − denda gagal bayar berjenjang.
// Keputusan pemilik 26 Des 2026: peringkat dari kekayaan bersih, bukan kas mentah.
// Sumbu gengsi (30 Des 2026): tiap gajian pemain dapat poin gengsi dari paket
// hidupnya (numpang 0 · kost 1 · kontrakan 2 · KPR 4; sepeda/ojol 0 · motor
// bekas 1 · motor baru 2; masak 0 · warteg 1 · kafe 2). 200 seed × 6 kursi × 12
// bulan: tanpa gengsi 0 dari 925 pemain naik paket; gengsi 500rb + bot bantalan
// Rp1,5 jt → 214 naik, gagal bayar 4.506 (v2.3 4.634), skor negatif 165 (dari 310).
export const PRESTIGE_VALUE = 250_000
/** Plafon gengsi (v3.9, keputusan pemilik 31 Des 2026): poin berhenti bertambah
 *  setelah 20 — supaya gengsi tidak lagi mengalahkan kekayaan bersih. */
export const PRESTIGE_CAP = 20
/** Gengsi minimum tiap gajian: paket termurah tetap dapat 1 poin, bukan 0. */
export const PRESTIGE_MIN_PER_PAYDAY = 1
/** Penalti turun paket berulang: −1 poin tiap gajian selama 3 gajian. */
export const PRESTIGE_DOWN_MONTHS = 3
export const PRESTIGE_DOWN_PER_PAYDAY = 1
export const PRESTIGE_OF: Record<string, number> = {
  st_numpang: 0, st_kost: 1, st_kontrakan: 2, st_rumah_kpr: 4,
  tr_sepeda: 0, tr_ojol: 0, tr_motor_bekas: 1, tr_motor_baru: 2,
  mk_masak: 0, mk_warteg: 1, mk_kafe: 2
}
export function prestigeOf(ids: string[]): number {
  return (ids ?? []).reduce((a, id) => a + (PRESTIGE_OF[id] ?? 0), 0)
}
/** Penalti gengsi saat TURUN paket (30 Des 2026, keputusan pemilik): poin yang
 *  sudah dikumpulkan dari paket lama dipotong sebesar selisihnya tiap pindah.
 *  Tanpa ini pemain bisa memanen gengsi paket mahal di gajian lalu pindah ke
 *  paket murah di giliran yang sama (Roro: +8 poin, lalu turun ke 3 — 5 poin
 *  gratis). Dengan aturan ini panen itu netral: naik 8, turun potong 5. */
export const PRESTIGE_DOWN_PENALTY = 1
export function score(p: PlayerState): number {
  // Target hidup (v3.13): dinilai di akhir permainan. goalDone undefined (belum
  // dinilai, mis. di tengah permainan atau di tes) → tidak ada bonus/penalti.
  const goal = p.goalDone === true ? GOAL_BONUS : p.goalDone === false ? -GOAL_PENALTY : 0
  return netWorth(p) + p.heart * HEART_VALUE + (p.prestige ?? 0) * PRESTIGE_VALUE - failPenalty(p.fails) - (p.restructures ?? 0) * RESTRUCTURE_PENALTY + goal
}

/** Nilai target hidup tiap pemain di akhir permainan (v3.13). */
export function evaluateGoals(s: GameState): void {
  for (const p of s.players) {
    const g = goalFor(p.jobId)
    if (!g) continue
    p.goalDone = g.check(p)
    log(s, p.id, p.goalDone
      ? `Target hidup tercapai: ${g.text} — bonus Rp${GOAL_BONUS.toLocaleString('id-ID')}.`
      : `Target hidup gagal: ${g.text} — penalti Rp${GOAL_PENALTY.toLocaleString('id-ID')}.`)
  }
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
  // Denda telat tidak dihapus diam-diam: tetap ditagih gajian berikutnya.
  const total = p.loans.reduce((a, l) => a + l.principal, 0)
  if (total > 0) p.loans = [{ id: `restruktur_${s.turn}`, principal: total, rate: RESTRUCTURE_RATE }]
  if (p.installments.length > 0) p.gracePaydays = (p.gracePaydays ?? 0) + 1
  // Keputusan 29 Des 2026: restrukturisasi diberi gigi — maksimal 1× per
  // permainan, memotong skor Rp1 jt, dan masuk masa tenggang 2 gajian tanpa
  // kredit/pinjol baru. Tanpa ini ia jadi tombol reset gratis (Rex 3×).
  p.restructures = (p.restructures ?? 0) + 1
  p.restructureLap = p.laps
  p.creditBlockUntilLap = p.laps + RESTRUCTURE_CREDIT_BLOCK
  log(s, p.id, `${p.name} kehabisan hati — restrukturisasi ke-${p.restructures}: hati kembali ke 2${total > 0 ? `, pinjol digabung jadi satu Rp${total.toLocaleString('id-ID')} bunga 5%/bln` : ''}${p.installments.length > 0 ? ', cicilan ditunda 1 gajian' : ''}, skor −Rp${RESTRUCTURE_PENALTY.toLocaleString('id-ID')}, tanpa kredit/pinjol baru selama ${RESTRUCTURE_CREDIT_BLOCK} gajian.`)
}

/** Sedang dalam masa tenggang pasca-restrukturisasi? */
export function inCreditBlock(p: PlayerState): boolean {
  return p.laps < (p.creditBlockUntilLap ?? 0)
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
          const sisa = inst.remaining - cash
          if (sisa > 0) {
            p.loans.push({ id: `kredit_${s.turn}`, principal: sisa, rate: 0.15 })
            log(s, p.id, `Sisa kredit ${assetName(id)} Rp${sisa.toLocaleString('id-ID')} jadi utang.`)
          }
          log(s, p.id, `${p.name} menjual ${assetName(id)} Rp${cash.toLocaleString('id-ID')} — hasil jual tidak menutup sisa kredit Rp${inst.remaining.toLocaleString('id-ID')}; kurang Rp${sisa.toLocaleString('id-ID')} jadi utang.`)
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
    // Denda telat (30 Des 2026, keputusan pemilik: di dunia nyata ada). Nyata —
    // memotong kas di gajian berikutnya — tapi TIDAK menumpuk: paling sering
    // sekali tiap 3 gajian. Ablation 200 seed × 6 kursi: denda tiap gagal bayar
    // membuat spiral gagal bayar 4.334 → 5.588 (pemain sampai 30×); dengan rem
    // ini 4.262, di bawah v3.2.
    const feeDue = (p.lateFees ?? 0) <= 0 && p.laps - (p.lastFeeLap ?? -99) >= LATE_FEE_EVERY
    if (feeDue) {
      p.lateFees = LATE_FEE
      p.lastFeeLap = p.laps
    }
    log(s, p.id, `${p.name} gagal bayar Rp${short.toLocaleString('id-ID')} (ke-${p.fails}). Hati -2.${feeDue ? ` Denda telat Rp${LATE_FEE.toLocaleString('id-ID')} masuk gajian berikutnya.` : ''}`)
    if (p.heart <= 0) heartZero(s, p)
  }
  return short
}

function heartZero(s: GameState, p: PlayerState) {
  // Restrukturisasi boleh berulang, tapi tiap kali berbayar: skor −Rp1 jt dan
  // kredit/pinjol baru diblokir 2 gajian (29 Des 2026). Membatasi 1× seumur
  // permainan terbukti mematikan (sim 12 bulan: 74 gagal bayar, Roro −Rp69 jt).
  // 30 Des 2026: dalam masa tenggang 3 gajian hati ditahan di 1 — tanpa ini
  // hati 2 → satu gagal bayar → restrukturisasi tiap bulan (v2.1: 7,6×/pemain).
  if (inRestructureCooldown(p)) {
    p.heart = 1
    log(s, p.id, `${p.name} hati habis lagi — masa tenggang restrukturisasi: hati ditahan di 1 (tanpa penalti baru).`)
    return
  }
  restrukturisasi(s, p)
}

function addHeart(s: GameState, p: PlayerState, delta: number) {
  p.heart = Math.min(HEART_MAX, p.heart + delta)
  if (p.heart <= 0) heartZero(s, p)
}

/** Restrukturisasi baru saja terjadi dan masa tenggangnya belum lewat? */
export function inRestructureCooldown(p: PlayerState): boolean {
  if (p.restructureLap == null) return false
  return p.laps - p.restructureLap < RESTRUCTURE_COOLDOWN
}

function addDebt(s: GameState, p: PlayerState, principal: number, rate = 0.15) {
  if (inCreditBlock(p)) {
    log(s, p.id, `${p.name} tidak bisa ambil pinjol: masa tenggang pasca-restrukturisasi masih berlaku.`)
    return
  }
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
  if (inCreditBlock(p)) {
    log(s, p.id, `${p.name} tidak bisa ambil kredit: masa tenggang pasca-restrukturisasi masih berlaku.`)
    return false
  }
  const plan = creditPlan(def)
  if (p.money < plan.dp) {
    // 30 Des 2026 (review 5 bot v3.2): dulu gagal DIAM-DIAM — Roro memilih
    // "Kreditkan motor bekas", tak ada baris log, tak ada barang, tapi hati +1
    // tetap diberikan. Sekarang alasannya dicatat.
    log(s, p.id, `${p.name} tidak bisa ambil ${def.name} kredit: DP Rp${plan.dp.toLocaleString('id-ID')} kurang (kas Rp${p.money.toLocaleString('id-ID')}).`)
    return false
  }
  p.money -= plan.dp
  p.assets.push(assetId)
  p.installments.push({ asset: assetId, monthly: plan.monthly, monthsLeft: plan.tenor, remaining: plan.total })
  log(s, p.id, `${p.name} ambil ${def.name} kredit: DP Rp${plan.dp.toLocaleString('id-ID')}, cicilan Rp${plan.monthly.toLocaleString('id-ID')}/bulan × ${plan.tenor} bulan.`)
  return true
}

function effectSummary(effects: Effect[] = []): string {
  const bits: string[] = []
  for (const e of effects) {
    if (e.kind === 'money') bits.push(`${e.value < 0 ? 'kena' : 'dapat'} Rp${Math.abs(e.value).toLocaleString('id-ID')}`)
    else if (e.kind === 'heart') bits.push(`hati ${e.value < 0 ? '−' : '+'}${Math.abs(e.value)}`)
    else if (e.kind === 'debt') bits.push(`utang Rp${e.value.toLocaleString('id-ID')}`)
    else if (e.kind === 'asset' && e.asset) bits.push(`dapat ${assetName(e.asset)}`)
    else if (e.kind === 'credit' && e.asset) bits.push(`${assetName(e.asset)} kredit`)
    else if (e.kind === 'deposit') bits.push(`tabungan Rp${e.value.toLocaleString('id-ID')} (+10% di gajian berikutnya)`)
  }
  return bits.join(', ')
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
  } else if (e.kind === 'deposit' && e.value > 0) {
    // Tabungan bank (v3.9): uang pindah dari kas ke tabungan, cair di gajian berikutnya.
    if (p.money >= e.value) {
      p.money -= e.value
      p.deposit = (p.deposit ?? 0) + e.value
      log(s, p.id, `${p.name} menabung Rp${e.value.toLocaleString('id-ID')} di bank — cair +10% di gajian berikutnya.`)
    } else {
      log(s, p.id, `${p.name} tidak bisa menabung: kas kurang dari Rp${e.value.toLocaleString('id-ID')}.`)
    }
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

  // Tabungan bank cair di gajian berikutnya (v3.9): +10% dari yang ditabung.
  if ((p.deposit ?? 0) > 0) {
    const tab = p.deposit ?? 0
    const cair = Math.round((tab * 1.1) / 1000) * 1000
    p.money += cair
    p.deposit = 0
    log(s, p.id, `Tabungan bank cair: Rp${tab.toLocaleString('id-ID')} + bunga 10% = Rp${cair.toLocaleString('id-ID')}.`)
  }

  // Gengsi (30 Des 2026, diperketat v3.9): tiap gajian poin dari paket hidup
  // bertambah — minimal 1 poin (paket termurah tidak lagi 0), dibatasi plafon
  // 20 poin, dan penalti turun paket berlaku BERULANG (−1 tiap gajian selama
  // 3 gajian), bukan sekali potong.
  const downActive = (p.prestigeDownLaps ?? 0) > 0
  if (downActive) p.prestigeDownLaps = (p.prestigeDownLaps ?? 0) - 1
  const rawPrestige = Math.max(PRESTIGE_MIN_PER_PAYDAY, prestigeOf(p.startupChoices))
  const downPenalty = downActive ? PRESTIGE_DOWN_PER_PAYDAY : 0
  const gain = Math.max(0, rawPrestige - downPenalty)
  const beforePrestige = p.prestige ?? 0
  p.prestige = Math.min(PRESTIGE_CAP, beforePrestige + gain)
  const added = p.prestige - beforePrestige
  log(s, p.id, `Gengsi +${added} poin (total ${p.prestige}${p.prestige >= PRESTIGE_CAP ? ', plafon' : ''})${downPenalty ? ` — penalti turun paket −${downPenalty}` : ''}.`)

  // Numpang saudara: penalti hati berkala DIHAPUS 30 Des 2026 (lihat
  // NUMPANG_HEART_EVERY). Dulu hati −1 tiap 2 gajian; ablation menunjukkan
  // penalti ini memperburuk skor tanpa mengubah pilihan pemain.
  if (NUMPANG_HEART_EVERY > 0 && (p.startupChoices ?? []).includes('st_numpang') && month % NUMPANG_HEART_EVERY === 0) {
    addHeart(s, p, -1)
    log(s, p.id, `Numpang saudara sudah ${month} bulan — hati -1.`)
  }

  // Kebijakan pemerintah bulan ini: kena semua pemain, termasuk yang tidak lempar dadu.
  const pol = policyForLap(s, p.laps)
  if (pol) applyPolicy(s, p, pol)

  // Kartu risiko profesi: mulai gajian ke-2, lalu tiap 3 gajian (2, 5, 8, …).
  // v3.9: kartu yang sama tidak keluar dua kali berturut-turut (cooldown 1 putaran),
  // dan nominal rupiahnya diskalakan ke gaji (profesi bergaji kecil tidak dihukum
  // 2× lebih berat daripada ASN).
  if (p.laps >= 2 && (p.laps - 2) % PROFESSION_RISK_EVERY === 0) {
    const base = baseJobId(p.jobId)
    let own = deck('musibah').filter((c) => c.onlyJobs && (c.onlyJobs.includes(base) || c.onlyJobs.includes(p.jobId)))
    if (own.length > 1 && p.lastProfCard) {
      const fresh = own.filter((c) => c.id !== p.lastProfCard)
      if (fresh.length > 0) own = fresh
    }
    if (own.length > 0) {
      const r = rngOf(s)
      const card = own[nextInt(r, own.length)]
      s.rng = r.s
      p.lastProfCard = card.id
      const gaji = jobById(p.jobId).gaji
      const scaled = (card.effects ?? []).map((e) =>
        e.kind === 'money'
          ? { ...e, value: Math.round((e.value * gaji) / 6_500_000 / 50_000) * 50_000 }
          : e
      )
      applyEffects(s, p, scaled)
      log(s, p.id, `Risiko profesi: ${card.title} — ${effectSummary(scaled)}.`)
    }
  }

  // Kartu positif profesi (v3.13): mulai gajian ke-4, lalu tiap 6 gajian
  // (4, 10, 16, …). Dulu tiap profesi hanya punya kartu risiko negatif.
  const PROF_POSITIVE_EVERY = 6
  if (p.laps >= 4 && (p.laps - 4) % PROF_POSITIVE_EVERY === 0) {
    const base = baseJobId(p.jobId)
    let own = deck('rezeki_profesi').filter((c) => c.onlyJobs && (c.onlyJobs.includes(base) || c.onlyJobs.includes(p.jobId)))
    if (own.length > 1 && p.lastPosCard) {
      const fresh = own.filter((c) => c.id !== p.lastPosCard)
      if (fresh.length > 0) own = fresh
    }
    if (own.length > 0) {
      const r = rngOf(s)
      const card = own[nextInt(r, own.length)]
      s.rng = r.s
      p.lastPosCard = card.id
      const gaji = jobById(p.jobId).gaji
      const scaled = (card.effects ?? []).map((e) =>
        e.kind === 'money'
          ? { ...e, value: Math.round((e.value * gaji) / 6_500_000 / 50_000) * 50_000 }
          : e
      )
      applyEffects(s, p, scaled)
      log(s, p.id, `Kabar baik profesi: ${card.title} — ${effectSummary(scaled)}.`)
    }
  }

  if (p.loans.length > 0) {
    let interest = 0
    for (const l of p.loans) interest += Math.round((l.principal * l.rate) / 1000) * 1000
    payMoney(s, p, -interest)
    log(s, p.id, `Bunga pinjol Rp${interest.toLocaleString('id-ID')} dibayar.`)
    // Cicilan pokok diambil dari kas. PENTING: kalau saldo sudah minus, payMoney
    // mengembalikan kekurangan yang lebih besar dari yang ditagih — dulu
    // `paid = take - short` jadi negatif dan POKOK MALAH BERTAMBAH (Roro: 1 jt
    // → 55 jt). Kini yang dibayar dibatasi 0..take.
    let left = MIN_PRINCIPAL_PAY
    for (const l of p.loans) {
      if (left <= 0 || p.money <= 0) break
      const take = Math.min(l.principal, left)
      const short = payMoney(s, p, -take)
      const paid = Math.max(0, Math.min(take, take - Math.max(0, short)))
      if (paid > 0) {
        l.principal -= paid
        left -= paid
        log(s, p.id, `Cicilan pokok pinjol Rp${paid.toLocaleString('id-ID')} dibayar (sisa Rp${l.principal.toLocaleString('id-ID')}).`)
      } else {
        log(s, p.id, `Cicilan pokok pinjol belum bisa dibayar — kas kurang.`)
        break
      }
    }
    p.loans = p.loans.filter((l) => l.principal > 0)
  }

  // Denda telat dari gajian sebelumnya ditagih lebih dulu — NYATA (memotong kas),
  // tapi tidak boleh memicu gagal bayar baru (30 Des 2026, ablation: denda yang
  // lewat payMoney melipatgandakan gagal bayar 4.106 → 5.588, pemain sampai 30×).
  // Kalau kas tidak cukup, yang terbayar sebagian dan sisanya menunggu gajian berikut.
  if ((p.lateFees ?? 0) > 0) {
    const fee = p.lateFees ?? 0
    const paid = Math.min(fee, Math.max(0, p.money))
    p.money -= paid
    p.lateFees = fee - paid
    log(s, p.id, `Denda telat Rp${fee.toLocaleString('id-ID')} ditagih: Rp${paid.toLocaleString('id-ID')} dibayar${p.lateFees > 0 ? `, sisa Rp${p.lateFees.toLocaleString('id-ID')} menunggu gajian berikut` : ''}.`)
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
    // Denda telat sudah ditagih di payMoney() saat gagal bayar (30 Des 2026) —
    // jangan ditambah lagi di sini, dulu dobel Rp600rb (tes skor/v20 menangkapnya).
    const short = payMoney(s, p, -due)
    if (short > 0) {
      log(s, p.id, `Cicilan ${assetName(inst.asset)} belum tertutup — denda telat sudah masuk gajian berikutnya.`)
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
      evaluateGoals(s)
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
  const all = deck(kind)
  const fit = all.filter((c) => {
    if (c.requires && !p.assets.includes(c.requires)) return false
    if (c.onlyJobs && !c.onlyJobs.includes(base) && !c.onlyJobs.includes(p.jobId)) return false
    // 30 Des 2026 (review 5 bot v3.2): kartu risiko profesi TIDAK boleh ikut
    // undian musibah acak. Dulu "Dana kegiatan dititipkan ke guru" muncul sebagai
    // risiko profesi untuk Rex dan sebagai musibah acak untuk Roro — 11 dari 25
    // kartu pool guru PNS adalah kartu profesi. Kartu profesi hanya diundi di
    // payday (blok "Risiko profesi"), tidak lewat petak kejadian.
    if (c.onlyJobs) return false
    // Kartu yang isinya soal gaya hidup tertentu ("Iuran sampah kos", "Ban bocor
    // di jalan tol") tidak ikut diundi untuk pemain yang tidak memakai pilihan itu.
    if (c.needsStartup && !c.needsStartup.some((id) => (p.startupChoices ?? []).includes(id))) return false
    return true
  })
  // Batas aman: kalau saringan gaya hidup mengosongkan pool, pakai pool biasa.
  return fit.length > 0 ? fit : all.filter((c) => {
    if (c.requires && !p.assets.includes(c.requires)) return false
    if (c.onlyJobs) return false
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
      log(s, p.id, `Tagihan: ${card.title} — ${effectSummary(card.effects)}.`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'kejadian': {
      const r = rngOf(s)
      const isMusibah = nextInt(r, 2) === 0
      s.rng = r.s
      const card = drawFrom(s, isMusibah ? 'musibah' : 'rezeki', p)
      applyEffects(s, p, card.effects)
      log(s, p.id, `${isMusibah ? 'Musibah' : 'Rezeki'}: ${card.title} — ${effectSummary(card.effects)}.`)
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'sosial': {
      if (p.money >= ARISAN_SETOR) {
        p.money -= ARISAN_SETOR
        p.arisanPaid += ARISAN_SETOR
        // Pool dibatasi ARISAN_TARGET: setoran saat pool sudah penuh tidak
        // ditumpuk lagi (dulu pool melambung Rp1,5–1,8 jt — review 5 bot).
        if (s.pool < ARISAN_TARGET) s.pool = Math.min(ARISAN_TARGET, s.pool + ARISAN_SETOR)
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
          log(s, p.id, `Arisan: ${card.title} — ${effectSummary(card.effects)}.`)
        }
      }
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'warung': {
      payMoney(s, p, -50_000)
      // Hati +1 maksimal 1× per gajian: dulu Sinta mampir warung 6× dan hatinya
      // balik ke 10 dengan Rp300rb — hati jadi murah (review 5 bot 29 Des 2026).
      const lap = p.laps
      if (p.warungHeartLap === lap) {
        log(s, p.id, `${p.name} mampir warung: Rp50.000 (hati tidak naik lagi bulan ini).`)
      } else {
        p.warungHeartLap = lap
        addHeart(s, p, 1)
        log(s, p.id, `${p.name} mampir warung: hati +1, Rp50.000.`)
      }
      s.phase = 'AWAIT_ACTION'
      return
    }
    case 'bank': {
      // v3.9: kotak bank tidak lagi mati — pemain memutuskan menabung atau lewat.
      s.pendingCard = { cardId: 'bank_tabungan', drawn: BANK_TABUNGAN }
      s.phase = 'AWAIT_CARD'
      log(s, p.id, `${p.name} di bank — bisa menabung atau lewat.`)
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
      if (inCreditBlock(p)) return err(state, 'Masa tenggang pasca-restrukturisasi: pinjol belum bisa diambil.')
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
        if (net > 0) {
          p.money += net
          log(s, p.id, `${p.name} menjual ${def.name} Rp${cash.toLocaleString('id-ID')} — dipakai melunasi sisa kredit Rp${inst.remaining.toLocaleString('id-ID')}.`)
        } else {
          // Kekurangan setelah hasil jual: jadi utang, bukan diampuni (review 5 bot 29 Des 2026).
          const sisa = inst.remaining - cash
          if (sisa > 0) {
            p.loans.push({ id: `kredit_${s.turn}`, principal: sisa, rate: 0.15 })
            log(s, p.id, `Sisa kredit ${def.name} Rp${sisa.toLocaleString('id-ID')} jadi utang (bunga 15%/bln).`)
          }
          log(s, p.id, `${p.name} menjual ${def.name} Rp${cash.toLocaleString('id-ID')} — hasil jual tidak menutup sisa kredit Rp${inst.remaining.toLocaleString('id-ID')}; kurang Rp${sisa.toLocaleString('id-ID')} jadi utang.`)
        }
        log(s, p.id, `Cicilan ${def.name} dihentikan — barangnya sudah terjual.`)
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
        if (inCreditBlock(p)) return err(state, 'Masa tenggang pasca-restrukturisasi: kredit barang belum bisa diambil.')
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
      // Biaya pindah berjenjang (review 5 bot 29 Des 2026): turun gaya hidup
      // Rp200rb, tiap kategori yang naik biayanya +Rp100rb (DP/kontrak baru).
      let naik = 0
      for (const cat of ['tempat_tinggal', 'transportasi', 'makan'] as StartupCategory[]) {
        const oldId = cur.find((id) => startupOption(id)?.category === cat)
        const want = picks[cat] ?? oldId
        const list = allowedOptions(cat, p.jobId)
        const oldOpt = cur.map((id) => startupOption(id)).find((o) => o?.category === cat)
        const newOpt = list.find((c) => c.id === want)
        if (oldOpt && newOpt && newOpt.monthly > oldOpt.monthly) naik += 1
      }
      // 30 Des 2026: turun gaya hidup GRATIS (biaya 0) supaya pemain yang sudah
      // terjebak saldo minus bisa keluar; naik bayar Rp150rb per kategori.
      // Dulu turun pun kena Rp200rb → bot berhenti turun saat kas < Rp400rb.
      const biayaPindah = naik * 150_000
      // Turun gratis: pemain yang saldonya sudah minus tetap boleh pindah turun.
      // (Dulu cek `p.money < 0` menolak semua orang yang sedang minus → Roro
      // terjebak di KPR+motor baru+kafe 27× gagal bayar.)
      if (biayaPindah > 0 && p.money < biayaPindah) return err(state, `Uang untuk pindah tidak cukup (Rp${biayaPindah.toLocaleString('id-ID')}).`)
      p.money -= biayaPindah
      p.startupChoices = next
      p.livingCost = scaleLiving(living, jobById(p.jobId).gaji)
      // Buku besar hati: selisih efek pilihan hidup lama → baru saja.
      // Tanpa lantai 1 yang menguntungkan (dulu hati 1 bisa naik gratis dengan
      // ayunan murah → mahal). Hati sampai 0 = restrukturisasi, bukan naik.
      const delta = heartDelta - (p.lifestyleHeart ?? 0)
      p.lifestyleHeart = heartDelta
      if (delta < 0) {
        p.heart += delta
        if (p.heart <= 0) heartZero(s, p)
      } else {
        p.heart = Math.min(HEART_MAX, p.heart + delta)
      }
      p.startupChangedLap = p.laps
      // Penalti gengsi (30 Des 2026, diubah v3.9): turun paket memotong poin
      // sebesar selisihnya SEKALI (tak bisa panen), lalu ditambah penalti
      // BERULANG −1 poin tiap gajian selama 3 gajian. Naik paket tidak dapat
      // bonus di sini — poinnya baru masuk saat gajian berikutnya.
      const oldPrestige = prestigeOf(cur)
      const newPrestige = prestigeOf(next)
      let prestigeNote = ''
      if (newPrestige < oldPrestige) {
        const cut = Math.min(p.prestige ?? 0, oldPrestige - newPrestige)
        p.prestige = (p.prestige ?? 0) - cut
        p.prestigeDownLaps = PRESTIGE_DOWN_MONTHS
        prestigeNote = ` Gengsi −${cut} poin (turun paket), penalti berulang −${PRESTIGE_DOWN_PER_PAYDAY} poin tiap gajian selama ${PRESTIGE_DOWN_MONTHS} gajian.`
      }
      log(s, p.id, `${p.name} mengganti pilihan hidup: ${next.map((id) => startupOption(id)?.label ?? id).join(', ')} (biaya pindah Rp${biayaPindah.toLocaleString('id-ID')}).${prestigeNote}`)
      return { ok: true, state: s }
    }
    case 'side_job': {
      // Penghasilan sampingan (v3.13): keputusan pemain, 1× tiap 3 gajian.
      // ASN tidak punya jalur ini (lihat SIDE_JOB).
      if (s.phase !== 'AWAIT_ACTION') return err(state, 'Aksi bebas hanya setelah petak diselesaikan.')
      const sj = sideJobFor(p.jobId)
      if (!sj) return err(state, 'Profesi ini tidak punya jalur penghasilan sampingan.')
      if (p.laps < 1) return err(state, 'Kerja sampingan baru bisa diambil mulai bulan ke-2.')
      if (p.sideJobLap != null && p.laps - p.sideJobLap < SIDE_JOB_EVERY) {
        return err(state, `Kerja sampingan baru bisa diambil lagi setelah ${SIDE_JOB_EVERY} gajian.`)
      }
      p.money += sj.money
      p.sideJobLap = p.laps
      addHeart(s, p, SIDE_JOB_HEART)
      log(s, p.id, `${p.name} ambil kerja sampingan (${sj.label}): Rp${sj.money.toLocaleString('id-ID')}, hati ${SIDE_JOB_HEART}.`)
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
      money: p.money,
      goal: goalFor(p.jobId)?.text ?? null,
      goalDone: p.goalDone ?? null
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
