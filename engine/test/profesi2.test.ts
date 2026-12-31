// Test 29 Des 2026: profesi diundi sistem, hati awal beda per profesi (tingkat
// kesulitan), dan kartu risiko khusus profesi (onlyJobs).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, cardPool, baseJobId } from '../src/engine.ts'
import { JOBS, GURU_STATUS, ALL_JOB_IDS, jobById, OJOL_OPERASIONAL } from '../src/jobs.ts'
import { DECKS } from '../src/cards.ts'
import type { GameState } from '../src/types.ts'

function newGame(seed: number, n = 4, jobId?: string): GameState {
  return setup({
    seed,
    maxMonths: 2,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, ...(jobId ? { jobId } : {}) }))
  })
}

test('profesi diundi sistem: tanpa jobId, seed sama → profesi sama; seed beda → bervariasi', () => {
  const a = newGame(7)
  const b = newGame(7)
  assert.deepEqual(a.players.map((p) => p.jobId), b.players.map((p) => p.jobId))
  const seen = new Set<string>()
  for (let seed = 1; seed <= 40; seed++) for (const p of newGame(seed).players) seen.add(p.jobId)
  assert.ok(seen.size >= 6, 'profesi undian harus beragam, dapat: ' + [...seen].join(','))
  for (const id of seen) assert.ok(ALL_JOB_IDS.includes(id), 'id profesi tak dikenal: ' + id)
})

test('tiap profesi punya hati awal sendiri (tingkat kesulitan)', () => {
  // Terendah honorer (3), tertinggi ASN (7); semua dalam 1..10.
  const hearts = ALL_JOB_IDS.map((id) => jobById(id).heartAwal ?? 5)
  for (const h of hearts) assert.ok(h >= 1 && h <= 10)
  assert.equal(jobById('guru_honorer').heartAwal, 3)
  assert.equal(jobById('asn').heartAwal, 7)
  assert.equal(new Set(hearts).size >= 4, true, 'minimal 4 tingkat hati awal berbeda')
  // Semua JOBS punya heartAwal.
  for (const j of JOBS) assert.equal(typeof j.heartAwal, 'number', j.id)
  for (const id of Object.keys(GURU_STATUS)) assert.equal(typeof GURU_STATUS[id].heartAwal, 'number', id)
})

test('setup memakai hati awal profesi, bukan 5 untuk semua', () => {
  const asn = setup({ seed: 3, maxMonths: 1, players: [{ id: 'a', name: 'A', jobId: 'asn', startup: {} }] })
  const hon = setup({ seed: 3, maxMonths: 1, players: [{ id: 'a', name: 'A', jobId: 'guru_honorer', startup: {} }] })
  const a = asn.players[0]
  const h = hon.players[0]
  assert.equal(a.jobId, 'asn')
  assert.equal(h.jobId, 'guru_honorer')
  // ASN: hati awal 7; honorer: hati awal 3. Plus efek pilihan awal (default kost+ojol+warteg = 0).
  assert.equal(a.heart, 7)
  assert.equal(h.heart, 3)
})

test('kartu risiko profesi: hanya muncul di dek profesi (bukan musibah acak)', () => {
  const byJob = (id: string) => {
    const s = setup({ seed: 5, maxMonths: 1, players: [{ id: 'p', name: 'P', jobId: id }] })
    return cardPool('musibah', s.players[0]).map((c) => c.id)
  }
  // Sejak 30 Des 2026 (review 5 bot v3.2) kartu risiko profesi TIDAK lagi ikut
  // undian musibah acak — ia hanya diundi di blok "Risiko profesi" saat gajian.
  // Dulu 11 dari 25 kartu pool guru PNS adalah kartu profesi (kebocoran).
  for (const id of ALL_JOB_IDS) {
    const pool = byJob(id)
    assert.ok(!pool.some((cid) => cid.startsWith('mus_ojol_') || cid.startsWith('mus_pedagang_') || cid.startsWith('mus_asn_') || cid.startsWith('mus_guru_') || cid.startsWith('mus_pns_') || cid.startsWith('mus_pppk_') || cid.startsWith('mus_honorer_') || cid.startsWith('mus_swasta_')), id + ' masih dapat kartu profesi di musibah acak')
    assert.ok(pool.length > 0, 'pool musibah acak kosong untuk ' + id)
  }
  // Kartu profesi tetap ada di dek untuk blok risiko profesi.
  const own = (id: string) => DECKS.musibah.filter((c) => c.onlyJobs && (c.onlyJobs.includes(id) || c.onlyJobs.includes(baseJobId(id)))).map((c) => c.id)
  assert.ok(own('ojol').includes('mus_ojol_mogok_jam') && own('ojol').includes('mus_ojol_suspend'))
  assert.ok(!own('ojol').includes('mus_pedagang_sepi'), 'kartu pedagang tidak boleh untuk ojol')
  assert.ok(own('pedagang').includes('mus_pedagang_sepi'))
  assert.ok(!own('pedagang').includes('mus_ojol_mogok_jam'))
  assert.ok(own('asn').includes('mus_asn_dinas') && own('asn').includes('mus_asn_tukin'))
  assert.ok(own('guru_pns').includes('mus_guru_revisi'), 'semua status guru kena kartu guru')
  assert.ok(!own('guru_pns').includes('mus_honorer_telat'), 'kartu honorer hanya untuk honorer')
  assert.ok(own('guru_honorer').includes('mus_honorer_telat') && own('guru_honorer').includes('mus_guru_revisi'))
  assert.ok(own('karyawan').includes('mus_karyawan_lembur') && own('karyawan').includes('mus_karyawan_potong'))
})

test('setiap profesi punya minimal satu kartu risiko khusus; pool tetap tidak kosong', () => {
  for (const id of ALL_JOB_IDS) {
    const own = DECKS.musibah.filter((c) => c.onlyJobs && (c.onlyJobs.includes(id) || c.onlyJobs.includes(baseJobId(id))))
    assert.ok(own.length > 0, 'profesi tanpa kartu risiko: ' + id)
    const s = setup({ seed: 8, maxMonths: 1, players: [{ id: 'p', name: 'P', jobId: id }] })
    for (const kind of ['tagihan', 'musibah', 'rezeki', 'dilema']) {
      assert.ok(cardPool(kind, s.players[0]).length > 0, `pool ${kind} kosong untuk ${id}`)
    }
  }
  // onlyJobs hanya boleh menunjuk profesi yang sah (atau 'guru' untuk semua status guru).
  for (const cards of Object.values(DECKS)) {
    for (const c of cards) for (const j of c.onlyJobs ?? []) assert.ok(j === 'guru' || ALL_JOB_IDS.includes(j), c.id + ' → ' + j)
  }
})

test('angka riset: gaji & operasional ojol sesuai keputusan 29 Des', () => {
  assert.equal(jobById('asn').gaji, 6_500_000)
  assert.equal(jobById('guru_pns').gaji, 5_800_000)
  assert.equal(jobById('guru_pppk').gaji, 4_600_000)
  assert.equal(jobById('guru_swasta').gaji, 3_000_000)
  assert.equal(jobById('guru_honorer').gaji, 1_000_000)
  assert.equal(jobById('karyawan').gaji, 5_400_000)
  assert.equal(jobById('ojol').variable?.min, 3_500_000)
  assert.equal(jobById('ojol').variable?.max, 6_800_000)
  assert.equal(jobById('ojol').operasional, OJOL_OPERASIONAL)
  assert.equal(OJOL_OPERASIONAL, 800_000)
  assert.equal(jobById('pedagang').variable?.min, 2_500_000)
  assert.equal(jobById('pedagang').variable?.max, 4_500_000)
})
