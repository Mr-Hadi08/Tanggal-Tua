// Test perbaikan 29 Des 2026 (v2.0): spiral gagal bayar, restrukturisasi,
// gracePaydays, risiko profesi tiap 3 gajian, buku besar hati pilihan hidup.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, payMoney, score, failPenalty, RESTRUCTURE_RATE, RESTRUCTURE_PENALTY, RESTRUCTURE_COOLDOWN, HEART_VALUE, FAIL_PENALTY, PROFESSION_RISK_EVERY, baseJobId, NUMPANG_HEART_EVERY } from '../src/engine.ts'
import { deck } from '../src/cards.ts'
import type { GameState } from '../src/types.ts'

function one(seed: number, jobId = 'karyawan', maxMonths = 3): GameState {
  const s = setup({ seed, maxMonths, players: [{ id: 'a', name: 'A', jobId }] })
  s.policies = []
  return s
}

test('gagal bayar dihitung sekali per giliran: kekurangan beruntun tidak menghukum hati lagi', () => {
  const s = one(1)
  const p = s.players[0]
  p.heart = 5
  p.money = 0
  payMoney(s, p, -100_000)
  assert.equal(p.fails, 1)
  assert.equal(p.heart, 3)
  payMoney(s, p, -100_000)
  assert.equal(p.fails, 1, 'gagal kedua di giliran yang sama tidak menambah hitungan')
  assert.equal(p.heart, 3)
  assert.ok(s.log.some((e) => e.text.includes('masih gagal bayar yang sama giliran ini')))
})

test('hati habis → restrukturisasi: hati 2, pinjol digabung 5%/bln, cicilan ditunda 1 gajian, denda telat TIDAK dihapus', () => {
  const s = one(2)
  const p = s.players[0]
  p.heart = 1
  p.money = 0
  p.lateFees = 300_000
  p.loans = [
    { id: 'l1', principal: 500_000, rate: 0.15 },
    { id: 'l2', principal: 300_000, rate: 0.1 }
  ]
  p.installments = [{ asset: 'hp', monthly: 100_000, monthsLeft: 3, remaining: 300_000 }]
  payMoney(s, p, -50_000)
  assert.equal(p.heart, 2)
  assert.equal(p.loans.length, 1)
  assert.equal(p.loans[0].principal, 800_000)
  assert.equal(p.loans[0].rate, RESTRUCTURE_RATE)
  assert.equal(p.lateFees, 300_000, 'denda telat lama Rp300rb TIDAK dihapus restrukturisasi; denda baru tidak ditumpuk karena masih ada tunggakan (aturan 30 Des 2026)')
  assert.equal(p.gracePaydays, 1)
  assert.equal(p.restructures, 1)
  assert.ok(s.log.some((e) => e.text.includes('restrukturisasi')))
})

test('restrukturisasi diberi gigi: skor −Rp1 jt tiap kali, masa tenggang kredit 2 gajian', () => {
  const s = one(2)
  const p = s.players[0]
  p.heart = 1
  p.money = 0
  const before = score(p)
  payMoney(s, p, -50_000)
  assert.equal(p.restructures, 1)
  // Hati 1→2 (+Rp400rb), gagal bayar pertama (−Rp300rb), restrukturisasi (−Rp1 jt), kas −Rp50rb.
  assert.equal(score(p), before + HEART_VALUE - FAIL_PENALTY - RESTRUCTURE_PENALTY - 50_000)
  assert.equal(p.fails, 1)
  // Masa tenggang: kredit & pinjol ditolak sampai 2 gajian lewat.
  p.money = 10_000_000
  const st = { ...s, phase: 'AWAIT_ACTION' as const }
  const kredit = applyIntent(st, p.id, { type: 'buy_asset', asset: 'hp', credit: true })
  assert.equal(kredit.ok, false, 'kredit diblokir selama masa tenggang')
  const pinjol = applyIntent(st, p.id, { type: 'take_loan', deckIndex: 0 })
  assert.equal(pinjol.ok, false, 'pinjol diblokir selama masa tenggang')
  // Setelah 2 gajian (laps +2) boleh lagi.
  const later = { ...st, players: [{ ...p, laps: (p.laps ?? 0) + 2 }] }
  const ok = applyIntent(later, p.id, { type: 'buy_asset', asset: 'hp', credit: true })
  assert.ok(ok.ok, ok.error)
  // Restrukturisasi kedua boleh, tapi bayar lagi Rp1 jt. Tanpa aset kredit:
  // jual paksa aset kredit kini menyisakan utang (diuji terpisah di v21.test.ts).
  // Masa tenggang 3 gajian (30 Des 2026): baru boleh setelah 3 gajian lewat.
  const p2 = { ...ok.state.players[0], assets: [], installments: [], heart: 1, money: 0, lastFailTurn: -1, laps: (ok.state.players[0].restructureLap ?? 0) + RESTRUCTURE_COOLDOWN }
  const s2 = { ...ok.state, players: [p2] }
  const before2 = score(p2)
  payMoney(s2, p2, -50_000)
  assert.equal(p2.restructures, 2)
  assert.equal(p2.fails, 2)
  assert.equal(
    score(p2),
    before2 + HEART_VALUE - (failPenalty(2) - failPenalty(1)) - RESTRUCTURE_PENALTY - 50_000
  )
})

test('masa tenggang restrukturisasi: hati habis lagi dalam 3 gajian → hati ditahan 1, tanpa penalti baru', () => {
  const s = one(2)
  const p = s.players[0]
  p.heart = 1
  p.money = 0
  payMoney(s, p, -50_000) // restrukturisasi ke-1
  assert.equal(p.restructures, 1)
  const pen = score(p)
  // Satu gajian kemudian (laps +1) hati 1 dan gagal bayar lagi → hati 0 → ditahan di 1.
  const q = { ...p, heart: 1, money: 0, lastFailTurn: -1, laps: p.laps + 1 }
  const s2 = { ...s, players: [q] }
  payMoney(s2, q, -50_000)
  assert.equal(q.restructures, 1, 'tidak ada restrukturisasi beruntun dalam masa tenggang')
  assert.equal(q.heart, 1, 'hati ditahan di 1')
  assert.ok(s2.log.some((e) => e.text.includes('masa tenggang restrukturisasi')))
  // Setelah 3 gajian (laps +3) hati habis lagi → restrukturisasi ke-2 boleh.
  const r = { ...p, heart: 1, money: 0, lastFailTurn: -1, laps: p.laps + RESTRUCTURE_COOLDOWN }
  const s3 = { ...s, players: [r] }
  payMoney(s3, r, -50_000)
  assert.equal(r.restructures, 2)
})

test('numpang saudara: penalti hati berkala dihapus 30 Des 2026 (NUMPANG_HEART_EVERY = 0)', () => {
  assert.equal(NUMPANG_HEART_EVERY, 0)
  const s = one(21, 'karyawan', 4)
  const p = s.players[0]
  p.money = 50_000_000
  p.startupChoices = ['st_numpang', 'tr_sepeda', 'mk_masak']
  p.livingCost = 3_200_000
  p.heart = 5
  p.position = 27
  let st = s
  for (let i = 0; i < 4; i++) {
    st = applyIntent({ ...st, phase: 'AWAIT_ROLL' as const }, p.id, { type: 'roll' }).state
    st = { ...st, phase: 'AWAIT_ROLL' as const, players: [{ ...st.players[0], position: 27 }] }
  }
  const hits = st.log.filter((e) => e.text.includes('Numpang saudara sudah'))
  assert.equal(hits.length, 0, 'tidak ada penalti hati berkala lagi: ' + hits.map((e) => e.text).join(' | '))
})


test('gracePaydays: gajian berikutnya melewati cicilan barang (pokok cicilan tidak berkurang)', () => {
  const s = one(3, 'karyawan', 2)
  const p = s.players[0]
  p.money = 20_000_000
  p.assets = ['hp']
  p.installments = [{ asset: 'hp', monthly: 500_000, monthsLeft: 6, remaining: 3_000_000 }]
  p.gracePaydays = 1
  p.position = 27
  const r = applyIntent(s, p.id, { type: 'roll' })
  assert.ok(r.ok, r.error)
  const np = r.state.players[0]
  assert.equal(np.gracePaydays, 0)
  assert.equal(np.installments[0].remaining, 3_000_000, 'cicilan tidak dipotong saat ditunda')
  assert.equal(np.installments[0].monthsLeft, 6)
  assert.ok(r.state.log.some((e) => e.text.includes('cicilan barang ditunda gajian ini')))
})

test('kartu risiko profesi diundi di gajian ke-2, lalu tiap 3 gajian (2, 5, 8, …)', () => {
  assert.equal(PROFESSION_RISK_EVERY, 3)
  // 3 bulan: hanya gajian ke-2 yang kena.
  let s = one(4, 'ojol', 3)
  let guard = 0
  while (s.phase !== 'GAME_END' && guard++ < 2000) {
    const cur = s.players[s.current]
    if (s.phase === 'AWAIT_ROLL') s = applyIntent(s, cur.id, { type: 'roll' }).state
    else if (s.phase === 'AWAIT_CARD') s = applyIntent(s, cur.id, { type: 'choose_option', optionIndex: 0 }).state
    else s = applyIntent(s, cur.id, { type: 'end_turn' }).state
  }
  const risk = s.log.filter((e) => e.text.startsWith('Risiko profesi:'))
  assert.equal(risk.length, 1, 'satu kartu risiko di 3 bulan: ' + risk.map((e) => e.text).join(' | '))
  // 6 bulan: gajian 2 dan 5 → dua kartu.
  s = one(5, 'ojol', 6)
  guard = 0
  while (s.phase !== 'GAME_END' && guard++ < 4000) {
    const cur = s.players[s.current]
    if (s.phase === 'AWAIT_ROLL') s = applyIntent(s, cur.id, { type: 'roll' }).state
    else if (s.phase === 'AWAIT_CARD') s = applyIntent(s, cur.id, { type: 'choose_option', optionIndex: 0 }).state
    else s = applyIntent(s, cur.id, { type: 'end_turn' }).state
  }
  const risk6 = s.log.filter((e) => e.text.startsWith('Risiko profesi:'))
  assert.equal(risk6.length, 2, 'dua kartu risiko di 6 bulan: ' + risk6.map((e) => e.text).join(' | '))
  // Kartu yang keluar memang milik pekerjaannya.
  const own = deck('musibah').filter((c) => c.onlyJobs && (c.onlyJobs.includes('ojol') || c.onlyJobs.includes(baseJobId('ojol'))))
  for (const e of risk6) assert.ok(own.some((c) => e.text.includes(c.title)), e.text)
})

test('buku besar hati pilihan hidup: ganti pilihan memakai selisih, bukan menumpuk', () => {
  const s = one(6, 'karyawan', 3)
  const p = s.players[0]
  const st = {
    ...s,
    phase: 'AWAIT_ACTION' as const,
    players: [{ ...p, laps: 1, money: 5_000_000, heart: 5, startupChoices: ['st_kost', 'tr_ojol', 'mk_warteg'], lifestyleHeart: 0, livingCost: 5_300_000 }]
  }
  const r = applyIntent(st, p.id, { type: 'change_startup', picks: { tempat_tinggal: 'st_numpang' } })
  assert.ok(r.ok, r.error)
  const a = r.state.players[0]
  assert.equal(a.heart, 2, 'hati 5 −3 (numpang)')
  assert.equal(a.lifestyleHeart, -3)

  const st2 = { ...r.state, phase: 'AWAIT_ACTION' as const, players: [{ ...a, laps: 2 }] }
  const r2 = applyIntent(st2, p.id, { type: 'change_startup', picks: { transportasi: 'tr_sepeda' } })
  assert.ok(r2.ok, r2.error)
  const b = r2.state.players[0]
  assert.equal(b.heart, 3, 'sepeda +1 dari hati 2')
  assert.equal(b.lifestyleHeart, -2)
})

test('ganti pilihan tidak boleh menaikkan hati melewati batas 10', () => {
  const s = one(7, 'karyawan', 3)
  const p = s.players[0]
  const st = {
    ...s,
    phase: 'AWAIT_ACTION' as const,
    players: [{ ...p, laps: 1, money: 5_000_000, heart: 10, startupChoices: ['st_kost', 'tr_ojol', 'mk_warteg'], lifestyleHeart: 0, livingCost: 5_300_000 }]
  }
  const r = applyIntent(st, p.id, { type: 'change_startup', picks: { tempat_tinggal: 'st_rumah_kpr' } })
  assert.ok(r.ok, r.error)
  assert.equal(r.state.players[0].heart, 10)
})
