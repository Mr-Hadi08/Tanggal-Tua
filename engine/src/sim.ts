// Simulasi keseimbangan: jalankan N permainan bot, laporkan statistik.
// node src/sim.ts [jumlahGame] [maxMonths] [level]

import { setup, score, STARTUP_CHOICES } from './engine.ts'
import { playGame, type BotLevel } from './bot.ts'
import { JOB_IDS } from './jobs.ts'

interface Acc {
  n: number
  wins: number
  score: number
  fails: number
  debt: number
}

function run(games: number, maxMonths: number, level: BotLevel, seats: number) {
  const byJob: Record<string, Acc> = {}
  const acc = (job: string): Acc =>
    (byJob[job] ??= { n: 0, wins: 0, score: 0, fails: 0, debt: 0 })

  let turns = 0
  let finished = 0
  let gamesWithFail = 0
  let totalFail = 0
  let totalScore = 0
  let minScore = Infinity
  let maxScore = -Infinity
  const spread: number[] = []

  for (let g = 0; g < games; g++) {
    // Persona pilihan awal perantau supaya dampaknya terukur (bukan acak):
    // 0 hemat · 1 default · 2 nyaman · 3 default
    const PERSONA = [
      { tempat_tinggal: 'st_numpang', transportasi: 'tr_sepeda', makan: 'mk_masak' },
      { tempat_tinggal: 'st_kost', transportasi: 'tr_ojol', makan: 'mk_warteg' },
      { tempat_tinggal: 'st_kontrakan', transportasi: 'tr_motor_bekas', makan: 'mk_warteg' },
      { tempat_tinggal: 'st_kost', transportasi: 'tr_ojol', makan: 'mk_warteg' }
    ]
    const players = Array.from({ length: seats }, (_, i) => ({
      id: `p${i}`,
      name: `P${i}`,
      jobId: JOB_IDS[(g + i) % JOB_IDS.length],
      startup: PERSONA[(g + i) % PERSONA.length]
    }))
    const s = playGame(setup({ players, seed: g * 7919 + 13, maxMonths }), level)
    if (s.phase !== 'GAME_END') continue
    finished++
    turns += s.turn

    const ranked = [...s.players].sort((a, b) => score(b) - score(a))
    acc(ranked[0].jobId).wins++
    spread.push(score(ranked[0]) - score(ranked[ranked.length - 1]))

    let gameFail = 0
    for (const p of s.players) {
      const b = acc(p.jobId)
      b.n++
      const sc = score(p)
      b.score += sc
      b.fails += p.fails
      b.debt += p.loans.reduce((a, l) => a + l.principal, 0)
      gameFail += p.fails
      totalFail += p.fails
      totalScore += sc
      minScore = Math.min(minScore, sc)
      maxScore = Math.max(maxScore, sc)
    }
    if (gameFail > 0) gamesWithFail++
  }

  return {
    games, finished, turns, gamesWithFail, totalFail, totalScore, minScore, maxScore, spread, byJob
  }
}

const n = Number(process.argv[2] ?? 500)
const months = Number(process.argv[3] ?? 2)
const level = (process.argv[4] as BotLevel) ?? 'normal'
const seats = Number(process.argv[5] ?? 4)
const r = run(n, months, level, seats)
const f = (x: number) => Math.round(x).toLocaleString('id-ID')
const per = Math.max(1, r.finished * seats)

console.log(`# Simulasi Tanggal Tua — ${r.games} permainan, ${months} bulan, bot ${level}, ${seats} kursi`)
console.log(`Selesai normal: ${r.finished}/${r.games}`)
console.log(`Rata-rata giliran: ${(r.turns / Math.max(1, r.finished)).toFixed(1)}`)
console.log(`Permainan dengan minimal 1 gagal bayar: ${((r.gamesWithFail / Math.max(1, r.finished)) * 100).toFixed(1)}%`)
console.log(`Gagal bayar per pemain: ${(r.totalFail / per).toFixed(2)}`)
console.log(`Skor rata-rata: Rp${f(r.totalScore / per)}`)
console.log(`Skor terendah/tertinggi: Rp${f(r.minScore)} / Rp${f(r.maxScore)}`)
console.log(`Selisih juara vs juru kunci (rata2): Rp${f(r.spread.reduce((a, b) => a + b, 0) / Math.max(1, r.spread.length))}`)
console.log('')
console.log('| Pekerjaan | Main | Menang | Win % | Skor rata2 | Gagal bayar | Hutang rata2 |')
console.log('|---|---|---|---|---|---|---|')
for (const job of JOB_IDS) {
  const b = r.byJob[job]
  if (!b) continue
  console.log(
    `| ${job} | ${b.n} | ${b.wins} | ${((b.wins / b.n) * 100).toFixed(1)}% | Rp${f(b.score / b.n)} | ${(b.fails / b.n).toFixed(2)} | Rp${f(b.debt / b.n)} |`
  )
}
