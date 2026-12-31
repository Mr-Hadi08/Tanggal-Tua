// Skor akhir = kekayaan bersih + hati berbobot (keputusan pemilik 26 Des 2026).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { netWorth, score, assetEquity, HEART_VALUE, FAIL_PENALTY, failPenalty, ARISAN_SETOR, ARISAN_TARGET, LATE_FEE, setup, applyIntent } from '../src/engine.ts'
import { ASSET_BY_ID, creditPlan } from '../src/assets.ts'
import type { PlayerState } from '../src/types.ts'

function pl(over: Partial<PlayerState> = {}): PlayerState {
  return {
    id: 'a', name: 'A', jobId: 'karyawan', money: 2_000_000, heart: 5, fails: 0,
    position: 0, laps: 0, assets: [], loans: [], installments: [],
    arisanPaid: 0, doublesUsed: 0, ...over
  }
}

test('kekayaan bersih: kas + ekuitas aset − hutang', () => {
  assert.equal(netWorth(pl()), 2_000_000)
  assert.equal(assetEquity(pl({ assets: ['hp'] })), ASSET_BY_ID.hp.price)
  assert.equal(netWorth(pl({ loans: [{ id: 'l', principal: 500_000, rate: 0.12 }] })), 1_500_000)
})

test('skor = kekayaan bersih + hati×200rb − denda gagal bayar berjenjang − restrukturisasi', () => {
  // 29 Des 2026: bobot hati kembali ke Rp200rb. Percobaan Rp400rb (v2.2)
  // membuat bot mengejar gaya hidup mahal demi hati: gagal bayar 8.190 vs
  // 4.743 (200 seed × 6 kursi, 12 bulan), skor negatif 595 vs 305.
  const p = pl({ money: 1_000_000, heart: 7, fails: 1 })
  assert.equal(score(p), 1_000_000 + 7 * HEART_VALUE - FAIL_PENALTY)
  assert.equal(HEART_VALUE, 200_000)
  assert.equal(FAIL_PENALTY, 500_000)
  assert.equal(failPenalty(0), 0)
  assert.equal(failPenalty(1), 500_000)
  assert.equal(failPenalty(2), 1_300_000)
  assert.equal(failPenalty(3), 2_500_000)
  assert.equal(failPenalty(4), 3_700_000)
  assert.equal(failPenalty(10), 8_000_000, 'denda gagal bayar dibatasi Rp8 jt')
  assert.equal(failPenalty(50), 8_000_000)
})

test('aset kredit: skor turun sebesar bunga, bukan seharga barang', () => {
  const s = setup({ seed: 9, maxMonths: 1, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  s.phase = 'AWAIT_ACTION'
  const p = s.players[s.current]
  p.money = 5_000_000
  const before = netWorth(p)
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'hp', credit: true })
  assert.ok(r.ok, r.error)
  const np = r.state.players.find((x) => x.id === p.id)!
  const plan = creditPlan(ASSET_BY_ID.hp)
  assert.equal(netWorth(np), before + plan.financed - plan.total)
  assert.ok(netWorth(np) < before, 'bunga kredit memotong kekayaan bersih')
})

test('menabung mengalahkan gila kredit kalau hati setara', () => {
  // Dua pemain sama-sama hati 5. Yang satu menabung, yang satu ambil sepeda kredit.
  const s = setup({ seed: 10, maxMonths: 1, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  s.phase = 'AWAIT_ACTION'
  const saver = s.players[s.current]
  saver.money = 4_000_000
  const kredit = applyIntent(s, saver.id, { type: 'buy_asset', asset: 'sepeda', credit: true })
  assert.ok(kredit.ok, kredit.error)
  const buyer = kredit.state.players.find((x) => x.id === saver.id)!
  assert.ok(score(buyer) < score(saver), 'kredit tidak boleh menambah skor tanpa manfaat')
})

test('arisan: setor Rp300rb, pool cair Rp900rb', () => {
  assert.equal(ARISAN_SETOR, 300_000)
  assert.equal(ARISAN_TARGET, 900_000)
})

test('denda telat cicilan: LATE_FEE tercatat saat cicilan tidak tertutup', () => {
  assert.equal(LATE_FEE, 500_000)
  const s = setup({ seed: 12, maxMonths: 2, players: [{ id: 'a', name: 'A', jobId: 'karyawan' }, { id: 'b', name: 'B', jobId: 'karyawan' }] })
  s.policies = [] // tanpa kebijakan supaya uang tidak keburu habis sebelum cicilan jatuh tempo
  const p = s.players[s.current]
  // Cicilan lebih besar dari uang yang ada → tidak tertutup → denda menumpuk.
  p.assets.push('hp')
  p.installments.push({ asset: 'hp', monthly: 9_000_000, monthsLeft: 12, remaining: 100_000_000 })
  p.money = 250_000
  p.position = 27 // lemparan apa pun melewati Tanggal 25 → langsung gajian
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  assert.ok(r.state.log.some((e) => e.text.includes('denda telat')), 'denda telat harus tercatat di log')
  assert.equal(r.state.players.find((x) => x.id === p.id)!.lateFees, LATE_FEE)
})

test('default lama permainan 3 bulan', () => {
  const s = setup({ seed: 11, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  assert.equal(s.maxMonths, 3)
  assert.equal(s.policies.length, 3)
})
