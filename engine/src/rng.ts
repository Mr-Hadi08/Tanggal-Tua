// RNG deterministik (mulberry32). State disimpan di dalam GameState
// supaya seluruh permainan bisa diputar ulang dari seed yang sama.

export interface Rng {
  s: number
}

export function makeRng(seed: number): Rng {
  return { s: seed >>> 0 }
}

export function nextFloat(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) >>> 0
  let t = r.s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function nextInt(r: Rng, maxExclusive: number): number {
  if (maxExclusive <= 0) return 0
  return Math.floor(nextFloat(r) * maxExclusive)
}

export function pick<T>(r: Rng, arr: readonly T[]): T {
  return arr[nextInt(r, arr.length)]
}

export function shuffle<T>(r: Rng, arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = nextInt(r, i + 1)
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}
