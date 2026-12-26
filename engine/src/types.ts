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

export type EffectKind = 'money' | 'heart' | 'move' | 'debt' | 'asset' | 'credit'

export interface Effect {
  kind: EffectKind
  value: number
  /** Untuk kind 'asset' / 'credit': barang yang didapat. */
  asset?: AssetId
  /**
   * Hanya berlaku untuk pemain yang memiliki SALAH SATU barang ini.
   * Dipakai kartu kebijakan pemerintah (mis. pajak kendaraan hanya kena pemilik motor).
   */
  needsAsset?: AssetId[]
}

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
  /** Kartu hanya ikut diundi kalau pemain memiliki aset ini. */
  requires?: AssetId
  art?: string
}

/** Pekerjaan hanya penanda peran: semua pemain mulai dengan modal & gaji sama. */
export interface Job {
  id: string
  name: string
  gaji: number
  uangAwal: number
}

/** Pilihan gaya hidup bulanan pemain — sumber utama pengeluaran rutin. */
export type LifestyleId = 'hemat' | 'wajar' | 'sultan'

export interface Loan {
  id: string
  principal: number
  rate: number
}

/** Cicilan barang (kredit): sisa yang harus dibayar tiap gajian. */
export interface Installment {
  asset: AssetId
  monthly: number
  monthsLeft: number
  /** Sisa total yang belum dibayar (pokok + bunga). */
  remaining: number
}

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
  lifestyle: LifestyleId
  /** Denda telat cicilan yang menumpuk, dibayar di gajian berikutnya. */
  lateFees?: number
  arisanPaid: number
  doublesUsed: number
}

export interface LogEntry {
  turn: number
  playerId: string
  text: string
}

export type Phase =
  | 'AWAIT_ROLL'
  | 'AWAIT_CARD'
  | 'AWAIT_ACTION'
  | 'GAME_END'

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
  /**
   * Kartu kebijakan pemerintah untuk tiap gajian, diundi saat setup:
   * indeks 0 = gajian pertama setiap pemain, indeks 1 = gajian kedua, dst.
   */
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
  | { type: 'set_lifestyle'; lifestyle: LifestyleId }
  | { type: 'end_turn' }

export interface Result {
  ok: boolean
  state: GameState
  error?: string
}
