// Test v2.3 lanjutan: log menyimpan saldo kas & hati (audit).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent } from '../src/engine.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, jobId = 'asn'): GameState {
  const s = setup({ seed, maxMonths: 3, players: [{ id: 'a', name: 'A', jobId }] })
  s.policies = []
  return s
}

test('log menyimpan saldo kas & hati tiap baris (bisa diaudit)', () => {
  const s = one(7)
  const p = s.players[0]
  const before = p.money
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  const first = r.state.log.find((e) => e.playerId === p.id)
  assert.ok(first, 'ada baris log')
  assert.equal(typeof first!.money, 'number', 'money tercatat')
  assert.equal(typeof first!.heart, 'number', 'hati tercatat')
  assert.ok(r.state.log.every((e) => e.playerId !== p.id || typeof e.money === 'number'))
  void before
})

test('log: perubahan kas tiap baris bisa dilacak berurutan', () => {
  const s = one(7)
  const p = s.players[0]
  let cur = s
  let guard = 0
  while (cur.phase !== 'GAME_END' && guard++ < 200) {
    const q = cur.players[0]
    const intent = cur.phase === 'AWAIT_ROLL' ? { type: 'roll' as const } : cur.phase === 'AWAIT_CARD' ? { type: 'choose_option' as const, optionIndex: 0 } : { type: 'end_turn' as const }
    const r = applyIntent(cur, q.id, intent)
    if (!r.ok) break
    cur = r.state
  }
  const mine = cur.log.filter((e) => e.playerId === p.id)
  assert.ok(mine.length > 10)
  // Semua baris punya saldo; tidak ada yang undefined.
  assert.ok(mine.every((e) => typeof e.money === 'number' && typeof e.heart === 'number'))
  // Baris terakhir = saldo akhir pemain.
  assert.equal(mine[mine.length - 1].money, cur.players[0].money)
})
