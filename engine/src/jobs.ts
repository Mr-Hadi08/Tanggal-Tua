// Daftar pekerjaan Tanggal Tua — penghasilan, hati awal, dan risiko beda tiap profesi.
//
// Keputusan pemilik 28–29 Des 2026:
//   - Profesi DIUNDI SISTEM di awal (pemain tidak memilih).
//   - Tiap pekerjaan punya tingkat kesulitan sendiri → hati awal berbeda.
//   - Tiap pekerjaan punya risiko sendiri → kartu musibah khusus profesi (cards.ts, onlyJobs).
//   - Penghasilan mengikuti riset pasar (docs/riset-gaji-28des.md).
//
// Angka riset (28–29 Des 2026):
//   ASN            THP ±Rp5,5–7,6 jt (PP 5/2024: pokok III/a 2.785.700 + tunjangan umum,
//                  beras, uang makan, tukin ±2,5–4,6 jt) → dipakai Rp6,5 jt.
//   Guru PNS       Pokok III/a 2.785.700 + tunjangan + TPG 1× pokok → ±Rp5,8 jt.
//   Guru PPPK      Gaji PPPK gol. V 2.511.500 + tunjangan → ±Rp4,6 jt.
//   Guru Swasta    BPS Agu 2024: rata-rata upah tenaga pendidik Rp2,86 jt; Indeed Rp3,49 jt → Rp3,0 jt.
//   Guru Honorer   BPS 2025: rata-rata Rp980 rb/bln (IDEAS 2024: 74,3% di bawah Rp2 jt) → Rp1,0 jt.
//   Karyawan       UMP DKI 2025 Rp5.396.761 → Rp5,4 jt.
//   Ojol           Grab Apr 2025: Pejuang 3,74–4,08 jt · Ksatria 4,86–5,24 · Jawara 6,48–6,84 →
//                  tidak tetap Rp3,5–6,8 jt, potong bensin & servis Rp800 rb.
//   Pedagang       Laba bersih warung kelontong Rp3,1–3,55 jt → tidak tetap Rp2,5–4,5 jt.

import type { Job } from './types.ts'

/** Acuan tabel biaya hidup (tabel pilihan awal dihitung untuk gaji Rp6,5 jt). */
export const GAJI_STANDAR = 6_500_000
export const MODAL_AWAL = 2_000_000

/** Biaya bensin + servis motor ojol tiap gajian. */
export const OJOL_OPERASIONAL = 800_000
export const OJOL_VARIABLE = { min: 3_500_000, max: 6_800_000 }
export const PEDAGANG_VARIABLE = { min: 2_500_000, max: 4_500_000 }
/** Gaji acuan (rata-rata) penghasilan tidak tetap — dipakai untuk skala biaya hidup. */
export const OJOL_GAJI = 5_150_000
export const PEDAGANG_GAJI = 3_500_000

export const JOBS: Job[] = [
  { id: 'guru_pns', name: 'Guru PNS', gaji: 5_800_000, uangAwal: MODAL_AWAL, heartAwal: 6, risiko: 'Penghasilan tetap; risiko paling kecil, tapi kenaikan gaji lambat.' },
  { id: 'guru_pppk', name: 'Guru PPPK', gaji: 4_600_000, uangAwal: MODAL_AWAL, heartAwal: 6, risiko: 'Kontrak per 5 tahun — kalau tidak diperpanjang, penghasilan hilang.' },
  { id: 'guru_swasta', name: 'Guru Swasta', gaji: 3_000_000, uangAwal: MODAL_AWAL, heartAwal: 4, risiko: 'Digaji yayasan; jam mengajar bisa dipotong kalau murid sepi.' },
  { id: 'guru_honorer', name: 'Guru Honorer', gaji: 1_000_000, uangAwal: MODAL_AWAL, heartAwal: 3, risiko: 'Honor kecil dan sering telat; tanpa tunjangan.' },
  { id: 'asn', name: 'ASN', gaji: 6_500_000, uangAwal: MODAL_AWAL, heartAwal: 7, risiko: 'Penghasilan tetap dan besar; risiko paling ringan.' },
  { id: 'karyawan', name: 'Karyawan', gaji: 5_400_000, uangAwal: MODAL_AWAL, heartAwal: 5, risiko: 'Rawan lembur tanpa upah dan PHK.' },
  { id: 'ojol', name: 'Ojek Online', gaji: OJOL_GAJI, uangAwal: MODAL_AWAL, heartAwal: 4, variable: OJOL_VARIABLE, operasional: OJOL_OPERASIONAL, risiko: 'Penghasilan harian naik-turun; bensin & servis Rp800rb; rawan motor mogok dan akun suspend.' },
  { id: 'pedagang', name: 'Pedagang', gaji: PEDAGANG_GAJI, uangAwal: MODAL_AWAL, heartAwal: 4, variable: PEDAGANG_VARIABLE, risiko: 'Omzet ikut musiman; dagangan bisa busi dan gerobak rusak.' }
]

/** Teks status guru (untuk layar pilih awal). */
export const GURU_STATUS: Record<string, { name: string; gaji: number; text: string; heartAwal: number; risiko: string }> = {
  guru_pns: { name: 'Guru PNS', gaji: 5_800_000, heartAwal: 6, risiko: 'Penghasilan tetap; risiko paling kecil.', text: 'Gaji pokok III/a Rp2,79 jt + tunjangan umum, beras, TPG ±1× gaji pokok → ±Rp5,8 jt.' },
  guru_pppk: { name: 'Guru PPPK', gaji: 4_600_000, heartAwal: 6, risiko: 'Kontrak per 5 tahun.', text: 'PPPK golongan V Rp2,51 jt + tunjangan → ±Rp4,6 jt.' },
  guru_swasta: { name: 'Guru Swasta', gaji: 3_000_000, heartAwal: 4, risiko: 'Jam mengajar bisa dipotong.', text: 'Yayasan; BPS: rata-rata upah tenaga pendidik Rp2,86 jt → Rp3,0 jt.' },
  guru_honorer: { name: 'Guru Honorer', gaji: 1_000_000, heartAwal: 3, risiko: 'Honor kecil, sering telat.', text: 'Dibayar per jam pelajaran; BPS 2025: rata-rata Rp980 rb/bln → Rp1,0 jt.' }
}

export const GURU_IDS = Object.keys(GURU_STATUS)

export const JOB_IDS = JOBS.map((j) => j.id)

/** Semua id profesi yang sah dipilih pemain. */
export const ALL_JOB_IDS = [...GURU_IDS, 'asn', 'karyawan', 'ojol', 'pedagang']

export function jobById(id: string): Job {
  const st = GURU_STATUS[id]
  if (st) return { id, name: st.name, gaji: st.gaji, uangAwal: MODAL_AWAL, heartAwal: st.heartAwal, risiko: st.risiko }
  const j = JOBS.find((x) => x.id === id)
  if (j) return j
  // Data lama: jobId 'guru' tanpa status → anggap guru swasta.
  if (id === 'guru') return { id: 'guru', name: 'Guru', gaji: 3_000_000, uangAwal: MODAL_AWAL, heartAwal: 4, risiko: 'Guru swasta.' }
  return JOBS[0]
}
