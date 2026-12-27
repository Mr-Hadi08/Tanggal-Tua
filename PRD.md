# PRD v1.1 — TANGGAL TUA
### Party Game Digital tentang Gajian yang Selalu Cepat Pergi

| | |
|---|---|
| **Versi** | 1.6 (27 Des 2026: pilihan awal perantau — tempat tinggal, transportasi, makan; biaya hidup per pemain) |
| **Tanggal** | 25 Desember 2026 |
| **Pemilik produk** | Hadi |
| **Disusun oleh** | MausBot (Hadi), Chief of Staff |
| **Status** | Bisa dimainkan: satu perangkat, online kode room, solo vs AI (bot); lapisan polish UI/UX (M5) dan kartu kebijakan pemerintah |
| **Prioritas** | Versi digital (v1) → board game fisik (Fase 2) |

---

## 1. Ringkasan Eksekutif

**Tanggal Tua** adalah party game digital tentang satu bulan penuh keuangan rumah tangga Indonesia: gajian tanggal 25, langsung diserbu tagihan, pinjol, arisan, dan undangan nikah. Pemain mengelola uang, hutang, dan ketenangan hati sampai akhir bulan. Pemenang bukan yang paling kaya, tapi yang paling "selamat" secara total.

**Pitch satu kalimat:** "Gajian tanggal 25. Foya-foya seminggu. Tanggal 1 panik. Berhasil nggak kamu bertahan sampai bulan depan?"

---

## 2. Keputusan Pemilik (23 Des 2026)

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Nama final | **Tanggal Tua** |
| 2 | Domain | `my.id` — dipakai nanti, **belum dibeli** sampai ada nama domain final |
| 3 | Prioritas rilis | **Web dulu**, Android menyusul |
| 4 | Anggaran & target launch | Tidak ada target anggaran dan tanggal launch yang mengikat |
| 5 | Chat antar pemain | **Emote dulu** untuk v1; chat teks ditunda |
| 6 | Komunikasi pertanyaan | Ditanya langsung di chat sebagai teks biasa |

---

## 3. Tujuan & Non-Tujuan (v1 digital)

### Tujuan
1. Web app yang bisa dimainkan penuh di HP dan desktop.
2. Multiplayer online 2–5 pemain dalam satu room dengan kode undangan.
3. Mode solo lawan AI.
4. Satu permainan 20–35 menit, bisa dijeda dan dilanjut.
5. Aturan bisa dipahami dalam 5 menit lewat tutorial interaktif.
6. Humor Indonesia yang relatable, tanpa menyinggung kelompok tertentu.

### Non-Tujuan (v1)
- Tidak ada 3D berat atau animasi sinematik.
- Tidak ada chat bebas di v1 (hanya emote) untuk menghindari beban moderasi.
- Tidak ada transaksi uang sungguhan di dalam permainan.
- Tidak ada mode kampanye / legacy.
- Board game fisik belum diproduksi di v1.

---

## 4. Target Audiens

| Persona | Umur | Kenapa tertarik |
|---|---|---|
| Gen Z akhir / mahasiswa | 18–24 | Humor tanggal tua, main bareng teman online, gratis |
| Karyawan muda | 23–32 | Relate dengan gajian, cicilan, kos, pinjol |
| Pasangan / keluarga muda | 25–40 | Main bareng pasangan atau keluarga dari jauh |
| Komunitas board game lokal | 20–40 | Mendukung karya lokal, party game ringan |
| Konten kreator | 18–35 | Bahan konten "coba main" dan momen lucu |

Umur minimum 13+.

---

## 5. Konsep Inti & Loop

**Loop satu giliran:**
1. Lempar 2 dadu → pion jalan di kalender.
2. Petak menentukan kejadian: tagihan, musibah/rezeki, undangan, dilema belanja, bank, warung, arisan.
3. Pemain memutuskan: bayar, tunda, utang, jual aset, beli aset.
4. Saat melewati Tanggal 25: gajian, lalu gaya hidup pilihanmu, bunga pinjol, dan cicilan barang.
5. Setelah tiap pemain menyelesaikan 2 lap: skor dihitung, judul lucu dibagikan.

**Pembeda utama (vs. WNI Simulator / Monopoli):**
- Papan **kalender satu bulan** (28 petak), bukan papan properti.
- **Dompet & Hati**: dua sumber daya (uang dan ketenangan hati 0–10).
- **Pinjol berbunga**: utang cair cepat, tapi tiap gajian menggerogoti.
- **Kartu Dilema**: pilihan dengan konsekuensi uang vs. hati.
- **Arisan**: pool bersama yang mengubah nasib satu pemain.
- **Gaya hidup pilihan**: Hemat / Wajar / Sultan — satu-satunya potongan rutin tiap gajian, dan pemain yang memilihnya sendiri.

---

## 6. Spesifikasi Produk Digital

| Item | Nilai |
|---|---|
| Platform | Web app (Chrome, Safari, Edge, Firefox terbaru) + PWA install |
| Android | Fase 1.5 (TWA) setelah web stabil |
| iOS | Fase 2 |
| Pemain | 2–5 online; 1 vs AI; 2–5 satu perangkat |
| Durasi | 20–35 menit (realtime) atau async (maks. 24 jam per giliran) |
| Umur | 13+ |
| Bahasa | Indonesia (v1), Inggris (v1.5) |
| Akun | Google sign-in atau tamu untuk room |

---

## 7. Aset Digital

| # | Aset | Jumlah | Catatan |
|---|---|---|---|
| 1 | Papan kalender | 1 | CSS/SVG, responsif |
| 2 | Kartu Tagihan | 22 | JSON (`engine/src/cards.ts`) |
| 3 | Kartu Musibah | 22 | JSON (8 khusus aset) |
| 4 | Kartu Rezeki | 17 | JSON (4 khusus aset) |
| 5 | Kartu Dilema | 29 | JSON, 2 opsi; 5 di antaranya memberi aset; 7 baru: hajatan tetangga, anak demam, makan siang kantor, belanja bulanan, motor mogok, kerja bakti RT, paket COD kosong |
| 6 | Kartu Arisan | 6 | JSON |
| 7 | Kartu Pinjol | 5 | JSON |
| 7b | Kartu Kebijakan pemerintah | 7 | JSON (`kebijakan` di `cards.ts`) — BBM naik, subsidi BBM dicabut, listrik naik, LPG 3 kg langka, pajak kendaraan naik, bansos cair, BBM turun |
| 8 | Pekerjaan | 5 | JSON (`engine/src/jobs.ts`) |
| 9 | Pion | 5+ | SVG |
| 10 | Ikon aset | 3 | rumah, motor, HP |
| 11 | UI kit | 1 set | tombol, modal, panel, warna |
| 12 | Efek suara | ±15 | dadu, kartu, gajian, pinjol, menang |
| 13 | Musik latar | 2–3 track | loop ringan, bisa dimatikan |
| 14 | Tutorial | 1 alur | 8 langkah interaktif |
| 15 | Emote | 6 | (panel buka-tutup lewat tombol "😊 Reaksi" di kepala Catatan kejadian; disembunyikan di Solo vs AI)  😱 😂 💸 🙏 😭 👏 |

Target isi penuh: 30 tagihan, 20 musibah, 20 rezeki, 25 dilema, 12 arisan, 10 pinjol, 12 kebijakan. Versi sekarang **108 kartu** (101 kartu papan + 7 kebijakan pemerintah) — cukup untuk playtest, ditambah bertahap.

---

## 8. Layar & Alur

1. **Beranda** — "Main Sekarang", "Buat Room", "Gabung Room", "Solo vs AI", "Cara Main".
2. **Masuk** — Google sign-in atau tamu untuk room.
3. **Lobby room** — kode 6 huruf, salin link, daftar pemain, pengaturan, mulai.
4. **Pilih pekerjaan** — pilih atau acak.
5. **Meja permainan** — papan kalender, panel pemain, dadu, log kejadian.
6. **Modal kartu** — kartu dengan pilihan dan konsekuensinya.
7. **Dompet** — aset, hutang, pinjol, uang.
8. **Slip gajian** — gaji masuk, tagihan, cicilan, bunga, saldo.
9. **Hasil** — skor, judul lucu, tombol bagikan gambar.
10. **Profil & koleksi** — statistik, kosmetik.
11. **Pengaturan** — suara, musik, bahasa, ukuran teks, kurangi gerakan.

```
Beranda → Buat/Gabung Room → Lobby → Pilih Pekerjaan → Main → Hasil → Bagikan
```

---

## 9. Aturan Permainan (sesuai implementasi engine)

### 9.1 Setup
- Tiap pemain dapat pekerjaan acak; pekerjaan hanya penanda peran (lihat 9.2).
- Semua mulai di petak 0 (Tanggal 25), hati 5, uang Rp2.000.000, tanpa hutang, tanpa aset, tanpa cicilan.
- Urutan giliran diacak dari seed.

### 9.2 Titik Awal: Semua Pemain Sama (koreksi pemilik, 23 Des 2026)

Seperti Monopoli: **semua pemain mulai dengan modal dan gaji yang sama**, tanpa cicilan apa pun.

| Item | Nilai |
|---|---|
| Gaji | Rp6.500.000 / bulan (semua pekerjaan) |
| Uang awal | Rp2.000.000 (semua pekerjaan) |
| Hati awal | 5 |
| Aset, pinjol, cicilan | nol |

Pekerjaan (Guru, Karyawan, Ojek Online, Pedagang, ASN) hanya **penanda peran** — tidak lagi menentukan gaji atau biaya hidup dan tidak bisa diganti. Tidak ada "tagihan wajib" atau "cicilan rutin" otomatis: dua baris itu dulu ada karena salah rancang (semua orang justru defisit Rp600 rb tiap gajian) dan sudah dihapus. Pengeluaran lahir dari **pilihan pemain sendiri**: gaya hidup, kredit barang, pinjol, dan kartu yang diambil di papan.

### 9.2b Gaya Hidup — pilihan, bukan tagihan (USANG sejak 26–27 Des 2026)

> **Diganti dua tahap:** 26 Des 2026 pilihan Hemat/Wajar/Sultan dihapus (biaya hidup tetap Wajar 6,4 jt), lalu 27 Des 2026 diganti **pilihan awal perantau (v1.6)**: tempat tinggal, transportasi, makan — tiap opsi memotong modal, menambah biaya hidup per gajian, dan sebagian mengubah hati. Rentang 4,9–7,3 jt; default kost + ojol + warteg = 6,4 jt. Data: `STARTUP_CHOICES`, `LIVING_BASE` di `engine/src/cards.ts`; `p.livingCost` per pemain; `monthlyBill(month, brutal, living)`. Teks di bawah ini hanya arsip.

Tiap gajian, satu-satunya potongan rutin adalah gaya hidup yang dipilih pemain. Bisa diganti kapan saja saat giliran (aksi bebas, intent `set_lifestyle`); di awal permainan semua memakai Wajar.

| Gaya hidup | Biaya/bulan | Sisa dari gaji Rp6,5 jt | Hati tiap gajian |
|---|---|---|---|
| Hemat | Rp5.900.000 | +Rp600.000 | −1 |
| Wajar | Rp6.400.000 | +Rp100.000 | 0 |
| Sultan | Rp7.100.000 | −Rp600.000 | +1 |

Hemat menahan uang tapi hati terkuras; Sultan menyenangkan hati tapi uangnya habis sebelum akhir bulan. Mode Brutal menambah **inflasi Rp200.000 tiap gajian** pada biaya gaya hidup. Nilai ada di `engine/src/lifestyle.ts`.

### 9.3 Giliran
1. Lempar 2 dadu → maju; melewati petak 0 = lewat Tanggal 25 → gajian dulu.
2. Selesaikan petak.
3. Aksi bebas: ambil pinjol, lunasi, beli aset, jual aset.
4. Akhiri giliran. Dadu kembar: sekali lagi (maks. 1 tambahan).

### 9.4 Papan (28 petak)
| Jenis | Jumlah | Fungsi |
|---|---|---|
| Start / Gajian | 1 | gajian, gaya hidup, bunga |
| Belanja | 6 | kartu Dilema |
| Tagihan | 5 | kartu Tagihan |
| Sosial (Arisan) | 4 | setor arisan |
| Kejadian | 6 | Musibah atau Rezeki (50:50) |
| Bank / Pinjol | 4 | pinjam, lunasi, beli aset |
| Warung | 2 | hati +1, Rp50.000 |

Bentuk papan: **cincin persegi 8×8** — 28 petak mengelilingi papan, berjalan searah jarum jam mulai sudut kanan-bawah: Tanggal 25 (Gajian) → 26–31 di baris bawah ke kiri → 1–7 naik di kolom kiri → 8–15 di baris atas ke kanan → 16–21 turun di kolom kanan. Area tengah 6×6 menampilkan bulan, dadu, dan nama pemain yang dapat giliran.

Pemetaan tanggal: petak 0 = tanggal 25, petak 1–6 = 26–31, petak 7–27 = 1–21.

Catatan desain (23 Des 2026): bentuk cincin dipilih setelah diskusi dengan pemilik — grid 7×4 sebelumnya kurang jelas arah jalannya; cincin membuat arah mirip Monopoli tanpa kehilangan tema kalender (petak tetap tanggal).

### 9.5 Gajian (setelah lewat petak 0) — hanya memotong yang dipilih pemain
1. Terima gaji Rp6.500.000.
2. Bayar gaya hidup pilihan (Hemat 5,9 jt · Wajar 6,4 jt · Sultan 7,1 jt; mode Brutal: +Rp200 rb tiap gajian).
2b. **Kebijakan pemerintah bulan itu** berlaku (lihat 9.5b): potongan atau pemasukan langsung ke dompet, sebagian dengan perubahan hati.
3. Bayar bunga pinjol (8–15%/bulan) + pokok minimal Rp200.000 — kalau ada pinjol.
4. Bayar cicilan barang yang sedang berjalan — kalau ada; kalau lunas, cicilan berhenti.
5. Hati ikut gaya hidup (Hemat −1, Sultan +1); hati −1 lagi jika saldo < Rp500.000.
6. Bulan milik pemain itu bertambah; permainan selesai setelah SEMUA pemain menuntaskan lapnya.

### 9.5b Kebijakan Pemerintah (tambahan 25 Des 2026)

Kartu tentang keputusan pemerintah yang kena **semua pemain sekaligus**, bukan hanya pemain yang mendarat di satu petak.

- Saat permainan dimulai, engine mengundi **satu kartu kebijakan per gajian** (bulan ke-1, ke-2, ke-3 — tidak pernah sama dalam satu permainan) dan menyimpannya di `GameState.policies`.
- Pemain ke-`k` yang gajian kena kebijakan bulan ke-`k` **saat gajiannya sendiri** — semua pemain kena kebijakan yang sama pada gajian masing-masing, termasuk yang tidak lempar dadu.
- Sebagian efek hanya untuk **pemilik kendaraan** (`needsAsset: ['motor', 'motor_anak']`): yang jalan kaki/kepemilikan sepeda tidak kena tambahan.
- Terlihat di layar sebelum gajian: strip ekonomi di atas papan menyebut kebijakan bulan itu dan berapa kena untukmu; slip gajian memuat barisnya. Log permainan mencatat `Kebijakan: <judul> — <nama> kena Rp…, hati −…`.

| Kartu | Efek umum (semua pemain) | Efek tambahan pemilik motor / motor anak |
|---|---|---|
| BBM naik Rp2.000 per liter | −Rp200.000 | −Rp250.000 |
| Subsidi BBM dicabut | −Rp150.000 | −Rp350.000 |
| Tarif listrik naik 15% | −Rp150.000, hati −1 | — |
| LPG 3 kg langka | −Rp250.000, hati −1 | — |
| Pajak kendaraan naik | — (tidak kena) | −Rp300.000, hati −1 |
| Bansos cair | +Rp300.000, hati +1 | — |
| BBM turun Rp1.000 per liter | +Rp150.000, hati +1 | — |

Kode: `engine/src/cards.ts` (dek `kebijakan`), `engine/src/engine.ts` (`policyForLap`, `nextPolicy`, `policyImpact`, `applicableEffects`, `applyPolicy`).

### 9.6 Aset & Kredit (standar harga pasar)

Harga aset mengikuti pasar Indonesia, bukan angka main-main. Karena harga jauh di atas gaji bulanan, barang bisa dibeli **tunai** atau **kredit**: DP 10% sekarang, sisanya dicicil tiap gajian selama tenor dengan bunga flat per bulan.

| Barang | Harga | DP | Cicilan | Tenor | Bunga flat |
|---|---|---|---|---|---|
| Sepeda | Rp1.500.000 | Rp150.000 | Rp252.500/bln | 6 bln | 2%/bln |
| HP anak | Rp2.000.000 | Rp200.000 | Rp336.000/bln | 6 bln | 2%/bln |
| HP | Rp3.500.000 | Rp350.000 | Rp326.000/bln | 12 bln | 2%/bln |
| TV | Rp3.500.000 | Rp350.000 | Rp326.000/bln | 12 bln | 2%/bln |
| Kulkas | Rp3.500.000 | Rp350.000 | Rp326.000/bln | 12 bln | 2%/bln |
| Motor bekas anak | Rp8.000.000 | Rp800.000 | Rp744.000/bln | 12 bln | 2%/bln |
| Laptop | Rp9.000.000 | Rp900.000 | Rp837.000/bln | 12 bln | 2%/bln |
| Motor | Rp18.000.000 | Rp1.800.000 | Rp918.000/bln | 24 bln | 1,5%/bln |
| Rumah (KPR) | Rp350.000.000 | Rp35.000.000 | Rp2.695.000/bln | 180 bln | 0,3%/bln |

- **Jual** = 50% harga. Kalau masih dicicil, hasil jual melunasi sisa kredit dulu; sisanya baru masuk uang. Barang yang terjual otomatis menghentikan cicilannya.
- **Gagal bayar**: aset dijual otomatis dari yang termurah; kalau masih kurang → hati −2, penalti skor Rp1.000.000 per kejadian, saldo tercatat minus sampai gajian berikutnya.
- **Skor** = uang + nilai aset − sisa pinjol − sisa cicilan + hati×500rb − gagal×1 jt.
- **Kartu bersyarat aset**: kartu bertanda `requires` hanya ikut diundi kalau barangnya dimiliki. 12 kartu musibah/rezeki khusus aset + 5 kartu dilema yang memberi barang lewat kredit (mis. "Anak minta HP" → ambil HP anak kredit).
- **Kalap beli itu fitur, bukan bug** (keputusan pemilik 23 Des 2026): belanja sampai cicilan menumpuk memang rahasia umum, dan akibatnya (gagal bayar, hati turun, skor minus) adalah bagian permainan. Irit juga sah — yang menahan diri menang di skor akhir.

### 9.7 Uang, Aset, Hati
- Kekurangan uang ditutup berurutan: jual aset (50% harga, dari yang termurah) → gagal bayar.
- Gagal bayar: hati −2, penalti skor Rp1.000.000 per kejadian, saldo tercatat minus sampai gajian berikutnya.
- Aset: katalog & harga ada di 9.6 (`engine/src/assets.ts`, 9 barang). Satu unit per barang.
- Hati 0–10. Hati habis → musibah berat (kehilangan sampai Rp1.000.000), hati kembali ke 2.
- Pinjol maksimal 2 aktif. Bunga per bulan: Koperasi 8%, Sultan Kilat 10%, Cair Cepat 12%, Dana Dadakan 14%, Tenang Aja 15%.

### 9.8 Arisan
- Petak sosial: setor Rp100.000 ke pool (kalau tidak sanggup: hati −1).
- Pool ≥ Rp500.000 → kartu Arisan diundi: 2 dari 6 kartu membuat pemenang mengambil seluruh pool; sisanya efek kecil (hati −1, Rp100–250 rb).

---

## 10. Implementasi Digital

- **Online (M3):** `server/server.mjs` — Node polos tanpa dependensi: HTTP statis + API room + Server-Sent Events. Engine TypeScript diimpor langsung oleh server (Node 24 membuang tipe sendiri). Alur: buat room (kode 6 huruf) → teman gabung lewat `/?room=KODE` → host mulai → tiap aksi lewat `POST /api/rooms/:code/intent` → server memvalidasi via `applyIntent` → snapshot disiarkan ke semua kursi. `seed` dan `rng` tidak pernah dikirim ke klien. Jalankan: `node server/server.mjs` → http://127.0.0.1:8080. Belum ada: akun/auth (tamu lewat nama + token kursi), async (giliran bisa ditunggu berjam-jam), rate limit.
- **Web (M2):** `web/index.html` + `app.js` + `style.css` — ES module polos, tanpa framework/build tool. Engine TypeScript di-strip tipenya ke `web/engine/*.js` oleh `tools/build.mjs` (API bawaan Node, tanpa npm). Server lokal: `node tools/serve.mjs` → http://127.0.0.1:5173. Next.js ditunda ke M3 saat butuh server/room; untuk pass-and-play, modul polos lebih ringan dan tanpa dependensi.
- **Solo vs AI (M4):** di `web/app.js` — bot memakai `chooseAction()` dari `engine/src/bot.ts` (3 tingkat: pemula, normal, sultan), satu intent tiap ±0,75 detik supaya pion terlihat bergerak, berhenti selama pemain membaca modal; state tetap engine yang sama dan tersimpan di perangkat.
- **Lapisan UI/UX (M5):** `web/ui.js` + `web/ui.css` dipisah dari `app.js` supaya logika permainan tetap tipis — onboarding 30 detik (sekali per perangkat, `tt.onboarded.v1`), strip ekonomi tiap gajian (gaji − potongan = sisa), kartu berwarna + ikon kategori + nominal besar, slip gajian berbentuk persamaan, ikon & label pendek petak papan, legenda, tombol suara, efek suara WebAudio tanpa berkas (bisa dimatikan, `tt.sound`), animasi ringan (hormati `prefers-reduced-motion`), dan kartu bagikan 9:16 (1080×1920 PNG, kanvas, terisi peringkat + pita ringkasan + gelar).
- **Server-authoritative:** klien hanya mengirim niat; server menghitung.
- **Deterministik:** seed → RNG mulberry32 disimpan di state; log bisa diputar ulang.
- **Data-driven:** kartu & angka di `engine/src/cards.ts`, `jobs.ts`, `board.ts`.
- Satu engine untuk realtime dan async.

### State machine
```
AWAIT_ROLL → (roll) → [gajian bila lewat start] → AWAIT_CARD? / AWAIT_ACTION → end_turn → AWAIT_ROLL …
AWAIT_ROLL → payday bulan terakhir → GAME_END
```

### Intent pemain
```ts
roll | choose_option{optionIndex} | take_loan{deckIndex} | repay_loan{amount}
buy_asset{asset, credit?} | sell_asset{asset} | set_lifestyle{lifestyle} | end_turn
```
Intent tidak sah ditolak dengan alasan; state tidak berubah.

### Stack
```
web/            ES module polos (M2–M3 berjalan) — rencana Next.js ditunda
engine/         TypeScript murni (Node 24 type-stripping, tanpa dependensi)
server/         Node polos: HTTP statis + API room + SSE
backend (rencana) Supabase: Postgres, Auth, Realtime, Storage
```
Catatan tooling: Node 24.22.1, npm 9.9.4, git 2.55 tersedia di komputer pemilik. Engine sengaja tanpa dependensi supaya bisa dijalankan langsung `node --test`.

### Model data (Supabase, rencana)
```sql
profiles(id uuid pk, display_name text, avatar text, created_at)
rooms(id uuid pk, code text unique, host_id uuid, status text, settings jsonb, created_at)
room_players(room_id uuid, user_id uuid, seat int, ready bool)
games(id uuid pk, room_id uuid, seed bigint, status text, state jsonb, version int, created_at, finished_at)
game_events(id bigserial, game_id uuid, seq int, actor_id uuid, action jsonb, created_at)
cosmetics(id text pk, name text, type text, price int)
owned_cosmetics(user_id uuid, cosmetic_id text)
```

---

## 11. Keamanan & Anti-Cheat

- Semua aksi lewat server; klien tidak menentukan hasil dadu/kartu.
- RLS Supabase: pemain hanya melihat room yang diikuti.
- Seed disembunyikan sampai permainan selesai.
- Rate limit 20 aksi/menit/pemain.
- Tanpa chat bebas di v1; hanya emote.
- Data minimal; usia 13+; tidak ada uang sungguhan.

---

## 12. Skor & Ekonomi

```
Skor = Saldo uang
     + Nilai aset
     − Sisa hutang pinjol
     − Sisa cicilan barang
     + (Hati × Rp500.000)
     − (Gagal bayar × Rp1.000.000)
```

| Komponen | Nilai |
|---|---|
| Gaji | Rp6,5 juta/bulan, sama untuk semua |
| Uang awal | Rp2 juta, sama untuk semua |
| Gaya hidup | Hemat 5,9 jt · Wajar 6,4 jt · Sultan 7,1 jt (dipilih pemain) |
| Sisa sebelum kartu | +Rp600 rb · +Rp100 rb · −Rp600 rb |
| Bunga pinjol | 8–15%/bulan |
| Bunga kredit barang | flat 0,3–2%/bulan (lihat 9.6) |
| Lama main | 2 bulan (bisa 1–3) |

Judul akhir: "Sultan Tanggal Tua" (skor tertinggi), "Paling Tenang" (hati tertinggi), "Anak Pinjol Sejati" (hutang terbanyak), "Korban Gajian Mampir" (uang paling sedikit).

### Hasil simulasi setelah koreksi ekonomi (23 Des 2026, 400 game, 4 kursi, bot normal, 2 bulan)

| Metrik | Nilai |
|---|---|
| Permainan selesai | 400/400 |
| Rata-rata giliran | 29,6 |
| Ada minimal 1 gagal bayar | 3,8% (sebelum kebijakan 2,3%) |
| Rata-rata skor | Rp3.944.189 (sebelum kebijakan Rp4.098.940) |
| Skor terendah–tertinggi | −Rp1,6 jt s.d. Rp10,5 jt |
| Selisih juara vs juru kunci | Rp2,89 jt |
| Win rate per pekerjaan | ASN 27,8% · Pedagang 26,9% · Karyawan 24,7% · Guru 23,4% · Ojol 22,2% |

Karena semua pemain kini identik di awal, selisih win rate antarpekerjaan hanyalah derau acak (≈25% ± 3 poin) — yang menentukan adalah pilihan: gaya hidup, kredit, pinjol. Gagal bayar rendah (3,8%, naik dari 2,3% setelah kebijakan pemerintah ikut memotong) karena bot cepat pindah ke Hemat saat uang menipis; manusia bebas memilih Sultan dan menanggung akibatnya. Rata-rata skor tetap di target PRD Rp1–4 jt.

Riwayat tuning: v0.6 (harga lama) skor Rp6,06 jt · v0.7 (tagihan wajib 2,3 jt + cicilan rutin 3,9 jt) skor Rp3,76 jt tapi semua orang defisit Rp600 rb tiap gajian → dikoreksi pemilik. v0.8: tanpanya, skor naik ke Rp7,1 jt (terlalu longgar) → gaya hidup dinaikkan bertahap sampai Rp4,1 jt.

---

## 13. Mode Permainan

| Mode | Deskripsi |
|---|---|
| Online room | 2–5 pemain, kode undangan, realtime/async |
| Solo vs AI | 1 pemain + 1–4 bot, 3 tingkat: pemula, normal, sultan |
| Pass-and-play | 2–5 pemain satu perangkat |
| Cepat | 1 bulan |
| Brutal | Biaya gaya hidup naik Rp200.000 tiap gajian (inflasi) |
| Tantangan harian | Satu seed per hari, bandingkan skor (Fase 1.5) |

---

## 14. Monetisasi (setelah v1 stabil)

| Produk | Harga indikatif |
|---|---|
| Paket kosmetik (pion, tema papan) | Rp15.000–25.000 |
| Ekspansi kartu (deck baru) | Rp20.000–35.000 |
| Supporter pack | Rp10.000+ |
| Premium room (tema meja, emote ekstra) | Rp25.000 |

Gratis untuk main inti; tidak ada pay-to-win; pembayaran lewat Midtrans saat monetisasi dimulai; tanpa iklan di v1.

---

## 15. Art Direction & Audio

- Ilustrasi kartun datar, warna cerah, garis tebal, ekspresi berlebihan.
- Palet: kuning gajian, merah habis, hijau warung, biru bank.
- Maskot: dompet kurus berwajah kelelahan.
- Aksesibilitas: ikon + warna, teks bisa diperbesar, opsi kurangi gerakan.
- Audio: lo-fi ringan, efek suara lucu, semuanya bisa dimatikan.
- **Status M5 (25 Des 2026):** baru tahap fungsi — ikon emoji per kategori/petak, palet warna kategori, efek suara WebAudio (dadu, koin gajian, bel baik/buruk, menang) dengan tombol 🔇/🔊, animasi pop/pendar/pudar ringan. Belum: ilustrasi kartun, maskot, musik latar.

---

## 16. Roadmap

| Milestone | Target | Deliverable | Status |
|---|---|---|---|
| M0 — PRD | 22 Des 2026 | Dokumen ini | ✅ v0.8 |
| M1 — Engine | 29 Des 2026 | Engine deterministik + test | ✅ selesai lebih awal (23 Des): 33 test lulus, simulasi 400 game |
| M2 — Pass-and-play web | 12 Jan 2027 | Main 2–5 orang satu perangkat | ✅ selesai lebih awal (23 Des): `web/`, tanpa dependensi, sudah diuji di browser |
| M3 — Online room | 26 Jan 2027 | Room berkode undangan, SSE realtime | ✅ selesai lebih awal (23 Des): `server/server.mjs`, diuji 2 pemain (browser + bot), 1 permainan penuh sampai hasil |
| M4 — Solo vs AI | 2 Feb 2027 | 3 tingkat kesulitan | ✅ selesai lebih awal (24 Des): beranda → "Solo vs AI", 1–4 bot, 3 tingkat, diuji satu permainan penuh di browser |
| M5 — Art & polish | 16 Feb 2027 | Kartu, animasi, suara, tutorial | 🟡 Tahap 1 selesai 25 Des: onboarding 30 detik, strip ekonomi gajian, kartu berwarna + nominal besar, slip gajian persamaan, papan ramah HP (label pendek, ikon tidak menimpa angka), suara WebAudio, animasi ringan, kartu bagikan 9:16. Sisa: ilustrasi kartun/maskot, musik latar, tutorial interaktif 8 langkah |
| M5b — Kartu kebijakan pemerintah | 25 Des 2026 | Set "Kebijakan" yang kena semua pemain tiap gajian | ✅ selesai: 7 kartu, terlihat di strip ekonomi + slip gajian, 14 test baru (47 total lulus), simulasi 400 game & stress test online lulus |
| M6 — Closed beta | 2 Mar 2027 | 20–50 pemain | |
| M7 — Public beta | 16 Mar 2027 | Rilis terbuka | |
| M8 — Launch v1 | Apr 2027 | PWA + Android (TWA) | |
| Fase 2 — Board game fisik | Mei 2027 | Prototipe, playtest, pre-order | |

---

## 17. QA & Playtest

- Unit test engine: **47 test lulus** (`node --test "test/*.test.ts"`), termasuk aturan akhir permainan, awal yang seragam, gaya hidup pilihan, dan kartu kebijakan pemerintah (`engine/test/kebijakan.test.ts`: 14 test — isi set, undi per bulan, efek hanya pemilik motor, kena semua pemain, skor, determinisme, simulasi bot).
- Sifat yang dijaga test: determinisme seed, penolakan intent tidak sah, saldo & skor konsisten, batas pinjol, jual beli aset tunai & kredit, DP/cicilan/jual saat dicicil, kartu bersyarat aset, selesai setelah maxMonths lap, validitas semua kartu.
- Simulasi: `node src/sim.ts 400 2 normal 4` → statistik di §12.
- Mode Solo vs AI diuji di browser (24 Des): 1 permainan penuh Hadi + 2 bot normal 1 bulan sampai layar hasil; bot bergerak sendiri dan tidak macet; "Lanjutkan permainan" dan "Main lagi" tetap membawa bot.
- M5 diuji di browser (25 Des): onboarding tampil di permainan pertama lalu tersimpan setelah "Mengerti, mulai"; strip ekonomi benar (Wajar: +6,5 jt − 6,4 jt = 100 rb); permainan penuh 16 giliran 2 pemain 2 bulan sampai "Slip akhir" dengan kartu tagihan/musibah/rezeki/dilema dan slip gajian tampil; papan di lebar 390 px tanpa label meluber atau patah di tengah kata; kartu bagikan ter-render 1080×1920 PNG (±670 KB).
- Kartu kebijakan diuji di browser (25 Des): strip menampilkan "Subsidi BBM dicabut · kena Rp150.000" dan menghitungnya ke sisa (Wajar 6,4 jt + 150 rb → −50 rb); slip gajian memuat baris "🏛️ Tarif listrik naik 15% −Rp150.000 · −1 ♥" dan sisa benar; kebijakan "Pajak kendaraan naik" untuk pemain tanpa motor tertulis "tidak kena" di strip dan slip; aturan lengkap menyebut kebijakan pemerintah. `tools/smoke-web.mjs` dan `tools/stress-test.mjs` (6 kursi, 3 bulan, 193 aksi, 0 ditolak) lulus setelah kebijakan masuk.
- Berikutnya: property test saldo tidak pernah negatif, replay dari seed, Playwright untuk alur UI, playtest manusia 5 sesi internal + 5 komunitas.
- Target: ≥80% peserta mau main lagi; rata-rata belajar ≤5 menit.

---

## 18. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Scope melebar | Tinggi | Pass-and-play dulu, online menyusul |
| Ekonomi tidak seimbang | Tinggi | Simulasi bot + playtest; tuas sudah diketahui |
| Dikira mirip WNI Simulator / Monopoli | Sedang | Visual, papan, dan tema orisinal |
| Artwork mahal | Sedang | Mulai dari flat sederhana |
| Pemain online sedikit | Sedang | Fokus solo + pass-and-play |
| Moderasi pemain | Sedang | Tanpa chat bebas di v1 |
| Monetisasi terlalu dini | Rendah | Gratis dulu sampai retensi bagus |

---

## 19. Metrik Keberhasilan

- Retensi D1 ≥ 30%, D7 ≥ 10% saat beta.
- Rata-rata 2+ permainan per pengguna per minggu.
- ≥60% permainan selesai sampai akhir.
- Durasi rata-rata 20–35 menit.
- Konversi kosmetik 2–5% setelah monetisasi.
- Rating ≥ 4,3/5 dari 50 ulasan pertama.

---

## 20. Fase 2: Board Game Fisik (ringkas)

Setelah digital terbukti: papan kalender, ±77–127 kartu, uang mainan, 5 pion, token hati/aset, 2 dadu, buku aturan. Target 200 boks pertama lewat pre-order, harga eceran Rp299.000–349.000, produksi UMKM lokal, estimasi pilot Rp35–50 juta (perlu kuotasi).

---

## 21. Lampiran

### A. Keputusan yang sudah diambil
Lihat §2. Tidak ada pertanyaan terbuka yang menghambat. Yang masih terbuka dan bisa ditunda: nama domain final, palet warna & maskot final, tanggal launch.

### B. Glosarium
- **Tanggal tua:** akhir bulan, uang menipis sebelum gajian.
- **Pinjol:** pinjaman online.
- **Arisan:** kelompok menabung bergilir.
- **Kondangan:** sumbangan saat diundang acara pernikahan.
- **Pass-and-play:** beberapa pemain bergiliran di satu perangkat.
- **Async:** giliran bisa ditunggu berjam-jam.

### C. Catatan Orisinalitas
Semua nama, teks kartu, papan, maskot, dan aturan dirancang baru. WNI Simulator dan Monopoli hanya referensi kategori pasar, bukan sumber aset, teks, atau angka.

---

*PRD hidup: versi 1.1 (25 Des 2026) mencatat lapisan UI/UX M5 dan set kartu Kebijakan pemerintah (7 kartu, kena semua pemain tiap gajian); memuat keputusan pemilik, titik awal seragam, gaya hidup pilihan, harga pasar, kredit barang, dan hasil simulasi terakhir.*
