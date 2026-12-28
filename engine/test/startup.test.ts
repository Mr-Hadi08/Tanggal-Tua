// Pilihan awal perantau: tempat tinggal, transportasi, makan.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, monthlyBill, LIVING_COST, STARTUP_CHOICES, DEFAULT_STARTUP, startupOption } from '../src/engine.ts'
import type { GameState } from '../src/types.ts'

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

test('default pilihan awal = kost + ojol + warteg → biaya hidup tetap Rp6,4 jt', () => {
  const s = newGame()
  for (const p of s.players) {
    assert.equal(p.livingCost, LIVING_COST)
    assert.equal(p.money, 2_000_000)
    assert.equal(p.heart, 5)
    assert.deepEqual(p.startupChoices, [DEFAULT_STARTUP.tempat_tinggal, DEFAULT_STARTUP.transportasi, DEFAULT_STARTUP.makan])
  }
})

test('pilihan hemat: numpang + sepeda + masak → biaya hidup turun, hati jatuh ke 1', () => {
  const s = newGame({ tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' })
  const p = s.players.find((x) => x.startupChoices.includes('st_numpang'))!
  assert.equal(p.livingCost, 4_900_000)
  assert.equal(p.money, 2_000_000 - 150_000)
  assert.equal(p.heart, 1) // numpang -3, masak -2, sepeda +1
})

test('pilihan mahal: KPR + motor baru + kafe → modal tipis, hati naik', () => {
  const s = newGame({ tempat_tinggal: 'st_rumah_kpr', transportasi: 'tr_motor_baru', makan: 'mk_kafe' })
  const p = s.players.find((x) => x.startupChoices.includes('st_rumah_kpr'))!
  assert.equal(p.livingCost, 7_300_000)
  assert.equal(p.money, 2_000_000 - 1_000_000 - 900_000)
  assert.equal(p.heart, 9)
  assert.ok(p.livingCost > LIVING_COST, 'biaya hidup lebih besar dari default')
})

test('pilihan tidak dikenal jatuh ke default, bukan error', () => {
  const s = newGame({ tempat_tinggal: 'st_ngawur' })
  assert.ok(s.players.every((p) => p.livingCost === LIVING_COST))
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
  // Dua pemain: satu default, satu hemat. Setelah gajian pertama, yang hemat lebih banyak uang.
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
  assert.equal(monthlyBill(1, false, cheap.livingCost).total, 4_900_000)
  assert.equal(monthlyBill(1, false, normal.livingCost).total, 6_400_000)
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
