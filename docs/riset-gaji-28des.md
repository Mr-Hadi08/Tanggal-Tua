# Riset gaji untuk profesi Tanggal Tua — 28–29 Des 2026

Catatan pemilik: "riset mengenai gaji ASN (gaji pokok saja tidak ada yang 4jt)",
"gaji di game tidak boleh berbeda dengan dunia nyata", "riset dulu tentang gaji
rata-rata tiap pekerjaan", "tiap pekerjaan punya tingkat kesulitan (hati awal)".

## Angka yang dipakai di game (v1.9, 29 Des 2026)

| Profesi | Penghasilan/bln | Hati awal | Dasar riset |
|---|---|---|---|
| ASN | Rp6.500.000 | 7 | PP 5/2024: gaji pokok III/a Rp2.785.700 + tunjangan umum Rp185.000 + beras Rp72.420 + uang makan + tukin ±Rp2,5–4,6 jt → THP ±Rp5,5–7,6 jt. Diambil tengah Rp6,5 jt. |
| Guru PNS | Rp5.800.000 | 6 | Gaji pokok III/a Rp2.785.700 + tunjangan umum/beras + TPG 1× gaji pokok → ±Rp5,8 jt. |
| Guru PPPK | Rp4.600.000 | 6 | PPPK gol. V Rp2.511.500 + tunjangan → ±Rp4,6 jt. |
| Guru Swasta | Rp3.000.000 | 4 | BPS Agu 2024: rata-rata upah tenaga pendidik Rp2,86 jt; Indeed Rp3,49 jt → Rp3,0 jt. |
| Guru Honorer | Rp1.000.000 | 3 | BPS 2025: rata-rata guru honorer Rp980 rb/bln; IDEAS 2024: 74,3% di bawah Rp2 jt. → Rp1,0 jt. |
| Karyawan | Rp5.400.000 | 5 | UMP DKI Jakarta 2025 Rp5.396.761. |
| Ojek Online | Rp3.500.000–6.800.000 tidak tetap | 4 | Grab Apr 2025: Pejuang Rp3,74–4,08 jt · Ksatria Rp4,86–5,24 jt · Jawara Rp6,48–6,84 jt. Potong bensin & servis **Rp800.000**/bln. |
| Pedagang | Rp2.500.000–4.500.000 tidak tetap | 4 | Laba bersih warung kelontong Rp3,1–3,55 jt/bln → rentang Rp2,5–4,5 jt. |

## Perubahan dari v1.8 (28 Des)
- ASN 7,6 → **6,5 jt** (tengah rentang THP)
- Guru swasta 4,6 → **3,0 jt** (BPS Rp2,86 jt)
- Guru honorer 1,8 → **1,0 jt** (BPS Rp980rb)
- Karyawan 6,5 → **5,4 jt** (UMP DKI)
- Ojol 4,6–8,4 → **3,5–6,8 jt**, operasional 450rb → **800rb**
- Pedagang 4,5–8,5 → **2,5–4,5 jt**
- **Hati awal beda per profesi** (3–7) — pengganti hati 5 untuk semua.
- **Kartu risiko profesi** (onlyJobs): ojol 3, pedagang 2, karyawan 2, ASN 2, guru 1, honorer 1.

## Biaya hidup
Tabel pilihan awal dihitung untuk gaji acuan Rp6,5 jt (`GAJI_STANDAR`).
Untuk profesi lain biaya hidup diskalakan sebanding penghasilan (`scaleLiving`).
Contoh karyawan (gaji 5,4 jt): kost + ojol + warteg = Rp5,3 jt (dari 6,4 jt).

## Konsekuensi keseimbangan (sim 400 game 3 bulan, bot normal, 4 kursi)
ASN menang 88,5%, guru PNS 81% — gaji riset timpang. Gagal bayar 96,8% game.
Ini laporkan ke pemilik sebagai keputusan terbuka (bukan bug).
