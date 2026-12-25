// Uji cepat: modul hasil build web bisa diimpor dan menjalankan satu giliran.
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const base = path.join(path.resolve(import.meta.dirname, '..'), 'web', 'engine')
const { setup, applyIntent, ranking, ASSETS } = await import(pathToFileURL(path.join(base, 'engine.js')).href)
const { creditPlan } = await import(pathToFileURL(path.join(base, 'assets.js')).href)

let s = setup({ seed: 1, maxMonths: 1, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
const p = s.players[s.current]
let r = applyIntent(s, p.id, { type: 'roll' })
if (!r.ok) throw new Error('roll gagal: ' + r.error)
s = r.state
console.log('ASES', ASSETS.length, '| KPR rumah DP', creditPlan(ASSETS.find((a) => a.id === 'rumah')).dp, '| fase', s.phase)
console.log('RANKING', ranking(s).map((x) => x.name).join(', '))
console.log('SMOKE OK')
