// Catat galat tak tertangkap ke docs/stress-run.txt lalu keluar.
import { appendFileSync } from 'node:fs'
import path from 'node:path'
const out = path.resolve(import.meta.dirname, '..', 'docs', 'stress-run.txt')
for (const ev of ['uncaughtException', 'unhandledRejection']) {
  process.on(ev, (e) => {
    try { appendFileSync(out, `\n[FATAL ${ev}] ${e?.stack ?? e}\n`) } catch { /* */ }
    process.exit(1)
  })
}
