import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { WebSocket } from 'ws'
import { SIM_VERSION } from '../src/sim.js'
import { serveMountain } from '../service.js'

test(
  'Two riders share carves, public and private snow stay separate and a restart restores the invitation',
  { timeout: 9000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'kestrel-'))
    const open = async () => {
      const server = createServer()
      const close = serveMountain(server, dir)
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      t.after(() => {
        close()
        server.close()
      })
      return { url: 'ws://127.0.0.1:' + server.address().port + '/ride', close }
    }
    async function enter(url, room) {
      const s = new WebSocket(url)
      const send = (m) => s.send(JSON.stringify(m))
      const next = async (matches) => {
        for (;;) {
          const msg = JSON.parse((await once(s, 'message'))[0])
          if (matches(msg)) return msg
        }
      }
      await once(s, 'open')
      send({ type: 'join', room })
      const hello = await next((m) => m.type === 'hello')
      assert.equal(hello.sim, SIM_VERSION)
      return { hello, send, next }
    }
    const { url, close } = await open(),
      a = await enter(url, 'new')
    const room = a.hello.room,
      b = await enter(url, room),
      pub = await enter(url, 'public')
    for (const mode of [1, -1, 0, 2, 1]) {
      pub.send({ type: 'weather', mode })
      const result = await pub.next((m) => m.type === 'weather')
      assert.equal(result.mode, mode)
    }
    a.send({ type: 'weather', mode: 0 })
    for (const rider of [a, b]) rider.send({ type: 'start', drop: 4, board: 0, wear: 0, run: 1 })
    a.send({
      type: 'input',
      batch: Array.from({ length: 16 }, (_, i) => [i + 1, { turn: 0.4 }]),
      run: 1,
    })
    const tick = await b.next((m) => m.changes?.length > 0)
    assert.equal(tick.people.length, 2)
    assert.ok(tick.people.find((q) => q.id === a.hello.id).p.s > 2840)
    const p = await pub.next((m) => m.type === 'tick')
    assert.equal(p.snow.mode, 1)
    assert.deepEqual(p.people, [])
    assert.deepEqual(p.changes, [])
    const late = await enter(url, room)
    assert.ok(late.hello.state.cells.length > 0)
    close()
    const restored = await open()
    const returned = await enter(restored.url, room)
    assert.deepEqual(returned.hello.state.cells, late.hello.state.cells)
    assert.equal(returned.hello.state.mode, 0)
    const publicAgain = await enter(restored.url, 'public')
    assert.equal(publicAgain.hello.state.mode, 1)
    assert.deepEqual(publicAgain.hello.state.cells, [])
  },
)
