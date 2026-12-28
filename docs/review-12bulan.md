# Review simulasi 12 bulan — kompilasi (28 Des 2026)

Simulasi: 6 kursi (Hadi, Sinta, Roro, Rex, Kira, Bimo), seed 20261228, 237 giliran, 1.437 baris catatan.
Review masuk: **kelima bot** — Bimo (juara 4), Sinta (juara 2), Roro (juara 6), Kira (juara 3), Rex (juara 1).
Catatan: Rex, Kira, Roro-semula, dan Sinta-semula sempat kena HTTP 429 (batas kecepatan provider); diulang bergiliran sampai semua menjawab. Bimo dan Roro membuka situs live dan main sendiri; Sinta, Rex, dan Kira menilai dari log.

## Hasil akhir

| Posisi | Kursi | Pilihan awal (biaya/bln) | Kekayaan bersih | Hati | Gagal bayar | Skor |
|---|---|---|---|---|---|---|
| 1 | Rex (ojol) | numpang + sepeda + masak (Rp4,9 jt) | Rp11.228.000 | 9 | 0× | Rp13.028.000 |
| 2 | Sinta (guru) | kontrakan + motor bekas + warteg (Rp6,25 jt) | Rp1.080.000 | 9 | 0× | Rp2.880.000 |
| 3 | Kira (karyawan) | kost + motor bekas + warteg (Rp6,15 jt) | Rp1.526.000 | 10 | 1× | Rp2.526.000 |
| 4 | Bimo (pedagang) | kontrakan + ojol + kafe (Rp6,75 jt) | −Rp2.580.000 | 1 | 4× | −Rp6.380.000 |
| 5 | Hadi (karyawan) | kost + ojol + warteg (Rp6,4 jt) | Rp0 | 5 | 14× | −Rp13.000.000 |
| 6 | Roro (ASN) | KPR + motor baru + kafe (Rp7,3 jt) | −Rp850.000 | 4 | 32× | −Rp32.050.000 |

## P1 — Bug / desain rusak (diverifikasi di engine.ts)

1. **Permainan tidak berhenti di gajian ke-12.** Setelah "sudah menyelesaikan 12 bulan", petak masih diresolve → tagihan & gagal bayar (Bimo g.212: −Rp780rb, −2♥; −Rp1,4 jt total). Kira g.234: masih mendarat di tagihan "Gigi sakit" lalu ambil pinjol & kredit sepeda. Rex g.224: setelah "selesai" mendarat di gajian. `payday` hanya menyetel `GAME_END` kalau semua pemain sudah selesai; giliran pemain yang belum habis masih jalan.
2. **Denda telat dihitung sebelum aset dijual.** `payday` mengecek `p.money < due` sebelum `payMoney` menjual aset → denda Rp150rb tetap ditagih walau cicilan tertutup di giliran yang sama (Bimo g.026). **Terverifikasi di kode: `lateFees += LATE_FEE` ditulis sebelum `payMoney(s, p, -due)`.**
3. **Label bulan off-by-one.** `monthOf = laps + 1` → gajian pertama "bulan 2" (Bimo g.014, Kira g.025), terakhir "bulan 13" (Kira g.234, Rex g.224). **Terverifikasi: `return p.laps + 1`.**
4. **Arbitrase jual otomatis (Kira — TERKONFIRMASI di engine.ts).** Di `payMoney`, aset yang dijual otomatis memberi `cash = floor(ASSET_PRICES/2)` PENUH tanpa memotong sisa cicilan — beda dari `sell_asset` manual (`net = cash − inst.remaining`). Contoh Kira: Sepeda DP Rp300rb + 1 cicilan Rp124rb → dijual Rp750rb (g.031, g.037); HP anak DP Rp400rb + 1 cicilan Rp166rb → dijual Rp1.000.000 (g.049). Sisa cicilan diampuni. Bisa dieksploitasi: kredit → 1 cicilan → biarkan tagihan menjualnya.
5. **Pool arisan tidak di-reset saat kartu arisan bukan "dapat" (Kira — TERKONFIRMASI).** `s.pool = 0` hanya di cabang `gets`; kartu "Setoran telat"/"Tuan rumah arisan"/"Teman menang arisan"/"Arisan batal" membiarkan pool menumpuk: Kira menang Rp1.500.000 di g.121 padahal target cair Rp900rb. "Tuan rumah arisan" juga menagih Rp250rb ke pemain yang tidak menang.
6. **Cicilan terbuang.** Gajian membayar cicilan lalu asetnya dijual di giliran yang sama (Bimo g.164 Sepeda, g.182 HP anak; g.026, g.056, g.164, Kulkas g.080).
7. **Pelunasan pokok pinjol tidak tercatat.** Bunga turun 270→240→210→180rb tanpa satu baris pun tentang pokok (auto Rp200rb/gajian lewat `MIN_PRINCIPAL_PAY`). Bukan "pokok tak wajib dicicil" — pokok memang turun, lognya saja yang diam.
8. **Musibah berat bernilai negatif di log.** `heavyMusibah` menghitung `before − money` padahal saldo sudah minus → "hilang Rp−650.000" (Roro g.77, 3× dalam satu giliran). Log = `before - p.money` setelah `p.money = max(0, money − HEAVY_HIT)`.
9. **Petak Bank hanya tulisan.** `case 'bank'` cuma menulis "di bank — bisa ambil pinjol, lunasi, atau beli aset" lalu `AWAIT_ACTION`. Tidak ada aksi khusus petak (Rex mendarat 6–9×, Kira 5×, Roro 5×). Catatan: tombol Pinjol/Lunasi/Aset sebenarnya selalu ada di bar aksi, dan modal "Bayar pinjol" menerima jumlah bebas — jadi keluhan "tidak ada menu lunasi sebagian" tidak tepat; bot hanya tidak memakainya.

## P2 — Keseimbangan

10. **Hati ×Rp200rb terlalu murah.** Semua dilema jadi "bayar < Rp200rb untuk +1♥? ambil" (Bimo); kafe (+Rp250rb×12 = Rp3 jt) dibayar untuk +1♥ senilai Rp200rb → pilihan "nyaman" selalu kalah (Bimo, Roro). Kira: "rasional untuk tidak peduli".
11. **Gagal bayar Rp1 jt = 5× nilai hati** → hati jadi dekorasi (Bimo, Kira). Gagal bayar dobel (skor −Rp1 jt + hati −2 ≈ −Rp1,4 jt) padahal sisa rutin cuma Rp350rb (Roro). Rex: "terlalu longgar di bawah, terlalu kejam di atas" — 32× gagal bayar hanya −Rp1 jt per kejadian.
12. **Biaya hidup 4,9–7,3 jt vs gaji 6,5 jt**: hanya kombinasi termurah yang punya ruang menabung. Roro: "sejak giliran 29 tidak ada satu keputusan pun yang bisa membalik keadaan". Sinta: "hasil saya lebih ditentukan pilihan awal". Rex: "setelah itu 12 bulan jadi aritmetika, bukan permainan".
13. **Spiral gagal bayar**: gagal bayar per komponen (biaya hidup, bunga, cicilan) bisa 3–4× per gajian → hati 0 → musibah berat → gagal lagi. Roro 32×, Hadi 14×. Usul Roro: maksimal 1× per gajian, denda flat −Rp300rb.
14. **Kredit-jual-sepeda berulang**: sepeda kredit → dijual → kredit lagi (Roro 4×, Bimo 3×, Kira 4×: g.007, 031, 061, 234). Perlu gerbang: blokir kredit/pinjol bila cicilan > 30% sisa gajian atau biaya hidup > gaji; larang beli kredit ulang barang yang sama dalam 3 bulan.
15. **Arisan tanpa risiko gagal setor** (setor Rp300rb, cair Rp900rb, tapi pool bocor jadi Rp1,5jt). Pinjol sudah dibatasi `MAX_LOANS = 2` — keluhan "tanpa batas" tidak tepat.
16. **Kredit terlalu murah**: 1,2–2%/bln flat = ±22%/tahun (Kira, Rex). Denda telat ada (Rp150rb) tetapi kena logika no.2.
17. **Kebijakan 7 kartu diulang 12 gajian** → hafalan (Sinta, Bimo, Rex). "Pajak kendaraan naik" hanya kena yang punya motor/motor_anak (`needsAsset`), jadi ojol seperti Rex tidak kena padahal naik motor tiap hari (Rex g.084: "tidak kena" — bukan kabar baik, salah sasaran). Nominal selalu −Rp150–250rb, tak pernah membalik keputusan (Kira, Rex).
18. **Aset dijual otomatis** (Sepeda g.026/056/164, Kulkas g.080) menjengkelkan — perlu konfirmasi atau urutan jual yang bisa dipilih (Bimo).

## P3 — UI/UX

19. Toko tidak menampilkan total bayar + bunga efektif per barang; HP/TV/Kulkas harga identik (Bimo).
20. Onboarding 10+ poin → ringkas ≤5 poin (Sinta).
21. Kartu pilih awal 3 kolom terlalu padat di layar sempit → satu kolom di mobile (Sinta).
22. Slip gajian tidak memuat bunga pinjol dan cicilan; "Sisa bulan ini −Rp1.050.000" ditampilkan sebagai sisa; harus klik "Lanjut" berkali-kali (Roro).
23. Salinan bentrok: "Lima menit, cukup" vs "20–35 menit" (Bimo).
24. Satu pemain bisa dapat dua gelar (sim ini Bot Bimo: "Anak pinjol" + "Korban gajian mampir"; sim 6 bulan Roro: "Sultan" + "Paling tenang").
25. "😊 Reaksi" di kanan judul mengganggu hierarki; panel lawan memakan ruang saat giliran sendiri (Sinta, Kira).
26. Kurang: tampilan hasil penjualan aset sebelum klik dan riwayat cicilan per barang (Kira); log bisa dibaca ulang dengan alasan tiap angka (Rex).
27. Cold start Render lama (503) (Bimo, Roro).

## Suara

- **Bimo**: "Terpaksa berpikir hanya di layar awal — preview 'Defisit' jujur tapi terasa jebakan." Mau main lagi sekali asal P1 no.1–3 benar.
- **Sinta**: "Hasil saya lebih ditentukan pilihan awal daripada keputusan." Mau main lagi dengan pilihan hemat untuk menguji.
- **Roro**: "Hasil ini lahir dari angka pilihan awal, bukan dari main." Mau main lagi — tapi 1 bulan, bukan 12; setelah bulan ke-4 tidak ada lagi yang bisa dipilih.
- **Kira**: "Bersih Rp1,5 jt meski hati 10 — pilihan awal memakan 95% gaji." Mau main lagi 12 bulan asal arbitrase ditutup dan kredit punya gradasi bunga.
- **Rex**: "Kemenangan ini ditentukan di layar pilih awal, bukan di keputusan sepanjang tahun. Numpang + sepeda + masak = satu-satunya kombinasi yang menyisakan Rp1,6 jt/bln. Setelah itu 12 bulan jadi aritmetika." Mau main lagi **3 bulan, bukan 12** — "setelah pilihan awal papan jadi jalur lurus".

## Klaim yang tidak lolos verifikasi

- **Kira: "jual aset tidak memutus cicilan; saya membayar aset dua kali."** Log Kira g.031, g.037, g.049, g.231 selalu diikuti baris `Cicilan <aset> dihentikan — barangnya sudah terjual.` Kode `payMoney` menghapus `inst` dari `p.installments`. Yang terjadi justru sebaliknya: sisa cicilan **diampuni** (lihat no.4) dan ia bisa mengkredit ulang barang yang sama.
- **Kira: "tidak ada menu lunasi sebagian / bank tanpa aksi."** `repay_loan` menerima jumlah bebas dan tombol "Lunasi" ada di bar aksi (modal "Bayar pinjol", input jumlah); rekor 0× memakainya adalah perilaku bot, bukan menu yang hilang. Petak Bank sendiri memang tanpa aksi (no.9).
- **Kira: "pokok tak wajib dicicil."** `MIN_PRINCIPAL_PAY = 200_000` memotong pokok tiap gajian (bunga 270→240→210→180 membuktikannya); yang hilang hanya lognya (no.7).
- **Kira: "pinjol tanpa batas jumlah."** `MAX_LOANS = 2`.
- **Rex: "Pajak kendaraan naik tidak kena ojol"** — benar di log (g.084) karena `needsAsset: ['motor','motor_anak']`; ini temuan desain, bukan bug.

## Ringkasan prioritas yang paling sering disebut (frekuensi suara)

| # | Usul | Disebut oleh |
|---|---|---|
| 1 | Tutup spiral gagal bayar (maks 1×/gajian, denda flat) | Roro, Rex, Bimo |
| 2 | Hati dihargai lebih (×500rb) atau gagal bayar Rp500rb | Bimo, Roro, Kira, Sinta |
| 3 | Seimbangkan pilihan awal — lebih dari satu jalur bisa menabung | Rex, Sinta, Roro, Bimo |
| 4 | Perbaiki arisan (reset pool, cap, konsekuensi setor telat) | Kira, Rex, Sinta |
| 5 | Tutup arbitrase jual otomatis & larang kredit ulang | Kira, Roro, Bimo |
| 6 | Isi petak Bank / beri aksi nyata | Rex, Kira, Roro |
| 7 | Kebijakan pemerintah: lebih banyak kartu, kena sesuai profesi | Sinta, Bimo, Rex, Kira |
| 8 | Toko: total bayar + bunga; label HP/TV/Kulkas | Bimo, Kira |
| 9 | Onboarding ≤5 poin; kartu pilih awal 1 kolom di mobile | Sinta |
| 10 | Slip gajian memuat bunga & cicilan; satu tombol lanjut | Roro |


## Status perbaikan — 28 Des 2026 (P1 no. 1–4)

Sudah diperbaiki di engine.ts (v1.7), 67 test lulus, live di tanggal-tua.onrender.com:

1. **Berhenti di gajian terakhir** — setelah «sudah menyelesaikan N bulan», petak tidak di-resolve lagi; giliran langsung pindah (atau GAME_END). `payday` mengembalikan true kalau bulan pemain itu habis.
2. **Denda telat setelah jual paksa** — `payMoney` mengembalikan kekurangan; denda Rp150rb hanya dicatat kalau masih kurang setelah aset dijual.
3. **Label bulan** — `payday` memakai nomor lap yang baru selesai: gajian pertama "bulan 1", terakhir "bulan N".
4. **Arbitrase jual paksa ditutup** — aset kredit yang dijual paksa melunasi sisa kreditnya dulu (sama seperti jual manual); kelebihan hasil jual tidak dihitung ganda; sisa hasil jual tetap milik pemain.

Efek samping (jujur): dulu `payMoney` mengkredit penuh hasil jual tanpa memotong tagihan — subsidi diam-diam. Setelah dibetulkan, sim 400 game 3 bulan: gagal bayar 93,3% (sebelum 40,8%), skor rata² Rp60rb (sebelum Rp2,01 jt). Perlu tuning P2 (spiral gagal bayar, hati, pilihan awal).

## Catatan pemilik — 28 Des 2026 (ronde berikutnya)

1. Ojol tidak mungkin bersepeda — transportasi harus cocok dengan pekerjaan.
2. Penghasilan ojol tidak menentu.
3. Ojol butuh bensin dan servis motor.
4. Riset gaji ASN: gaji pokok (bukan tunjangan) tidak ada yang 4 juta.
5. Bulan ke-2: pemain merasakan akibat pilihan awal; beri pilihan tetap atau ganti preferensi.
6. Guru punya 4 status (PNS, PPPK, honorer, swasta) dengan gaji/penghasilan berbeda.
7. Kerjakan P1 no. 1–4 dulu (sudah).


## Status perbaikan — 28 Des 2026 (catatan pemilik 1–6, v1.8)

1. **Ojol tidak mungkin bersepeda** — opsi transportasi dibatasi per pekerjaan (`onlyJobs` di cards.ts; `allowedOptions` di engine.ts). Ojol hanya motor; sepeda & ojek-penumpang untuk profesi lain.
2. **Penghasilan ojol tidak menentu** — `job.variable` {min 4.600.000, max 8.400.000}; diundi tiap gajian (kelipatan 50rb). Pedagang juga: 4,5–8,5 jt.
3. **Ojol butuh bensin & servis motor** — `OJOL_OPERASIONAL = 450.000` dipotong tiap gajian (log "Bensin & servis motor Rp450.000 dibayar", masuk slip gajian).
4. **Gaji pokok ASN tidak ada yang Rp4 jt** — riset PP 5/2024: III/a Rp2.785.700. Game kini pakai *penghasilan bulanan*: ASN Rp7,6 jt (pokok 2,79 + tunjangan umum/beras + tukin), lihat docs/riset-gaji-28des.md.
5. **Bulan ke-2: pilih tetap atau ganti preferensi** — intent `change_startup` (sekali saja, mulai laps ≥ 1, biaya pindah Rp200rb); tombol "Ganti pilihan hidup" muncul di bar aksi mulai bulan ke-2; modal pilih ulang.
6. **Guru 4 status** — guru_pns Rp5,8 jt · guru_pppk Rp4,6 jt · guru_swasta Rp4,6 jt · guru_honorer Rp1,8 jt. Dipilih lewat `status` di setup atau jobId langsung.
7. (Selesai sebelumnya: P1 no. 1–4, v1.7.)

**Tuning ikutan (28 Des):** biaya hidup diskalakan dengan penghasilan (`scaleLiving`: tabel untuk gaji Rp6,5 jt → honorer bayar ±Rp1,77 jt). Tabel pilihan awal kembali ke angka asli (kost 1,2 jt · warteg 500rb · tr_ojol 450rb).

**Hasil:** 75 test lulus (8 test baru profesi.test.ts + test lama disesuaikan). Sim 400 game 3 bulan: gagal bayar 96%, skor rata² −Rp705rb; win 88% ASN, 76% guru PNS, 10% pedagang, 9% PPPK, 8,5% karyawan, 3,5% honorer, 2,5% guru swasta & ojol. Masih perlu tuning: upah yang mengikuti profesi membuat ASN terlalu dominan dan ojol/guru swasta nyaris tak menang.

## Catatan pemilik — 29 Des 2026 (v1.9)

1. Profesi diundi sistem, bukan dipilih pemain (2–5 sebab Sinta diundang main). "Diawal memilih pekerjaan ya? gimana kalau random yang dipilihkan sistem".
2. Berapa pekerjaan tersedia? → 8 profesi (5 jenis): 4 status guru, ASN, karyawan, ojol, pedagang.
3. Tiap pekerjaan punya tingkat kesulitan masing-masing → hati awal berbeda.
4. Tiap pekerjaan punya risiko dan penghasilan masing-masing; gaji tidak boleh beda dari dunia nyata.
5. Riset dulu gaji/penghasilan rata-rata tiap pekerjaan.

### Yang dibuat (v1.9)
- **Profesi diundi sistem**: `rollJob()` di app.js (Math.random dari JOBS); dropdown profesi di layar setup & Solo dihapus. Setup engine memang sudah acak saat jobId kosong.
- **Hati awal per profesi** (`Job.heartAwal`): asn 7, guru_pns 6, guru_pppk 6, karyawan 5, guru_swasta 4, ojol 4, pedagang 4, guru_honorer 3. `setup()` memakai `job.heartAwal ?? 5`.
- **Kartu risiko profesi** (`Card.onlyJobs`, `cardPool` filter): musibah 11 kartu baru — ojol 3 (mogok, suspend, ban), pedagang 2, karyawan 2, asn 2, guru 1 (semua status), honorer 1. Total kartu 108 → 119; musibah 21 → 32.
- **Gaji mengikuti riset** (docs/riset-gaji-28des.md): ASN 6,5 jt; guru PNS 5,8; PPPK 4,6; swasta 3,0; honorer 1,0; karyawan 5,4 (UMP DKI); ojol 3,5–6,8; pedagang 2,5–4,5; operasional ojol 800rb.
- **Risiko tampil** di layar pilih awal (`job.risiko`).
- 81 test lulus (6 test baru profesi2.test.ts). Sim 400 game 3 bulan: gagal bayar 96,8%; ASN menang 88,5%, guru PNS 81% — keputusan terbuka: gaji riset timpang; mungkin perlu tuning (mis. jam kerja/uang lembur berbeda, atau hati awal lebih berat untuk ASN).

