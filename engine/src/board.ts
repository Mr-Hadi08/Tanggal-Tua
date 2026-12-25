// Papan kalender 28 petak. Petak 0 = Tanggal 25 (gajian / start).
// Distribusi: gajian 1, belanja 6, tagihan 5, sosial 4, kejadian 6, bank 4, warung 2.

import type { TileKind } from './types.ts'

export const BOARD_SIZE = 28

const LAYOUT: TileKind[] = [
  'gajian',   // 0  Tanggal 25 — gajian
  'belanja',  // 1
  'tagihan',  // 2
  'kejadian', // 3
  'sosial',   // 4
  'bank',     // 5
  'belanja',  // 6
  'warung',   // 7
  'tagihan',  // 8
  'kejadian', // 9
  'sosial',   // 10
  'belanja',  // 11
  'bank',     // 12
  'tagihan',  // 13
  'kejadian', // 14
  'belanja',  // 15
  'sosial',   // 16
  'warung',   // 17
  'tagihan',  // 18
  'kejadian', // 19
  'belanja',  // 20
  'bank',     // 21
  'tagihan',  // 22
  'kejadian', // 23
  'sosial',   // 24
  'belanja',  // 25
  'bank',     // 26
  'kejadian'  // 27
]

export const BOARD: readonly TileKind[] = LAYOUT

export const TILE_LABELS: Record<TileKind, string> = {
  gajian: 'Tanggal 25 — Gajian',
  belanja: 'Belanja',
  tagihan: 'Tagihan',
  sosial: 'Arisan',
  kejadian: 'Kejadian',
  bank: 'Bank / Pinjol',
  warung: 'Warung'
}

export function tileAt(pos: number): TileKind {
  const i = ((pos % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE
  return LAYOUT[i]
}

// Petak 1..27 dalam urutan kalender (0 = tanggal 25, lalu 26..31, 1..24).
export function tileDate(pos: number): number {
  const i = ((pos % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE
  if (i === 0) return 25
  return ((i + 24) % 31) + 1
}

export function countTiles(): Record<string, number> {
  const out: Record<string, number> = {}
  for (const k of LAYOUT) out[k] = (out[k] ?? 0) + 1
  return out
}
