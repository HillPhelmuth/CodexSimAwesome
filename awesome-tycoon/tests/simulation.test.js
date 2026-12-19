import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  dispatch,
  find,
  getSnapshot,
  serialize,
  restore,
  step,
  problem,
  startEvent,
} from '../src/game/sim.js'
import { layout, copyArea, footprint } from '../src/game/layout.js'
import { profit, key, catalog, DAY } from '../src/game/catalog.js'
import { career } from './trial.mjs'

function act(g, type, args = {}) {
  assert.equal(dispatch(g, { type, ...args }), undefined)
}
function place(g, tool, x, z, extra = {}) {
  act(g, 'build', { tool, x, z, ...extra })
  return find(g, g.lastBuild)
}
test('opening scene has no collisions, real boarding cycles, expenses and balanced accounts', () => {
  const g = createGame()
  const cells = g.items.flatMap(footprint)
  assert.equal(new Set(cells).size, cells.length)
  assert.ok(!cells.some((k) => g.paths[k]))
  assert.equal(getSnapshot(g).alerts.length, 0)
  const original = g.cash
  let boarded = false
  for (let i = 0; i < 60; i++) {
    step(g, 1)
    if (g.guests.some((a) => a.state === 'Riding')) boarded = true
  }
  assert.ok(boarded)
  assert.ok(g.ledger.Rides > 0 && g.ledger.Shops > 0 && g.ledger.Payroll < 0)
  assert.equal(g.cash - original, profit(g.ledger))
  assert.ok(g.guests.some((a) => a.history.length >= 2))
})
test('construction works paused, validates footprints and unlocks, preserves cash across undo/redo', () => {
  const g = createGame()
  act(g, 'speed', { value: 0 })
  assert.match(dispatch(g, { type: 'build', tool: 'tower', x: 5, z: -10 }), /unlock/)
  const a = place(g, 'cups', 5, -10)
  assert.equal(problem(g, a), 'Needs operator')
  assert.equal(g.cash, 10750)
  assert.match(dispatch(g, { type: 'build', tool: 'tree', x: 5, z: -10 }), /occupied/)
  const items = copyArea(g, { x: 4, z: -11 }, { x: 6, z: -9 })
  assert.equal(items.length, 1)
  place(g, 'paste', -4, -9, { items, rot: 2 })
  const cash = g.cash
  act(g, 'undo')
  assert.equal(g.cash, 10750)
  act(g, 'redo')
  assert.equal(g.cash, cash)
  assert.equal(g.time, 0)
  assert.equal(layout(g).rides.length, 4)
  assert.equal(layout(g).rides.at(-1).rot, 2)
})
test('access, queue length, movement, entrances and exits follow walkable tiles', () => {
  const g = createGame()
  place(g, 'land', 17, 0)
  const a = place(g, 'cups', 17, -2)
  assert.equal(problem(g, a), 'No path to gate')
  place(g, 'path', 18, 0, { from: { x: 9, z: 0 } })
  place(g, 'queue', 17, 0, { from: { x: 14, z: 0 } })
  place(g, 'inlet', 17, 0, { id: a.id })
  place(g, 'outlet', 18, 0, { id: a.id })
  assert.equal(layout(g).doors[a.id].slots.length, 4)
  act(g, 'hire', { role: 'Operator', i: 0 })
  step(g, 30)
  assert.ok(a.worker)
  place(g, 'erase', 12, 0)
  assert.equal(problem(g, a), 'No path to gate')
  step(g, 4)
  assert.ok(!a.queue.length && !a.riders.length)
  act(g, 'undo')
  place(g, 'move', 20, -2, { id: a.id, rot: 2 })
  assert.equal(layout(g).buildings[a.id].x, 20)
  act(g, 'undo')
  assert.equal(layout(g).buildings[a.id].x, 17)
})
test('operating decisions, automated supply, staff schedules, repairs and rival events affect play', () => {
  const g = createGame({ sandbox: true, unlocked: true, free: true })
  const m = layout(g),
    stand = m.shops.find((b) => b.type === 'burger')
  stand.stock = 3
  act(g, 'hire', { role: 'Manager', i: 0 })
  act(g, 'policy', { key: 'pricing', value: true })
  startEvent(g, 0)
  step(g, 1)
  assert.ok(stand.stock > 90 && g.ledger.Supplies < 0)
  assert.ok(stand.autoPrice < stand.price)
  const op = g.staff[0]
  act(g, 'assign', { id: op.id, props: { shift: 'Late' } })
  assert.equal(op.state, 'Off shift')
  const b = m.rides[1]
  b.condition = 0
  act(g, 'send', { id: b.id })
  step(g, 20)
  assert.ok(b.condition > 10)
  const k = key(2, 5),
    before = m.appeal[k] || 0
  place(g, 'flowers', 3, 5)
  assert.ok(layout(g).appeal[k] > before)
  startEvent(g, 4)
  assert.ok(m.rides.some((b) => b.outage))
  step(g, 24)
  assert.ok(m.rides.every((b) => !b.outage))
})
test('save and restore produce the same future activity, including all pending agents', () => {
  const a = createGame()
  step(a, 47.5)
  const b = restore(serialize(a))
  step(a, 145)
  step(b, 145)
  assert.deepEqual(JSON.parse(serialize(b)), JSON.parse(serialize(a)))
  assert.throws(() => restore('{}'))
})
test('sandbox allows every ride and free construction, with disabled events and wear', () => {
  const g = createGame({
    sandbox: true,
    unlocked: true,
    free: true,
    land: true,
    events: 0,
    wear: 0,
    demand: 0,
  })
  const items = Object.keys(catalog).filter((t) => catalog[t].cap)
  assert.equal(items.length, 12)
  items.forEach((t, i) => place(g, t, -30 + (i % 6) * 10, -30 + Math.floor(i / 6) * 10))
  assert.equal(g.cash, g.options.funds)
  step(g, DAY * 2)
  assert.equal(g.event, undefined)
  assert.equal(g.visits, 42)
  assert.equal(g.items[0].condition, 100)
})
test('complete a career by playing normal commands in 15–25 simulated minutes, then keep playing', () => {
  const g = career(false)
  assert.ok(g.time >= 900 && g.time <= 1500)
  act(g, 'opening')
  assert.ok(g.show > 0 && g.won)
  const visits = g.visits
  step(g, 60)
  assert.ok(g.visits > visits && g.won && !g.show)
})
