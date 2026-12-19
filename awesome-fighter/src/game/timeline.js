import { createMatch, step } from './engine.js'
import { VERSION } from './data.js'
export const DELAY = 2,
  WINDOW = 8
export function hash(state) {
  const str = JSON.stringify(state)
  let v = 2166136261
  for (let i = 0; i < str.length; i++) v = Math.imul(v ^ str.charCodeAt(i), 16777619)
  return v >>> 0
}
// Frame n refers to the state before inputs[n] are applied. WebSocket messages are ordered.
export class Rollback {
  constructor(config, seat, send) {
    this.game = createMatch(config)
    this.seat = seat
    this.send = send
    this.frames = []
    this.snapshots = new Map()
    this.remote = Array(DELAY).fill(0)
    this.local = Array(DELAY).fill(0)
    this.corrections = 0
    this.checked = 0
  }
  get confirmed() {
    return Math.min(this.game.frame, this.remote.length)
  }
  get blocked() {
    return this.game.frame >= this.remote.length + WINDOW
  }
  receive(n, mask) {
    if (n !== this.remote.length) throw new Error('Input stream interrupted')
    this.remote.push(mask)
    if (n < this.game.frame && this.frames[n][1 - this.seat] !== mask) {
      this.corrections++
      const end = this.game.frame
      this.game = structuredClone(this.snapshots.get(n))
      while (this.game.frame < end) this.simulate()
    }
    this.check()
  }
  simulate() {
    const n = this.game.frame
    this.snapshots.set(n, structuredClone(this.game))
    this.snapshots.delete(n - WINDOW - 2)
    const pair = [this.local[n], this.remote[n] ?? this.remote.at(-1)]
    if (this.seat) pair.reverse()
    this.frames[n] = pair
    step(this.game, pair)
  }
  tick(mask) {
    if (this.blocked || this.game.phase === 'done') return false
    this.send({ type: 'input', n: this.local.length, mask })
    this.local.push(mask)
    this.simulate()
    this.check()
    return true
  }
  check() {
    while (this.checked + 120 <= this.confirmed) {
      this.checked += 120
      this.send({
        type: 'check',
        n: this.checked,
        hash: hash(this.checked === this.game.frame ? this.game : this.snapshots.get(this.checked)),
      })
    }
  }
}
export function replayAt(config, frames, n, cache = new Map()) {
  n = Math.min(n, frames.length)
  let k = n - (n % 300)
  while (k && !cache.has(k)) k -= 300
  const g = cache.has(k) ? structuredClone(cache.get(k)) : createMatch(config)
  while (g.frame < n) {
    step(g, frames[g.frame])
    if (g.frame % 300 === 0) cache.set(g.frame, structuredClone(g))
  }
  return g
}
const storage = 'last-train:replays'
export function replays() {
  try {
    return JSON.parse(localStorage.getItem(storage) || '[]').filter((r) => r.version === VERSION)
  } catch {
    return []
  }
}
export function saveReplay(config, frames, winner) {
  const data = btoa(frames.map(([a, b]) => String.fromCharCode(a, b)).join(''))
  const list = [{ config, data, winner, date: Date.now(), version: VERSION }, ...replays().slice(0, 19)]
  while (list.length) {
    try {
      localStorage.setItem(storage, JSON.stringify(list))
      return true
    } catch {
      list.pop()
    }
  }
  return false
}
export function unpack(data) {
  const s = atob(data)
  return Array.from({ length: s.length / 2 }, (_, i) => [s.charCodeAt(i * 2), s.charCodeAt(i * 2 + 1)])
}
