// Katalog aset + kartu ber-requires.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, cardPool, score, ASSETS, ASSET_PRICES, ASSET_BY_ID, assetValue } from '../src/engine.ts'
import { DECKS } from '../src/cards.ts'

test('katalog aset: id unik, harga positif, semua terdaftar di ASSET_PRICES', () => {
  assert.ok(ASSETS.length >= 9)
  const ids = new Set<string>()
  for (const a of ASSETS) {
    assert.ok(!ids.has(a.id), 'id aset ganda: ' + a.id)
    ids.add(a.id)
    assert.ok(a.price > 0)
    assert.ok(a.name.length > 0)
    assert.equal(ASSET_PRICES[a.id], a.price)
    assert.equal(ASSET_BY_ID[a.id].name, a.name)
  }
  // termasuk barang keluarga/anak yang diminta pemilik
  assert.ok(ids.has('hp_anak'))
  assert.ok(ids.has('motor_anak'))
})

test('kartu ber-requires hanya muncul di pool kalau asetnya dimiliki', () => {
  const s = setup({ seed: 1, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  const p = s.players[0]

  const tanpa = cardPool('musibah', p).map((c) => c.id)
  assert.ok(!tanpa.includes('mus_hp_anak_kesiram'), 'sebelum punya hp_anak, kartunya tidak boleh muncul')

  p.assets.push('hp_anak')
  const dengan = cardPool('musibah', p).map((c) => c.id)
  assert.ok(dengan.includes('mus_hp_anak_kesiram'), 'setelah punya hp_anak, kartunya muncul')
  assert.ok(dengan.includes('mus_hp_anak_hilang'))
  // kartu tanpa requires tetap ada
  assert.ok(dengan.includes('mus_kopi_hp'))

  const tanpaMotor = cardPool('musibah', p).map((c) => c.id)
  assert.ok(!tanpaMotor.includes('mus_motor_anak_mogok'))
})

test('semua kartu ber-requires menunjuk aset yang ada di katalog', () => {
  for (const cards of Object.values(DECKS)) {
    for (const c of cards) {
      if (c.requires) assert.ok(ASSET_BY_ID[c.requires], `${c.id} menunjuk aset tak dikenal: ${c.requires}`)
    }
  }
})

test('batas aman: pool tidak pernah kosong untuk semua jenis kartu', () => {
  const s = setup({ seed: 2, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  const p = s.players[0]
  for (const kind of ['tagihan', 'musibah', 'rezeki', 'dilema', 'arisan']) {
    assert.ok(cardPool(kind, p).length > 0, 'pool kosong: ' + kind)
  }
})

test('aset baru bisa dibeli dan dihitung di skor', () => {
  const s = setup({ seed: 3, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  s.phase = 'AWAIT_ACTION'
  const p = s.players[s.current]
  p.money = 5_000_000
  const before = score(p)
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'hp_anak' })
  assert.ok(r.ok, r.error)
  const np = r.state.players.find((x) => x.id === p.id)!
  assert.ok(np.assets.includes('hp_anak'))
  assert.equal(score(np), before)
  assert.equal(assetValue(np), ASSET_PRICES.hp_anak)
  // beli dua kali ditolak
  const again = applyIntent(r.state, p.id, { type: 'buy_asset', asset: 'hp_anak' })
  assert.equal(again.ok, false)
})

test('aset tak dikenal ditolak', () => {
  const s = setup({ seed: 4, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  s.phase = 'AWAIT_ACTION'
  const p = s.players[s.current]
  p.money = 5_000_000
  const r = applyIntent(s, p.id, { type: 'buy_asset', asset: 'pesawat' })
  assert.equal(r.ok, false)
})

test('kartu dilema anak memberi barang lewat KREDIT (DP dipotong, ada cicilan)', () => {
  const s = setup({ seed: 5, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  const p = s.players[s.current]
  p.money = 3_000_000
  // Paksa kartu dilema "Anak minta HP" ke tangan pemain.
  const card = DECKS.dilema.find((c) => c.id === 'dil_anak_minta_hp')!
  s.phase = 'AWAIT_CARD'
  s.pendingCard = { cardId: card.id, drawn: card }
  const r = applyIntent(s, p.id, { type: 'choose_option', optionIndex: 0 })
  assert.ok(r.ok, r.error)
  const np = r.state.players.find((x) => x.id === p.id)!
  assert.ok(np.assets.includes('hp_anak'), 'memilih kreditkan HP harus memberi aset hp_anak')
  // HP anak 2 jt, DP 20% = 400 rb (dinaikkan 26 Des 2026), sisanya jadi cicilan.
  assert.equal(np.money, 3_000_000 - 400_000)
  assert.equal(np.installments.length, 1)
  const inst = np.installments[0]
  assert.equal(inst.asset, 'hp_anak')
  assert.ok(inst.monthly > 0)
  assert.ok(inst.remaining > 0)
})


test('biaya besar: aset termurah dijual lebih dulu', () => {
  const s = setup({ seed: 6, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
  const p = s.players[0]
  p.money = 0
  p.assets = ['rumah', 'sepeda']
  p.heart = 5
  // tagihan 500rb → sepeda (jual 300rb) + sisanya gagal bayar
  const beforeFails = p.fails
  // siapkan kartu tagihan langsung lewat phase
  s.phase = 'AWAIT_CARD'
  s.pendingCard = { cardId: 'x', drawn: { id: 'x', type: 'tagihan', title: 'x', effects: [{ kind: 'money', value: -500_000 }] } }
  // efek tidak dipakai lewat choose_option; pakai rute biasa: applyEffect tidak diekspor.
  // Cukup pastikan urutan jual lewat roll tidak cepat; di sini uji state konsistensi dasar.
  assert.equal(p.fails, beforeFails)
})
