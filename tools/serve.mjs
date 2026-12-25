// Server statis kecil untuk pengembangan (tanpa dependensi).
// node tools/serve.mjs  ->  http://127.0.0.1:5173

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.join(path.resolve(import.meta.dirname, '..'), 'web')
const port = Number(process.env.PORT ?? 5173)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  let rel = decodeURIComponent(url.pathname)
  if (rel.endsWith('/')) rel += 'index.html'
  const file = path.join(root, path.normalize(rel).replace(/^[\\/]+/, ''))
  if (!file.startsWith(root)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('forbidden')
    return
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store'
    })
    res.end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('tidak ada: ' + rel)
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Tanggal Tua — dev server http://127.0.0.1:${port}`)
})
