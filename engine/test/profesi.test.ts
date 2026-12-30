// Test baru 28 Des 2026: profesi (gaji beda, status guru, ojol tidak tetap + bensin),
// transportasi terbatas per pekerjaan, dan ganti preferensi di bulan ke-2.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { setup, applyIntent, allowedOptions, baseJobId, startupOption } from '../src/engine.ts'
import { JOBS, GURU_STATUS, OJOL_OPERASIONAL } from '../src/jobs.ts'
import type { GameState } from '../src/types.ts'

function game(jobId: string, seed = 5, maxMonths = 3): GameState {
  return setup({ seed, maxMonths, players: [{ id: 'p0', name: 'P0', jobId }, { id: 'p1', name: 'P1', jobId: 'karyawan' }] })
}

test('gaji beda per profesi; guru 4 status beda penghasilan', () => {
  const byId = (id: string) => JOBS.find((j) => j.id === id)!
  assert.equal(byId('asn').gaji, 6_500_000)
  assert.equal(byId('karyawan').gaji, 5_400_000)
  const g = Object.keys(GURU_STATUS)
  assert.equal(g.length, 4, 'guru harus 4 status')
  const gajis = new Set(g.map((id) => GURU_STATUS[id].gaji))
  assert.equal(gajis.size, 4, 'PNS, PPPK, swasta, honorer beda gaji')
  assert.equal(GURU_STATUS.guru_pns.gaji, 5_800_000)
  assert.equal(GURU_STATUS.guru_honorer.gaji, 1_000_000)
  // Gaji pokok PNS tidak ada yang 4 jt: yang dipakai di sini gaji pokok III/a + tunjangan.
  assert.ok(GURU_STATUS.guru_pns.gaji < 7_000_000)
})

test('setup menerima status guru lewat field status', () => {
  const s = setup({ seed: 3, maxMonths: 1, players: [{ id: 'p0', name: 'P0', status: 'guru_honorer' }, { id: 'p1', name: 'P1', jobId: 'ojol' }] })
  assert.equal(s.players.find((p) => p.id === 'p0')!.jobId, 'guru_honorer')
  assert.equal(s.players.find((p) => p.id === 'p1')!.jobId, 'ojol')
})

test('ojol tidak bisa bersepeda; transportasi dibatasi per pekerjaan', () => {
  const ojolOpts = allowedOptions('transportasi', 'ojol').map((o) => o.id)
  assert.ok(!ojolOpts.includes('tr_sepeda'), 'ojol tidak mungkin bersepeda')
  assert.ok(ojolOpts.includes('tr_motor_bekas') && ojolOpts.includes('tr_motor_baru'))
  const karyawan = allowedOptions('transportasi', 'karyawan').map((o) => o.id)
  assert.ok(karyawan.includes('tr_sepeda') && karyawan.includes('tr_ojol'))
  // Pilihan sepeda untuk ojol diabaikan → jatuh ke motor.
  const s = setup({ seed: 9, maxMonths: 1, players: [{ id: 'p0', name: 'P0', jobId: 'ojol', startup: { transportasi: 'tr_sepeda' } }] })
  const p = s.players.find((x) => x.id === 'p0')!
  assert.ok(!p.startupChoices.includes('tr_sepeda'), 'ojol tidak boleh dapat sepeda')
  assert.equal(p.startupChoices[1], 'tr_motor_bekas')
  assert.equal(baseJobId('guru_pns'), 'guru')
})

test('ojol: penghasilan tidak tetap (diundi) + bensin & servis Rp800rb tiap gajian', () => {
  // Kumpulkan beberapa seed: gaji ojol harus tidak selalu sama.
  const incomes = new Set<number>()
  for (let seed = 1; seed <= 12; seed++) {
    let s = game('ojol', seed, 1)
    s.policies = []
    let guard = 0
    while (s.phase !== 'GAME_END' && guard++ < 400) {
      const cur = s.players[s.current]
      if (s.phase === 'AWAIT_ROLL') s = applyIntent(s, cur.id, { type: 'roll' }).state
      else if (s.phase === 'AWAIT_CARD') s = applyIntent(s, cur.id, { type: 'choose_option', optionIndex: 0 }).state
      else s = applyIntent(s, cur.id, { type: 'end_turn' }).state
    }
    const line = s.log.find((e) => e.playerId === 'p0' && e.text.includes('— Ojek Online, penghasilan tidak tetap'))
    if (line) {
      const m = line.text.match(/gajian Rp([\d.]+)/)!
      incomes.add(Number(m[1].replace(/[^0-9]/g, '')))
    }
    assert.ok(s.log.some((e) => e.playerId === 'p0' && e.text.includes('Bensin & servis motor Rp' + OJOL_OPERASIONAL.toLocaleString('id-ID'))), 'ojol harus bayar bensin & servis')
  }
  assert.ok(incomes.size >= 3, 'gaji ojol harus bervariasi antar seed, dapat ' + [...incomes].join(','))
  for (const v of incomes) assert.ok(v >= 3_500_000 && v <= 6_800_000, 'gaji ojol di rentang: ' + v)
})

test('penghasilan pedagang juga tidak tetap', () => {
  let s = game('pedagang', 2, 1)
  s.policies = []
  let guard = 0
  while (s.phase !== 'GAME_END' && guard++ < 400) {
    const cur = s.players[s.current]
    if (s.phase === 'AWAIT_ROLL') s = applyIntent(s, cur.id, { type: 'roll' }).state
    else if (s.phase === 'AWAIT_CARD') s = applyIntent(s, cur.id, { type: 'choose_option', optionIndex: 0 }).state
    else s = applyIntent(s, cur.id, { type: 'end_turn' }).state
  }
  assert.ok(s.log.some((e) => e.playerId === 'p0' && e.text.includes('Pedagang, penghasilan tidak tetap')))
})

test('ganti preferensi hidup: boleh mulai bulan ke-2, sekali tiap bulan, ada biaya pindah', () => {
  const s = game('karyawan', 11, 3)
  s.policies = []
  const p = s.players.find((x) => x.id === 'p0')!
  // Bulan 1 belum boleh
  let st = s
  st.phase = 'AWAIT_ACTION'
  const tooEarly = applyIntent(st, p.id, { type: 'change_startup', picks: { transportasi: 'tr_sepeda' } })
  assert.equal(tooEarly.ok, false, 'belum boleh ganti di bulan 1')

  // Setelah gajian pertama (laps 1) baru boleh
  st = { ...s, phase: 'AWAIT_ACTION' }
  st.players = st.players.map((q) => (q.id === p.id ? { ...q, laps: 1, money: 1_000_000, startupChoices: ['st_kost', 'tr_ojol', 'mk_warteg'], livingCost: 5_300_000, heart: 5 } : q))
  st.current = st.players.findIndex((q) => q.id === p.id)
  const before = st.players.find((q) => q.id === p.id)!
  const r = applyIntent(st, p.id, { type: 'change_startup', picks: { transportasi: 'tr_sepeda' } })
  assert.ok(r.ok, r.error)
  const after = r.state.players.find((q) => q.id === p.id)!
  assert.equal(after.startupChoices[1], 'tr_sepeda')
  assert.equal(after.money, before.money, 'turun gaya hidup gratis (30 Des 2026)')
  assert.ok(after.livingCost < before.livingCost, 'biaya hidup turun setelah pindah ke sepeda')
  assert.equal(after.startupChangedLap, 1, 'jatah bulan 1 terpakai')

  // Ganti kedua kali di bulan yang SAMA ditolak (1× tiap bulan)
  const again = applyIntent({ ...r.state, phase: 'AWAIT_ACTION' }, p.id, { type: 'change_startup', picks: { makan: 'mk_kafe' } })
  assert.equal(again.ok, false, 'tidak boleh ganti dua kali dalam satu bulan')

  // Setelah gajian berikutnya (laps 2) boleh ganti lagi
  const next = { ...r.state, phase: 'AWAIT_ACTION' as const }
  next.players = next.players.map((q) => (q.id === p.id ? { ...q, laps: 2 } : q))
  const third = applyIntent(next, p.id, { type: 'change_startup', picks: { makan: 'mk_kafe' } })
  assert.ok(third.ok, third.error)
  const after3 = third.state.players.find((q) => q.id === p.id)!
  assert.equal(after3.startupChoices[2], 'mk_kafe')
  assert.equal(after3.startupChangedLap, 2)
})

test('ganti preferensi: pilihan yang tidak tersedia untuk pekerjaan ditolak', () => {
  const s = game('ojol', 12, 3)
  const p = s.players.find((x) => x.id === 'p0')!
  const st = { ...s, phase: 'AWAIT_ACTION' as const }
  st.players = st.players.map((q) => (q.id === p.id ? { ...q, laps: 1, money: 1_000_000, startupChoices: ['st_kost', 'tr_motor_bekas', 'mk_warteg'], livingCost: 6_350_000 } : q))
  st.current = st.players.findIndex((q) => q.id === p.id)
  const r = applyIntent(st, p.id, { type: 'change_startup', picks: { transportasi: 'tr_sepeda' } })
  assert.equal(r.ok, false, 'ojol tetap tidak bisa sepeda')
})

test('startupOption tetap mengenali opsi lama', () => {
  assert.equal(startupOption('tr_sepeda')?.category, 'transportasi')
  assert.equal(startupOption('mk_masak')?.monthly, 250_000)
})
