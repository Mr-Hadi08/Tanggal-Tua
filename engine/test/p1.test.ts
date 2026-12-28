// P1 no. 1–4 (review 12 bulan, 28 Des 2026):
// 1. permainan berhenti tepat di gajian terakhir — petak tidak diproses lagi
// 2. denda telat dihitung setelah aset dijual paksa
// 3. label bulan gajian 1..maxMonths
// 4. jual paksa aset kredit melunasi sisa kredit dulu
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, payMoney, monthOf } from '../src/engine.ts'
import { playGame } from '../src/bot.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, maxMonths: number, brutal = false): GameState {
  const s = setup({
    seed,
    maxMonths,
    brutal,
    players: [{ id: 'a', name: 'A', jobId: 'karyawan', startup: { tempat_tinggal: 'st_kost', transportasi: 'tr_ojol', makan: 'mk_warteg' } }]
  })
  s.policies = [] // tanpa kebijakan supaya angka gajian bisa dihitung persis
  return s
}

test('gajian terakhir: petak tidak diproses lagi setelah selesai', () => {
  let s = one(4242, 1)
  s = playGame(s, 'normal')
  assert.equal(s.phase, 'GAME_END')
  const done = s.log.findIndex((e) => e.text.includes('sudah menyelesaikan 1 bulan'))
  assert.ok(done >= 0, 'harus ada baris selesai')
  const after = s.log.slice(done + 1).map((e) => e.text)
  assert.ok(!after.some((t) => t.includes('mendarat di')), 'tidak boleh mendarat di petak setelah garis akhir: ' + after.join(' | '))
  assert.ok(!after.some((t) => t.includes('gagal bayar')), 'tidak boleh ada gagal bayar sesudah garis akhir')
})

test('gajian terakhir dengan beberapa pemain: giliran pindah, tidak ada petak', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = playGame(setup({
      seed,
      maxMonths: 2,
      players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]
    }), 'normal')
    assert.equal(s.phase, 'GAME_END', 'seed ' + seed)
    for (let i = 0; i < s.log.length; i++) {
      if (s.log[i].text.includes('sudah menyelesaikan')) {
        const next = s.log[i + 1]?.text ?? ''
        const samePlayer = s.log[i + 1]?.playerId === s.log[i].playerId
        assert.ok(!(samePlayer && next.includes('mendarat di')), 'seed ' + seed + ': ' + next)
      }
    }
  }
})

test('label bulan gajian 1..maxMonths (bukan laps+1)', () => {
  const s = playGame(one(777, 3), 'normal')
  const labels = s.log.filter((e) => e.text.includes('gajian Rp')).map((e) => (e.text.match(/\(bulan (\d+)\)/) || [])[1])
  assert.deepEqual(labels, ['1', '2', '3'])
  assert.equal(monthOf(s, s.players[0]), 4) // penunjuk "bulan berikutnya" tetap lap+1
})

test('denda telat tidak kena kalau hasil jual menutup cicilan', () => {
  const s = one(88, 1)
  const p = s.players[0]
  p.position = 27 // lemparan apa pun melewati Tanggal 25
  p.money = 0
  p.assets.push('hp')
  p.installments.push({ asset: 'hp', monthly: 500_000, monthsLeft: 1, remaining: 500_000 })
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  const np = r.state.players[0]
  const text = r.state.log.map((e) => e.text).join('\n')
  assert.ok(!text.includes('belum tertutup'), 'tidak boleh ada denda telat:\n' + text)
  assert.ok(!np.lateFees, 'lateFees harus kosong')
  // gaji 6,5 jt − hidup 6,4 jt = 100 rb; sisa kredit 500 rb; jual hp 1,75 jt − 500 rb = 1,25 jt
  // terpakai 400 rb untuk cicilan → 850 rb tersisa, bukan hangus.
  assert.equal(np.money, 850_000)
  assert.equal(np.fails, 0)
})

test('jual paksa aset kredit: sisa kredit dipotong, tidak ada untung dari bunga', () => {
  const s = one(89, 1)
  const p = s.players[0]
  p.money = 0
  p.assets.push('hp_anak') // harga 2 jt → jual 1 jt
  p.installments.push({ asset: 'hp_anak', monthly: 100_000, monthsLeft: 10, remaining: 1_600_000 })
  const short = payMoney(s, p, -300_000)
  assert.equal(short, 300_000, 'hasil jual (1 jt) tidak menutup sisa kredit 1,6 jt → tetap gagal bayar')
  assert.equal(p.money, -300_000)
  assert.equal(p.fails, 1)
  assert.equal(p.installments.length, 0, 'cicilan dihentikan')
})

test('jual paksa aset kredit: kelebihan hasil jual jadi milik pemain', () => {
  const s = one(90, 1)
  const p = s.players[0]
  p.money = 0
  p.heart = 5
  p.assets.push('sepeda') // harga 1,5 jt → jual 750 rb
  p.installments.push({ asset: 'sepeda', monthly: 100_000, monthsLeft: 2, remaining: 200_000 })
  const short = payMoney(s, p, -300_000)
  assert.equal(short, 0)
  assert.equal(p.fails, 0)
  assert.equal(p.money, 750_000 - 200_000 - 300_000)
  assert.equal(p.heart, 5)
})
