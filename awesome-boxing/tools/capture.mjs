// Retarget ACCAD's BVH hierarchy to metre-scale joint positions for two-bone IK.
import fs from 'node:fs'
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js'
import { AnimationMixer, Vector3, LoopOnce } from 'three'
const names = [
  'Hips',
  'Spine',
  'Spine1',
  'Neck',
  'Head',
  ...['Left', 'Right'].flatMap((s) =>
    ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map((n) => s + n),
  ),
]
const files = fs.readdirSync('.cache/bvh')
const src = [
  'JabLeft',
  'CrossRight',
  'HookLeft',
  'UppercutRight',
  'BodyJabLeft',
  'BodyCrossRight',
  'BodyHookLeft',
  'Bounce',
  'Advance',
  'Retreat',
  'SideStepLeft',
  'SideStepRight',
  'Walk',
  'DodgeLeft',
  'DodgeRight',
]
const out = {}
for (const name of src) {
  const path = files.find((f) => f.endsWith('_' + name + '.bvh'))
  const { skeleton, clip } = new BVHLoader().parse(fs.readFileSync('.cache/bvh/' + path, 'utf8'))
  const root = skeleton.bones[0],
    mix = new AnimationMixer(root)
  const a = mix.clipAction(clip)
  a.setLoop(LoopOnce, 1)
  a.clampWhenFinished = true
  a.play()
  const frames = []
  for (let j = 0; j <= Math.round(clip.duration * 30); j++) {
    mix.setTime(j / 30)
    root.updateMatrixWorld()
    frames.push(
      names.map((n) => skeleton.getBoneByName(n).getWorldPosition(new Vector3()).multiplyScalar(0.01)),
    )
  }
  const f = frames[0]
  const origin = f[0].clone()
  const hand = /Right/.test(name) ? 14 : 7
  const peak = frames.reduce((a, b) => (a[hand].distanceTo(a[0]) > b[hand].distanceTo(b[0]) ? a : b))
  const forward = peak[hand].clone().sub(peak[0])
  const yaw =
    name === 'Walk' ? -0.78 : !name.match(/Jab|Cross|Hook|Upper/) ? 0 : -Math.atan2(forward.x, forward.z)
  const baseY = frames[0][10].y
  out[name] = frames.map((frame) => {
    const hip = frame[0].clone()
    return frame.flatMap((v, i) => {
      v.sub(i ? hip : origin).applyAxisAngle(new Vector3(0, 1, 0), yaw)
      if (!i) v.y = hip.y - baseY
      return v.toArray().map((x) => Math.round(x * 1000))
    })
  })
  const fmt = (v) => v.join(',')
  console.log(
    name,
    frames.indexOf(peak),
    out[name]
      .filter((v, i) => i % 5 === 0)
      .slice(0, 12)
      .map((v) =>
        name.match(/Jab|Hook|Upper|Cross/) ? fmt(v.slice(hand * 3, hand * 3 + 3)) : fmt(v.slice(30, 33)),
      )
      .join(' '),
  )
}
fs.writeFileSync('src/motion.json', JSON.stringify(out))
