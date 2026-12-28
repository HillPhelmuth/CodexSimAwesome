import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { V, up, clamp } from './pose.js'
import { groom, croppedHair } from './groom.js'
import { skin } from './skin.js'
import { handTarget, armRig } from './firstPerson.js'
import { joint } from './fall.js'
import { mat } from './mesh.js'
import { equipment } from './equipment.js'

export async function texture(name, color = true) {
  const t = await new T.TextureLoader().loadAsync('/media/' + name)
  if (color) t.colorSpace = T.SRGBColorSpace
  t.flipY = false
  t.anisotropy = 4
  return t
}
const Q = () => new T.Quaternion(),
  diff = (a, b) => a.clone().sub(b)
const Z = V(0, 0, 1)
function frame(x, y) {
  const z = V().crossVectors(x, y).normalize()
  const vertical = y.clone().normalize()
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(vertical, z), vertical, z))
}
export async function loadActor(scene, id, maps) {
  const name = id ? 'vega' : 'cole'
  const [g, base, normal, eyes, hair] = await Promise.all([
    new GLTFLoader().loadAsync('/media/' + name + '.glb'),
    texture(name + '.jpg'),
    texture(name + '-normal.jpg', false),
    texture('eyes.png'),
    id && texture('hair.png'),
  ])
  const root = g.scene
  scene.add(root)
  const get = (n) => root.getObjectByName(n)
  const body = get('Athlete'),
    ey = get('Eyes'),
    brow = get('Eyebrows'),
    teeth = get('Teeth')
  const height = ey.geometry.boundingBox.getCenter(V()).y
  if (hair) {
    const top = get('Hair')
    top.material = croppedHair(hair, height)
  }
  ey.material = mat(0xb9b3ae, 0.16, 0, { map: eyes })
  // Small corneal reflections under the two banks of overhead lights.
  ey.material.onBeforeCompile = (shader) => {
    shader.uniforms.socketY = { value: height }
    shader.vertexShader =
      'uniform float socketY; varying vec2 localEye;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      localEye=vec2(position.x-sign(position.x)*.0308,position.y-socketY+.002);
    `,
      )
    shader.fragmentShader =
      'varying vec2 localEye;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float glint=pow(max(dot(reflected,normalize(vec3(-.52,.76,.62))),0.),108.);
      glint+=.54*pow(max(dot(reflected,normalize(vec3(.73,.43,.67))),0.),99.);
      float key=1.-smoothstep(.00024,.00115,length(localEye-vec2(-.0027,.00064)));
      float fill=1.-smoothstep(.00022,.0008,length(localEye-vec2(.0028,.00064)));
      outgoingLight*=.42+.58*smoothstep(.0,.003,.004-abs(localEye.y));
      outgoingLight+=vec3(.72,.8,.96)*(glint+key*1.15+fill*.24)+.008;
      #include <opaque_fragment>
    `,
      )
  }
  brow.visible = false
  teeth.material = mat(0xede8df)
  root.scale.setScalar(id ? 1.145 : 1.15)
  root.updateMatrixWorld(true)
  const rest = {},
    bones = {}
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
      o.castShadow = o.name !== 'Hair'
      o.receiveShadow = true
    }
    if (o.isBone) {
      bones[o.name] = o
      rest[o.name] = { q: o.getWorldQuaternion(Q()), p: o.getWorldPosition(V()) }
    }
  })
  body.material = skin(body.geometry, base, normal, id, height, maps)
  const u = body.material.userData.uniforms
  const facialHair = groom(body, bones.head, height, id)
  const gear = new T.Group()
  scene.add(gear)
  const kit = equipment(gear, id, maps),
    eyeCenter = V()
  const orient = (n, q) => {
    const bone = bones[n]
    bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert()).multiply(q).multiply(rest[n].q)
  }
  const at = (n) => bones[n].getWorldPosition(V())
  const bind = (n, target, dir, twist) => {
    const axis = diff(rest[target].p, rest[n].p).normalize()
    const goal = dir.clone().normalize()
    const q = Q().setFromUnitVectors(axis, goal)
    if (twist) {
      const r = twist.rest.clone().applyQuaternion(q).projectOnPlane(goal).normalize()
      const t = twist.now.clone().projectOnPlane(goal).normalize()
      const angle = Math.atan2(V().crossVectors(r, t).dot(goal), clamp(r.dot(t), -1, 1))
      q.premultiply(Q().setFromAxisAngle(goal, angle * twist.weight))
    }
    orient(n, q)
  }
  const hands = []
  for (const k of ['l', 'r']) {
    const glove = kit['glove' + k]
    scene.add(glove)
    glove.traverse((o) => hands.push(o))
  }
  function update(f, time, fp, showBlood, camera, collapse) {
    for (const obj of hands) obj.layers.set(fp ? 1 : 0)
    gear.visible = !fp
    body.layers.set(fp ? 1 : 0)
    const p = fp ? armRig(camera, f, collapse) : f.pose
    const back = diff(p.chest, p.hip),
      direction = diff(p.look, p.head).normalize()
    const torso = frame(p.across, back)
    const belt = frame(p.belt, back.clone().lerp(up, 0.16))
    root.position.copy(p.hip).sub(rest.pelvis.p)
    orient('pelvis', belt)
    orient('spine_01', belt.clone().slerp(torso, 0.33))
    orient('spine_02', belt.clone().slerp(torso, 0.68))
    orient('spine_03', torso)
    const headQ = Q().setFromUnitVectors(Z, direction)
    const horizontal = V().crossVectors(back, direction).normalize()
    if (horizontal.lengthSq() > 0.6)
      headQ.copy(frame(horizontal, V().crossVectors(direction, horizontal)))
    // Chin in guard, with less neck tension as fatigue sets in.
    const tuck = clamp((p.handl.y + p.handr.y) * 0.5 - p.head.y + 0.38) * clamp(back.y * 3)
    headQ.multiply(Q().setFromAxisAngle(V(1, 0, 0), tuck * 0.36))
    orient('neck_01', torso.clone().slerp(headQ, 0.75))
    orient('head', headQ)
    eyeCenter.set(0, 0.045, 0.106).applyQuaternion(headQ).add(at('head'))
    kit.waist.position.copy(p.hip)
    kit.waist.quaternion.copy(belt)
    kit.waist.scale.set(1.07, 1.02, 1.23)
    for (const k of ['l', 'r']) {
      const s = k === 'l' ? 1 : -1
      const arm = 'upperarm_' + k,
        lower = 'lowerarm_' + k,
        hand = 'hand_' + k
      const sh = at(arm),
        gl = camera && !fp ? handTarget(camera, f, k, false) : p['hand' + k]
      const elbow = joint(
        sh,
        gl,
        p['elbow' + k],
        rest[arm].p.distanceTo(rest[lower].p),
        rest[lower].p.distanceTo(rest[hand].p) + 0.113,
      )
      const armDir = diff(elbow, sh),
        fore = diff(gl, elbow)
      bind(arm, lower, armDir, { rest: diff(rest[hand].p, rest[lower].p), now: fore, weight: 0.82 })
      bind(lower, hand, fore, { rest: diff(rest[lower].p, rest[arm].p), now: armDir, weight: 0.86 })
      const glove = kit['glove' + k]
      glove.quaternion.copy(frame(horizontal, fore))
      // Pronate through extension so that the hidden palm turns down at contact.
      const extend = clamp((fore.z * direction.z + fore.x * direction.x) * 2.8)
      const striking = f.attack && f.attack.kind % 2 === (s === 1 ? 0 : 1)
      const style = striking ? f.attack.kind % 4 : -1
      const roll = style === 3 ? -0.34 : style === 2 ? 0.91 : 1.51
      glove.rotateY(s * (0.86 + extend * roll))
      const compression =
        striking && f.attack.hit
          ? f.attack.compression * clamp(1 - (f.attack.age - f.attack.contactAge) / 0.078) ** 2
          : 0
      glove.scale.set(1 + 0.038 * compression, 1 - 0.093 * compression, 1 + 0.038 * compression)
      glove.position.copy(at(hand)).addScaledVector(fore.normalize(), 0.111)
      if (camera) {
        // Preserve the cuff-to-wrist joint. Only correct any remaining
        // penetration due to reach limits in the skinned rig.
        glove.position.applyMatrix4(camera.matrixWorldInverse)
        glove.position.z = Math.min(glove.position.z, fp ? -0.307 : -0.292)
        glove.position.applyMatrix4(camera.matrixWorld)
      }
      const thigh = 'thigh_' + k,
        calf = 'calf_' + k,
        foot = 'foot_' + k
      const hip = at(thigh),
        ankle = p['foot' + k]
      const knee = joint(
        hip,
        ankle,
        p['knee' + k],
        rest[thigh].p.distanceTo(rest[calf].p),
        rest[calf].p.distanceTo(rest[foot].p),
      )
      const quad = diff(knee, hip),
        shin = diff(ankle, knee)
      bind(thigh, calf, quad, { rest: Z, now: Z.clone().applyQuaternion(belt), weight: 0.95 })
      bind(calf, foot, shin, { rest: Z, now: direction, weight: 0.6 })
      kit['leg' + k](hip, frame(p.belt, quad.negate()))
      const shoe = kit['shoe' + k]
      const boot = p['boot' + k]
      shoe.position.copy(boot ? ankle : at(foot))
      const fall = Math.abs(back.clone().normalize().y) < 0.63
      shoe.quaternion.copy(
        fall
          ? frame(p.belt, shin.clone().negate())
          : Q().setFromAxisAngle(up, boot ? Math.atan2(boot.x, boot.z) : f.yaw + s * 0.19),
      )
      if (!fall) shoe.rotateX(boot ? boot.y : clamp((shoe.position.y - 0.086) * 6, 0, 0.52))
      else {
        // Roll a trailing boot onto its outside edge as the toe meets the canvas.
        const floor = up.clone().applyQuaternion(shoe.quaternion.clone().invert())
        if (floor.z < -0.12 && shoe.position.y < 0.25) {
          const roll = Math.atan2(-floor.z, Math.abs(floor.x))
          shoe.rotateY(
            (floor.x === 0 ? s : Math.sign(floor.x)) * roll * clamp((0.25 - shoe.position.y) / 0.12),
          )
          floor.copy(up).applyQuaternion(shoe.quaternion.clone().invert())
        }
        const { x, y, z } = floor
        const sole = 0.086 * y - 0.075 * z + Math.hypot(0.062 * x, 0.151 * z)
        const cuff = -0.16 * y + Math.hypot(0.071 * x, 0.076 * z)
        shoe.position.y = Math.max(shoe.position.y, sole, cuff)
      }
      kit['lace' + k](shin)
    }
    ey.visible = teeth.visible = !fp
    if (hair) get('Hair').visible = !fp
    u.fistLeft.value.copy(kit.glovel.position)
    u.fistRight.value.copy(kit.glover.position)
    u.hide.value = Number(fp)
    const [l, r] = f.eyes,
      shock = clamp(1 - f.hitAge * 4),
      tired = f.fatigue
    u.wet.value = clamp(0.39 + time * 0.006 + tired * 0.37)
    u.injury.value.set(l.swelling, r.swelling, l.bruise, r.bruise)
    u.cuts.value.set(l.cut, r.cut, l.flow, r.flow).multiplyScalar(showBlood ? 1 : 0)
    u.pulse.value.set(f.lastHit ? -0.044 : 0.044, f.hitBody ? -0.43 : -0.02, Math.min(2, f.hitAge))
    const expression = (key, n) => {
      body.morphTargetInfluences[body.morphTargetDictionary[key]] = clamp(n)
    }
    const open = clamp(
      0.039 + shock * 0.6 + tired * (0.35 + 0.3 * Math.sin(time * 9)) + (f.attack ? 0.17 : 0),
    )
    expression('jawOpen', open)
    facialHair(fp, open)
    ey.material.roughness = 0.24 - 0.085 * tired
    for (const [i, k] of ['Left', 'Right'].entries()) {
      expression(
        'eyeBlink' + k,
        Math.max(
          clamp((Math.cos(time * 1.94 + id) - 0.997) * 350),
          f.eyes[i].swelling * 0.71 + 0.055,
          shock * 0.57,
        ),
      )
      expression('eyeWide' + k, 0.115 + shock * 0.67)
      expression('browDown' + k, 0.57 - tired * 0.23 + shock * 0.36)
      expression('cheekSquint' + k, 0.31 + shock * 0.48 + tired * 0.16)
      expression('noseSneer' + k, f.attack ? 0.73 : 0.18)
      expression('mouthFrown' + k, 0.48 + tired * 0.3)
    }
  }
  return { update, root, kit, eyeCenter }
}
