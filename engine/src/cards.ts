// Isi kartu Tanggal Tua — data-driven, teks ditulis baru untuk projek ini.
// Mengubah isi permainan cukup di file ini. Pekerjaan ada di jobs.ts.

import type { AssetId, Card, Effect, StartupChoice } from './types.ts'

export { JOBS } from './jobs.ts'

const m = (value: number): Effect => ({ kind: 'money', value })
const h = (value: number): Effect => ({ kind: 'heart', value })
const mv = (value: number): Effect => ({ kind: 'move', value })
const d = (value: number): Effect => ({ kind: 'debt', value })
// Memberi barang gratis.
const a = (asset: AssetId): Effect => ({ kind: 'asset', value: 0, asset })
// Ambil barang dengan kredit (DP sekarang, sisanya dicicil tiap gajian).
const cr = (asset: AssetId): Effect => ({ kind: 'credit', value: 0, asset })

const t = (id: string, title: string, text: string, money: number, needsStartup?: string[]): Card => ({
  id, type: 'tagihan', title, text, effects: [m(money)], ...(needsStartup ? { needsStartup } : {})
})

const mu = (id: string, title: string, text: string, effects: Effect[]): Card => ({
  id, type: 'musibah', title, text, effects
})

const rz = (id: string, title: string, text: string, effects: Effect[]): Card => ({
  id, type: 'rezeki', title, text, effects
})

interface Opt {
  label: string
  effects: Effect[]
}

const dl = (id: string, title: string, a: Opt, b: Opt): Card => ({
  id, type: 'dilema', title, options: [a, b]
})

const tagihan: Card[] = [
  t('tag_listrik_ac', 'AC nyala terus', 'Tagihan listrik melonjak.', -350_000),
  t('tag_wifi', 'Wifi ngebut, jarang dipakai', 'Tetap ditagih penuh.', -350_000),
  t('tag_kos_naik', 'Kos naik harga', 'Kenaikan mulai bulan ini.', -1_500_000, ['st_kost']),
  t('tag_cicilan_hp', 'Cicilan HP', 'HP lama belum lunas, HP baru sudah di tangan.', -800_000),
  t('tag_bensin', 'Bensin naik', 'Seminggu dua kali isi.', -200_000, ['tr_motor_bekas', 'tr_motor_baru']),
  t('tag_kuota', 'Kuota habis di tengah bulan', 'Beli paket darurat.', -150_000),
  t('tag_spp', 'Uang sekolah', 'Jatuh tempo minggu ini.', -1_200_000),
  t('tag_kontrakan', 'Kontrakan', 'Pemilik kos menelepon pagi-pagi.', -1_800_000, ['st_kontrakan']),
  t('tag_gigi', 'Gigi sakit', 'Tambal gigi tidak bisa ditunda.', -600_000),
  t('tag_servis_motor', 'Motor minta diservis', 'Rem blong, harus dibenahi.', -450_000, ['tr_motor_bekas', 'tr_motor_baru']),
  t('tag_iuran_rt', 'Iuran RT', 'Bulan ini plus sumbangan 17-an.', -250_000),
  t('tag_asuransi', 'Asuransi kesehatan', 'Auto-debet diam-diam.', -400_000),
  t('tag_pajak', 'Pajak tahunan', 'Surat cinta dari negara.', -900_000),
  t('tag_galon_gas', 'Galon dan gas', 'Dapur kosong, isi ulang.', -120_000),
  t('tag_laundry', 'Laundry menumpuk', 'Tiga minggu tanpa cuci.', -100_000),
  t('tag_obat', 'Obat di apotek', 'Anak demam seminggu.', -300_000),
  t('tag_kartu_kredit', 'Tagihan kartu', 'Minimum payment dulu.', -1_000_000),
  t('tag_tambal_ban', 'Ban bocor di jalan tol', 'Tambal plus derek.', -350_000, ['tr_motor_bekas', 'tr_motor_baru']),
  t('tag_pinjaman_kantor', 'Potongan kantor', 'Kasbon bulan lalu dipotong.', -700_000),
  t('tag_paket', 'Paket COD', 'Barang yang sudah lupa dipesan.', -180_000),
  t('tag_pulsa', 'Pulsa habis', 'Nomor penting dipakai telepon.', -80_000),
  t('tag_kos_sampah', 'Iuran sampah kos', 'Dibayar setahun penuh.', -600_000, ['st_kost'])
]

const musibah: Card[] = [
  mu('mus_kopi_hp', 'HP kesiram kopi', 'Servis atau hati yang tersiksa.', [m(-500_000)]),
  mu('mus_macet', 'Macet tiga jam', 'Mundur tiga petak, hati lelah.', [mv(-3), h(-1)]),
  mu('mus_hujan', 'Kehujanan tanpa payung', 'Demam ringan, hati menurun.', [h(-1), m(-100_000)]),
  mu('mus_tilang', 'Kena tilang', 'Surat kuning di tangan.', [m(-500_000)]),
  mu('mus_dompet', 'Dompet ketinggalan', 'Uang jajan hilang.', [m(-300_000)]),
  mu('mus_kunci', 'Kunci tertinggal di dalam', 'Bayar tukang kunci.', [m(-200_000), h(-1)]),
  mu('mus_atap_bocor', 'Atap bocor', 'Hujan pertama bulan ini.', [m(-800_000)]),
  mu('mus_antrean', 'Antrean panjang', 'Seharian di loket.', [h(-1)]),
  mu('mus_ponsel_hilang', 'Ponsel hilang di angkot', 'Hati dan dompet sekaligus.', [m(-1_000_000), h(-1)]),
  mu('mus_listrik_padam', 'Listrik padam semalaman', 'Kulkas ikut menangis.', [m(-250_000)]),
  mu('mus_banjir', 'Banjir kecil', 'Bersih-bersih dan ganti barang.', [m(-600_000), h(-1)]),
  mu('mus_utang_teman', 'Teman menagih', 'Utang lama ditagih di grup.', [m(-400_000), h(-1)]),
  mu('mus_salah_antar', 'Paket salah alamat', 'Barang orang, dititipkan padamu.', [h(-1)]),
  mu('mus_telfon_pinjol', 'Ditelepon penagih', 'Nomor disebar ke kontak.', [h(-2)])
]

const rezeki: Card[] = [
  rz('rez_freelance', 'Bonus proyek freelance', 'Klien lama kembali.', [m(1_500_000)]),
  rz('rez_kado_ibu', 'Kado dari ibu', 'Ibu selalu tahu.', [m(250_000), h(2)]),
  rz('rez_thr', 'THR dadakan', 'Rezeki dari kantor lama.', [m(1_000_000)]),
  rz('rez_jual_barang', 'Barang lama laku', 'Marketplace menyelamatkan.', [m(400_000)]),
  rz('rez_cashback', 'Cashback', 'Dompet digital berbaik hati.', [m(150_000)]),
  rz('rez_nikah_teman', 'Dapat rezeki dari pernikahan', 'Souvenir dan angpao.', [m(300_000), h(1)]),
  rz('rez_undian', 'Menang undian warung', 'Hadiah kecil tapi nyata.', [m(500_000)]),
  rz('rez_lembur_bonus', 'Lembur dibayar', 'Tiga malam lembur.', [m(700_000), h(-1)]),
  rz('rez_teman_bayar', 'Utang teman dibayar', 'Akhirnya cair juga.', [m(600_000)]),
  rz('rez_bansos', 'Bansos datang', 'Tepat waktu.', [m(300_000), h(1)]),
  rz('rez_nebeng', 'Nebeng orang baik', 'Tidak jadi bayar ojek.', [m(100_000)]),
  rz('rez_bunga_tabungan', 'Bunga tabungan', 'Sedikit tapi menolong.', [m(80_000)]),
  rz('rez_order_banyak', 'Orderan ramai', 'Satu hari penuh tanpa berhenti.', [m(350_000), h(-1)])
]

const dilema: Card[] = [
  dl('dil_flash_sale', 'Flash sale jam 12 malam',
    { label: 'Beli sekarang', effects: [m(-400_000), h(2)] },
    { label: 'Lewati', effects: [h(-1)] }),
  dl('dil_ngopi', 'Ngopi bareng teman',
    { label: 'Ikut', effects: [m(-75_000), h(1)] },
    { label: 'Tolak', effects: [] }),
  dl('dil_kondangan', 'Undangan pernikahan teman jauh',
    { label: 'Datang', effects: [m(-300_000), h(1)] },
    { label: 'Titip amplop saja', effects: [m(-150_000)] }),
  dl('dil_pinjol_iklan', 'Iklan pinjol muncul di HP',
    { label: 'Coba daftar', effects: [d(1_000_000), m(1_000_000)] },
    { label: 'Tutup iklannya', effects: [h(1)] }),
  dl('dil_liburan', 'Ajak teman liburan akhir pekan',
    { label: 'Berangkat', effects: [m(-900_000), h(3)] },
    { label: 'Di rumah saja', effects: [h(-1)] }),
  dl('dil_ojol_makan', 'Makan enak lewat aplikasi',
    { label: 'Pesan', effects: [m(-90_000), h(1)] },
    { label: 'Masak mie', effects: [m(-15_000)] }),
  dl('dil_gadget_baru', 'HP baru rilis',
    { label: 'Ganti sekarang (tukar tambah)', effects: [m(-2_000_000), h(2)] },
    { label: 'Tahan dulu', effects: [h(-1)] }),
  dl('dil_kasih_ortu', 'Kirim uang ke orang tua',
    { label: 'Kirim', effects: [m(-500_000), h(3)] },
    { label: 'Bulan ini belum', effects: [h(-2)] }),
  dl('dil_lembur', 'Ditawari lembur akhir pekan',
    { label: 'Ambil', effects: [m(600_000), h(-2)] },
    { label: 'Tolak', effects: [h(1)] }),
  dl('dil_arisan_naik', 'Arisan naik setoran',
    { label: 'Ikut naik', effects: [m(-200_000), h(1)] },
    { label: 'Keluar arisan', effects: [h(-2)] }),
  dl('dil_hutang_teman', 'Teman pinjam uang',
    { label: 'Pinjami', effects: [m(-400_000), h(1)] },
    { label: 'Bilang belum ada', effects: [h(-1)] }),
  dl('dil_jual_motor', 'Tawaran beli motor lama',
    { label: 'Jual', effects: [m(800_000), h(-1)] },
    { label: 'Simpan', effects: [] }),
  dl('dil_servis_gadget', 'Layar retak',
    { label: 'Ganti layar', effects: [m(-600_000)] },
    { label: 'Pakai selotip', effects: [h(-1)] }),
  dl('dil_kopi_mahal', 'Kopi kekinian',
    { label: 'Beli', effects: [m(-30_000), h(1)] },
    { label: 'Kopi sachet', effects: [] }),
  dl('dil_tabungan', 'Sisa uang bulan ini',
    { label: 'Ditabung', effects: [m(-100_000), h(2)] },
    { label: 'Dipakai jajan', effects: [h(1)] }),
  dl('dil_paket_data', 'Tawaran paket data tahunan',
    { label: 'Ambil', effects: [m(-700_000), h(1)] },
    { label: 'Bulanan saja', effects: [] }),
  dl('dil_kado_kantor', 'Patungan kado rekan kantor',
    { label: 'Ikut patungan', effects: [m(-150_000), h(1)] },
    { label: 'Pura-pura tidak tahu', effects: [h(-1)] }),

  dl('dil_hajatan_tetangga', 'Undangan hajatan tetangga dekat',
    { label: 'Ikut hadir', effects: [m(-300_000), h(1)] },
    { label: 'Tidak bisa', effects: [h(-1)] }),
  dl('dil_anak_sakit', 'Anak demam sore ini',
    { label: 'Dokter dan obat', effects: [m(-500_000), h(1)] },
    { label: 'Tunggu sembuh sendiri', effects: [h(-2)] }),
  dl('dil_makan_siang_kantor', 'Makan siang bareng rekan kantor',
    { label: 'Ikut', effects: [m(-200_000), h(1)] },
    { label: 'Bekal dari rumah', effects: [m(-50_000)] }),
  dl('dil_belanja_bulanan', 'Belanja kebutuhan rumah bulan ini',
    { label: 'Beli sekarang', effects: [m(-600_000), h(1)] },
    { label: 'Nanti gajian depan', effects: [h(-1)] }),
  dl('dil_motor_mogok', 'Motor mogok saat pergi kerja',
    { label: 'Servis bengkel', effects: [m(-400_000)] },
    { label: 'Ojek online seminggu', effects: [m(-150_000), h(-1)] }),
  dl('dil_semarak_rt', 'Kerja bakti RT akhir pekan',
    { label: 'Ikut', effects: [m(-100_000), h(1)] },
    { label: 'Denda tidak hadir', effects: [m(-200_000)] }),
  dl('dil_paket_kosong', 'Paket COD tiba, isinya kosong',
    { label: 'Ribut sampai dapat refund', effects: [m(100_000), h(-2)] },
    { label: 'Lupakan saja', effects: [h(-1)] }),
]

const arisan: Card[] = [
  { id: 'ari_dapat', type: 'arisan', title: 'Kamu dapat arisan!', text: 'Seluruh pool jadi milikmu.', effects: [m(0)] },
  { id: 'ari_dapat_2', type: 'arisan', title: 'Arisan jatuh ke kamu', text: 'Rezeki dari grup WA.', effects: [m(0)] },
  { id: 'ari_batal', type: 'arisan', title: 'Arisan batal', text: 'Yang punya acara tidak jadi pergi.', effects: [h(-1)] },
  { id: 'ari_telat', type: 'arisan', title: 'Setoran telat', text: 'Ditegur di grup.', effects: [m(-100_000), h(-1)] },
  { id: 'ari_tuan_rumah', type: 'arisan', title: 'Tuan rumah arisan', text: 'Suguhan jadi tanggunganmu.', effects: [m(-250_000)] },
  { id: 'ari_teman_menang', type: 'arisan', title: 'Teman menang arisan', text: 'Bukan rezekimu, tapi tetap ikut senang.', effects: [h(1)] }
]

const pinjol: Card[] = [
  { id: 'pj_tenang', type: 'pinjol', title: 'Pinjol Tenang Aja', text: 'Cair cepat, bunga 15% per bulan.', effects: [d(1_000_000)] },
  { id: 'pj_cepat', type: 'pinjol', title: 'Pinjol Cair Cepat', text: 'Bunga 12% per bulan.', effects: [d(500_000)] },
  { id: 'pj_sultan', type: 'pinjol', title: 'Pinjol Sultan Kilat', text: 'Bunga 10% per bulan, plafon besar.', effects: [d(2_000_000)] },
  { id: 'pj_dana', type: 'pinjol', title: 'Pinjol Dana Dadakan', text: 'Bunga 14% per bulan.', effects: [d(1_500_000)] },
  { id: 'pj_koperasi', type: 'pinjol', title: 'Koperasi Kantor', text: 'Bunga 8% per bulan, tapi potong gaji.', effects: [d(1_200_000)] }
]

// ---------- kartu risiko profesi ----------
// Ber-onlyJobs: hanya ikut diundi untuk pekerjaan itu ('guru' = semua status guru).
// Keputusan pemilik 29 Des 2026: tiap pekerjaan punya risiko sendiri.
// 30 Des 2026: tiap pekerjaan ditambah 1–3 kartu sendiri. Hitungan 200 seed × 6
// kursi: guru PNS/PPPK/swasta berbagi 6 kartu yang sama ("Rapat kurikulum sampai
// malam" 121–167×) — kartu risiko jadi jadwal tetap, bukan kejutan.
musibah.push(
  { ...mu('mus_ojol_mogok_jam', 'Motor mogok di jam sibuk', 'Derek dan servis mendadak.', [m(-250_000)]), onlyJobs: ['ojol'] },
  { ...mu('mus_ojol_suspend', 'Akun driver kena suspend', 'Ada laporan pembeli, penghasilan berhenti seharian.', [m(-400_000), h(-1)]), onlyJobs: ['ojol'] },
  { ...mu('mus_ojol_ban', 'Ban bocor di tengah orderan', 'Tambal ban, orderan batal.', [m(-150_000)]), onlyJobs: ['ojol'] },
  { ...mu('mus_ojol_komplain', 'Penumpang komplain, akun kena blokir', 'Sehari tidak bisa narik.', [h(-1)]), onlyJobs: ['ojol'] },
  { ...mu('mus_ojol_bensin_antre', 'Antre bensin dua jam', 'Jam berangkat habis di SPBU.', [m(-100_000), h(-1)]), onlyJobs: ['ojol'] },
  { ...mu('mus_pedagang_sepi', 'Dagangan sepi, stok basi', 'Sehari tidak laku, barang kedaluwarsa.', [m(-400_000)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_pedagang_gerobak', 'Gerobak rusak', 'Roda patah, harus ke bengkel.', [m(-300_000)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_pedagang_gusur', 'Lapak digusur satpol', 'Barang disita, harus cari tempat baru.', [m(-350_000), h(-1)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_pedagang_piutang', 'Pelanggan langganan kabur', 'Catatan utang hilang bersama orangnya.', [m(-250_000)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_karyawan_lembur', 'Lembur tanpa dibayar', 'Pulang malam, hitungan tidak masuk.', [h(-1)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_karyawan_potong', 'Potongan kinerja', 'Penilaian bulan ini turun.', [m(-300_000)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_karyawan_phk', 'Ancaman PHK', 'Kantor memberlakukan efisiensi.', [h(-1)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_karyawan_shift', 'Shift malam mendadak', 'Tubuh kaget, jam tidur kacau.', [m(-150_000), h(-1)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_karyawan_kantor_pindah', 'Kantor pindah lokasi', 'Ongkos transportasi naik.', [m(-200_000)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_asn_dinas', 'Dinas luar kota', 'Tiket dan penginapan bayar sendiri dulu.', [m(-250_000)]), onlyJobs: ['asn'] },
  { ...mu('mus_asn_tukin', 'Tunjangan kinerja telat', 'Ada berkas yang belum ditandatangani.', [m(-400_000)]), onlyJobs: ['asn'] },
  { ...mu('mus_asn_lembur', 'Lembur acara dinas', 'Rapat dan gladi bersih sampai malam.', [h(-1)]), onlyJobs: ['asn'] },
  { ...mu('mus_asn_potongan', 'Potongan gaji karena terlambat', 'Absensi dicatat mesin sidik jari.', [m(-200_000)]), onlyJobs: ['asn'] },
  { ...mu('mus_guru_revisi', 'Rapat kurikulum sampai malam', 'Nilai rapor harus selesai besok.', [h(-1)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_wali', 'Diminta jadi wali kelas', 'Tugas tambahan tanpa honor.', [m(-200_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_seragam', 'Patungan seragam kegiatan sekolah', 'Anak-anak butuh seragam baru.', [m(-350_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_ekskul', 'Membimbing ekskul tanpa honor', 'Sore habis di sekolah, hati lelah.', [h(-1)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_spp', 'Menalangi SPP murid yang belum bayar', 'Kasih tempo dulu, ditagih belakangan.', [m(-300_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_pengawas', 'Jadi pengawas ujian tanpa honor', 'Sore terpakai di sekolah.', [h(-1)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_dana', 'Dana kegiatan dititipkan ke guru', 'Uang kelas ditalangi dulu.', [m(-300_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_murid_pindah', 'Murid pindah sekolah', 'Kelas makin sepi.', [h(-1), m(-150_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_pppk_kontrak', 'Evaluasi kontrak PPPK', 'Berkas perpanjangan belum beres, honor tertunda.', [m(-400_000)]), onlyJobs: ['guru_pppk'] },
  { ...mu('mus_pppk_tambahan', 'Ditunjuk petugas tambahan', 'Tugas administrasi menumpuk.', [m(-200_000)]), onlyJobs: ['guru_pppk'] },
  { ...mu('mus_pppk_sertifikat', 'Sertifikat pendidik belum keluar', 'Honor profesional ditunda.', [m(-250_000)]), onlyJobs: ['guru_pppk'] },
  { ...mu('mus_pns_skp', 'Penilaian SKP tahunan', 'Ada target kinerja yang belum tercapai.', [m(-250_000)]), onlyJobs: ['guru_pns'] },
  { ...mu('mus_pns_mutasi', 'Mutasi ke sekolah lain', 'Jarak rumah jadi dua kali lipat.', [m(-400_000), h(-1)]), onlyJobs: ['guru_pns'] },
  { ...mu('mus_pns_pangkat', 'Berkas kenaikan pangkat ditolak', 'Harus mengurus ulang dari awal.', [h(-1)]), onlyJobs: ['guru_pns'] },
  { ...mu('mus_swasta_jam', 'Jam mengajar dipotong', 'Kelas digabung karena murid sepi.', [m(-400_000)]), onlyJobs: ['guru_swasta'] },
  { ...mu('mus_swasta_yayasan', 'Yayasan menunda gaji', 'Bendahara bilang minggu depan.', [m(-350_000)]), onlyJobs: ['guru_swasta'] },
  { ...mu('mus_swasta_tunjangan', 'Tunjangan semester tidak cair', 'Yayasan menunda pembayaran.', [m(-250_000)]), onlyJobs: ['guru_swasta'] },
  { ...mu('mus_honorer_telat', 'Honor belum turun', 'Kantor bilang minggu depan.', [m(-300_000)]), onlyJobs: ['guru_honorer'] },
  { ...mu('mus_honorer_jam', 'Jam pelajaran dikurangi', 'Sekolah kekurangan murid.', [m(-200_000)]), onlyJobs: ['guru_honorer'] },
  { ...mu('mus_honorer_ganti', 'Menggantikan guru cuti tanpa upah', 'Jadwal padat, hati lelah.', [h(-1)]), onlyJobs: ['guru_honorer'] },
  // v3.13: tiap profesi ditambah 2 teks risiko baru (dulu 4–5 kartu untuk 12
  // bulan → terasa seperti jadwal tetap, bukan kejutan; review 5 bot).
  { ...mu('mus_ojol_hujan_deras', 'Hujan deras sepanjang hari', 'Orderan berhenti, jas hujan tembus.', [m(-120_000), h(-1)]), onlyJobs: ['ojol'] },
  { ...mu('mus_ojol_order_batal', 'Penumpang batal di tengah jalan', 'Sudah narik jauh, malah dibatalkan.', [m(-150_000)]), onlyJobs: ['ojol'] },
  { ...mu('mus_pedagang_telat_kirim', 'Supplier telat kirim barang', 'Stok habis di hari ramai.', [m(-300_000)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_pedagang_promosi_basi', 'Promosi jadi tidak laku', 'Barang banyak, pembeli tetap sedikit.', [m(-250_000), h(-1)]), onlyJobs: ['pedagang'] },
  { ...mu('mus_karyawan_digaji_dobel', 'Potongan pajak mendadak', 'Penghasilan bulan ini bersih tipis.', [m(-250_000)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_karyawan_antre_kantor', 'Kantor antre kas kantor', 'Gaji dibayar telat dua hari.', [h(-1)]), onlyJobs: ['karyawan'] },
  { ...mu('mus_asn_apel_pagi', 'Apel pagi mendadak', 'Harus datang jam 5, sebelum matahari.', [h(-1)]), onlyJobs: ['asn'] },
  { ...mu('mus_asn_sk_terlambat', 'SK kenaikan pangkat terlambat', 'Harus tunggu tahun berikutnya.', [m(-250_000)]), onlyJobs: ['asn'] },
  { ...mu('mus_guru_rapor_lembur', 'Rapor harus selesai malam ini', 'Nilai belum dimasukkan.', [h(-1)]), onlyJobs: ['guru'] },
  { ...mu('mus_guru_tamu_kelas', 'Kelas ditambah murid baru', 'Tidak ada guru pengganti.', [h(-1), m(-150_000)]), onlyJobs: ['guru'] },
  { ...mu('mus_pppk_kontrak_dipangkas', 'Kontrak PPPK dipangkas', 'Honor per jam berkurang.', [m(-300_000)]), onlyJobs: ['guru_pppk'] },
  { ...mu('mus_pppk_jadwal_baru', 'Jadwal baru, sekolah lain', 'Mulai lebih pagi, pulang lebih malam.', [h(-1)]), onlyJobs: ['guru_pppk'] },
  { ...mu('mus_pns_diklat_wajib', 'Diklat wajib tanpa honor', 'Seminggu penuh, semua ikut.', [m(-200_000), h(-1)]), onlyJobs: ['guru_pns'] },
  { ...mu('mus_pns_revisi_berkas', 'Berkas pensiun direvisi', 'Ada yang salah, harus diurus ulang.', [m(-200_000)]), onlyJobs: ['guru_pns'] },
  { ...mu('mus_swasta_supervisi', 'Supervisi mendadak', 'Rencana pembelajaran diperiksa semua.', [h(-1)]), onlyJobs: ['guru_swasta'] },
  { ...mu('mus_swasta_donasi', 'Diminta donasi kegiatan', 'Sekolah kekurangan dana.', [m(-250_000)]), onlyJobs: ['guru_swasta'] }
)

// ---------- kartu khusus aset ----------
// Ber-requires: hanya ikut diundi kalau pemain memiliki barangnya.
musibah.push(
  { ...mu('mus_hp_anak_kesiram', 'HP anak kesiram air', 'Bekas minum anak, layarnya mati.', [m(-350_000), h(-1)]), requires: 'hp_anak' },
  { ...mu('mus_hp_anak_hilang', 'HP anak hilang di sekolah', 'Ditinggal di kelas, tidak kembali.', [m(-800_000), h(-2)]), requires: 'hp_anak' },
  { ...mu('mus_motor_anak_mogok', 'Motor bekas anak mogok', 'Tidak mau hidup di depan sekolah.', [m(-400_000), h(-1)]), requires: 'motor_anak' },
  { ...mu('mus_laptop_mati', 'Laptop mati mendadak', 'Data belum tersimpan.', [m(-1_200_000)]), requires: 'laptop' },
  { ...mu('mus_kulkas_mati', 'Kulkas mati', 'Isinya bau, teknisi datang.', [m(-900_000), h(-1)]), requires: 'kulkas' },
  { ...mu('mus_tv_pecah', 'TV kena bola', 'Layar retak dari tengah.', [m(-700_000)]), requires: 'tv' },
  { ...mu('mus_sepeda_hilang', 'Sepeda anak hilang', 'Rantainya putus, sepedanya raib.', [m(-400_000), h(-1)]), requires: 'sepeda' },
  { ...mu('mus_pompa_mati', 'Pompa air rumah mati', 'Mandi pakai gayung seminggu.', [m(-600_000), h(-1)]), requires: 'rumah' }
)

rezeki.push(
  { ...rz('rez_anak_pintar', 'HP anak dipakai belajar', 'Nilai anak naik, hati ikut senang.', [h(1)]), requires: 'hp_anak' },
  { ...rz('rez_motor_anak_cari', 'Motor anak dipakai kerja sampingan', 'Anak ikut cari uang.', [m(300_000), h(-1)]), requires: 'motor_anak' },
  { ...rz('rez_kamar_kontrakan', 'Kamar rumah dikontrakkan', 'Ada yang menyewa bulan ini.', [m(450_000)]), requires: 'rumah' },
  { ...rz('rez_laptop_freelance', 'Laptop dipakai proyek sampingan', 'Klien bayar tepat waktu.', [m(600_000)]), requires: 'laptop' }
)

dilema.push(
  dl('dil_anak_minta_hp', 'Anak minta HP sendiri',
    { label: 'Kreditkan HP', effects: [cr('hp_anak'), h(1)] },
    { label: 'Pakai HP lama', effects: [h(-1)] }),
  dl('dil_anak_minta_motor', 'Anak minta motor ke sekolah',
    { label: 'Kreditkan motor bekas', effects: [cr('motor_anak'), h(1)] },
    { label: 'Naik angkot saja', effects: [h(-1)] }),
  dl('dil_anak_minta_sepeda', 'Anak minta sepeda',
    { label: 'Kreditkan sepeda', effects: [cr('sepeda'), h(1)] },
    { label: 'Nanti dulu', effects: [h(-1)] }),
  dl('dil_butuh_laptop', 'Kerja butuh laptop',
    { label: 'Kredit laptop', effects: [cr('laptop'), h(1)] },
    { label: 'Pinjam punya teman', effects: [h(-1)] }),
  dl('dil_kulkas_bau', 'Kulkas lama mulai bau',
    { label: 'Kredit kulkas baru', effects: [cr('kulkas'), h(1)] },
    { label: 'Tahan dulu', effects: [h(-1)] })
)

// ---------- kartu kebijakan pemerintah ----------
// Kena SEMUA pemain sekaligus pada gajian bulan itu (bukan satu orang yang mendarat).
// Efek boleh bersyarat aset lewat `needsAsset`: hanya berlaku untuk pemain yang
// memiliki salah satu barang itu (mis. pajak kendaraan → yang punya motor).

const naik = (id: string, title: string, text: string, effects: Effect[]): Card => ({
  id, type: 'kebijakan', title, text, effects
})

const kebijakan: Card[] = [
  naik('keb_bbm_naik', 'BBM naik Rp2.000 per liter',
    'Harga BBM naik mulai malam ini. Semua ikut bayar; yang punya kendaraan lebih banyak.',
    [m(-200_000), { kind: 'money', value: -250_000, needsAsset: ['motor', 'motor_anak'] }]),
  naik('keb_subsidi_bbm', 'Subsidi BBM dicabut',
    'Pertalite dan solar bukan lagi barang subsidi. Ongkos angkutan ikut naik.',
    [m(-150_000), { kind: 'money', value: -350_000, needsAsset: ['motor', 'motor_anak'] }]),
  naik('keb_listrik_naik', 'Tarif listrik naik 15%',
    'PLN menyesuaikan tarif. AC dan setrika jadi barang mewah.',
    [m(-150_000), h(-1)]),
  naik('keb_lpg_langka', 'LPG 3 kg langka',
    'Gas melon hilang dari warung. Antre dua jam atau beli yang non-subsidi.',
    [m(-250_000), h(-1)]),
  naik('keb_pajak_kendaraan', 'Pajak kendaraan naik',
    'PKB tahun ini naik. Yang punya motor ikut bayar; yang jalan kaki aman.',
    [{ kind: 'money', value: -300_000, needsAsset: ['motor', 'motor_anak'] }, { kind: 'heart', value: -1, needsAsset: ['motor', 'motor_anak'] }]),
  naik('keb_bansos_cair', 'Bansos cair',
    'Bantuan sosial turun sebelum akhir bulan. Semua pemain ikut dapat.',
    [m(300_000), h(1)]),
  naik('keb_bbm_turun', 'BBM turun Rp1.000 per liter',
    'Harga turun setelah rapat semalam. Semua ikut senang.',
    [m(150_000), h(1)]),
  // 30 Des 2026: deck kebijakan diperpanjang 7 → 12 kartu. Dulu habis di gajian
  // ke-7 sehingga bulan 8–12 tanpa kebijakan sama sekali (review 5 bot v3.2).
  naik('keb_sembako_naik', 'Harga sembako naik',
    'Beras, minyak, dan telur ikut naik. Dapur semua pemain kena.',
    [m(-250_000)]),
  naik('keb_thr_cair', 'THR cair (satu kali setahun)',
    'Tunjangan hari raya masuk rekening. Semua pemain ikut dapat.',
    [m(1_500_000), h(1)]),
  naik('keb_pdam_naik', 'Tarif air PAM naik',
    'Tagihan air bulan ini lebih besar dari biasanya.',
    [m(-120_000)]),
  naik('keb_suku_cadang_naik', 'Harga suku cadang kendaraan naik',
    'Oli, ban, dan kampas rem ikut naik. Yang punya kendaraan kena.',
    [{ kind: 'money', value: -250_000, needsAsset: ['motor', 'motor_anak'] }]),
  naik('keb_gaji_naik', 'Kenaikan gaji tahunan',
    'Pemerintah menyesuaikan gaji pokok. Semua pemain ikut dapat.',
    [m(1_200_000), h(1)])
]

// ---------- pilihan awal perantau ----------
// Semua pemain mulai sebagai perantau dengan modal Rp2 jt. Sebelum lempar dadu
// pertama, tiap pemain memilih: tempat tinggal, transportasi, makan & biaya hidup.
// Tiap opsi memotong modal (DP/belanja awal), menambah biaya hidup per gajian,
// dan sebagian ikut mengubah hati. default (kost + ojol + warteg) = 5,35 jt/bln
// pada gaji acuan Rp6,5 jt (LIVING_BASE diturunkan 4,25 → 3,2 jt, 30 Des 2026).
export const LIVING_BASE = 3_200_000

export const STARTUP_CHOICES: Record<string, StartupChoice[]> = {
  tempat_tinggal: [
    { category: 'tempat_tinggal', id: 'st_kost', label: 'Kost kamar', money: 0, monthly: 1_200_000, heart: 0, text: 'Bayar bulanan, tanpa DP.' },
    { category: 'tempat_tinggal', id: 'st_kontrakan', label: 'Kontrakan', money: 600_000, monthly: 1_300_000, heart: 1, text: 'DP kontrakan, lebih lega.' },
    { category: 'tempat_tinggal', id: 'st_rumah_kpr', label: 'Rumah sendiri (KPR)', money: 1_000_000, monthly: 1_700_000, heart: 2, text: 'DP rumah, cicilan tiap bulan.' },
    { category: 'tempat_tinggal', id: 'st_numpang', label: 'Numpang saudara', money: 0, monthly: 400_000, heart: -3, text: 'Hemat, tapi tidak nyaman dan menekan hati.' }
  ],
  transportasi: [
    { category: 'transportasi', id: 'tr_sepeda', label: 'Sepeda / jalan kaki', money: 150_000, monthly: 0, heart: 1, text: 'Beli sepeda sekali, tanpa biaya bulanan.', onlyJobs: ['guru', 'asn', 'karyawan', 'pedagang'] },
    { category: 'transportasi', id: 'tr_motor_bekas', label: 'Motor bekas', money: 500_000, monthly: 200_000, heart: 0, text: 'DP Rp500.000, cicilan Rp200.000/bln.' },
    { category: 'transportasi', id: 'tr_motor_baru', label: 'Motor baru', money: 900_000, monthly: 600_000, heart: 1, text: 'DP Rp900.000, cicilan Rp600.000/bln.' },
    { category: 'transportasi', id: 'tr_ojol', label: 'Ojek online (sebagai penumpang)', money: 0, monthly: 450_000, heart: 0, text: 'Tanpa DP, bayar tiap hari.', onlyJobs: ['guru', 'asn', 'karyawan', 'pedagang'] }
  ],
  makan: [
    { category: 'makan', id: 'mk_masak', label: 'Masak sendiri', money: 0, monthly: 250_000, heart: -2, text: 'Hemat, tapi repot tiap hari.' },
    { category: 'makan', id: 'mk_warteg', label: 'Warteg', money: 0, monthly: 500_000, heart: 0, text: 'Standar.' },
    { category: 'makan', id: 'mk_kafe', label: 'Kafe & jajan', money: 0, monthly: 750_000, heart: 1, text: 'Enak, mahal.' }
  ]
}

// ---------- kartu positif profesi (v3.13) ----------
// Tiap profesi dapat 1–2 kabar baik sendiri. Dulu tiap profesi hanya punya
// kartu risiko negatif (review 5 bot: semua negatif, tidak ada yang positif).
const rezeki_profesi: Card[] = [
  { ...rz('rzp_ojol_bonus_jam', 'Bonus jam sibuk', 'Tarif naik di jam berangkat.', [m(400_000), h(1)]), onlyJobs: ['ojol'] },
  { ...rz('rzp_ojol_order_surge', 'Orderan penuh seharian', 'Penumpang silih berganti.', [m(350_000)]), onlyJobs: ['ojol'] },
  { ...rz('rzp_pedagang_laris', 'Dagangan laris manis', 'Pembeli antre sampai tutup.', [m(450_000), h(1)]), onlyJobs: ['pedagang'] },
  { ...rz('rzp_pedagang_pelanggan_tetap', 'Pelanggan tetap borong', 'Sekali ambil banyak.', [m(400_000)]), onlyJobs: ['pedagang'] },
  { ...rz('rzp_karyawan_bonus', 'Bonus kinerja', 'Target tercapai.', [m(500_000), h(1)]), onlyJobs: ['karyawan'] },
  { ...rz('rzp_karyawan_naik_jabatan', 'Naik jabatan', 'Tanggung jawab lebih, honor ikut.', [m(600_000)]), onlyJobs: ['karyawan'] },
  { ...rz('rzp_asn_tukin_naik', 'Tukin naik', 'Kinerja dinilai baik.', [m(500_000), h(1)]), onlyJobs: ['asn'] },
  { ...rz('rzp_asn_dinas_bonus', 'Uang perjalanan dinas', 'Dikembalikan penuh plus sisa.', [m(400_000)]), onlyJobs: ['asn'] },
  { ...rz('rzp_guru_lulus_sertifikasi', 'Lulus sertifikasi', 'Sertifikat pendidik di tangan.', [m(700_000), h(1)]), onlyJobs: ['guru'] },
  { ...rz('rzp_guru_murid_berprestasi', 'Murid menang lomba', 'Nama sekolah ikut harum.', [m(300_000), h(2)]), onlyJobs: ['guru'] },
  { ...rz('rzp_guru_les', 'Dapat murid les privat', 'Dari mulut ke mulut.', [m(450_000)]), onlyJobs: ['guru'] },
  { ...rz('rzp_pppk_sertifikat_keluar', 'Sertifikat pendidik keluar', 'Honor profesional cair.', [m(600_000), h(1)]), onlyJobs: ['guru_pppk'] },
  { ...rz('rzp_pppk_perpanjangan', 'Kontrak diperpanjang', 'Tahun berikutnya aman.', [m(500_000)]), onlyJobs: ['guru_pppk'] },
  { ...rz('rzp_pns_pangkat', 'Kenaikan pangkat', 'SK turun bulan ini.', [m(600_000), h(1)]), onlyJobs: ['guru_pns'] },
  { ...rz('rzp_pns_tpp', 'Tunjangan kinerja penuh', 'Target SKP tercapai.', [m(500_000)]), onlyJobs: ['guru_pns'] },
  { ...rz('rzp_swasta_supervisi_baik', 'Supervisi lancar', 'Rencana pembelajaran dipuji.', [m(400_000), h(1)]), onlyJobs: ['guru_swasta'] },
  { ...rz('rzp_swasta_jam_tambah', 'Jam mengajar bertambah', 'Kelas tambahan dibuka.', [m(450_000)]), onlyJobs: ['guru_swasta'] },
  { ...rz('rzp_honorer_lolos_pppk', 'Lolos seleksi PPPK', 'Honor naik drastis.', [m(700_000), h(2)]), onlyJobs: ['guru_honorer'] },
  { ...rz('rzp_honorer_honor_lancar', 'Honor lancar tepat waktu', 'Tidak ada potongan.', [m(250_000), h(1)]), onlyJobs: ['guru_honorer'] }
]

export const DECKS: Record<string, Card[]> = {
  tagihan,
  musibah,
  rezeki,
  dilema,
  arisan,
  pinjol,
  kebijakan,
  // v3.13: kartu positif profesi — dulu tiap profesi hanya punya kartu risiko
  // negatif (review 5 bot). Diundi tiap 6 gajian mulai gajian ke-4.
  rezeki_profesi
}

export const PINJOL_RATES: Record<string, number> = {
  pj_tenang: 0.15,
  pj_cepat: 0.12,
  pj_sultan: 0.1,
  pj_dana: 0.14,
  pj_koperasi: 0.08
}

export function deck(name: string): Card[] {
  return DECKS[name] ?? []
}

/** Kartu kotak bank (v3.9): menabung Rp500rb, cair +10% di gajian berikutnya. */
export const BANK_TABUNGAN: Card = {
  id: 'bank_tabungan',
  type: 'kebijakan',
  title: 'Kotak bank',
  text: 'Kamu mendarat di bank. Mau menabung Rp500.000? Uangnya cair di gajian berikutnya dengan bunga 10%.',
  options: [
    { label: 'Tidak, simpan di kas', effects: [] },
    { label: 'Menabung Rp500.000 (+10% di gajian berikutnya)', effects: [{ kind: 'deposit', value: 500_000 }] }
  ]
}

export const BANK_DEPOSIT_RATE = 0.1
