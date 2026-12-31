// Pilihan awal perantau: tempat tinggal, transportasi, makan.
// 29 Des 2026: gaji karyawan Rp5,4 jt (UMP DKI), jadi biaya hidup ikut diskalakan
// (scaleLiving) — angka Rp6,4 jt adalah tabel untuk acuan gaji Rp6,5 jt.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, monthlyBill, LIVING_COST, STARTUP_CHOICES, DEFAULT_STARTUP, startupOption } from '../src/engine.ts'
import type { GameState } from '../src/types.ts'

// Karyawan: gaji 5,4 jt → semua tabel × 5,4/6,5.
const K = 5_400_000 / 6_500_000
const scaled = (base: number) => Math.max(500_000, Math.round((base * K) / 50_000) * 50_000)

function newGame(startup?: Record<string, string>, seed = 42): GameState {
  return setup({
    seed,
    maxMonths: 3,
    players: [
      { id: 'p0', name: 'P0', jobId: 'karyawan', startup },
      { id: 'p1', name: 'P1', jobId: 'karyawan' }
    ]
  })
}

test('default pilihan awal = kost + ojol + warteg → biaya hidup diskalakan dari Rp5,35 jt', () => {
  // 30 Des 2026: LIVING_BASE 3,2 jt → default 3,2 + 1,2 + 0,45 + 0,5 = 5,35 jt (gaji acuan 6,5 jt).
  const s = newGame()
  for (const p of s.players) {
    assert.equal(p.livingCost, scaled(LIVING_COST))
    assert.equal(p.livingCost, 4_450_000)
    assert.equal(p.money, 2_000_000)
    assert.equal(p.heart, 5)
    assert.deepEqual(p.startupChoices, [DEFAULT_STARTUP.tempat_tinggal, DEFAULT_STARTUP.transportasi, DEFAULT_STARTUP.makan])
  }
})

test('pilihan hemat: numpang + sepeda + masak → biaya hidup turun, hati jatuh ke lantai 2', () => {
  const s = newGame({ tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' })
  const p = s.players.find((x) => x.startupChoices.includes('st_numpang'))!
  assert.equal(p.livingCost, scaled(3_850_000))
  assert.equal(p.livingCost, 3_200_000)
  assert.equal(p.money, 2_000_000 - 150_000)
  // karyawan 5, numpang -3, masak -2, sepeda +1 = 1 → lantai hati 2 (30 Des 2026,
  // review 5 bot: guru swasta mulai hati 1 lalu satu musibah langsung restrukturisasi).
  assert.equal(p.heart, 2)
})

test('pilihan mahal: KPR + motor baru + kafe → modal tipis, hati naik', () => {
  const s = newGame({ tempat_tinggal: 'st_rumah_kpr', transportasi: 'tr_motor_baru', makan: 'mk_kafe' })
  const p = s.players.find((x) => x.startupChoices.includes('st_rumah_kpr'))!
  assert.equal(p.livingCost, scaled(6_250_000))
  assert.equal(p.livingCost, 5_200_000)
  assert.equal(p.money, 2_000_000 - 1_000_000 - 900_000)
  assert.equal(p.heart, 9)
  assert.ok(p.livingCost > scaled(LIVING_COST), 'biaya hidup lebih besar dari default')
})

test('pilihan tidak dikenal jatuh ke default, bukan error', () => {
  const s = newGame({ tempat_tinggal: 'st_ngawur' })
  assert.ok(s.players.every((p) => p.livingCost === scaled(LIVING_COST)))
})

test('tiap kategori punya opsi beda konsekuensi', () => {
  for (const cat of ['tempat_tinggal', 'transportasi', 'makan']) {
    const list = STARTUP_CHOICES[cat]
    assert.ok(list.length >= 3, cat + ' butuh minimal 3 opsi')
    assert.ok(list.some((o) => o.monthly < 0 || o.money > 0 || o.heart !== 0), cat + ' harus punya konsekuensi')
    for (const o of list) assert.equal(startupOption(o.id), o)
  }
  const ids = Object.values(STARTUP_CHOICES).flat().map((o) => o.id)
  assert.equal(new Set(ids).size, ids.length, 'id pilihan awal harus unik')
})

test('gajian memakai biaya hidup milik pemain, bukan satu angka untuk semua', () => {
  // Dua pemain: satu hemat, satu default. Setelah gajian pertama, yang hemat lebih banyak uang.
  const s = setup({
    seed: 7,
    maxMonths: 2,
    players: [
      { id: 'a', name: 'Hemat', jobId: 'karyawan', startup: { tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' } },
      { id: 'b', name: 'Default', jobId: 'karyawan' }
    ]
  })
  const cheap = s.players.find((p) => p.name === 'Hemat')!
  const normal = s.players.find((p) => p.name === 'Default')!
  const gapBefore = normal.money - cheap.money // hemat kena DP sepeda 150rb dulu
  assert.equal(gapBefore, 150_000)
  assert.equal(monthlyBill(1, false, cheap.livingCost).total, scaled(3_850_000))
  assert.equal(monthlyBill(1, false, normal.livingCost).total, scaled(LIVING_COST))
})

test('permainan dengan pilihan awal tetap selesai normal', () => {
  let s = newGame({ tempat_tinggal: 'st_kontrakan', transportasi: 'tr_motor_bekas', makan: 'mk_warteg' }, 21)
  let guard = 0
  while (s.phase !== 'GAME_END' && guard++ < 900) {
    const p = s.players[s.current]
    if (s.phase === 'AWAIT_ROLL') s = applyIntent(s, p.id, { type: 'roll' }).state
    else if (s.phase === 'AWAIT_CARD') s = applyIntent(s, p.id, { type: 'choose_option', optionIndex: 0 }).state
    else s = applyIntent(s, p.id, { type: 'end_turn' }).state
  }
  assert.equal(s.phase, 'GAME_END')
  assert.ok(s.players.every((p) => p.laps >= 3))
})
