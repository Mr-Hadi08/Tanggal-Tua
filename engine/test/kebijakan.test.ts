// Kebijakan pemerintah: satu kartu per gajian, kena SEMUA pemain sekaligus.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  setup, applyIntent, nextPolicy, policyForLap, policyImpact, applicableEffects, policyById, score, HEART_VALUE
} from '../src/engine.ts'
import { DECKS } from '../src/cards.ts'
import { playGame } from '../src/bot.ts'
import type { AssetId, Card, GameState, PlayerState } from '../src/types.ts'

const KEBIJAKAN_IDS = DECKS.kebijakan.map((c) => c.id)

function newGame(seed = 42, n = 3, maxMonths = 2, brutal = false): GameState {
  return setup({
    seed, maxMonths, brutal,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }))
  })
}

function step(s: GameState): GameState {
  const p = s.players[s.current]
  if (s.phase === 'AWAIT_ROLL') return applyIntent(s, p.id, { type: 'roll' }).state
  if (s.phase === 'AWAIT_CARD') return applyIntent(s, p.id, { type: 'choose_option', optionIndex: 0 }).state
  return applyIntent(s, p.id, { type: 'end_turn' }).state
}

const fakePlayer = (over: Partial<PlayerState> = {}): PlayerState => ({
  id: 'x', name: 'X', jobId: 'guru', money: 2_000_000, heart: 5, fails: 0,
  position: 0, laps: 0, assets: [], loans: [], installments: [],
  arisanPaid: 0, doublesUsed: 0, ...over
})

// Jalankan pemain pertama sampai gajian pertamanya (posisi 27, lempar dadu → pasti
// melewati Tanggal 25). Kebijakan dipasang manual supaya bisa dibandingkan.
function firstPayday(policy: string | null, assets: AssetId[] = []) {
  const st = newGame(35, 2, 2)
  st.policies = policy ? [policy, policy] : []
  const cur = st.players[st.current]
  cur.position = 27
  cur.assets = [...assets]
  const r = applyIntent(st, cur.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  const np = r.state.players.find((q) => q.id === cur.id)!
  return { np, state: r.state, before: { money: 2_000_000, heart: cur.heartGiven ?? 5, laps: 0 } }
}

test('set kebijakan: 12 kartu, id unik, tipe kebijakan, efek uang/hati berupa angka', () => {
  // 30 Des 2026: deck diperpanjang 7 → 12 kartu supaya bulan 8–12 tetap kena
  // kebijakan (dulu habis di gajian ke-7 — review 5 bot v3.2).
  assert.equal(DECKS.kebijakan.length, 12)
  assert.equal(new Set(KEBIJAKAN_IDS).size, 12)
  const titles = new Set<string>()
  for (const c of DECKS.kebijakan) {
    assert.equal(c.type, 'kebijakan', c.id + ' harus bertipe kebijakan')
    assert.ok(c.title.length > 0)
    assert.ok((c.effects ?? []).length > 0, c.id + ' butuh efek')
    assert.equal(c.requires, undefined, c.id + ' tidak boleh terbatas satu pemilik aset')
    assert.ok(!titles.has(c.title), 'judul ganda: ' + c.title)
    titles.add(c.title)
    for (const e of c.effects ?? []) {
      assert.ok(['money', 'heart'].includes(e.kind), c.id + ' hanya boleh efek uang/hati')
      assert.ok(Number.isFinite(e.value))
      if (e.needsAsset) assert.ok(e.needsAsset.every((id) => id === 'motor' || id === 'motor_anak'))
    }
  }
  // yang diminta pemilik wajib ada
  for (const id of ['keb_bbm_naik', 'keb_subsidi_bbm', 'keb_listrik_naik', 'keb_lpg_langka', 'keb_pajak_kendaraan', 'keb_bansos_cair', 'keb_bbm_turun']) {
    assert.ok(KEBIJAKAN_IDS.includes(id), 'kurang kartu ' + id)
  }
  // set kebijakan tidak bocor ke dek lain
  for (const [name, cards] of Object.entries(DECKS)) {
    if (name === 'kebijakan') continue
    assert.ok(!cards.some((c) => c.type === 'kebijakan'), name + ' tidak boleh memuat kartu kebijakan')
  }
})

test('setup: satu kebijakan diundi per gajian, unik tiap bulan', () => {
  for (const months of [1, 2, 3]) {
    for (const seed of [1, 7, 42, 999]) {
      const s = newGame(seed, 3, months)
      assert.equal(s.policies.length, months)
      assert.equal(new Set(s.policies).size, months, 'kebijakan antar bulan harus beda')
      for (const id of s.policies) assert.ok(KEBIJAKAN_IDS.includes(id), 'id tak dikenal: ' + id)
    }
  }
  // lebih banyak bulan daripada kartu → tidak menduplikasi
  const s = newGame(5, 2, 10)
  assert.equal(s.policies.length, Math.min(10, KEBIJAKAN_IDS.length))
  const s12 = newGame(5, 2, 20)
  assert.equal(s12.policies.length, KEBIJAKAN_IDS.length)
})

test('policyForLap & nextPolicy: bulan ke-1..maxMonths, null setelah selesai', () => {
  const s = newGame(11, 2, 2)
  const p = s.players[0]
  assert.equal(policyForLap(s, 1)?.id, s.policies[0])
  assert.equal(policyForLap(s, 2)?.id, s.policies[1])
  assert.equal(policyForLap(s, 3), null, 'tidak ada kebijakan bulan ke-3 di permainan 2 bulan')
  assert.equal(nextPolicy(s, p)?.id, s.policies[0])
  p.laps = 1
  assert.equal(nextPolicy(s, p)?.id, s.policies[1])
  p.laps = 2
  assert.equal(nextPolicy(s, p), null, 'pemain yang sudah selesai tidak punya kebijakan berikutnya')
  assert.equal(policyById('keb_bbm_naik')?.type, 'kebijakan')
  assert.equal(policyById('ngawur'), null)
})

test('policyImpact: tanpa aset hanya efek umum; pemilik motor kena efek tambahan', () => {
  const bbm = policyById('keb_bbm_naik') as Card
  // "BBM naik": semua −Rp200 rb; yang punya motor / motor anak −Rp250 rb lagi.
  const jalanKaki = fakePlayer()
  const motor = fakePlayer({ assets: ['motor'] })
  const motorAnak = fakePlayer({ assets: ['motor_anak'] })
  const sepeda = fakePlayer({ assets: ['sepeda'] })
  assert.equal(policyImpact(jalanKaki, bbm).money, -200_000)
  assert.equal(policyImpact(motor, bbm).money, -450_000)
  assert.equal(policyImpact(motorAnak, bbm).money, -450_000)
  assert.equal(policyImpact(sepeda, bbm).money, -200_000, 'sepeda bukan kendaraan bermotor')

  const listrik = policyById('keb_listrik_naik') as Card
  for (const p of [jalanKaki, motor]) {
    assert.deepEqual(policyImpact(p, listrik), { money: -150_000, heart: -1 }, 'listrik naik kena semua sama rata')
  }

  const bansos = policyById('keb_bansos_cair') as Card
  assert.deepEqual(policyImpact(jalanKaki, bansos), { money: 300_000, heart: 1 })

  const pajak = policyById('keb_pajak_kendaraan') as Card
  assert.deepEqual(policyImpact(jalanKaki, pajak), { money: 0, heart: 0 }, 'yang jalan kaki tidak kena pajak kendaraan')
  assert.deepEqual(policyImpact(motor, pajak), { money: -300_000, heart: -1 })
})

test('applicableEffects membuang efek bersyarat yang asetnya tidak dimiliki', () => {
  const bbm = policyById('keb_bbm_naik') as Card
  assert.equal(applicableEffects(fakePlayer(), bbm.effects).length, 1)
  assert.equal(applicableEffects(fakePlayer({ assets: ['motor'] }), bbm.effects).length, 2)
  // setiap kebijakan punya efek umum, kecuali dua yang memang hanya untuk pemilik kendaraan
  // (pajak kendaraan dan harga suku cadang — keduanya bersyarat motor/motor anak).
  const onlyVehicle = new Set(['keb_pajak_kendaraan', 'keb_suku_cadang_naik'])
  for (const c of DECKS.kebijakan) {
    const eff = applicableEffects(fakePlayer(), c.effects)
    if (onlyVehicle.has(c.id)) assert.equal(eff.length, 0)
    else assert.ok(eff.length > 0, c.id + ' harus tetap punya efek untuk pemain tanpa aset')
  }
})

test('gajian: tiap baris kebijakan cocok dengan kebijakan bulan pemain itu', () => {
  let s = newGame(21, 2, 2)
  let hits = 0
  let guard = 0
  while (guard++ < 500 && s.phase !== 'GAME_END') {
    const before = s.log.length
    s = step(s)
    for (const e of s.log.slice(before)) {
      if (!e.text.startsWith('Kebijakan: ')) continue
      const pl = s.players.find((q) => q.id === e.playerId)!
      const card = policyById(s.policies[pl.laps - 1])
      assert.ok(card, 'tidak ada kebijakan untuk lap ' + pl.laps)
      assert.ok(e.text.startsWith('Kebijakan: ' + card!.title + ' — ' + pl.name + ' '), e.text)
      hits++
    }
  }
  assert.ok(hits >= 4, 'kebijakan harus tercatat saat tiap gajian, dapat ' + hits)
})

test('kebijakan kena SEMUA pemain, bukan hanya yang melempar dadu', () => {
  for (const seed of [1, 2, 3, 77, 555]) {
    let s = newGame(seed, 4, 2)
    const titles = s.policies.map((id) => policyById(id)!.title)
    let guard = 0
    while (guard++ < 2000 && s.phase !== 'GAME_END') s = step(s)
    assert.equal(s.phase, 'GAME_END')
    for (const p of s.players) {
      // tiap pemain melewati 2 gajian → harus ada 2 baris kebijakan atas namanya
      const lines = s.log.filter((e) => e.playerId === p.id && e.text.startsWith('Kebijakan: '))
      assert.equal(lines.length, 2, `${p.name} harus kena 2 kebijakan, dapat ${lines.length}`)
      assert.ok(lines.some((l) => l.text.startsWith('Kebijakan: ' + titles[0] + ' — ')), 'bulan 1 harus kebijakan pertama')
      assert.ok(lines.some((l) => l.text.startsWith('Kebijakan: ' + titles[1] + ' — ')), 'bulan 2 harus kebijakan kedua')
      for (const l of lines) assert.ok(l.text.includes('— ' + p.name + ' '), 'baris harus menyebut nama pemain: ' + l.text)
    }
  }
})

test('BBM naik memotong Rp200 rb dari pemain tanpa motor; pemilik motor kena Rp450 rb', () => {
  const base = firstPayday(null)
  assert.equal(base.np.laps, 1, 'harus gajian (lewat Tanggal 25)')
  const bbm = firstPayday('keb_bbm_naik')
  assert.equal(bbm.np.money, base.np.money - 200_000)
  assert.equal(bbm.np.heart, base.np.heart)
  const line = bbm.state.log.find((e) => e.text.startsWith('Kebijakan: BBM naik'))
  assert.ok(line, 'baris kebijakan harus ada')
  assert.ok(line!.text.includes('kena Rp200.000'), 'efek umum: ' + line!.text)

  const motor = firstPayday('keb_bbm_naik', ['motor'])
  assert.equal(motor.np.money, base.np.money - 450_000)
  const motorAnak = firstPayday('keb_bbm_naik', ['motor_anak'])
  assert.equal(motorAnak.np.money, base.np.money - 450_000)
  assert.ok(motor.state.log.some((e) => e.text.includes('kena Rp450.000')))
})

test('listrik naik: semua kena Rp150 rb dan hati −1', () => {
  const base = firstPayday(null)
  const listrik = firstPayday('keb_listrik_naik')
  assert.equal(listrik.np.money, base.np.money - 150_000)
  assert.equal(listrik.np.heart, base.np.heart - 1)
})

test('pajak kendaraan: yang jalan kaki tidak kena sama sekali, pemilik motor kena Rp300 rb dan hati −1', () => {
  const base = firstPayday(null)
  const walk = firstPayday('keb_pajak_kendaraan')
  assert.equal(walk.np.money, base.np.money)
  assert.equal(walk.np.heart, base.np.heart)
  assert.ok(walk.state.log.some((e) => e.text.startsWith('Kebijakan: Pajak kendaraan naik') && e.text.includes('tidak kena')))

  const motor = firstPayday('keb_pajak_kendaraan', ['motor'])
  assert.equal(motor.np.money, base.np.money - 300_000)
  assert.equal(motor.np.heart, base.np.heart - 1)
})

test('bansos cair: semua dapat Rp300 rb dan hati +1', () => {
  const base = firstPayday(null)
  const bansos = firstPayday('keb_bansos_cair')
  assert.equal(bansos.np.money, base.np.money + 300_000)
  assert.equal(bansos.np.heart, base.np.heart + 1)
})

test('skor ikut terdampak kebijakan (bansos menaikkan, BBM menurunkan)', () => {
  const base = firstPayday(null)
  const bbm = firstPayday('keb_bbm_naik')
  const bansos = firstPayday('keb_bansos_cair')
  assert.equal(score(bbm.np), score(base.np) - 200_000)
  assert.equal(score(bansos.np), score(base.np) + 300_000 + HEART_VALUE)
})

test('determinisme: seed sama → kebijakan dan log identik', () => {
  const run = (seed: number) => {
    let s = newGame(seed, 3, 2)
    let guard = 0
    while (guard++ < 1500 && s.phase !== 'GAME_END') s = step(s)
    return JSON.stringify({ p: s.policies, log: s.log })
  }
  assert.equal(run(321), run(321))
  assert.notEqual(run(321), run(322))
})

test('simulasi bot dengan kebijakan: semua game selesai, saldo & hati waras', () => {
  for (let g = 0; g < 30; g++) {
    const s = playGame(setup({
      seed: 800 + g, maxMonths: 2,
      players: [{ id: 'p0', name: 'P0' }, { id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }, { id: 'p3', name: 'P3' }]
    }), 'normal')
    assert.equal(s.phase, 'GAME_END', 'game ' + g + ' tidak selesai')
    for (const p of s.players) {
      assert.ok(Number.isFinite(p.money), 'saldo tidak berhingga')
      assert.ok(p.heart >= 0 && p.heart <= 10)
      const keb = s.log.filter((e) => e.playerId === p.id && e.text.startsWith('Kebijakan: '))
      assert.equal(keb.length, 2, 'tiap pemain kena kebijakan tiap bulan')
    }
  }
})
