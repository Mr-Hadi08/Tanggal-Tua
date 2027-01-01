# Simulasi keseimbangan Tanggal Tua — v3.9 vs v3.8 (1 Jan 2027)

Metode: `node src/sim.ts 400 <bulan> normal 4` — 400 permainan per lama main, 4 kursi, bot normal, seed tetap (`g * 7919 + 13`).
v3.8 dijalankan dari worktree commit `5a9465b`, v3.9 dari `2383dc1` (HEAD). Data mentah: `C:\Users\User\tt-sim-v39\` (tidak ikut repo).

## Ringkasan

| Lama | Versi | Gagal bayar/pemain | Game ada gagal bayar | Skor rata-rata | Skor terendah | Skor tertinggi | Selisih juara–juru kunci |
|---|---|---|---|---|---|---|---|
| 3 bulan | v3.8 | 0,66 | 67,5% | Rp5.005.249 | −Rp12.660.000 | Rp14.887.000 | Rp10.077.018 |
| 3 bulan | **v3.9** | 0,65 | 66,0% | Rp3.804.877 | −Rp14.910.000 | Rp12.837.000 | Rp10.168.826 |
| 6 bulan | v3.8 | 1,52 | 83,3% | Rp8.634.298 | −Rp17.929.000 | Rp23.602.000 | Rp18.423.142 |
| 6 bulan | **v3.9** | 1,48 | 81,0% | Rp6.056.981 | −Rp20.179.000 | Rp19.632.000 | Rp17.450.866 |
| 12 bulan | v3.8 | 3,72 | 91,0% | Rp15.584.180 | −Rp23.911.400 | Rp41.392.000 | Rp34.120.841 |
| 12 bulan | **v3.9** | 3,63 | 91,0% | Rp9.578.509 | −Rp24.200.000 | Rp31.692.000 | Rp28.534.696 |

## 12 bulan — per pekerjaan (v3.9)

| Pekerjaan | Main | Menang | Win % | Skor rata2 | Gagal bayar | Hutang rata2 |
|---|---|---|---|---|---|---|
| guru_pns | 200 | 156 | 78.0% | Rp22.034.759 | 0.14 | Rp126.489 |
| guru_pppk | 200 | 48 | 24.0% | Rp15.283.303 | 0.83 | Rp480.998 |
| guru_swasta | 200 | 0 | 0.0% | Rp5.806.169 | 2.25 | Rp845.269 |
| guru_honorer | 200 | 0 | 0.0% | Rp−9.650.437 | 11.85 | Rp2.525.437 |
| asn | 200 | 72 | 36.0% | Rp16.108.832 | 0.46 | Rp437.233 |
| karyawan | 200 | 116 | 58.0% | Rp19.002.671 | 0.60 | Rp242.950 |
| ojol | 200 | 1 | 0.5% | Rp−3.177.865 | 11.73 | Rp1.774.061 |
| pedagang | 200 | 7 | 3.5% | Rp11.220.637 | 1.22 | Rp424.535 |

## 12 bulan — per pekerjaan (v3.8, pembanding)

| Pekerjaan | Main | Menang | Win % | Skor rata2 | Gagal bayar | Hutang rata2 |
|---|---|---|---|---|---|---|
| guru_pns | 200 | 171 | 85.5% | Rp31.638.053 | 0.10 | Rp157.844 |
| guru_pppk | 200 | 20 | 10.0% | Rp21.725.020 | 0.84 | Rp604.343 |
| guru_swasta | 200 | 0 | 0.0% | Rp3.439.306 | 2.29 | Rp977.193 |
| guru_honorer | 200 | 0 | 0.0% | Rp−9.637.148 | 12.57 | Rp2.567.651 |
| asn | 200 | 99 | 49.5% | Rp27.377.109 | 0.54 | Rp490.582 |
| karyawan | 200 | 107 | 53.5% | Rp28.833.540 | 0.73 | Rp334.739 |
| ojol | 200 | 3 | 1.5% | Rp12.762.972 | 11.56 | Rp1.836.285 |
| pedagang | 200 | 0 | 0.0% | Rp8.534.588 | 1.17 | Rp696.101 |

## Bacaan

- **Skor mengecil dan menyempit.** Rata-rata 12 bulan turun 39% (Rp15,58 jt → Rp9,58 jt), skor tertinggi Rp41,4 jt → Rp31,7 jt, selisih juara–juru kunci Rp34,1 jt → Rp28,5 jt. Penyebab utamanya plafon gengsi 20 poin: nilai gengsi maksimal kini Rp5 jt (dulu Rp18 jt).
- **Gagal bayar hampir tidak berubah** (3,72 → 3,63 per pemain di 12 bulan) meski denda lebih berat. Denda yang lebih besar mengenai pemain yang sudah bangkrut, jadi tidak menekan frekuensinya — yang turun justru skornya.
- **Persaingan antarprofesi lebih rata.** ASN turun dari 49,5% ke 36,0% kemenangan, Karyawan naik 53,5% → 58,0%, Guru PNS 85,5% → 78,0%, Guru PPPK 10,0% → 24,0%. ASN dulu diuntungkan gengsi tinggi (gaji besar untuk paket mahal); dengan plafon, keunggulannya mengecil.
- **Yang paling tertekan tetap sama:** guru honorer (skor rata-rata −Rp9,65 jt, gagal bayar 11,85×) dan ojol (−Rp3,18 jt, 11,73×). Perubahan v3.9 tidak menyentuh keduanya — dulu pun skornya sama.
- **Gengsi minimum bekerja:** Rex (paket termurah) kini dapat +1 poin tiap gajian, 12 poin di akhir (dulu 0). Empat kursi teratas 6 kursi berbagi plafon 20 poin.
