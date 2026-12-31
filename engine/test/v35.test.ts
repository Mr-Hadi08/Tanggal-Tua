// Test v3.5 (30 Des 2026) — perbaikan review 5 bot v3.2:
// penalti gengsi saat turun paket, lantai hati 2, kartu profesi tidak bocor
// ke musibah acak, kredit gagal karena DP dicatat, denda telat saat gagal bayar.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, prestigeOf, PRESTIGE_VALUE, score, cardPool, payMoney, LATE_FEE } from '../src/engine.ts'
import { deck } from '../src/cards.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, jobId = 'guru_pns', startup?: Record<string, string>): GameState {
  const s = setup({ seed, maxMonths: 6, players: [{ id: 'a', name: 'A', jobId, startup }] })
  s.policies = []
  return s
}

test('lantai hati 2: guru swasta + numpang + sepeda + masak tidak lagi mulai hati 1', () => {
  const s = one(1, 'guru_swasta', { tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' })
  assert.equal(s.players[0].heart, 2)
})

test('penalti gengsi: turun paket memotong poin sebesar selisih (tak bisa panen)', () => {
  const s = one(1, 'guru_pns', { tempat_tinggal: 'st_rumah_kpr', transportasi: 'tr_motor_baru', makan: 'mk_kafe' })
  const p = s.players[0]
  p.laps = 2
  p.money = 5_000_000
  p.heart = 8
  p.prestige = 24 // 2 gajian × 8 poin (KPR 4 + motor baru 2 + kafe 2 = 8)
  p.startupChangedLap = 0
  s.phase = 'AWAIT_ACTION'
  const before = p.prestige!
  const r = applyIntent(s, p.id, { type: 'change_startup', picks: { tempat_tinggal: 'st_numpang', transportasi: 'tr_motor_bekas', makan: 'mk_kafe' } })
  assert.ok(r.ok, r.error)
  const after = r.state.players[0]
  const cut = prestigeOf(['st_rumah_kpr', 'tr_motor_baru', 'mk_kafe']) - prestigeOf(['st_numpang', 'tr_motor_bekas', 'mk_kafe'])
  assert.equal(cut, 5)
  assert.equal(after.prestige, before - cut, 'poin yang dikumpulkan dari paket lama dipotong selisihnya')
  assert.ok(r.state.log.some((e) => e.text.includes('Gengsi −5 poin')))
})

test('penalti gengsi: naik paket tidak memotong poin', () => {
  const s = one(1, 'asn', { tempat_tinggal: 'st_kost', transportasi: 'tr_sepeda', makan: 'mk_warteg' })
  const p = s.players[0]
  p.laps = 2
  p.money = 5_000_000
  p.heart = 7
  p.prestige = 6
  s.phase = 'AWAIT_ACTION'
  const r = applyIntent(s, p.id, { type: 'change_startup', picks: { makan: 'mk_kafe' } })
  assert.ok(r.ok, r.error)
  assert.equal(r.state.players[0].prestige, 6)
})

test('kartu risiko profesi tidak bocor ke musibah acak', () => {
  for (const job of ['guru_pns', 'guru_pppk', 'guru_swasta', 'guru_honorer', 'asn', 'karyawan', 'ojol', 'pedagang']) {
    const s = setup({ seed: 5, maxMonths: 1, players: [{ id: 'p', name: 'P', jobId: job }] })
    const pool = cardPool('musibah', s.players[0])
    const prof = pool.filter((c) => c.onlyJobs)
    assert.equal(prof.length, 0, job + ' masih dapat kartu profesi di musibah acak')
    assert.ok(pool.length >= 10, 'pool musibah acak cukup')
  }
})

test('kredit gagal karena DP kurang: alasannya dicatat di log (dulu diam-diam)', () => {
  const s = one(1, 'guru_pns')
  const p = s.players[0]
  p.money = 100_000
  s.phase = 'AWAIT_ACTION'
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'laptop', credit: true })
  assert.equal(r.ok, false)
  assert.ok(r.error && r.error.includes('Uang muka'), 'intent ditolak di applyIntent')

  // Jalur kartu (efek `credit`): dulu takeCredit gagal tanpa log apa pun.
  const card = deck('dilema').find((c) => c.options?.some((o) => o.effects.some((e) => e.kind === 'credit')))
  assert.ok(card, 'ada kartu dilema dengan efek credit')
  const opt = card!.options!.findIndex((o) => o.effects.some((e) => e.kind === 'credit'))
  const s2 = one(1, 'guru_pns')
  const p2 = s2.players[0]
  p2.money = 0
  s2.phase = 'AWAIT_CARD'
  s2.pendingCard = { cardId: card!.id, drawn: card! }
  const r2 = applyIntent(s2, p2.id, { type: 'choose_option', optionIndex: opt })
  assert.ok(r2.ok)
  assert.ok(r2.state.log.some((e) => e.text.includes('tidak bisa ambil')), 'kegagalan kredit dicatat di log')
})

test('denda telat: gagal bayar menagih denda Rp300rb di gajian berikutnya (sekali, bukan dobel)', () => {
  const s = one(1, 'guru_pns')
  const p = s.players[0]
  p.money = 0
  p.lastFailTurn = -1
  payMoney(s, p, -100_000)
  assert.equal(p.lateFees, LATE_FEE)
})

test('kebijakan: 12 kartu, cukup untuk 12 gajian', () => {
  assert.equal(deck('kebijakan').length, 12)
  const s = setup({ seed: 3, maxMonths: 12, players: [{ id: 'a', name: 'A' }] })
  assert.equal(s.policies.length, 12)
  assert.equal(new Set(s.policies).size, 12)
})

test('skor memuat gengsi × Rp250rb per poin (v3.9: turun dari Rp500rb)', () => {
  assert.equal(PRESTIGE_VALUE, 250_000)
  const s = one(1, 'guru_pns')
  const p = s.players[0]
  const before = score(p)
  p.prestige = 10
  assert.equal(score(p) - before, 10 * PRESTIGE_VALUE)
})
