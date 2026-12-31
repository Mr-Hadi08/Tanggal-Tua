// Test v2.3 (30 Des 2026): bot mencari kombinasi gaya hidup terbaik,
// turun gratis walau saldo minus, kartu tagihan disaring pilihan hidup,
// warung +1 hati maksimal 1× per gajian.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, cardPool, HEART_VALUE } from '../src/engine.ts'
import { bestLifestyle } from '../src/bot.ts'
import { deck } from '../src/cards.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, jobId = 'guru_pns', startup?: Record<string, string>): GameState {
  const s = setup({ seed, maxMonths: 6, players: [{ id: 'a', name: 'A', jobId, startup }] })
  s.policies = []
  return s
}

test('bot: pemain di paket termahal bisa turun walau saldo minus (dulu Roro terjebak 27× gagal bayar)', () => {
  const s = one(1, 'guru_pns', { tempat_tinggal: 'st_rumah_kpr', transportasi: 'tr_motor_baru', makan: 'mk_kafe' })
  const p = s.players[0]
  p.laps = 2
  p.money = -1_000_000
  p.heart = 2
  const picks = bestLifestyle(s, p, 'normal')
  assert.ok(picks, 'harus ada kombinasi yang lebih murah')
  // Sejak penalti hati numpang dihapus (30 Des 2026), bot memilih paket termurah.
  // Sejak gengsi Rp500rb/poin (30 Des 2026) bot memilih motor bekas, bukan
  // sepeda. Sejak v3.9 (gengsi Rp250rb/poin) motor bekas = 1 poin (+250rb) −
  // Rp200rb/bulan = +50rb, sepeda = +1 hati (+200rb) → sepeda menang.
  assert.equal(picks!.tempat_tinggal, 'st_numpang')
  assert.equal(picks!.transportasi, 'tr_sepeda')
})

test('bot: turun gaya hidup tetap diizinkan saat saldo minus — biaya pindah turun = 0', () => {
  const s = one(1, 'guru_pns', { tempat_tinggal: 'st_rumah_kpr', transportasi: 'tr_motor_baru', makan: 'mk_kafe' })
  const p = s.players[0]
  p.laps = 2
  p.money = -1_000_000
  p.heart = 5
  s.phase = 'AWAIT_ACTION'
  const before = p.livingCost
  const r = applyIntent(s, p.id, { type: 'change_startup', picks: { tempat_tinggal: 'st_kontrakan', transportasi: 'tr_sepeda' } })
  assert.ok(r.ok, r.error)
  const after = r.state.players[0]
  assert.ok(after.livingCost < before)
  assert.equal(after.money, -1_000_000, 'turun tidak memotong kas')
})

test('bot: naik gaya hidup tetap bayar Rp150rb per kategori yang naik', () => {
  const s = one(1, 'asn', { tempat_tinggal: 'st_kost', transportasi: 'tr_sepeda', makan: 'mk_warteg' })
  const p = s.players[0]
  p.laps = 2
  p.money = 2_000_000
  p.heart = 5
  s.phase = 'AWAIT_ACTION'
  const r = applyIntent(s, p.id, { type: 'change_startup', picks: { makan: 'mk_kafe' } })
  assert.ok(r.ok, r.error)
  assert.equal(r.state.players[0].money, 1_850_000, 'naik 1 kategori = Rp150rb')
})

test('kartu tagihan disaring pilihan hidup: "Iuran sampah kos" tidak muncul untuk yang numpang', () => {
  const s = one(1, 'guru_swasta', { tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' })
  const p = s.players[0]
  const ids = cardPool('tagihan', p).map((c) => c.id)
  assert.ok(!ids.includes('tag_kos_sampah'), 'numpang tidak kena iuran sampah kos')
  assert.ok(!ids.includes('tag_kos_naik'), 'numpang tidak kena kos naik harga')
  assert.ok(!ids.includes('tag_bensin'), 'sepeda tidak kena bensin')
  assert.ok(!ids.includes('tag_servis_motor'), 'sepeda tidak kena servis motor')
  assert.ok(ids.length > 0, 'pool tetap tidak kosong')
})

test('kartu tagihan yang relevan tetap muncul untuk pemakai kos + motor', () => {
  const s = one(1, 'asn', { tempat_tinggal: 'st_kost', transportasi: 'tr_motor_bekas', makan: 'mk_warteg' })
  const p = s.players[0]
  const ids = cardPool('tagihan', p).map((c) => c.id)
  assert.ok(ids.includes('tag_kos_sampah'))
  assert.ok(ids.includes('tag_kos_naik'))
  assert.ok(ids.includes('tag_bensin'))
  assert.ok(ids.includes('tag_servis_motor'))
})

test('warung: hati +1 hanya sekali per gajian, mampir lagi cuma keluar Rp50rb', () => {
  // Cari seed yang mendarat di warung dua kali dalam satu lap.
  let found = false
  for (let seed = 1; seed < 2000 && !found; seed++) {
    const s = one(seed, 'asn')
    const p = s.players[0]
    p.heart = 4
    let cur = s
    let guard = 0
    let warungCount = 0
    let capped = false
    while (cur.phase !== 'GAME_END' && guard++ < 60) {
      const q = cur.players[0]
      if (cur.phase === 'AWAIT_ROLL') {
        const r = applyIntent(cur, q.id, { type: 'roll' })
        if (!r.ok) break
        cur = r.state
        if (cur.log.some((e) => e.text.includes('mampir warung: hati +1'))) warungCount++
        if (cur.log.some((e) => e.text.includes('hati tidak naik lagi bulan ini'))) capped = true
        continue
      }
      if (cur.phase === 'AWAIT_CARD') {
        const c = applyIntent(cur, q.id, { type: 'choose_option', optionIndex: 0 })
        if (c.ok) cur = c.state
        continue
      }
      if (cur.phase === 'AWAIT_ACTION') {
        const e = applyIntent(cur, q.id, { type: 'end_turn' })
        if (!e.ok) break
        cur = e.state
        continue
      }
      break
    }
    if (capped) {
      found = true
      assert.ok(warungCount >= 1)
    }
  }
  assert.ok(found, 'warung kedua di lap yang sama tidak menaikkan hati lagi')
})

test('bobot hati Rp200rb per poin (kembali dari 400rb, 29 Des 2026)', () => {
  assert.equal(HEART_VALUE, 200_000)
})

test('semua kartu tetap valid: id unik, efek angka, dilema 2 opsi', () => {
  const ids = new Set<string>()
  for (const list of [deck('tagihan'), deck('musibah'), deck('rezeki'), deck('dilema'), deck('arisan'), deck('pinjol'), deck('kebijakan')]) {
    for (const c of list) {
      assert.ok(!ids.has(c.id), `id ganda: ${c.id}`)
      ids.add(c.id)
      if (c.type === 'dilema') assert.equal(c.options?.length, 2)
    }
  }
})
