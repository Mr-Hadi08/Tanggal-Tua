// Aturan akhir permainan: baru berakhir setelah SEMUA pemain menyelesaikan
// maxMonths lap, dan pemain yang sudah selesai dilewati.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent } from '../src/engine.ts'
import { playGame } from '../src/bot.ts'
import type { GameState } from '../src/types.ts'

function step(s: GameState) {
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
  const r = applyIntent(s, p.id, { type: 'end_turn' })
  assert.ok(r.ok, r.error)
  return r.state
}

test('permainan TIDAK berakhir saat pemain pertama menyelesaikan bulannya', () => {
  let s = setup({
    seed: 4242,
    maxMonths: 1,
    players: [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' }
    ]
  })
  let sawPartial = false
  let guard = 0
  while (s.phase !== 'GAME_END' && guard++ < 900) {
    s = step(s)
    const done = s.players.filter((p) => p.laps >= s.maxMonths).length
    if (done > 0 && done < s.players.length) {
      sawPartial = true
      assert.notEqual(s.phase, 'GAME_END', 'permainan berakhir terlalu cepat')
    }
  }
  assert.ok(sawPartial, 'seharusnya ada fase sebagian pemain sudah selesai')
  assert.equal(s.phase, 'GAME_END')
  assert.ok(s.players.every((p) => p.laps >= s.maxMonths), 'semua pemain harus selesai')
})

test('pemain yang sudah selesai dilewati saat giliran berpindah', () => {
  const MAX = 6
  const s = setup({
    seed: 99,
    maxMonths: MAX,
    players: [
      { id: 'a', name: 'A', jobId: 'karyawan' },
      { id: 'b', name: 'B', jobId: 'karyawan' }
    ]
  })
  const cur = s.players[s.current]
  const other = s.players.find((p) => p.id !== cur.id)!
  // Pemain lain sudah selesai; pemain yang sedang bermain masih jauh dari selesai.
  other.laps = MAX
  cur.laps = 0

  // Selama giliran pemain yang belum selesai, ia tetap boleh main.
  let t = s
  let guard = 0
  while (t.players[t.current].id === cur.id && t.phase !== 'GAME_END' && guard++ < 50) {
    t = step(t)
  }
  // Setelah giliran berpindah, yang sudah selesai harus dilewati: giliran tidak
  // pernah diberikan ke pemain yang sudah selesai.
  assert.equal(t.players[t.current].id, cur.id, 'pemain yang sudah selesai tidak boleh dapat giliran')
  assert.ok(t.players.find((p) => p.id === other.id).laps === MAX)
})

test('simulasi bot: semua game berakhir dengan semua pemain selesai', () => {
  for (let g = 0; g < 25; g++) {
    const s = playGame(
      setup({
        seed: 1000 + g,
        maxMonths: 2,
        players: [
          { id: 'p0', name: 'P0' },
          { id: 'p1', name: 'P1' },
          { id: 'p2', name: 'P2' },
          { id: 'p3', name: 'P3' }
        ]
      }),
      'normal'
    )
    assert.equal(s.phase, 'GAME_END', `game ${g} tidak selesai`)
    assert.ok(s.players.every((p) => p.laps >= 2), `game ${g} ada pemain yang belum selesai`)
  }
})
