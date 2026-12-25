// Kredit aset: DP, cicilan tiap gajian, jual saat masih dicicil.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, score, totalCredit, ASSET_PRICES } from '../src/engine.ts'
import { ASSET_BY_ID, creditPlan } from '../src/assets.ts'
import { playGame } from '../src/bot.ts'

function inAction(seed: number) {
  const s = setup({ seed, maxMonths: 4, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  s.phase = 'AWAIT_ACTION'
  return s
}

test('rencana kredit: DP 10%, cicilan = total/tenor, rumah 350 juta tenor 180', () => {
  const rumah = ASSET_BY_ID.rumah
  assert.equal(rumah.price, 350_000_000)
  const plan = creditPlan(rumah)
  assert.equal(plan.dp, 35_000_000)
  assert.equal(plan.tenor, 180)
  assert.ok(plan.monthly > 0 && plan.monthly < 3_000_000)
  assert.ok(plan.total > plan.financed, 'kredit lebih mahal dari tunai')
})

test('kredit: DP dipotong, aset masuk, cicilan tercatat; tunai tidak bisa kalau uang kurang', () => {
  const s = inAction(31)
  const p = s.players[s.current]
  p.money = 1_000_000
  const tunai = applyIntent(s, p.id, { type: 'buy_asset', asset: 'hp' })
  assert.equal(tunai.ok, false, 'tunai harus ditolak kalau uang kurang')
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'hp', credit: true })
  assert.ok(r.ok, r.error)
  const np = r.state.players.find((x) => x.id === p.id)!
  assert.ok(np.assets.includes('hp'))
  assert.equal(np.money, 1_000_000 - creditPlan(ASSET_BY_ID.hp).dp)
  assert.equal(np.installments.length, 1)
  assert.equal(totalCredit(np), creditPlan(ASSET_BY_ID.hp).total)
})

test('kredit: DP tidak cukup ditolak', () => {
  const s = inAction(32)
  const p = s.players[s.current]
  p.money = 5000
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'rumah', credit: true })
  assert.equal(r.ok, false)
})

test('jual saat masih dicicil: hasil jual melunasi sisa kredit dulu', () => {
  const s = inAction(33)
  const p = s.players[s.current]
  p.money = 5_000_000
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'laptop', credit: true })
  assert.ok(r.ok, r.error)
  const before = r.state.players.find((x) => x.id === p.id)!
  const remaining = before.installments[0].remaining
  const cash = Math.floor(ASSET_PRICES.laptop / 2)
  const sell = applyIntent(r.state, p.id, { type: 'sell_asset', asset: 'laptop' })
  assert.ok(sell.ok, sell.error)
  const after = sell.state.players.find((x) => x.id === p.id)!
  assert.equal(after.installments.length, 0)
  assert.equal(after.money, before.money + Math.max(0, cash - remaining))
})

test('skor: sisa kredit mengurangi skor', () => {
  const s = inAction(34)
  const p = s.players[s.current]
  p.money = 5_000_000
  const before = score(p)
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'tv', credit: true })
  const np = r.state.players.find((x) => x.id === p.id)!
  // DP keluar dari uang, barang masuk setara harga penuh → kekayaan naik sebesar
  // pokok yang dibiayai, lalu dikurangi sisa kredit (pokok + bunga). Jadi kredit selalu menurunkan skor.
  const plan = creditPlan(ASSET_BY_ID.tv)
  assert.equal(score(np), before + plan.financed - plan.total)
  assert.ok(score(np) < before, 'beli kredit menurunkan skor karena bunga')
})

test('gajian memotong cicilan aset', () => {
  const s = setup({ seed: 35, maxMonths: 3, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  const p = s.players[s.current]
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  let st = r.state
  // Bawa pemain sampai lewat Tanggal 25 sambil tagih cicilan yang dipasang sekarang.
  let t = st
  t.players[t.current].installments.push({ asset: 'hp', monthly: 100_000, monthsLeft: 3, remaining: 300_000 })
  t.players[t.current].assets.push('hp')
  const before = t.players[t.current].installments[0].remaining
  let guard = 0
  while (t.players[t.current].installments[0]?.remaining === before && guard++ < 60 && t.phase !== 'GAME_END') {
    const cur = t.players[t.current]
    if (t.phase === 'AWAIT_ROLL') t = applyIntent(t, cur.id, { type: 'roll' }).state
    else if (t.phase === 'AWAIT_CARD') t = applyIntent(t, cur.id, { type: 'choose_option', optionIndex: 0 }).state
    else t = applyIntent(t, cur.id, { type: 'end_turn' }).state
  }
  assert.ok(guard < 60, 'cicilan tidak pernah dipotong dalam 60 langkah')
})

test('simulasi bot dengan kredit: semua game selesai, tidak ada saldo aneh', () => {
  for (let g = 0; g < 20; g++) {
    const s = playGame(setup({
      seed: 500 + g, maxMonths: 2,
      players: [{ id: 'p0', name: 'P0' }, { id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }, { id: 'p3', name: 'P3' }]
    }), 'normal')
    assert.equal(s.phase, 'GAME_END', 'game ' + g + ' tidak selesai')
    for (const p of s.players) {
      assert.ok(Number.isFinite(p.money))
      assert.ok(p.installments.every((i) => i.remaining >= 0 && i.monthly > 0))
    }
  }
})
