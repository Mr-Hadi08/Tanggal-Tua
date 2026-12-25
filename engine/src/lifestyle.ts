// Gaya hidup bulanan — PILIHAN pemain, bukan tagihan otomatis.
//
// Semua pemain mulai sama: uang awal sama, gaji sama, tanpa cicilan.
// Satu-satunya potongan rutin tiap gajian adalah gaya hidup yang dipilih
// pemain sendiri (plus bunga pinjol dan cicilan barang — juga dari pilihan).
// Hemat hemat uang tapi hati terkuras; Sultan hati senang tapi uang tipis.
//
// Angka di-tuning lewat simulasi (src/sim.ts): dengan gaji Rp6,5 jt,
// Hemat sisa +Rp0,6 jt/bln (hati -1), Wajar +Rp0,1 jt, Sultan -Rp0,6 jt (hati +1).

import type { LifestyleId } from './types.ts'

export interface LifestyleDef {
  id: LifestyleId
  name: string
  cost: number
  /** Perubahan hati tiap gajian. */
  heart: number
  note: string
}

export const LIFESTYLES: LifestyleDef[] = [
  {
    id: 'hemat',
    name: 'Hemat',
    cost: 5_900_000,
    heart: -1,
    note: 'Masak sendiri, transportasi umum, jarang jajan'
  },
  {
    id: 'wajar',
    name: 'Wajar',
    cost: 6_400_000,
    heart: 0,
    note: 'Kos standar, makan di warteg, sesekali jajan'
  },
  {
    id: 'sultan',
    name: 'Sultan',
    cost: 7_100_000,
    heart: 1,
    note: 'Kopi kekinian tiap hari, makan di luar, nongkrong'
  }
]

export const DEFAULT_LIFESTYLE: LifestyleId = 'wajar'

export function lifestyleById(id: string): LifestyleDef {
  return LIFESTYLES.find((l) => l.id === id) ?? LIFESTYLES[1]
}
