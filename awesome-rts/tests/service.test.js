import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { attach } from '../service.js'
import { examples } from '../src/game/sim.js'

async function host(path) {
  const server = createServer()
  const hub = attach(server, path)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  async function player(token) {
    const socket = new WebSocket('ws://127.0.0.1:' + server.address().port + '/play')
    await once(socket, 'open')
    const send = (data) => socket.send(JSON.stringify(data))
    function next(kind, condition = () => true) {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('Timed out waiting for ' + kind)), 6000)
        function receive(e) {
          const m = JSON.parse(e.data)
          if (m.kind !== kind || !condition(m)) return
          clearTimeout(timeout)
          socket.removeEventListener('message', receive)
          resolve(m)
        }
        socket.addEventListener('message', receive)
      })
    }
    send({ kind: 'hello', token })
    const directory = await next('directory')
    return { send, next, directory, disconnect: () => socket.close() }
  }
  return {
    player,
    close: async () => {
      for (const client of hub.clients) client.terminate()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
test('private campaigns and published forts persist across server restart', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'rimefront-')),
    path = join(dir, 'test.sqlite')
  const first = randomUUID(),
    second = randomUUID()
  let app = await host(path)
  t.after(async () => {
    await app.close()
    await unlink(path)
    await rmdir(dir)
  })
  const a = await app.player(first),
    b = await app.player(second)
  a.send({ kind: 'publish', layout: examples[0] })
  const listing = await a.next('directory')
  assert.equal(listing.forts.length, 1)
  assert.equal(listing.forts[0].items, undefined)
  a.send({ kind: 'create', mode: 'survival', map: 2, f: 1 })
  const { code } = await a.next('wait')
  b.send({ kind: 'join', code, f: 2 })
  const start = await a.next('state')
  assert.equal(start.s.players[1].f, 2)
  const unit = start.s.entities.find((e) => e.p === 1 && e.kind === 'troop')
  a.send({ kind: 'command', c: { kind: 'move', x: 9, z: 9, ids: [unit.id] } })
  assert.ok((await a.next('error')).text)
  a.send({ kind: 'command', c: { kind: 'gift' } })
  const before = await a.next('state', (m) => m.s.tick >= 4)
  a.send({ kind: 'leave' })
  await b.next('wait')
  await app.close()
  app = await host(path)
  const guest = await app.player(randomUUID())
  guest.send({ kind: 'join', code })
  assert.match((await guest.next('error')).text, /reserved/)
  const x = await app.player(first),
    y = await app.player(second)
  assert.equal(x.directory.forts.length, 1)
  x.send({ kind: 'join', code })
  await x.next('wait')
  y.send({ kind: 'join', code })
  const after = await x.next('state')
  assert.equal(after.s.map, 2)
  assert.ok(after.s.tick >= before.s.tick)
  assert.ok(after.s.players[0].stock < 400)
  guest.send({ kind: 'raid', id: x.directory.forts[0].id, f: 2, army: Array(6).fill(7) })
  assert.match((await guest.next('error')).text, /expedition/)
  guest.send({ kind: 'raid', id: x.directory.forts[0].id, f: 2, army: [1, 3] })
  const raid = await guest.next('state')
  assert.equal(raid.s.mode, 'raid')
  assert.equal(raid.s.entities.filter((e) => e.p === 0).length, 3)
})

test('offline defense receives a timed raid report and retains the original layout', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const app = await host(':memory:')
  t.after(() => app.close())
  const id = randomUUID(),
    owner = await app.player(id),
    guest = await app.player(randomUUID())
  owner.send({ kind: 'publish', layout: examples[1] })
  const initial = await owner.next('directory')
  const fort = initial.forts[0]
  owner.disconnect()
  guest.send({ kind: 'raid', id: fort.id, f: 1, army: [1] })
  await guest.next('state')
  const done = guest.next('state', (m) => m.s.result)
  t.mock.timers.tick(241000)
  const result = await done
  assert.equal(result.s.result.reason, 'Time expired')
  const reports = (await app.player(id)).directory
  assert.deepEqual(reports.forts, initial.forts)
  assert.equal(reports.reports[0].defense, 1)
  assert.equal(reports.reports[0].score, result.s.score)
})
