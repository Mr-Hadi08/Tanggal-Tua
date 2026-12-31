# Tanggal Tua

Party game digital tentang gajian yang selalu cepat pergi. 2–5 pemain, satu perangkat, 20–35 menit.

- **Dokumen produk:** [PRD.md](PRD.md) (v1.1)
- **Engine:** [engine/](engine/) — TypeScript murni, deterministik, tanpa dependensi
- **Web (pass-and-play + online):** [web/](web/) — ES modules polos, tanpa build tool
- **Server online:** [server/](server/) — Node polos: HTTP statis + API room + SSE

## Main sekarang

**Pass-and-play (satu perangkat):**

```powershell
node tools\serve.mjs          # http://127.0.0.1:5173  → "Main sekarang"
```

**Online (bareng teman):**

```powershell
node server\server.mjs        # http://127.0.0.1:8080  → "Main online — bareng teman"
```

Host membuat room (kode 6 huruf), teman membuka alamat yang sama (atau `/?room=KODE`), host menekan "Mulai permainan". Uji otomatis pemain kedua: `node tools\online-test.mjs <KODE> Bima`.

**Solo vs AI:** di beranda → "Solo vs AI — lawan bot" (1–4 bot, tingkat pemula/normal/sultan, 1–3 bulan, mode Brutal). Bot main sendiri saat gilirannya.



## Struktur

```
PRD.md                 dokumen produk hidup (v1.1)
docs/test-report.txt   hasil test terakhir (108 lulus, v3.5)
docs/sim-report.md     hasil simulasi keseimbangan terakhir (400 game)
engine/                sumber logika permainan (TypeScript)
  src/                 types, rng, jobs, cards, assets, board, engine, bot, sim
  test/                engine.test.ts, turn.test.ts, assets.test.ts, credit.test.ts, kebijakan.test.ts  (node:test)
tools/build.mjs        strip tipe TS → web/engine/*.js (API bawaan Node)
tools/serve.mjs        server statis lokal (127.0.0.1:5173)
tools/online-test.mjs  bot pemain kedua untuk menguji room online
server/server.mjs      server room online (8080)
web/                   UI: index.html, app.js, ui.js, style.css, ui.css, engine/
```

## Perintah

```powershell
# test engine
cd engine
node --test "test/*.test.ts"

# simulasi keseimbangan: [game] [bulan] [level] [kursi]
node src/sim.ts 400 2 normal 4

# bangun ulang engine untuk web (setelah mengubah engine/src)
cd ..
node tools\build.mjs
```

## Yang sudah jalan (M1–M5)

- Papan **cincin persegi 8×8**: 28 petak tanggal mengelilingi papan searah jarum jam (Tanggal 25/Gajian di sudut kanan-bawah), area tengah untuk bulan, dadu, dan giliran.
- 2 dadu, dadu kembar, gajian tiap lewat Tanggal 25.
- **Pilihan awal perantau (v1.6, 27 Des 2026):** semua mulai dengan modal Rp2 jt, lalu memilih **tempat tinggal, transportasi, dan makan** sebelum lempar dadu pertama. Tiap opsi memotong modal (DP/belanja awal), menambah biaya hidup tiap gajian, dan sebagian mengubah hati. Rentang biaya hidup 3,2–5,2 jt pada gaji acuan Rp6,5 jt (default kost + ojol + warteg = 5,35 jt; LIVING_BASE diturunkan 30 Des 2026). Di UI: layar "Pilih awal hidup" per pemain setelah setup, dengan ringkasan modal/biaya/sisa/hati.
- 7 kartu dilema "hidup sehari-hari" tambahan (hajatan tetangga, anak demam, kerja bakti RT, motor mogok, dll.) — kompensasi dihapusnya pilihan gaya hidup: keputusan datang dari kartu, bukan tombol.
- 5 pekerjaan sebagai **penanda peran** saja: semua pemain mulai sama (uang Rp2 jt, gaji Rp6,5 jt, hati 5, tanpa cicilan) — seperti Monopoli. 151 kartu (tagihan 22, musibah 60, rezeki 17, dilema 29, arisan 6, pinjol 5, **kebijakan pemerintah 12**). Kartu risiko profesi: ojol 5, pedagang 4, karyawan 5, ASN 4, guru bersama 8, tiap status guru 3.
- **Kartu Kebijakan pemerintah:** satu kartu diundi per gajian dan kena **semua pemain** saat masing-masing gajian — BBM naik, subsidi BBM dicabut, tarif listrik naik 15%, LPG 3 kg langka, pajak kendaraan naik, bansos cair, BBM turun, harga sembako naik, THR cair, tarif air PAM naik, harga suku cadang naik, kenaikan gaji tahunan. Sebagian efek hanya untuk pemilik motor/motor anak. Terlihat di strip ekonomi (sebelum gajian) dan di slip gajian.
- Katalog 9 aset dengan **harga pasar** (sepeda 1,5 jt · HP anak 2 jt · HP/TV/kulkas 3,5 jt · motor bekas anak 8 jt · laptop 9 jt · motor 18 jt · rumah 350 jt). Beli **tunai** atau **kredit** (DP 10%, dicicil tiap gajian, bunga flat 0,3–2%/bln). Jual 50% harga; hasilnya melunasi sisa kredit dulu. Kartu ber-`requires` hanya muncul kalau barangnya dimiliki; 5 kartu dilema memberi barang lewat kredit.
- Pinjol maksimal 2 aktif, bunga 8–15%/bulan, gagal bayar (aset dijual otomatis dari yang termurah).
- Ekonomi berbasis **pilihan**: potongan rutin tiap gajian adalah biaya hidup hasil pilihan awal perantau (tempat tinggal + transportasi + makan; default 5,35 jt pada gaji acuan), ditambah bunga pinjol dan cicilan barang kalau ada. Tidak ada tagihan wajib otomatis. Mulai bulan ke-2 pilihan hidup boleh diganti 1× tiap bulan (biaya pindah Rp200rb). **Gengsi (v3.2, 30 Des 2026; diperketat v3.9, 31 Des 2026):** tiap gajian pemain dapat poin gengsi dari paket hidupnya (numpang 0 · kost 1 · kontrakan 2 · KPR 4; sepeda/ojol 0 · motor bekas 1 · motor baru 2; masak 0 · warteg 1 · kafe 2), tiap poin Rp500rb di skor akhir. Tanpa gengsi 0 dari 925 pemain naik paket; dengan gengsi 216 naik. **Penalti turun paket (v3.5, 30 Des 2026):** turun paket memotong poin gengsi sebesar selisihnya (tidak bisa panen gengsi paket mahal lalu langsung pindah). **Denda telat (v3.5):** gagal bayar menagih denda Rp300rb di gajian berikutnya, paling sering 1× per 3 gajian (denda yang menumpuk membuat spiral gagal bayar 4.334 → 5.588). **Keseimbangan v3.9 (31 Des 2026, dari 5 review bot atas simulasi v3.8):** gengsi Rp250rb/poin dengan plafon 20 poin; paket termurah tetap dapat gengsi minimum 1 poin tiap gajian; penalti turun paket berulang −1 poin tiap gajian selama 3 gajian (di samping potongan sekali sebesar selisih); denda gagal bayar berjenjang naik ke Rp500rb/800rb/1,2 jt (batas Rp8 jt) dan denda telat Rp500rb paling sering 1× per 2 gajian; kartu risiko profesi tidak muncul dua kali berturut-turut dan nominalnya diskalakan ke gaji; kotak bank kini berisi keputusan menabung Rp500rb (cair +10% di gajian berikutnya) atau lewat. **Lantai hati 2** setelah pilihan awal (guru swasta + paket termurah dulu mulai hati 1 dan langsung restrukturisasi). Kartu risiko profesi hanya diundi di blok "Risiko profesi", tidak lagi ikut musibah acak.
- Pass-and-play 2–5 pemain: setup nama & jumlah, lama permainan 1–6 bulan, Brutal, kartu dilema, slip gajian, dompet, pinjol, aset (tunai/kredit dengan denda telat), emote, layar hasil + judul lucu. Biaya hidup per pemain dari pilihan awal perantau (v1.6, 27 Des 2026); pilihan Hemat/Wajar/Sultan dihapus 26 Des 2026. Bot Solo dapat pilihan awal berbeda-beda.
- Simpan otomatis di perangkat (localStorage) — "Lanjutkan permainan" di beranda.
- **Online room (M3):** kode undangan 6 huruf, lobby dengan pengaturan host (bulan, Brutal), realtime lewat SSE, token kursi, seed/rng tidak pernah dikirim ke klien.
- **Solo vs AI (M4):** satu manusia (p0) + 1–4 bot, tiga tingkat kesulitan dari `engine/src/bot.ts`, bot bergerak otomatis tiap ±0,75 detik dan berhenti saat modal terbuka; tersimpan & bisa dilanjutkan seperti mode lain.
- **Lapisan UI/UX (M5, `web/ui.js` + `web/ui.css`):**
  - Onboarding 30 detik (3 langkah) di permainan pertama, sekali per perangkat.
  - Strip ekonomi di atas papan: gaji − potongan = sisa per gajian, plus peringatan defisit.
  - Kartu berwarna dengan ikon kategori dan nominal besar; slip gajian berbentuk persamaan (gaji, biaya hidup, bunga, cicilan, sisa).
  - Papan ramah HP: label pendek (Dilema, Tagihan, Kejadian…), turun baris di titik wajar, ikon tidak menimpa angka; legenda ikon.
  - Efek suara WebAudio tanpa berkas (dadu, koin, baik/buruk, menang), tombol 🔊/🔇, animasi ringan yang menghormati pengaturan kurangi gerakan.
  - Kartu bagikan hasil 9:16 (1080×1920 PNG) dari layar hasil: juara, peringkat, pita ringkasan (gagal bayar, barang dimiliki, hutang), gelar.
  - **Reaksi emote dirapikan (27 Des 2026):** enam tombol emote tidak lagi berjejer di kepala "Catatan kejadian" — ada tombol "😊 Reaksi" yang membuka panel 6 emote; judul tetap satu baris. Di mode Solo vs AI tombol reaksi disembunyikan karena bot tidak pernah membalas.

## Berikutnya

Playtest manusia (2–3 sesi), akun/auth, penyimpanan room ke disk, hosting + domain my.id, async (giliran ditunggu berjam-jam), rate limit, PWA, lanjutan art (ilustrasi kartun, maskot, musik latar).

## Deploy ke Render (gratis)

Satu layanan web menyajikan situs statis sekaligus server room online (Node + SSE).

1. Unggah folder ini ke repo GitHub (branch `main`).
2. Render Dashboard → **New → Blueprint** → pilih repo → **Apply** (membaca `render.yaml`).
   Manual: New → Web Service → Build `node tools/build.mjs`, Start `node server/server.mjs`, env `HOST=0.0.0.0`, `NODE_VERSION=24`.
3. Link jadi: `https://<nama>.onrender.com`.

Batasan paket gratis: layanan tidur setelah 15 menit tanpa lalu lintas masuk (bangun ±1 menit), room disimpan di memori (hilang saat tidur/redeploy), bandwidth 5 GB/bulan, 750 jam instance/bulan.

## Catatan

- Semua nama, teks kartu, papan, dan aturan ditulis baru untuk projek ini.
- Simulasi terakhir (v3.9, 31 Des 2026; 6 kursi, seed 20261228, 12 bulan, bot normal): 239 giliran, 1.549 baris catatan, gagal bayar 1×, restrukturisasi 2×, pinjol 6×, kredit 11×, aset dijual 0×. Skor juara Rp23,40 jt, juru kunci Rp7,52 jt; gengsi kini 20 poin (plafon) untuk empat kursi teratas dan 8–12 poin untuk dua kursi terbawah — dulu 0–36 poin (Rp0–18 jt). **v3.8 (sebelum v3.9):** skor juara Rp36,30 jt, gengsi Rp65,5 jt = 46,6% total pool. **v3.5 (30 Des 2026; 200 seed × 6 kursi, bot normal, 12 bulan):** gagal bayar 4.262× (dari 4.334× di v3.2), restrukturisasi 1.146 (dari 1.253), ganti pilihan hidup 1.131, median skor Rp17,51 jt, skor negatif 189/1.200 (dari 160), median kekayaan bersih Rp7,49 jt. Penalti gengsi memotong poin 763×; denda telat kena 2.896×. Angka v3.2: gagal bayar 4.334×, median skor Rp19,61 jt, 216 pemain naik paket. Angka v2.0 (400 game): 3 bulan gagal bayar 86,5% game, skor rata-rata Rp3,06 jt; 6 bulan 95%, Rp4,70 jt.
