import { Snow } from './sim.js'
import { mix, clamp } from './mountain.js'
export const initialView = () => ({ mode: 0, yaw: 0, distance: 6, rise: 2, fish: 0, fov: 0 })
export const viewFields = ['yaw', 'distance', 'rise', 'fish', 'fov']
const blendFields = [
  'age',
  'x',
  's',
  'y',
  'vy',
  'dir',
  'edge',
  'lean',
  'balance',
  'weight',
  'sink',
  'speed',
  'pitch',
  'frost',
  'wear',
  'charge',
  'roll',
  'impact',
  'brake',
  'load',
  'flex',
  'flexRate',
  'shoulders',
  'reach',
  'hang',
  'cloth',
  'vx',
  'vs',
]
function lerpPose(a, b, f) {
  const p = { ...a }
  for (const k of blendFields) if (a[k] !== undefined && b[k] !== undefined) p[k] = mix(a[k], b[k], f)
  if (a.fall > 0) p.fall = mix(a.fall, b.fall, f)
  if (Math.abs(a.rot - b.rot) < 2) p.rot = mix(a.rot, b.rot, f)
  return p
}
export function viewAt(tape, at) {
  const { keys, view } = tape
  if (!keys.length) return view
  const j = keys.findIndex((k) => k.at > at)
  if (j < 0) return keys.at(-1).view
  if (!j) return keys[0].view
  const a = keys[j - 1],
    b = keys[j]
  if (a.view.mode !== b.view.mode) return a.view
  const v = { ...a.view }
  for (const k of viewFields) v[k] = mix(a.view[k], b.view[k], clamp((at - a.at) / (b.at - a.at)))
  return v
}
export function startTape(snow, name) {
  return {
    id: crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    name,
    created: Date.now(),
    version: 1,
    base: snow.save(),
    frames: [],
    keys: [],
    view: initialView(),
    start: 0,
    end: 0,
    rate: 1,
  }
}
export function record(tape, at, { p, snow, time, people, events }) {
  const changes = snow.changes.splice(0)
  tape.frames.push({
    at,
    time,
    p: { ...p },
    people: structuredClone(people),
    events: structuredClone(events),
    world: snow.meta(),
    changes,
  })
  tape.end = at
}
export function projector(tape) {
  let index = -1,
    snow
  return (at) => {
    const f = tape.frames
    let lo = 0,
      hi = f.length
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (f[mid].at <= at) lo = mid
      else hi = mid
    }
    if (index > lo || !snow) {
      index = -1
      snow = new Snow(tape.base)
    }
    while (index < lo) {
      const { world, changes } = f[++index]
      if (world.groom > snow.groom) snow.groomAt(world.groom)
      if (world.cover !== snow.cover) snow.rev++
      Object.assign(snow, world)
      snow.apply(changes)
    }
    const a = f[lo],
      b = f[lo + 1] || a,
      r = clamp((at - a.at) / (b.at - a.at || 1))
    return {
      p: lerpPose(a.p, b.p, r),
      snow,
      time: mix(a.time, b.time, r),
      events: a.events,
      people: a.people.map((o) => {
        const next = b.people.find((n) => n.id === o.id)
        return next ? { id: o.id, p: lerpPose(o.p, next.p, r) } : o
      }),
      view: viewAt(tape, at),
    }
  }
}
export async function library(action, arg) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('kestrel-films', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('films', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('films', 'readwrite'),
        s = tx.objectStore('films')
      const req =
        action === 'list'
          ? s.getAll()
          : action === 'save'
            ? s.put(arg)
            : action === 'delete'
              ? s.delete(arg)
              : s.get(arg)
      tx.oncomplete = () =>
        resolve(
          action === 'list'
            ? req.result
                .map(({ id, created, name, end, start }) => ({ id, created, name, end, start }))
                .sort((a, b) => b.created - a.created)
            : req.result,
        )
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
export function capture(canvas, sound, onComplete, onFailure) {
  const format = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ].find((x) => MediaRecorder.isTypeSupported(x))
  if (!format) throw Error('No compatible video encoder')
  const stream = canvas.captureStream(30)
  for (const track of sound.stream.getAudioTracks()) stream.addTrack(track)
  const writer = new MediaRecorder(stream, { mimeType: format, videoBitsPerSecond: 9000000 })
  const chunks = []
  let cancelled = false
  writer.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  writer.onerror = () => {
    cancelled = true
    onFailure()
  }
  writer.onstop = () => {
    for (const t of stream.getVideoTracks()) t.stop()
    if (cancelled) return
    if (!chunks.length) {
      onFailure()
      return
    }
    const link = document.createElement('a')
    link.download = 'Kestrel-' + Date.now() + (format.includes('mp4') ? '.mp4' : '.webm')
    link.href = URL.createObjectURL(new Blob(chunks, { type: format }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
    onComplete()
  }
  writer.start(500)
  return (cancel) => {
    cancelled = cancel
    if (writer.state !== 'inactive') writer.stop()
  }
}
