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

export type EffectKind = 'money' | 'heart' | 'move' | 'debt' | 'asset' | 'credit'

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
  art?: string
}

export interface Job {
  id: string
  name: string
  gaji: number
  uangAwal: number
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
}

export interface LogEntry {
  turn: number
  playerId: string
  text: string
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
  | { type: 'end_turn' }

export interface Result {
  ok: boolean
  state: GameState
  error?: string
}
