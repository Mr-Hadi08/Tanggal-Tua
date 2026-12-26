// Gaya hidup bulanan — PILIHAN pemain, bukan tagihan otomatis.
//
// Semua pemain mulai sama: uang awal sama, gaji sama, tanpa cicilan.
// Satu-satunya potongan rutin tiap gajian adalah gaya hidup yang dipilih
// pemain sendiri (plus bunga pinjol dan cicilan barang — juga dari pilihan).
// Hemat menabung tanpa mengorbankan hati; Wajar hidup pas-pasan tapi hati naik;
// Sultan uangnya minus tapi hati paling senang.
//
// Angka di-tuning lewat simulasi (src/sim.ts): dengan gaji Rp6,5 jt,
// Hemat sisa +Rp0,6 jt/bln (hati 0), Wajar +Rp0,1 jt (hati +1), Sultan -Rp0,6 jt (hati +2).
// Keputusan pemilik 26 Des 2026: Hemat tidak lagi menghukum hati, karena dulu
// strategi berhemat justru kalah skor dari pemain yang gila kredit.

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
    heart: 0,
    note: 'Masak sendiri, transportasi umum, jarang jajan'
  },
  {
    id: 'wajar',
    name: 'Wajar',
    cost: 6_400_000,
    heart: 1,
    note: 'Kos standar, makan di warteg, sesekali jajan'
  },
  {
    id: 'sultan',
    name: 'Sultan',
    cost: 7_100_000,
    heart: 2,
    note: 'Kopi kekinian tiap hari, makan di luar, nongkrong'
  }
]

export const DEFAULT_LIFESTYLE: LifestyleId = 'wajar'

export function lifestyleById(id: string): LifestyleDef {
  return LIFESTYLES.find((l) => l.id === id) ?? LIFESTYLES[1]
}
