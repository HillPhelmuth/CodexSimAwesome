import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Bout } from '../src/game.js'
import { V } from '../src/pose.js'
import { physicsReady } from '../src/fall.js'
import { eyeView, isEyeView, armRig, handTarget, drawHands } from '../src/firstPerson.js'
import { eyeTime } from '../src/presentation.js'
await physicsReady

function closeRange(player = 0) {
  const g = new Bout({ player })
  g.skip()
  g.ai.think = 100
  for (const f of g.f) {
    f.pos.x = 2.8 + 0.12 * f.id
    f.feet = []
  }
  g.step()
  return g
}
function camera(g, aspect) {
  const { from, to, angle, roll } = eyeView(g, aspect)
  const cam = new PerspectiveCamera(angle, aspect, 0.012, 70)
  cam.position.copy(from)
  cam.lookAt(to)
  cam.rotateZ(roll)
  cam.updateMatrixWorld()
  return cam
}

test('both POVs clear the glove shells and clock during point-blank trades and guard changes', () => {
  for (const player of [0, 1]) {
    for (let kind = 0; kind < 8; kind++) {
      const g = closeRange(player)
      const f = g.f[player],
        o = g.f[g.cpu]
      for (let n = 0; n < 114; n++) {
        const input = {
          guard: n < 16 || n > 73,
          body: kind >= 4,
          forward: 1,
          punch: n === 16 ? kind % 4 : null,
          slip: n === 78 ? 1 : 0,
        }
        g.ai.intent = { ...input, body: false, slip: 0 }
        g.step(input)
        assert.ok(f.range > 1.03)
        const before = f.pose.handl.clone()
        for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
          const cam = camera(g, aspect)
          const rig = armRig(cam, f, 0)
          const crown = o.pose.head
            .clone()
            .add(V(0, 0.207, 0))
            .project(cam)
          assert.ok(crown.y < 0.7, 'crown under clock, y = ' + crown.y)
          for (const k of ['l', 'r']) {
            const own = rig['hand' + k].clone().applyMatrix4(cam.matrixWorldInverse)
            const other = handTarget(cam, o, k, false).applyMatrix4(cam.matrixWorldInverse)
            // A rotated glove including its cuff fits a 24 cm sphere.
            assert.ok(Math.max(own.z, other.z) + 0.24 < -cam.near)
            if (n === 14) assert.ok((k === 'l' ? -1 : 1) * own.x > 0.125)
          }
        }
        assert.ok(f.pose.handl.equals(before))
      }
    }
  }
})
test('the arms pass preserves renderer state and uses its own depth buffer', () => {
  const cam = new PerspectiveCamera()
  const calls = []
  const renderer = {
    autoClear: true,
    shadowMap: { autoUpdate: true },
    clearDepth() {
      calls.push('clear')
    },
    render() {
      calls.push(cam.layers.mask)
      assert.ok(!this.autoClear && !this.shadowMap.autoUpdate)
    },
  }
  drawHands(renderer, {}, cam)
  assert.deepEqual(calls, ['clear', 2])
  assert.equal(cam.layers.mask, 1)
  assert.ok(renderer.autoClear && renderer.shadowMap.autoUpdate)
})
test('the fall starts in the selected POV and cuts to the count, then an interpolated external replay', () => {
  for (const down of [0, 1]) {
    const g = closeRange()
    for (const f of g.f) {
      f.pos.x -= 2.4
      f.feet = []
    }
    g.step()
    g.f[down].health = 1
    for (let i = 0; i < 65 && g.phase === 'fight'; i++) {
      g.ai.intent = !down && !i ? { punch: 3 } : {}
      g.step(down && !i ? { punch: 3 } : {})
    }
    assert.equal(g.phase, 'count')
    let height = Infinity
    while (g.elapsed < eyeTime) {
      assert.ok(isEyeView(g, 'First person'))
      assert.ok(!isEyeView(g, 'Broadcast'))
      const cam = camera(g, 16 / 9)
      assert.ok(Number.isFinite(cam.quaternion.w))
      height = Math.min(height, cam.position.y)
      g.step()
    }
    if (!down) assert.ok(height < 0.7 && height >= 0.185)
    assert.ok(!isEyeView(g, 'First person'))
    for (let i = 0; i < 1150 && g.phase === 'count'; i++) g.step()
    assert.equal(g.phase, 'replay')
    assert.ok(!isEyeView(g, 'First person'))
    const i = g.history.findIndex(([a, b]) => !a.pose.bootl || !b.pose.bootl)
    assert.ok(i >= 0)
    g.elapsed = i / 15
    g.step()
    const head = g.history[i][down].pose.head.clone().lerp(g.history[i + 1][down].pose.head, 0.125)
    assert.ok(g.f[down].pose.head.distanceTo(head) < 1e-7)
    g.dispose()
  }
})
