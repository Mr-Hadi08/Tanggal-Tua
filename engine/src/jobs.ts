// Daftar pekerjaan — penghasilan berbeda per pekerjaan dan per status guru.
//
// Keputusan pemilik 28 Des 2026 (catatan 1–6):
//  1. Ojol tidak mungkin bersepeda → transportasi dibatasi per pekerjaan (cards.ts onlyJobs).
//  2. Penghasilan ojol tidak menentu → variable: diundi tiap gajian.
//  3. Ojol butuh bensin & servis motor → operasional Rp450rb tiap gajian.
//  4. Gaji pokok ASN (PP 5/2024) tidak ada yang Rp4 jt.
//  6. Guru 4 status: PNS, PPPK, honorer, swasta — beda penghasilan.
//
// Sumber angka (riset 28 Des 2026):
//  - PNS III/a gaji pokok Rp2.785.700 (PP 5/2024) + tunjangan umum Rp185.000
//    + tunjangan beras Rp72.420 + tunjangan kinerja ±Rp4,6 jt → ASN ±Rp7,6 jt.
//  - Guru PNS: Gaji pokok 2,79 jt + tunjangan umum & beras + TPG (1× gaji pokok) → ±5,8 jt.
//  - Guru PPPK: gaji PPPK gol. V Rp2.511.500 + tunjangan → ±Rp4,6 jt.
//  - Guru swasta (yayasan): sekitar UMR → ±Rp4,6 jt.
//  - Guru honorer: dibayar per jam pelajaran; Rp300rb–1,5 jt di lapangan → Rp1,8 jt.
//  - Karyawan: Rp6,5 jt (tetap, angka lama).
//  - Ojol: tidak tetap, 4,6–8,4 jt (rata ±6,5 jt), potong bensin & servis Rp450rb.
//  - Pedagang: omzet tidak tetap, 4,5–8,5 jt.

import type { Job } from './types.ts'

export const GAJI_STANDAR = 6_500_000
export const MODAL_AWAL = 2_000_000

/** Biaya bensin + servis motor ojol tiap gajian. */
export const OJOL_OPERASIONAL = 450_000
export const OJOL_VARIABLE = { min: 4_600_000, max: 8_400_000 }
export const PEDAGANG_VARIABLE = { min: 4_500_000, max: 8_500_000 }

export const JOBS: Job[] = [
  { id: 'guru_pns', name: 'Guru PNS', gaji: 5_800_000, uangAwal: MODAL_AWAL },
  { id: 'guru_pppk', name: 'Guru PPPK', gaji: 4_600_000, uangAwal: MODAL_AWAL },
  { id: 'guru_swasta', name: 'Guru Swasta', gaji: 4_600_000, uangAwal: MODAL_AWAL },
  { id: 'guru_honorer', name: 'Guru Honorer', gaji: 1_800_000, uangAwal: MODAL_AWAL },
  { id: 'asn', name: 'ASN', gaji: 7_600_000, uangAwal: MODAL_AWAL },
  { id: 'karyawan', name: 'Karyawan', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL },
  { id: 'ojol', name: 'Ojek Online', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL, variable: OJOL_VARIABLE, operasional: OJOL_OPERASIONAL },
  { id: 'pedagang', name: 'Pedagang', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL, variable: PEDAGANG_VARIABLE }
]

/** Teks status guru (untuk layar pilih awal). */
export const GURU_STATUS: Record<string, { name: string; gaji: number; text: string }> = {
  guru_pns: { name: 'Guru PNS', gaji: 5_800_000, text: 'Gaji pokok III/a Rp2,79 jt + tunjangan umum, beras, TPG ±1× gaji pokok → ±Rp5,8 jt.' },
  guru_pppk: { name: 'Guru PPPK', gaji: 4_600_000, text: 'PPPK golongan V Rp2,51 jt + tunjangan → ±Rp4,6 jt.' },
  guru_swasta: { name: 'Guru Swasta', gaji: 4_600_000, text: 'Yayasan, sekitar UMR. ±Rp4,6 jt.' },
  guru_honorer: { name: 'Guru Honorer', gaji: 1_800_000, text: 'Dibayar per jam pelajaran, tanpa tunjangan. ±Rp1,8 jt.' }
}

export const GURU_IDS = Object.keys(GURU_STATUS)

export const JOB_IDS = JOBS.map((j) => j.id)

/** Semua id profesi yang sah dipilih pemain. */
export const ALL_JOB_IDS = [...GURU_IDS, 'asn', 'karyawan', 'ojol', 'pedagang']

export function jobById(id: string): Job {
  const st = GURU_STATUS[id]
  if (st) return { id, name: st.name, gaji: st.gaji, uangAwal: MODAL_AWAL }
  const j = JOBS.find((x) => x.id === id)
  if (j) return j
  // Data lama: jobId 'guru' tanpa status → anggap guru swasta.
  if (id === 'guru') return { id: 'guru', name: 'Guru', gaji: 4_600_000, uangAwal: MODAL_AWAL }
  return JOBS[0]
}
