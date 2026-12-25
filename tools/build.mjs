// Build web bundle dari engine TypeScript tanpa dependensi.
// Pakai API bawaan Node (module.stripTypeScriptTypes), jadi tidak perlu npm.
// Hasil: web/engine/*.js (ES modules) yang bisa langsung dibuka browser.

import { stripTypeScriptTypes } from 'node:module'
import { readdir, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const srcDir = path.join(root, 'engine', 'src')
const outDir = path.join(root, 'web', 'engine')

// sim.ts hanya untuk Node (pakai process.argv), tidak ikut ke web.
const SKIP = new Set(['sim.ts'])

await rm(outDir, { recursive: true, force: true })
await mkdir(outDir, { recursive: true })

const files = (await readdir(srcDir)).filter((f) => f.endsWith('.ts') && !SKIP.has(f))
let count = 0

for (const file of files) {
  let code = await readFile(path.join(srcDir, file), 'utf8')
  // `import type {...}` hilang seluruhnya, termasuk yang multi-baris.
  code = code.replace(/import type \{[\s\S]*?\} from ['"][^'"]+['"];?[ \t]*\r?\n/g, '')
  // .ts -> .js pada import relatif
  code = code.replace(/from '\.\/([A-Za-z0-9_-]+)\.ts'/g, "from './$1.js'")
  let js
  try {
    js = stripTypeScriptTypes(code, { mode: 'strip' })
  } catch (err) {
    console.error(`gagal strip ${file}: ${err.message}`)
    process.exitCode = 1
    continue
  }
  const out = file.replace(/\.ts$/, '.js')
  await writeFile(path.join(outDir, out), js, 'utf8')
  count++
}

console.log(`build web: ${count} modul engine -> web/engine`)
