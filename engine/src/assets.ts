// Tanggal Tua — katalog aset. Data-driven: tambah barang cukup di daftar ini.
//
// Harga mengikuti standar pasar Indonesia (bukan angka main-main):
//   sepeda 1,5 jt · HP anak 2 jt · HP 3,5 jt · motor bekas anak 8 jt · TV 3,5 jt
//   kulkas 3,5 jt · laptop 9 jt · motor 18 jt · rumah 350 jt
//
// Karena harga pasar jauh di atas gaji bulanan (6–7 jt), barang bisa dibeli
// TUNAI (kalau uangnya ada) atau KREDIT: uang muka (DP) sekarang, sisanya
// dicicil tiap gajian selama `tenor` bulan dengan bunga flat per bulan.
//
// Kredit sengaja mahal (keputusan pemilik 26 Des 2026, setelah review 4 bot:
// kredit 2%/bln tenor 6 bulan = bunga total 0,8% sehingga kredit terasa gratis):
// bunga 1,5–2%/bulan dengan tenor 12–36 bulan seperti kredit barang di bank.
// Bunga yang benar-benar terasa: sepeda 2%/bln × 12 = 24%, rumah 1,2%/bln × 60.
// Denda telat: kalau cicilan gagal dibayar, satu kali gaji berikutnya +Rp150.000
// (lihat engine.ts) — memotong skor, bukan menambah utang baru.
//
// Barang ber-`group` 'anak' / 'rumah' bisa memicu kartu khusus di cards.ts.

import type { AssetId } from './types.ts'

export interface AssetDef {
  id: AssetId
  name: string
  price: number
  group: 'pribadi' | 'anak' | 'rumah'
  note: string
  /** Uang muka kredit (proporsi harga). */
  dpRate: number
  /** Lama cicilan dalam bulan. */
  tenor: number
  /** Bunga flat per bulan (proporsi pokok yang dibiayai). */
  flatRate: number
}

export interface CreditPlan {
  dp: number
  financed: number
  total: number
  monthly: number
  tenor: number
}

const k = (n: number) => Math.ceil(n / 1000) * 1000

// Urut dari termurah supaya bot & daftar tampil rapi.
export const ASSETS: AssetDef[] = [
  { id: 'sepeda', name: 'Sepeda', price: 1_500_000, group: 'anak', note: 'Sepeda buat anak sekolah.', dpRate: 0.2, tenor: 12, flatRate: 0.02 },
  { id: 'hp_anak', name: 'HP anak', price: 2_000_000, group: 'anak', note: 'HP pertama buat anak.', dpRate: 0.2, tenor: 12, flatRate: 0.02 },
  { id: 'hp', name: 'HP', price: 3_500_000, group: 'pribadi', note: 'HP pribadi.', dpRate: 0.2, tenor: 18, flatRate: 0.02 },
  { id: 'tv', name: 'TV', price: 3_500_000, group: 'rumah', note: 'TV ruang tamu.', dpRate: 0.2, tenor: 18, flatRate: 0.02 },
  { id: 'kulkas', name: 'Kulkas', price: 3_500_000, group: 'rumah', note: 'Kulkas dua pintu.', dpRate: 0.2, tenor: 18, flatRate: 0.02 },
  { id: 'motor_anak', name: 'Motor bekas anak', price: 8_000_000, group: 'anak', note: 'Motor bekas buat anak sekolah.', dpRate: 0.2, tenor: 24, flatRate: 0.02 },
  { id: 'laptop', name: 'Laptop', price: 9_000_000, group: 'pribadi', note: 'Laptop buat kerja.', dpRate: 0.2, tenor: 24, flatRate: 0.018 },
  { id: 'motor', name: 'Motor', price: 18_000_000, group: 'pribadi', note: 'Motor pribadi.', dpRate: 0.2, tenor: 36, flatRate: 0.015 },
  { id: 'rumah', name: 'Rumah', price: 350_000_000, group: 'rumah', note: 'Rumah sendiri (KPR).', dpRate: 0.1, tenor: 60, flatRate: 0.012 }
]

export const ASSET_BY_ID: Record<string, AssetDef> = Object.fromEntries(
  ASSETS.map((a) => [a.id, a])
)

export const ASSET_PRICES = Object.fromEntries(
  ASSETS.map((a) => [a.id, a.price])
) as Record<AssetId, number>

/** Rencana kredit: DP, pokok dibiayai, total bayar, cicilan per bulan. */
export function creditPlan(def: AssetDef): CreditPlan {
  const dp = k(def.price * def.dpRate)
  const financed = def.price - dp
  const total = Math.round(financed * (1 + def.flatRate * def.tenor))
  const monthly = k(total / def.tenor)
  return { dp, financed, total, monthly, tenor: def.tenor }
}

export function assetName(id: string): string {
  return ASSET_BY_ID[id]?.name ?? id
}
