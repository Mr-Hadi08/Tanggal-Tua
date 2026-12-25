# Stress test room online — Tanggal Tua

Dijalankan 2026-12-25T00:59:01.605Z (waktu lokal 25/12/2026, 07.59.01).

**Hasil: LULUS**

## Konfigurasi

- Room: BF55ER — 6 kursi serentak, kapasitas server 8
- Lama permainan: 3 bulan, Brutal mati
- Server: Node polos di port 8091, satu stream SSE per kursi (6 stream bersamaan)
- Pemain: Hadi (normal), Klas (normal), Rex (sultan), Roro (normal), Sinta (pemula), Bimo (normal)
- Durasi total: 3.6 detik · 193 aksi terkirim · 0 ditolak
- Latensi aksi (HTTP intent): rata-rata 14 ms · p95 6 ms · terburuk 959 ms

## Per kursi

| Seat | Nama | Tingkat | Stream | Aksi | Ditolak | Cadangan | Latensi rata-rata |
|---|---|---|---|---|---|---|---|
| 0 | Hadi | normal | 1 | 30 | 0 | 0 | 12 ms |
| 1 | Klas | normal | 1 | 32 | 0 | 0 | 7 ms |
| 2 | Rex | sultan | 1 | 30 | 0 | 0 | 3 ms |
| 3 | Roro | normal | 1 | 42 | 0 | 0 | 3 ms |
| 4 | Sinta | pemula | 1 | 27 | 0 | 0 | 38 ms |
| 5 | Bimo | normal | 1 | 32 | 0 | 0 | 29 ms |

## Hasil akhir

Fase akhir: **GAME_END** · 64 giliran · 398 baris log

| # | Pemain | Uang | Hati | Hutang | Cicilan sisa | Gagal bayar | Skor |
|---|---|---|---|---|---|---|---|
| 1 | Hadi | Rp736.000 | 7 | Rp0 | Rp1.764.000 | 0× | Rp5.972.000 |
| 2 | Roro | Rp888.000 | 5 | Rp0 | Rp5.260.000 | 0× | Rp5.128.000 |
| 3 | Sinta | Rp723.000 | 8 | Rp0 | Rp3.254.000 | 0× | Rp4.969.000 |
| 4 | Bimo | Rp586.000 | 4 | Rp0 | Rp1.764.000 | 0× | Rp4.322.000 |
| 5 | Klas | Rp952.000 | 3 | Rp1.400.000 | Rp4.840.000 | 0× | Rp1.212.000 |
| 6 | Rex | Rp350.000 | 1 | Rp1.600.000 | Rp1.008.000 | 0× | Rp242.000 |

## Kesalahan yang tercatat

- Tidak ada.


## Catatan metode

Enam klien berjalan di satu proses Node, tetapi masing-masing memakai stream SSE dan
permintaan HTTP sendiri, dan server memproses semua aksi seperti pemain sungguhan.
Yang tidak diuji: latensi jaringan nyata, perangkat berbeda, dan putus-sambung stream.
