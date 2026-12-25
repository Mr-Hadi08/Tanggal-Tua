// Patch server: kapasitas kursi bisa diatur lewat env MAX_SEATS (default tetap 5).
import { readFile, writeFile } from 'node:fs/promises'
const f = process.argv[2]
let c = await readFile(f, 'utf8')
const before = 'const MAX_SEATS = 5'
if (!c.includes(before)) { console.error('MAX_SEATS tidak ketemu'); process.exit(1) }
c = c.replace(before, 'const MAX_SEATS = Number(process.env.MAX_SEATS ?? 5)')
await writeFile(f, c, 'utf8')
console.log('patch MAX_SEATS: ok')
