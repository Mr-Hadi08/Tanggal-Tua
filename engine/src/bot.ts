// Bot heuristik. Dipakai untuk simulasi keseimbangan dan (nanti) mode solo vs AI.
// Deterministik: keputusan hanya bergantung pada state dan level bot.

import { applyIntent, ASSET_PRICES, ASSET_BY_ID, ASSETS, MAX_LOANS, score, totalDebt, totalCredit, allowedOptions } from './engine.ts'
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
  if (p.money < 400_000) return null
  const cur = p.startupChoices ?? []
  let picks: Record<string, string> | null = null
  let gain = 0
  for (const cat of CATS) {
    const list = allowedOptions(cat, p.jobId)
    const curId = cur.find((id) => id.startsWith(PREFIX[cat]))
    const old = list.find((o) => o.id === curId)
    let best = old ?? list[0]
    for (const o of list) {
      if (o.heart * 200_000 - o.monthly > best.heart * 200_000 - best.monthly) best = o
    }
    if (old && best.id !== old.id) {
      gain += (best.heart - old.heart) * 200_000 - (best.monthly - old.monthly)
      ;(picks ??= {})[cat] = best.id
    }
  }
  return gain > 250_000 ? picks : null
}

export function chooseAction(s: GameState, level: BotLevel = 'normal'): Intent {
  const p = s.players[s.current]
  if (s.phase === 'AWAIT_ROLL') return { type: 'roll' }
  if (s.phase === 'AWAIT_CARD') return { type: 'choose_option', optionIndex: bestOption(s, level) }

  const debt = totalDebt(p)
  if (level === 'pemula') return { type: 'end_turn' }

  const lifestyle = bestLifestyle(s, p, level)
  if (lifestyle) return { type: 'change_startup', picks: lifestyle }

  if (p.money < 400_000 && p.loans.length < MAX_LOANS && debt < 2_500_000) {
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
      const roomy = p.money > plan.dp + 800_000 && monthlyLoad <= 1_200_000 && p.installments.length < 2 && totalCredit(p) < 12_000_000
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
