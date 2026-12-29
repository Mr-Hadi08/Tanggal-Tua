import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, score, totalDebt, ASSET_PRICES, monthOf, monthlyBill, LIVING_COST } from '../src/engine.ts'
import { BOARD, BOARD_SIZE, countTiles, tileDate } from '../src/board.ts'
import { DECKS } from '../src/cards.ts'
import { JOBS } from '../src/jobs.ts'
import type { GameState } from '../src/types.ts'

const jobOf = (id: string) => JOBS.find((j) => j.id === id)!

function newGame(seed = 42, n = 3, maxMonths = 2): GameState {
  return setup({
    seed,
    maxMonths,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }))
  })
}

function step(s: GameState): GameState {
  const p = s.players[s.current]
  if (s.phase === 'AWAIT_ROLL') {
    const r = applyIntent(s, p.id, { type: 'roll' })
    assert.ok(r.ok, r.error)
    return r.state
  }
  if (s.phase === 'AWAIT_CARD') {
    const r = applyIntent(s, p.id, { type: 'choose_option', optionIndex: 0 })
    assert.ok(r.ok, r.error)
    return r.state
  }
  if (s.phase === 'AWAIT_ACTION') {
    const r = applyIntent(s, p.id, { type: 'end_turn' })
    assert.ok(r.ok, r.error)
    return r.state
  }
  return s
}

test('setup: 3 pemain, uang awal sesuai pekerjaan, urutan deterministik', () => {
  const a = newGame(7)
  const b = newGame(7)
  assert.equal(a.players.length, 3)
  assert.deepEqual(a.players.map((p) => p.id), b.players.map((p) => p.id))
  assert.equal(a.phase, 'AWAIT_ROLL')
  assert.equal(a.month, 1)
  for (const p of a.players) {
    assert.ok(p.money > 0)
    assert.ok(p.money <= 2_000_000)
    assert.equal(p.position, 0)
    const job = JOBS.find((j) => j.id === p.jobId)!
    // 28 Des 2026: gaji beda per profesi; modal awal sama Rp2 jt dikurangi DP pilihan awal.
    assert.equal(typeof job.gaji, 'number')
    assert.ok(job.gaji > 0)
  }
})

test('papan: 28 petak dengan distribusi sesuai PRD', () => {
  assert.equal(BOARD_SIZE, 28)
  assert.equal(BOARD.length, 28)
  const c = countTiles()
  assert.equal(c.gajian, 1)
  assert.equal(c.belanja, 6)
  assert.equal(c.tagihan, 5)
  assert.equal(c.sosial, 4)
  assert.equal(c.kejadian, 6)
  assert.equal(c.bank, 4)
  assert.equal(c.warung, 2)
  assert.equal(tileDate(0), 25)
  assert.equal(tileDate(1), 26)
  assert.equal(tileDate(6), 31)
  assert.equal(tileDate(7), 1)
})

test('determinisme: seed sama → log identik setelah 40 langkah', () => {
  const run = (seed: number) => {
    let s = newGame(seed)
    for (let i = 0; i < 40 && s.phase !== 'GAME_END'; i++) s = step(s)
    return JSON.stringify(s.log)
  }
  assert.equal(run(123), run(123))
  assert.notEqual(run(123), run(124))
})

test('intent ditolak: bukan giliran, fase salah, aksi di luar fase', () => {
  const s = newGame(5)
  assert.equal(applyIntent(s, 'p9', { type: 'roll' }).ok, false)
  const cur = s.players[s.current]
  assert.equal(applyIntent(s, cur.id, { type: 'choose_option', optionIndex: 0 }).ok, false)
  assert.equal(applyIntent(s, cur.id, { type: 'take_loan', deckIndex: 0 }).ok, false)
  assert.equal(applyIntent(s, cur.id, { type: 'buy_asset', asset: 'hp' }).ok, false)
})

test('roll: dadu 2d6, posisi maju sesuai total, fase lanjut', () => {
  let s = newGame(11, 4)
  const p = s.players[s.current]
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  const np = r.state.players[r.state.current]
  assert.equal(np.position, (p.position + r.state.dice.reduce((a, b) => a + b, 0)) % BOARD_SIZE)
  assert.ok(['AWAIT_ACTION', 'AWAIT_CARD', 'GAME_END'].includes(r.state.phase))
})

test('gajian: pemain yang melewati Tanggal 25 bertambah satu lap', () => {
  let s = newGame(3, 2, 2)
  const lapsBefore = s.players.map((p) => p.laps)
  let guard = 0
  while (s.players.every((p) => p.laps === 0) && guard < 200 && s.phase !== 'GAME_END') {
    guard++
    s = step(s)
  }
  assert.ok(s.players.some((p) => p.laps > 0), 'minimal satu pemain sudah lewat start')
  assert.equal(s.players.reduce((a, p) => a + p.laps, 0) > lapsBefore.reduce((a, b) => a + b, 0), true)
})

test('pinjol: maksimal 2 pinjaman aktif', () => {
  let s = newGame(21, 2, 3)
  s = step(s) // roll
  if (s.phase === 'AWAIT_CARD') s = step(s)
  assert.equal(s.phase, 'AWAIT_ACTION')
  const id = s.players[s.current].id
  let r = applyIntent(s, id, { type: 'take_loan', deckIndex: 0 })
  assert.ok(r.ok, r.error)
  s = r.state
  r = applyIntent(s, id, { type: 'take_loan', deckIndex: 1 })
  assert.ok(r.ok, r.error)
  s = r.state
  r = applyIntent(s, id, { type: 'take_loan', deckIndex: 2 })
  assert.equal(r.ok, false)
  const pl = s.players.find((x) => x.id === id)!
  assert.equal(pl.loans.length, 2)
  assert.ok(totalDebt(pl) > 0)
})

test('aset: beli, jual 50%, skor memperhitungkan aset', () => {
  let s = newGame(33, 2, 3)
  s = step(s)
  if (s.phase === 'AWAIT_CARD') s = step(s)
  assert.equal(s.phase, 'AWAIT_ACTION')
  const id = s.players[s.current].id
  const pl = s.players.find((x) => x.id === id)!
  pl.money = ASSET_PRICES.rumah + 100
  const before = score(pl)
  let r = applyIntent(s, id, { type: 'buy_asset', asset: 'rumah' })
  assert.ok(r.ok, r.error)
  const after = r.state.players.find((x) => x.id === id)!
  assert.deepEqual(after.assets, ['rumah'])
  assert.equal(score(after), before)
  r = applyIntent(r.state, id, { type: 'sell_asset', asset: 'rumah' })
  assert.ok(r.ok, r.error)
  const sold = r.state.players.find((x) => x.id === id)!
  assert.equal(sold.assets.length, 0)
  assert.equal(score(sold), before - Math.floor(ASSET_PRICES.rumah / 2))
})

test('semua kartu valid: id unik, efek berupa angka, dilema punya 2 opsi', () => {
  const seen = new Set<string>()
  for (const cards of Object.values(DECKS)) {
    for (const c of cards) {
      assert.ok(!seen.has(c.id), `id ganda: ${c.id}`)
      seen.add(c.id)
      assert.ok(c.title.length > 0)
      if (c.type === 'dilema') {
        assert.equal((c.options ?? []).length, 2, `${c.id} butuh 2 opsi`)
      } else {
        assert.ok((c.effects ?? []).length > 0, `${c.id} butuh efek`)
      }
      for (const e of [...(c.effects ?? []), ...(c.options ?? []).flatMap((o) => o.effects)]) {
        assert.ok(['money', 'heart', 'move', 'debt', 'asset', 'credit'].includes(e.kind))
        assert.ok(Number.isFinite(e.value))
      }
    }
  }
})

test('awal permainan: modal sama Rp2 jt, tanpa cicilan; gaji & biaya hidup beda per profesi', () => {
  // Diubah 28 Des 2026 (catatan pemilik 1–6): profesi kini membawa penghasilan
  // dan biaya hidup sendiri-sendiri. Yang tetap: tak ada cicilan/pinjol di awal
  // dan modal awal sama Rp2 jt (dikurangi DP pilihan awal).
  const s = newGame(77, 4)
  for (const p of s.players) {
    assert.ok(p.money <= 2_000_000, 'modal awal maksimal Rp2 jt')
    assert.ok(p.money > 0)
    assert.equal(p.installments.length, 0, 'tidak ada cicilan di awal')
    assert.equal(p.loans.length, 0, 'tidak ada pinjol di awal')
  }
  const salaries = new Set(JOBS.map((j) => j.gaji))
  assert.ok(salaries.size > 1, 'gaji harus beda antar profesi, bukan satu angka')
  assert.equal(jobOf('asn').gaji, 6_500_000)
  assert.equal(jobOf('guru_honorer').gaji, 1_000_000)
  assert.notEqual(jobOf('guru_pns').gaji, jobOf('guru_pppk').gaji, 'guru PNS dan PPPK beda penghasilan')
})

test('biaya hidup: satu angka tetap untuk semua pemain (pilihan gaya hidup dihapus total)', () => {
  // Keputusan pemilik 26 Des 2026: tombol Hemat/Wajar/Sultan dihapus, lalu
  // 26 Des juga sisa datanya dibuang dari engine. Tinggal satu konstanta.
  // 30 Des 2026: LIVING_BASE diturunkan (4,25 → 3,2 jt) → default Rp5,35 jt.
  assert.equal(LIVING_COST, 5_350_000)
  assert.equal(monthlyBill(1, false).total, LIVING_COST)
  assert.equal(monthlyBill(1, false).living, LIVING_COST)
  // Mode brutal: inflasi bertambah Rp200.000 tiap bulan
  assert.equal(monthlyBill(2, true).total, 5_550_000)
  // Tidak ada pemain yang menyimpan pilihan gaya hidup lagi.
  for (const p of newGame(5, 3).players) assert.equal('lifestyle' in p, false, 'field lifestyle harus hilang')
})

test('set_lifestyle sudah tidak ada: intent ditolak engine', () => {
  let s = newGame(78, 2)
  const cur = s.players[s.current]
  let r = applyIntent(s, cur.id, { type: 'roll' })
  s = r.state
  if (s.phase === 'AWAIT_CARD') s = applyIntent(s, s.players[s.current].id, { type: 'choose_option', optionIndex: 0 }).state
  assert.equal(s.phase, 'AWAIT_ACTION')
  r = applyIntent(s, cur.id, { type: 'set_lifestyle', lifestyle: 'sultan' })
  assert.equal(r.ok, false, 'gaya hidup sudah bukan intent yang sah')
})

test('tidak ada tagihan wajib otomatis: gajian hanya memotong biaya hidup, pinjol, cicilan', () => {
  const s = newGame(79, 2, 3)
  let t = s
  const seen: string[] = []
  let guard = 0
  while (guard++ < 400 && t.phase !== 'GAME_END') {
    const cur = t.players[t.current]
    const beforeLen = t.log.length
    if (t.phase === 'AWAIT_ROLL') t = applyIntent(t, cur.id, { type: 'roll' }).state
    else if (t.phase === 'AWAIT_CARD') t = applyIntent(t, cur.id, { type: 'choose_option', optionIndex: 0 }).state
    else t = applyIntent(t, cur.id, { type: 'end_turn' }).state
    for (const e of t.log.slice(beforeLen)) {
      if (!e.text.includes('dibayar')) continue
      if (e.text.startsWith('Risiko profesi:')) continue // judul kartu bisa memuat kata "dibayar"
      seen.push(e.text)
    }
  }
  assert.ok(seen.some((x) => x.includes('Biaya hidup')), 'harus ada log pembayaran biaya hidup')
  assert.ok(!seen.some((x) => x.includes('Tagihan wajib')), 'tidak boleh ada tagihan wajib otomatis')
  assert.ok(seen.every((x) => x.includes('Biaya hidup') || x.includes('Bunga pinjol') || x.includes('Cicilan') || x.includes('Bensin & servis') || x.includes('Denda telat')), 'potongan rutin hanya dari biaya hidup/pinjol/cicilan')
  // Saldo tipis tidak lagi memotong hati (aturan saldo < Rp500rb dihapus).
  for (const q of t.players) assert.equal('lifestyle' in q, false, 'tidak ada pilihan gaya hidup di state')
})

test('permainan selesai setelah tiap pemain menyelesaikan maxMonths lap', () => {
  let s = newGame(99, 2, 1)
  let guard = 0
  while (s.phase !== 'GAME_END' && guard < 800) {
    guard++
    s = step(s)
  }
  assert.equal(s.phase, 'GAME_END')
  const finisher = s.players.find((p) => p.laps >= 1)
  assert.ok(finisher)
  assert.equal(applyIntent(s, s.players[0].id, { type: 'roll' }).ok, false)
})

test('monthOf: bulan mengikuti lap pemain yang sedang bermain', () => {
  const s = newGame(8, 2)
  assert.equal(monthOf(s), 1)
  s.players[0].laps = 1
  assert.equal(monthOf(s, s.players[0]), 2)
})
