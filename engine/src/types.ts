// Tipe bersama untuk engine Tanggal Tua.

export type AssetId =
  | 'hp'
  | 'hp_anak'
  | 'laptop'
  | 'motor'
  | 'motor_anak'
  | 'sepeda'
  | 'tv'
  | 'kulkas'
  | 'rumah'

export type TileKind =
  | 'gajian'
  | 'belanja'
  | 'tagihan'
  | 'sosial'
  | 'kejadian'
  | 'bank'
  | 'warung'

export type CardKind =
  | 'tagihan'
  | 'musibah'
  | 'rezeki'
  | 'dilema'
  | 'arisan'
  | 'pinjol'
  | 'kebijakan'

export interface Effect {
  kind: EffectKind
  value: number
  asset?: AssetId
  needsAsset?: AssetId[]
}

export type EffectKind = 'money' | 'heart' | 'move' | 'debt' | 'asset' | 'credit' | 'deposit'

export interface CardOption {
  label: string
  effects: Effect[]
}

export interface Card {
  id: string
  type: CardKind
  title: string
  text?: string
  effects?: Effect[]
  options?: CardOption[]
  requires?: AssetId
  /** Kartu risiko profesi: hanya ikut diundi untuk pekerjaan ini ('guru' = semua status guru). */
  onlyJobs?: string[]
  /** Hanya ikut diundi kalau pemain memakai salah satu pilihan hidup ini (mis. 'st_kost'). */
  needsStartup?: string[]
  art?: string
}

export interface Job {
  id: string
  name: string
  gaji: number
  uangAwal: number
  /** Tingkat kesulitan: hati awal profesi ini (pengganti hati 5 untuk semua). */
  heartAwal?: number
  /** Risiko khas profesi, tampil di layar pilih awal. */
  risiko?: string
  /** Status guru: daftar id status (guru_pns, guru_pppk, guru_honorer, guru_swasta). */
  statuses?: string[]
  /** Penghasilan tidak tetap: diundi tiap gajian antara min dan max (kelipatan 50rb). */
  variable?: { min: number; max: number }
  /** Biaya operasional wajib tiap gajian (ojol: bensin & servis motor). */
  operasional?: number
}

export interface Loan {
  id: string
  principal: number
  rate: number
}

export interface Installment {
  asset: AssetId
  monthly: number
  monthsLeft: number
  remaining: number
}

export type StartupCategory = 'tempat_tinggal' | 'transportasi' | 'makan'

/** Satu pilihan awal perantau: tempat tinggal, transportasi, makan & biaya hidup. */
export interface StartupChoice {
  category: StartupCategory
  id: string
  label: string
  money: number    // potongan modal awal saat memilih (DP / belanja awal)
  monthly: number  // tambahan biaya hidup per gajian (negatif = lebih hemat)
  heart: number    // efek hati
  text: string
  /** Opsi ini hanya boleh dipilih pekerjaan tertentu (mis. ojol wajib motor). */
  onlyJobs?: string[]
}

/** Pekerjaan hanya penanda peran: semua pemain mulai dengan modal & gaji sama. */
export interface PlayerState {
  id: string
  name: string
  jobId: string
  money: number
  heart: number
  fails: number
  position: number
  laps: number
  assets: AssetId[]
  loans: Loan[]
  installments: Installment[]
  lateFees?: number
  arisanPaid: number
  doublesUsed: number
  /** Biaya hidup bulanan pemain ini: biaya dasar + pilihan awal. */
  livingCost: number
  /** ID opsi pilihan awal yang dipakai (tempat tinggal, transportasi, makan). */
  startupChoices: string[]
  /** Efek hati pilihan hidup yang sedang berlaku (buku besar: hati = dasar + ini). */
  lifestyleHeart?: number
  /** Lap terakhir saat ganti pilihan hidup dipakai — boleh ganti 1× tiap bulan. */
  startupChangedLap?: number
  /** Turn terakhir yang sudah dihitung gagal bayar — maksimal 1 hitungan per giliran. */
  lastFailTurn?: number
  /** Sisa gajian yang cicilan barangnya ditunda (restrukturisasi saat hati habis). */
  gracePaydays?: number
  /** Berapa kali restrukturisasi terjadi (maksimal 1 per permainan, 29 Des 2026). */
  restructures?: number
  /** Lap saat restrukturisasi terakhir — dasar masa tenggang 3 gajian. */
  restructureLap?: number
  /** Sampai lap berapa kredit & pinjol baru dilarang (masa tenggang pasca-restrukturisasi). */
  creditBlockUntilLap?: number
  /** Lap terakhir hati naik dari warung (maks 1× per gajian). */
  warungHeartLap?: number
  /** Lap terakhir denda telat dikenakan (30 Des 2026) — denda paling sering 1× per 3 gajian. */
  lastFeeLap?: number
  /** Poin gengsi terkumpul (30 Des 2026): bertambah tiap gajian sesuai paket hidup. */
  prestige?: number
  /** Sisa gajian penalti turun paket (v3.9): −1 poin tiap gajian selama 3 gajian. */
  prestigeDownLaps?: number
  /** Id kartu risiko profesi terakhir (v3.9): cooldown, tidak muncul dua kali berturut-turut. */
  lastProfCard?: string
  /** Kartu positif profesi terakhir (v3.13) — cooldown 1 putaran. */
  lastPosCard?: string
  /** Tabungan di bank (v3.9): dicairkan + bunga 10% di gajian berikutnya. */
  deposit?: number
  /** Lap terakhir kerja sampingan diambil (v3.13) — boleh 1× tiap 3 gajian. */
  sideJobLap?: number
  /** Target hidup tercapai? Dinilai di akhir permainan (v3.13). */
  goalDone?: boolean
}

export interface LogEntry {
  turn: number
  playerId: string
  text: string
  /** Saldo kas pemain saat baris ini ditulis (audit log, 30 Des 2026). */
  money?: number
  /** Hati pemain saat baris ini ditulis. */
  heart?: number
}

export type Phase = 'AWAIT_ROLL' | 'AWAIT_CARD' | 'AWAIT_ACTION' | 'GAME_END'

export interface PendingCard {
  cardId: string
  drawn: Card
}

export interface GameState {
  seed: number
  rng: number
  phase: Phase
  turn: number
  current: number
  players: PlayerState[]
  dice: number[]
  pendingCard: PendingCard | null
  pool: number
  month: number
  maxMonths: number
  brutal: boolean
  policies: string[]
  log: LogEntry[]
  lastEvent: string
}

export type Intent =
  | { type: 'roll' }
  | { type: 'choose_option'; optionIndex: number }
  | { type: 'take_loan'; deckIndex: number }
  | { type: 'repay_loan'; amount: number }
  | { type: 'sell_asset'; asset: AssetId }
  | { type: 'buy_asset'; asset: AssetId; credit?: boolean }
  | { type: 'change_startup'; picks: Partial<Record<StartupCategory, string>> }
  | { type: 'side_job' }
  | { type: 'end_turn' }

export interface Result {
  ok: boolean
  state: GameState
  error?: string
}
