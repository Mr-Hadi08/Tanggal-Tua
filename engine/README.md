# Tanggal Tua — Engine

Engine permainan **Tanggal Tua** (v0.2.0). TypeScript murni, tanpa dependensi, deterministik. Bagian dari [PRD](../PRD.md) v0.8.

## Menjalankan

Butuh Node 24 (type-stripping bawaan). Di folder `engine`:

```powershell
node --test "test/*.test.ts"       # 33 unit test
node src/sim.ts 400 2 normal 4     # simulasi: 400 game, 2 bulan, bot normal, 4 kursi
node src/sim.ts 400 1 normal 4     # mode cepat 1 bulan
```

Argumen `sim.ts`: `jumlahGame` `maxMonths` `level(pemula|normal|sultan)` `kursi(2-5)`.

## Struktur

| File | Isi |
|---|---|
| `src/types.ts` | semua tipe (GameState, Intent, Card, Job, Lifestyle, Installment…) |
| `src/rng.ts` | mulberry32 deterministik, state RNG disimpan di GameState |
| `src/jobs.ts` | 5 pekerjaan — hanya penanda peran; gaji & modal seragam |
| `src/lifestyle.ts` | gaya hidup: Hemat / Wajar / Sultan (biaya + efek hati) |
| `src/assets.ts` | katalog 9 aset harga pasar + `creditPlan()` (DP, cicilan, tenor) |
| `src/cards.ts` | 94 kartu: tagihan 22, musibah 22, rezeki 17, dilema 22, arisan 6, pinjol 5 |
| `src/board.ts` | papan 28 petak kalender + `tileAt`, `tileDate`, `countTiles` |
| `src/engine.ts` | `setup`, `applyIntent`, `score`, `ranking`, `titles`, konstanta ekonomi |
| `src/bot.ts` | bot heuristik `pemula` / `normal` / `sultan`, `playGame` |
| `src/sim.ts` | simulasi keseimbangan → tabel win-rate per pekerjaan |
| `test/*.test.ts` | engine, turn, assets, credit — 33 test (node:test) |

## API inti

```ts
import { setup, applyIntent, ranking, titles, score } from './src/engine.ts'

let s = setup({ seed: 123, maxMonths: 2, players: [
  { id: 'p1', name: 'Sinta' }, { id: 'p2', name: 'Bimo' }
]})

const p = s.players[s.current]
let r = applyIntent(s, p.id, { type: 'roll' })
if (r.ok) s = r.state
// AWAIT_CARD → { type: 'choose_option', optionIndex: 0 }
// AWAIT_ACTION → take_loan / repay_loan / buy_asset {credit?} / sell_asset /
//                set_lifestyle {lifestyle: 'hemat'|'wajar'|'sultan'} / end_turn
```

`applyIntent` **tidak pernah memodifikasi state lama**: mengembalikan state baru (clone) atau `{ ok:false, error }` tanpa perubahan.

## Alur state

```
AWAIT_ROLL --roll--> [payday bila lewat petak 0] --> resolveTile
  belanja       -> AWAIT_CARD --choose_option--> AWAIT_ACTION
  tagihan/kejadian/sosial/warung/bank -> AWAIT_ACTION
AWAIT_ACTION --end_turn--> AWAIT_ROLL (pemain berikutnya)
payday bulan terakhir (semua pemain) -> GAME_END
```

Dadu kembar memberi satu lemparan tambahan (`doublesUsed` per pemain per giliran).

## Aturan angka (satu sumber: `engine.ts`, `lifestyle.ts`, `assets.ts`)

- **Titik awal seragam**: gaji Rp6.500.000, uang awal Rp2.000.000, hati 5, tanpa aset/pinjol/cicilan.
- **Gaya hidup** (satu-satunya potongan rutin, dipilih pemain): Hemat 5,9 jt (hati −1) · Wajar 6,4 jt (0) · Sultan 7,1 jt (+1). Brutal: +Rp200 rb tiap gajian.
- `ASSET_PRICES` (harga pasar): sepeda 1,5 jt · HP anak 2 jt · HP/TV/kulkas 3,5 jt · motor bekas anak 8 jt · laptop 9 jt · motor 18 jt · rumah 350 jt. Jual 50% harga; kalau masih dicicil, hasilnya melunasi sisa kredit dulu.
- `MAX_LOANS` 2 · `MIN_PRINCIPAL_PAY` 200.000 · bunga pinjol 8–15%/bulan
- `ARISAN_SETOR` 300.000 · `ARISAN_TARGET` 900.000 · pool diundi via kartu arisan (2 dari 6 menang)
- `LATE_FEE` 150.000 · denda cicilan yang tidak tertutup, ditagih di gajian berikutnya
- Kredit: DP 20% (rumah 10%), tenor 12–60 bulan, bunga 1,2–2%/bulan (`assets.ts`)
- Biaya hidup tetap Rp6,4 jt (Wajar) untuk semua pemain; `set_lifestyle` masih ada di engine tetapi tidak lagi dipakai UI/bot
- `HEART_MAX` 10 · gagal bayar: hati −2, penalti skor Rp1 jt, saldo minus
- `score()` = uang + aset − sisa pinjol − sisa cicilan + hati×500 rb − gagal×1 jt

## Hasil simulasi terakhir (23 Des 2026, setelah koreksi ekonomi)

400 game, 4 kursi, bot normal, 2 bulan: selesai 400/400 · 29,6 giliran rata-rata · 2,3% game ada gagal bayar · skor rata-rata Rp4,10 jt · skor −Rp3,6 jt s.d. Rp9,1 jt · selisih juara–juru kunci Rp3,17 jt.
Win rate: ASN 28,4% · Guru 25,6% · Ojol 24,4% · Karyawan 23,8% · Pedagang 22,8% (setara — semua mulai identik).

## Catatan desain

- **Setiap pemain punya kalender sendiri** (`laps`), jadi permainan berakhir saat SEMUA pemain menyelesaikan `maxMonths` lap.
- **Musibah berat** (`heavyMusibah`) tidak memanggil `payMoney` — ini sengaja, untuk mencegah rekursi gagal-bayar ↔ hati-habis yang sempat membuat stack overflow.
- **Tidak ada tagihan wajib otomatis** (koreksi pemilik 23 Des 2026): pengeluaran hanya dari pilihan pemain (gaya hidup, kredit, pinjol) dan kartu di papan.
- **Kartu ber-`requires`** hanya ikut diundi kalau asetnya dimiliki (`cardPool`).
- **Teks kartu** ditulis orisinal; menambah kartu cukup di `cards.ts`, tidak perlu menyentuh engine.
- Bot `pemula` selalu memilih opsi pertama dan tidak beraksi bebas — dipakai sebagai pembanding.

## Belum ada (rencana M4+)

- Mode solo vs AI di UI (bot 3 tingkat sudah ada di `src/bot.ts`)
- Akun/auth, async (giliran ditunggu berjam-jam), rate limit, PWA
- Tukar aset antar pemain
