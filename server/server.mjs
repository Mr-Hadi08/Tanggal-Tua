// Tanggal Tua — server room online (M3).
// Node biasa, tanpa dependensi: HTTP statis + API room + Server-Sent Events.
// Engine diimpor langsung dari ../engine/src/*.ts (Node 24 membuang tipe sendiri).
//
// Jalankan:  node server/server.mjs   → http://127.0.0.1:8080
// Env: PORT (default 8080), HOST (default 127.0.0.1)

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { randomBytes, randomInt } from 'node:crypto'
import { setup, applyIntent } from '../engine/src/engine.ts'

const PORT = Number(process.env.PORT ?? 8080)
const HOST = process.env.HOST ?? '127.0.0.1'
const WEB = path.join(path.resolve(import.meta.dirname, '..'), 'web')
const MAX_SEATS = Number(process.env.MAX_SEATS ?? 5)
const ROOM_TTL_MS = 12 * 60 * 60 * 1000

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json'
}

/** @type {Map<string, any>} */
const rooms = new Map()

// ---------- util ----------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function newCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let c = ''
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)]
    if (!rooms.has(c)) return c
  }
  throw new Error('tidak bisa membuat kode room')
}

const newToken = () => randomBytes(18).toString('hex')

function cleanName(v, fallback) {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 16)
  return s || fallback
}

function json(res, status, body) {
  const data = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(data)
}

async function readBody(req, limit = 64 * 1024) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > limit) return null
    chunks.push(c)
  }
  if (!chunks.length) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return null }
}

// State yang dikirim ke klien: seed dan rng server tidak pernah dibagikan.
function stripSecrets(g) {
  if (!g) return null
  const { seed, rng, ...rest } = g
  void seed; void rng
  return rest
}

function snapshot(room, seat) {
  return {
    code: room.code,
    phase: room.phase,               // lobby | playing | ended
    hostSeat: room.hostSeat,
    maxSeats: MAX_SEATS,
    settings: room.settings,
    you: seat,
    players: room.seats.map((s) => ({ seat: s.seat, name: s.name, connected: s.connected })),
    state: stripSecrets(room.game),
    version: room.version
  }
}

function broadcast(room) {
  room.version++
  for (const s of room.seats) {
    if (!s.streams.size) continue
    const payload = `data: ${JSON.stringify(snapshot(room, s.seat))}\n\n`
    for (const res of s.streams) {
      try { res.write(payload) } catch { /* stream sudah ditutup */ }
    }
  }
}

function seatOf(room, seat, token) {
  const s = room.seats.find((x) => x.seat === Number(seat))
  if (!s || s.token !== token) return null
  return s
}

function gcRooms() {
  const now = Date.now()
  for (const [code, room] of rooms) {
    if (room.updatedAt && now - room.updatedAt > ROOM_TTL_MS && room.seats.every((s) => !s.connected)) {
      rooms.delete(code)
    }
  }
}

// ---------- API ----------

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean) // api, rooms, :code, ...
  const body = req.method === 'POST' ? await readBody(req) : {}
  if (body === null) return json(res, 400, { error: 'Body tidak valid.' })

  // POST /api/rooms  { name }
  if (req.method === 'POST' && parts.length === 2 && parts[1] === 'rooms') {
    gcRooms()
    const code = newCode()
    const name = cleanName(body.name, 'Host')
    const room = {
      code,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      hostSeat: 0,
      phase: 'lobby',
      settings: { maxMonths: 3, brutal: false },
      seats: [{ seat: 0, name, token: newToken(), connected: false, streams: new Set() }],
      game: null,
      version: 1
    }
    rooms.set(code, room)
    return json(res, 200, { ok: true, code, seat: 0, token: room.seats[0].token, snapshot: snapshot(room, 0) })
  }

  if (parts[1] !== 'rooms' || !parts[2]) return json(res, 404, { error: 'Tidak ada.' })
  const room = rooms.get(String(parts[2]).toUpperCase())
  if (!room) return json(res, 404, { error: 'Room tidak ditemukan. Cek lagi kodenya.' })
  const action = parts[3] ?? null

  // POST /api/rooms/:code/join { name }
  if (req.method === 'POST' && action === 'join') {
    if (room.phase !== 'lobby') return json(res, 409, { error: 'Permainan sudah berjalan. Minta kode baru dari host.' })
    if (room.seats.length >= MAX_SEATS) return json(res, 409, { error: 'Room penuh (maksimal 5 pemain).' })
    const seat = room.seats.length
    const name = cleanName(body.name, 'Pemain ' + (seat + 1))
    room.seats.push({ seat, name, token: newToken(), connected: false, streams: new Set() })
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true, seat, token: room.seats[seat].token, snapshot: snapshot(room, seat) })
  }

  // GET /api/rooms/:code?seat=&token=   → snapshot (resync)
  if (req.method === 'GET' && !action) {
    const s = seatOf(room, url.searchParams.get('seat'), url.searchParams.get('token'))
    if (!s) return json(res, 403, { error: 'Kursi tidak dikenal di room ini.' })
    return json(res, 200, { ok: true, snapshot: snapshot(room, s.seat) })
  }

  // GET /api/rooms/:code/stream?seat=&token=   → SSE
  if (req.method === 'GET' && action === 'stream') {
    const s = seatOf(room, url.searchParams.get('seat'), url.searchParams.get('token'))
    if (!s) return json(res, 403, { error: 'Kursi tidak dikenal di room ini.' })
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no'
    })
    res.write(': ok\n\n')
    res.write(`data: ${JSON.stringify(snapshot(room, s.seat))}\n\n`)
    s.streams.add(res)
    s.connected = true
    room.updatedAt = Date.now()
    req.on('close', () => {
      s.streams.delete(res)
      s.connected = s.streams.size > 0
    })
    return
  }

  // Semua aksi lain wajib token kursi.
  const seat = Number(body.seat ?? url.searchParams.get('seat') ?? -1)
  const token = String(body.token ?? url.searchParams.get('token') ?? '')
  const me = seatOf(room, seat, token)
  if (!me) return json(res, 403, { error: 'Kursi tidak dikenal di room ini.' })

  // POST /api/rooms/:code/settings { maxMonths, brutal }  — host, saat lobby
  if (req.method === 'POST' && action === 'settings') {
    if (me.seat !== room.hostSeat) return json(res, 403, { error: 'Hanya host yang bisa mengubah pengaturan.' })
    if (room.phase !== 'lobby') return json(res, 409, { error: 'Permainan sudah berjalan.' })
    const m = Number(body.maxMonths)
    if (Number.isInteger(m) && m >= 1 && m <= 6) room.settings.maxMonths = m
    if (typeof body.brutal === 'boolean') room.settings.brutal = body.brutal
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true, snapshot: snapshot(room, me.seat) })
  }

  // POST /api/rooms/:code/start — host
  if (req.method === 'POST' && action === 'start') {
    if (me.seat !== room.hostSeat) return json(res, 403, { error: 'Hanya host yang bisa memulai.' })
    if (room.phase !== 'lobby') return json(res, 409, { error: 'Permainan sudah berjalan.' })
    if (room.seats.length < 2) return json(res, 409, { error: 'Butuh minimal 2 pemain.' })
    room.game = setup({
      players: room.seats.map((s) => ({ id: 'p' + s.seat, name: s.name })),
      seed: randomInt(1, 2 ** 31 - 1),
      maxMonths: room.settings.maxMonths,
      brutal: room.settings.brutal
    })
    room.phase = 'playing'
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true })
  }

  // POST /api/rooms/:code/intent { intent }
  if (req.method === 'POST' && action === 'intent') {
    if (room.phase !== 'playing' || !room.game) return json(res, 409, { error: 'Belum ada permainan yang berjalan.' })
    const intent = body.intent
    if (!intent || typeof intent.type !== 'string') return json(res, 400, { error: 'Intent tidak valid.' })
    const r = applyIntent(room.game, 'p' + me.seat, intent)
    if (!r.ok) return json(res, 200, { ok: false, error: r.error })
    room.game = r.state
    if (room.game.phase === 'GAME_END') room.phase = 'ended'
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true, snapshot: snapshot(room, me.seat) })
  }

  // POST /api/rooms/:code/emote { emote }
  if (req.method === 'POST' && action === 'emote') {
    const allowed = ['😱', '😂', '💸', '🙏', '😭', '👏']
    const emote = String(body.emote ?? '')
    if (!allowed.includes(emote)) return json(res, 400, { error: 'Emote tidak dikenal.' })
    if (room.game && room.phase === 'playing') {
      room.game.log.push({ turn: room.game.turn, playerId: 'p' + me.seat, text: `${me.name} ${emote}` })
    }
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true })
  }

  // POST /api/rooms/:code/again — host, setelah selesai
  if (req.method === 'POST' && action === 'again') {
    if (me.seat !== room.hostSeat) return json(res, 403, { error: 'Hanya host yang bisa memulai ulang.' })
    if (room.phase !== 'ended') return json(res, 409, { error: 'Permainan belum selesai.' })
    room.game = setup({
      players: room.seats.map((s) => ({ id: 'p' + s.seat, name: s.name })),
      seed: randomInt(1, 2 ** 31 - 1),
      maxMonths: room.settings.maxMonths,
      brutal: room.settings.brutal
    })
    room.phase = 'playing'
    room.updatedAt = Date.now()
    broadcast(room)
    return json(res, 200, { ok: true })
  }

  return json(res, 404, { error: 'Aksi tidak dikenal.' })
}

// ---------- HTTP ----------

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) return await api(req, res, url)

    let rel = decodeURIComponent(url.pathname)
    if (rel === '/' || rel === '') rel = '/index.html'
    const file = path.join(WEB, path.normalize(rel).replace(/^[\\/]+/, ''))
    if (!file.startsWith(WEB)) return json(res, 403, { error: 'forbidden' })
    try {
      const body = await readFile(file)
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store'
      })
      res.end(body)
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Tidak ada: ' + rel)
    }
  } catch (err) {
    if (!res.headersSent) json(res, 500, { error: 'Kesalahan server.' })
    else try { res.end() } catch { /* abaikan */ }
    console.error('server error:', err?.message ?? err)
  }
})

// Detak jantung SSE supaya koneksi tidak diputus proxy/browser.
const heartbeat = setInterval(() => {
  for (const room of rooms.values()) {
    for (const s of room.seats) for (const r of s.streams) { try { r.write(': ping\n\n') } catch { /* */ } }
  }
}, 20000)
heartbeat.unref?.()

server.listen(PORT, HOST, () => {
  console.log(`Tanggal Tua — online server http://${HOST}:${PORT}`)
})
