// Bot heuristik. Dipakai untuk simulasi keseimbangan dan (nanti) mode solo vs AI.
// Deterministik: keputusan hanya bergantung pada state dan level bot.

import { applyIntent, ASSET_PRICES, ASSET_BY_ID, ASSETS, MAX_LOANS, score, totalDebt, totalCredit, allowedOptions, HEART_VALUE, inCreditBlock, NUMPANG_HEART_EVERY, scaleLiving, startupOption, LIVING_BASE, PRESTIGE_VALUE, PRESTIGE_OF, sideJobFor, SIDE_JOB_EVERY } from './engine.ts'
import { jobById } from './jobs.ts'
import { creditPlan } from './assets.ts'
import type { AssetId, GameState, Intent, Result } from './types.ts'

export type BotLevel = 'pemula' | 'normal' | 'sultan'

function optionValue(effects: { kind: string; value: number; asset?: string }[]): number {
  let v = 0
  for (const e of effects) {
    if (e.kind === 'money') v += e.value
    else if (e.kind === 'heart') v += e.value * 500_000
    else if (e.kind === 'debt') v -= e.value * 0.5
    else if (e.kind === 'asset' && e.asset) v += ASSET_BY_ID[e.asset]?.price ?? 0
    else if (e.kind === 'credit' && e.asset) v -= 500_000 // kredit = beban
  }
  return v
}

export function bestOption(s: GameState, level: BotLevel): number {
  const p = s.players[s.current]
  const opts = s.pendingCard?.drawn.options ?? []
  if (opts.length === 0) return 0
  if (level === 'pemula') return 0 // pemula selalu ambil pilihan pertama

  // Kotak bank (v3.9): menabung kalau kas masih lega setelah setoran.
  if (s.pendingCard?.cardId === 'bank_tabungan') {
    const dep = opts[1]?.effects.find((e) => e.kind === 'deposit')?.value ?? 0
    return p.money > dep + 1_500_000 ? 1 : 0
  }

  let best = 0
  for (let i = 1; i < opts.length; i++) {
    if (optionValue(opts[i].effects) > optionValue(opts[best].effects)) best = i
  }
  if (level === 'sultan' && p.heart <= 3) {
    // Saat hati sekarat, utamakan opsi yang menambah hati.
    const heartOf = (i: number) =>
      opts[i].effects.find((e) => e.kind === 'heart')?.value ?? 0
    let h = 0
    for (let i = 1; i < opts.length; i++) if (heartOf(i) > heartOf(h)) h = i
    return h
  }
  return best
}

// Biaya hidup kini dari pilihan awal perantau (tempat tinggal, transportasi,
// makan) dan boleh diganti 1× tiap bulan mulai bulan ke-2 (keputusan pemilik
// 29 Des 2026). Bot memakai tuas itu: kalau ada kombinasi yang lebih untung
// (hemat uang − nilai hati), ganti.
const CATS = ['tempat_tinggal', 'transportasi', 'makan'] as const
const PREFIX: Record<string, string> = { tempat_tinggal: 'st_', transportasi: 'tr_', makan: 'mk_' }

export function bestLifestyle(s: GameState, p: GameState['players'][number], level: BotLevel): Record<string, string> | null {
  if (level === 'pemula') return null
  if (p.laps < 1 || p.startupChangedLap === p.laps) return null
  // Turun gaya hidup gratis (30 Des 2026); naik bayar Rp150rb per kategori.
  const cur = p.startupChoices ?? []
  const gaji = jobById(p.jobId).gaji
  // Sisa minimal tiap gajian untuk kartu, tagihan, dan kejadian.
  // 30 Des 2026: dinaikkan 900rb → 1,5 jt (bantalan kas). Ablation 200 seed × 6
  // kursi × 12 bulan: gagal bayar 4.634 → 4.506, skor negatif 310 → 165, dan
  // 214 pemain naik paket (tanpa bantalan 0). Bantalan lebih menentukan daripada
  // nilai gengsinya.
  const room = gaji - 1_500_000
  // Nilai bulanan efektif: hati × HEART_VALUE − biaya hidup. Numpang saudara
  // tidak lagi punya penalti hati berkala (dihapus 30 Des 2026).
  const val = (x: { id: string; heart: number; monthly: number }) =>
    x.heart * HEART_VALUE - x.monthly - (x.id === 'st_numpang' && NUMPANG_HEART_EVERY > 0 ? HEART_VALUE / NUMPANG_HEART_EVERY : 0) + (PRESTIGE_OF[x.id] ?? 0) * PRESTIGE_VALUE
  const livingOf = (ids: string[]) =>
    scaleLiving(LIVING_BASE + ids.reduce((a, id) => a + (startupOption(id)?.monthly ?? 0), 0), gaji)
  const lists = CATS.map((c) => allowedOptions(c, p.jobId))
  const curIds = CATS.map((c, i) => cur.find((id) => id.startsWith(PREFIX[c])) ?? lists[i][0].id)
  const curLiving = livingOf(curIds)
  const curVal = curIds.reduce((a, id) => a + val(startupOption(id) ?? { id, heart: 0, monthly: 0 }), 0)

  // Telusuri SEMUA kombinasi (maks 4×4×3). Dulu per kategori satu per satu:
  // Roro (KPR + motor baru + kafe, hidup 5,6 jt dari gaji 5,8 jt) tidak pernah
  // bisa turun karena satu kategori saja belum cukup menutup defisit.
  let best: { ids: string[]; gain: number; naik: number; living: number } | null = null
  let cheapest: { ids: string[]; living: number } = { ids: curIds, living: curLiving }
  for (const a of lists[0]) for (const b of lists[1]) for (const c of lists[2]) {
    const ids = [a.id, b.id, c.id]
    const living = livingOf(ids)
    if (living < cheapest.living) cheapest = { ids, living }
    if (living > room) continue
    const gain = ids.reduce((sum, id) => sum + val(startupOption(id) ?? { id, heart: 0, monthly: 0 }), 0) - curVal
    if (!best || gain > best.gain) {
      let naik = 0
      for (let i = 0; i < 3; i++) if ((startupOption(ids[i])?.monthly ?? 0) > (startupOption(curIds[i])?.monthly ?? 0)) naik += 1
      best = { ids, gain, naik, living }
    }
  }
  if (!best) best = { ids: cheapest.ids, gain: 0, naik: 0, living: cheapest.living }
  if (best.ids.every((id, i) => id === curIds[i])) return null
  const picks: Record<string, string> = {}
  CATS.forEach((c, i) => { picks[c] = best!.ids[i] })

  // Turun (hemat): langsung diambil kalau biaya hidup sekarang di atas kemampuan.
  if (best.living < curLiving && curLiving > room) return picks
  // Naik: untung bersih harus sepadan biaya pindah, kas lega, dan tanpa utang.
  if (best.naik > 0 && (p.money < 1_500_000 || totalDebt(p) > 0)) return null
  return best.gain > 250_000 + best.naik * 150_000 ? picks : null
}

export function chooseAction(s: GameState, level: BotLevel = 'normal'): Intent {
  const p = s.players[s.current]
  if (s.phase === 'AWAIT_ROLL') return { type: 'roll' }
  if (s.phase === 'AWAIT_CARD') return { type: 'choose_option', optionIndex: bestOption(s, level) }

  const debt = totalDebt(p)
  if (level === 'pemula') return { type: 'end_turn' }

  const lifestyle = bestLifestyle(s, p, level)
  if (lifestyle) return { type: 'change_startup', picks: lifestyle }

  // Kerja sampingan (v3.13): keputusan pemain, 1× tiap 3 gajian, hati −1.
  // Bot ambil kalau kasnya memang mepet (di bawah bantalan 1,5 jt).
  if (p.money < 1_500_000) {
    const sj = sideJobFor(p.jobId)
    if (sj && p.laps >= 1 && (p.sideJobLap == null || p.laps - p.sideJobLap >= SIDE_JOB_EVERY)) {
      return { type: 'side_job' }
    }
  }

  if (p.money < 400_000 && p.loans.length < MAX_LOANS && debt < 2_500_000 && !inCreditBlock(p)) {
    return { type: 'take_loan', deckIndex: 0 }
  }
  if (debt > 0 && p.money > 3_000_000) {
    return { type: 'repay_loan', amount: Math.min(debt, p.money - 1_500_000) }
  }
  // Maksimal 3 barang. Beli tunai kalau mampu, kalau tidak kredit (DP + cicilan)
  // selama cicilan bulanannya muat di sisa bersih dan belum punya banyak cicilan.
  if (p.assets.length < 3) {
    const missing = ASSETS.find((x) => !p.assets.includes(x.id))
    if (missing) {
      if (p.money > missing.price + 1_500_000) {
        return { type: 'buy_asset', asset: missing.id }
      }
      const plan = creditPlan(missing)
      const monthlyLoad = p.installments.reduce((a, i) => a + i.monthly, 0) + plan.monthly
      // Eksperimen 30 Des 2026: bot terlalu agresif kredit (2 cicilan, load
      // 1,2 jt, buffer 800rb) → barang dijual paksa 50% saat tagihan datang,
      // sisa kredit jadi utang 15%/bln. Versi ketat (1 cicilan, load 800rb,
      // buffer 1,5 jt) menaikkan skor rata2 −Rp3,0 jt → −Rp0,1 jt.
      const roomy = p.money > plan.dp + 1_500_000 && monthlyLoad <= 800_000 && p.installments.length < 1 && totalCredit(p) < 4_000_000 && !inCreditBlock(p)
      if (roomy && level !== 'pemula') {
        return { type: 'buy_asset', asset: missing.id, credit: true }
      }
    }
  }
  return { type: 'end_turn' }
}

export function playGame(state: GameState, level: BotLevel = 'normal', maxTurns = 2000): GameState {
  let s = state
  let guard = 0
  while (s.phase !== 'GAME_END' && guard++ < maxTurns) {
    const p = s.players[s.current]
    const r: Result = applyIntent(s, p.id, chooseAction(s, level))
    if (!r.ok) {
      const end = applyIntent(s, p.id, { type: 'end_turn' })
      if (!end.ok) return s
      s = end.state
      continue
    }
    s = r.state
  }
  return s
}

export function finalScores(s: GameState) {
  return s.players.map((p) => ({
    id: p.id,
    job: p.jobId,
    score: score(p),
    fails: p.fails,
    debt: totalDebt(p)
  }))
}
