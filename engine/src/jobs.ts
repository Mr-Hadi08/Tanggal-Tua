// Daftar pekerjaan — penanda peran pemain.
//
// Prinsip (pemilik, 23 Des 2026): semua pemain mulai dengan awal dan modal
// yang sama, seperti Monopoli. Jadi gaji dan uang awal SERAGAM untuk semua
// pekerjaan; tidak ada tagihan/cicilan bawaan di awal permainan.
// Pengeluaran lahir dari pilihan pemain: gaya hidup (lifestyle.ts), kredit
// aset (assets.ts), pinjol, dan kartu yang diambil di papan.

import type { Job } from './types.ts'

export const GAJI_STANDAR = 6_500_000
export const MODAL_AWAL = 2_000_000

export const JOBS: Job[] = [
  { id: 'guru', name: 'Guru', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL },
  { id: 'karyawan', name: 'Karyawan', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL },
  { id: 'ojol', name: 'Ojek Online', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL },
  { id: 'pedagang', name: 'Pedagang', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL },
  { id: 'asn', name: 'ASN', gaji: GAJI_STANDAR, uangAwal: MODAL_AWAL }
]

export const JOB_IDS = JOBS.map((j) => j.id)

export function jobById(id: string): Job {
  return JOBS.find((j) => j.id === id) ?? JOBS[0]
}
