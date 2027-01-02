// Test v3.13 (2 Jan 2027) — saran pemilik dari 5 review bot:
// kerja sampingan jadi keputusan, target hidup per kursi, aset disita saat kas
// habis, kartu rezeki/risiko lebih adil, arisan tidak lagi buntu.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  setup,
  applyIntent,
  sideJobFor,
  SIDE_JOB_EVERY,
  SIDE_JOB_HEART,
  goalFor,
  GOAL_BONUS,
  GOAL_PENALTY,
  score,
  netWorth
} from '../src/engine.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, jobId = 'guru_honorer'): GameState {
  const s = setup({ seed, maxMonths: 6, players: [{ id: 'a', name: 'A', jobId }] })
  s.policies = []
  return s
}

test('kerja sampingan: profesi bergaji rendah punya jalur, ASN tidak', () => {
  for (const job of ['guru_honorer', 'guru_swasta', 'guru_pppk', 'guru_pns', 'karyawan', 'ojol', 'pedagang']) {
    assert.ok(sideJobFor(job), job + ' harus punya jalur kerja sampingan')
  }
  assert.equal(sideJobFor('asn'), null, 'ASN tidak punya jalur ini')
  assert.ok(sideJobFor('guru_honorer')!.money > 0)
})

test('kerja sampingan: uang masuk, hati −1, sekali tiap 3 gajian', () => {
  const s = one(1, 'guru_honorer')
  const p = s.players[0]
  p.laps = 1
  p.money = 500_000
  s.phase = 'AWAIT_ACTION'
  const before = p.money
  const sj = sideJobFor('guru_honorer')!
  const r = applyIntent(s, p.id, { type: 'side_job' })
  assert.ok(r.ok, r.error)
  const after = r.state.players[0]
  assert.equal(after.money, before + sj.money)
  assert.equal(after.heart, p.heart + SIDE_JOB_HEART)
  assert.equal(after.sideJobLap, 1)

  // Belum 3 gajian → ditolak.
  r.state.phase = 'AWAIT_ACTION'
  const again = applyIntent(r.state, p.id, { type: 'side_job' })
  assert.equal(again.ok, false)
  assert.ok(again.error && again.error.includes(String(SIDE_JOB_EVERY)))

  // Sudah 3 gajian → boleh lagi.
  r.state.players[0].laps = 1 + SIDE_JOB_EVERY
  r.state.phase = 'AWAIT_ACTION'
  const later = applyIntent(r.state, p.id, { type: 'side_job' })
  assert.ok(later.ok, later.error)
})

test('kerja sampingan: baru boleh mulai bulan ke-2', () => {
  const s = one(1, 'guru_honorer')
  s.phase = 'AWAIT_ACTION'
  const r = applyIntent(s, 'a', { type: 'side_job' })
  assert.equal(r.ok, false)
  assert.ok(r.error && r.error.includes('bulan ke-2'))
})

test('target hidup: tiap profesi punya, dinilai di akhir, masuk skor', () => {
  for (const job of ['guru_pns', 'guru_pppk', 'guru_swasta', 'guru_honorer', 'asn', 'karyawan', 'ojol', 'pedagang']) {
    assert.ok(goalFor(job), job + ' harus punya target hidup')
  }
  const s = one(1, 'asn')
  const p = s.players[0]
  const before = score(p)
  p.goalDone = true
  assert.equal(score(p) - before, GOAL_BONUS)
  p.goalDone = false
  assert.equal(score(p) - before, -GOAL_PENALTY)
  p.goalDone = undefined
  assert.equal(score(p), before, 'belum dinilai → tanpa bonus/penalti')
})

test('target hidup: dievaluasi saat permainan berakhir', () => {
  const s = setup({ seed: 4, maxMonths: 1, players: [{ id: 'a', name: 'A', jobId: 'guru_pns' }] })
  const p = s.players[0]
  p.laps = 0
  // Paksa pemain menyelesaikan bulannya lewat gajian terakhir.
  s.phase = 'AWAIT_ACTION'
  const r = applyIntent(s, p.id, { type: 'end_turn' })
  assert.ok(r.ok, r.error)
  const q = r.state.players[0]
  assert.ok(q.goalDone !== undefined || r.state.phase !== 'GAME_END', 'goalDone diisi saat GAME_END')
  if (r.state.phase === 'GAME_END') assert.ok(q.goalDone === true || q.goalDone === false)
  void netWorth
})
