import * as T from 'three'
import { v } from './arena.js'
import { enemies } from './content.js'
import { group, part, rod, jewel, loft, sculpt, bake, gold, brass, ivory } from './models.js'

const sides = [-1, 1],
  black = 0x18132b,
  steel = 0x464566,
  edge = 0x9096b3,
  red = 0xc52637,
  bone = 0xffedbc
const light = (c) => new T.Color(c).multiplyScalar(3.8)
const flame = light(0xff490a),
  frost = light(0x52efff),
  acid = light(0x88ff19),
  violet = light(0xf247ff),
  jade = light(0x3aff96)
// Joints are kept on the root so baking the armor doesn't merge moving pieces.
// Motion data survives Object3D.clone(), with geometry shared across a pack.
function joint(o, motion, x = 0, y = 0, z = 0, side = 1) {
  const j = group(o, x, y, z)
  j.userData = { motion, side, y, z }
  return j
}
function spike(o, c, a, b, r) {
  return rod(o, c, v(...a), v(...b), r, 'cone')
}
function eyes(o, c, x, y, z, w, h) {
  for (const s of sides) {
    part(o, 'rock', black, x * s, y, z, w * 1.31, h * 1.75, h, s * 0.37)
    part(o, 'gem', c, x * s, y, z + h * 0.4, w, h, h * 0.59, s * 0.37)
  }
}
function legs(o, x, y, z, c, boot, scale = 1) {
  for (const s of sides) {
    const l = joint(o, 'step', x * s, y, z, s)
    rod(l, c, v(0, 0, 0), v(0, -y * 0.7, 0.04), 0.27 * scale, 'cap')
    part(l, 'cap', boot, 0, -y * 0.69, 0, 0.36 * scale, y * 0.52, 0.34 * scale)
    part(l, 'cyl', gold, 0, -y * 0.5, 0, 0.34 * scale, 0.052 * scale, 0.35 * scale)
    part(l, 'rock', boot, 0, -y + 0.12 * scale, 0.07, 0.41 * scale, 0.33 * scale, 0.58 * scale)
  }
}

function beetle(o) {
  const b = joint(o, 'scuttle')
  part(b, 'rock', black, 0, 0.57, 0, 1.15, 0.89, 1.48)
  part(b, 'cup', brass, 0, 0.58, -0.06, 1.24, 0.21, 1.6)
  part(b, 'rock', 0x631d2b, 0, 0.76, -0.08, 1.36, 0.85, 1.66)
  part(b, 'rock', flame, 0, 0.85, -0.12, 0.19, 0.82, 1.53)
  part(b, 'rock', gold, 0, 0.78, 0.49, 0.95, 0.94, 0.66)
  part(b, 'rock', black, 0, 0.76, 0.59, 0.82, 0.76, 0.66)
  part(b, 'ring', brass, 0, 0.76, 0.867, 0.57, 0.57, 0.81)
  jewel(b, 0xff5a00, 0, 0.76, 0.91, 0.49, 0.53, 0.28)
  for (const s of sides) {
    part(b, 'rock', 0xe5421a, s * 0.32, 0.94, -0.16, 0.73, 0.63, 1.38, -s * 0.34)
    part(b, 'rock', gold, s * 0.48, 0.85, -0.21, 0.55, 0.36, 0.19, -s * 0.31)
    spike(b, gold, [s * 0.45, 0.96, -0.38], [s * 0.62, 1.43, -0.93], 0.24)
    spike(b, ivory, [s * 0.37, 0.58, 0.62], [s * 0.5, 0.37, 1.13], 0.25)
    spike(b, ivory, [s * 0.5, 0.37, 1.13], [s * 0.27, 0.42, 1.3], 0.15)
    const legs = joint(o, 'tripod', 0, 0.51, 0, s)
    for (const i of [-1, 0, 1]) {
      const k = i === 0 ? -s : s
      const knee = v(k * (1.03 - 0.13 * Math.abs(i)), 0.24, i * 0.69)
      rod(legs, black, v(k * 0.34, 0, i * 0.34), knee, 0.18)
      rod(legs, brass, knee, v(k * 1.19, -0.55, i * 0.88), 0.224, 'cone')
      part(legs, 'rock', gold, knee.x, knee.y, knee.z, 0.29)
    }
  }
}

function hound(o, alpha = false) {
  const fur = alpha ? 0xe3ffff : 0x244590,
    mane = alpha ? 0x479ddd : 0x333366,
    trim = alpha ? 0x73edff : 0x658ad0
  const b = joint(o, 'bound')
  part(b, 'rock', fur, 0, 0.69, -0.14, 0.71, 0.72, 1.59)
  part(b, 'rock', mane, 0, 0.85, 0.26, 0.96, 1.01, 1.07)
  part(b, 'rock', fur, 0, 1.07, 0.62, 0.79, 0.73, 0.78)
  part(b, 'rock', black, 0, 0.87, 0.94, 0.46, 0.26, 0.54)
  part(b, 'rock', trim, 0, 0.97, 0.92, 0.48, 0.22, 0.57)
  part(b, 'rock', black, 0, 1.02, 1.164, 0.296, 0.176, 0.18)
  eyes(b, frost, 0.18, 1.12, 0.956, 0.256, 0.117)
  jewel(b, 0x31d9ff, 0, 1.266, 0.929, 0.145, 0.25, 0.1)
  for (const s of sides) {
    spike(b, mane, [s * 0.26, 1.29, 0.61], [s * 0.47, 1.75, 0.29], 0.37)
    spike(b, trim, [s * 0.26, 1.319, 0.69], [s * 0.436, 1.67, 0.43], 0.19)
    spike(b, bone, [s * 0.178, 0.934, 1.064], [s * 0.194, 0.699, 1.144], 0.097)
    for (let i = 0; i < 3; i++) {
      spike(
        b,
        i === 1 ? fur : trim,
        [s * 0.221, 1.09 - i * 0.145, 0.65],
        [s * (0.58 - i * 0.04), 1.44 - i * 0.27, 0.08],
        0.38,
      )
    }
    if (alpha) {
      spike(b, gold, [s * 0.29, 0.84, 0.72], [s * 0.58, 1.05, 0.81], 0.223)
      spike(b, ivory, [s * 0.54, 1, 0.8], [s * 0.68, 1.55, 0.9], 0.174)
      for (let i = 0; i < 4; i++)
        spike(
          b,
          i % 2 ? frost : trim,
          [s * 0.23, 1.14 - i * 0.07, 0.26 - i * 0.24],
          [s * 0.47, 1.96 - i * 0.21, -0.23 - i * 0.22],
          0.31,
        )
    }
    for (const k of sides) {
      const paw = joint(o, 'gallop', s * 0.238, 0.69, k * 0.537, s * k)
      part(paw, 'rock', mane, 0, -0.108, 0, 0.367, 0.59, 0.42)
      rod(paw, fur, v(0, -0.16, 0.02), v(0, -0.46, -0.113), 0.23, 'cap')
      rod(paw, trim, v(0, -0.418, -0.113), v(0, -0.588, 0), 0.162)
      part(paw, 'rock', black, 0, -0.57, 0.06, 0.25, 0.22, 0.357)
    }
  }
  const tail = joint(o, 'tail', 0, 0.7, -0.66)
  rod(tail, fur, v(0, 0, 0), v(0, 0.23, -0.54), 0.29, 'cup')
  spike(tail, trim, [0, 0.219, -0.51], [0, 0.756, -0.88], 0.353)
  spike(tail, frost, [0, 0.54, -0.737], [0, 0.79, -0.879], 0.184)
  if (alpha) o.scale.setScalar(2.39)
}

function raider(o) {
  const b = joint(o, 'march'),
    skin = 0x78ae50
  legs(o, 0.224, 0.58, 0, 0x693332, steel)
  loft(
    b,
    0x792335,
    [
      [0.419, 0.39, 0.31],
      [0.71, 0.292, 0.25],
      [1.04, 0.445, 0.296],
    ],
    8,
  )
  part(b, 'cyl', black, 0, 0.674, 0, 0.74, 0.153, 0.59)
  part(b, 'box', gold, 0, 0.67, 0.314, 0.186, 0.148, 0.068)
  part(b, 'rock', red, 0, 1.32, -0.083, 1.09, 1.098, 1.027)
  spike(b, red, [0, 1.52, -0.213], [0, 1.92, -0.66], 0.66)
  part(b, 'rock', skin, 0, 1.28, 0.148, 0.902, 0.833, 0.769)
  part(b, 'rock', black, 0, 1.114, 0.466, 0.49, 0.195, 0.156)
  part(b, 'rock', skin, 0, 1.041, 0.437, 0.46, 0.128, 0.184)
  part(b, 'gem', 0x4c8c37, 0, 1.225, 0.532, 0.189, 0.206, 0.26)
  eyes(b, flame, 0.175, 1.344, 0.484, 0.255, 0.125)
  loft(
    b,
    red,
    [
      [1.433, 0.488, 0.487, 0, 0.022],
      [1.53, 0.537, 0.541],
      [1.775, 0.265, 0.3, 0, -0.147],
    ],
    10,
  )
  jewel(b, 0xffb51a, 0, 1.527, 0.545, 0.171, 0.198, 0.074)
  for (const s of sides) {
    spike(b, skin, [s * 0.34, 1.32, 0.159], [s * 0.915, 1.626, -0.05], 0.366)
    spike(b, 0xdb8c52, [s * 0.411, 1.312, 0.232], [s * 0.832, 1.545, 0.06], 0.168)
    part(b, 'ring', gold, s * 0.58, 1.204, 0.15, 0.155, 0.155, 0.33)
    spike(b, bone, [s * 0.166, 1.073, 0.526], [s * 0.192, 1.227, 0.56], 0.083)
    part(b, 'rock', steel, s * 0.391, 0.933, 0, 0.361, 0.356, 0.45)
    const arm = joint(o, s === 1 ? 'chop' : 'swing', s * 0.401, 0.931, 0, s)
    rod(arm, skin, v(0, 0, 0), v(s * 0.22, -0.199, 0.32), 0.23)
    part(arm, 'rock', 0x693332, s * 0.228, -0.191, 0.35, 0.3)
    if (s === 1) {
      rod(arm, 0x813f25, v(0.141, -0.56, 0.23), v(0.511, 0.642, 0.576), 0.089)
      part(arm, 'box', steel, 0.444, 0.452, 0.52, 0.57, 0.21, 0.129, -0.294)
      part(arm, 'rock', edge, 0.624, 0.4, 0.513, 0.319, 0.529, 0.17, -0.294)
      part(arm, 'gem', ivory, 0.737, 0.374, 0.52, 0.151, 0.653, 0.117, -0.294)
      spike(arm, gold, [0.468, 0.521, 0.538], [0.576, 0.793, 0.607], 0.124)
    } else {
      part(arm, 'cyl', gold, -0.22, -0.166, 0.49, 0.764, 0.167, 0.764, 0, Math.PI / 2)
      part(arm, 'cyl', red, -0.22, -0.166, 0.555, 0.656, 0.162, 0.656, 0, Math.PI / 2)
      part(arm, 'gem', gold, -0.22, -0.166, 0.655, 0.395, 0.49, 0.174)
      part(arm, 'gem', black, -0.22, -0.166, 0.739, 0.171, 0.237, 0.098)
    }
  }
}

function scorpion(o) {
  const b = joint(o, 'scuttle'),
    shell = 0x356042
  for (let i = 0; i < 4; i++) {
    part(
      b,
      'rock',
      i % 2 ? 0x85b72b : shell,
      0,
      0.54 - i * 0.036,
      0.34 - i * 0.29,
      1.03 - i * 0.089,
      0.687,
      0.693,
    )
    part(b, 'gem', acid, 0, 0.853 - i * 0.036, 0.342 - i * 0.29, 0.196, 0.127, 0.272)
  }
  eyes(b, acid, 0.179, 0.591, 0.612, 0.244, 0.126)
  for (const s of sides) {
    const legs = joint(o, 'tripod', 0, 0.445, 0, s)
    for (let i = -1; i < 3; i++) {
      const k = i % 2 ? -s : s
      const knee = v(k * 0.699, 0.152, 0.243 - i * 0.366)
      rod(legs, black, v(k * 0.2, 0, -i * 0.2), knee, 0.136)
      rod(legs, shell, knee, v(k * 0.905, -0.51, 0.257 - i * 0.405), 0.173, 'cone')
    }
    const claw = joint(o, 'pincer', s * 0.367, 0.486, 0.36, s)
    rod(claw, shell, v(), v(s * 0.443, 0.17, 0.328), 0.21)
    part(claw, 'rock', 0x9ccc32, s * 0.453, 0.16, 0.443, 0.471, 0.467, 0.612)
    spike(claw, black, [s * 0.548, 0.183, 0.54], [s * 0.546, 0.279, 1.04], 0.33)
    spike(claw, acid, [s * 0.339, 0.159, 0.569], [s * 0.405, 0.247, 0.918], 0.191)
  }
  const tail = joint(o, 'sting', 0, 0.449, -0.66)
  const path = [
    [0, 0],
    [0.27, -0.303],
    [0.708, -0.367],
    [1.146, -0.201],
    [1.369, 0.184],
    [1.337, 0.643],
  ]
  for (let i = 1; i < path.length; i++) {
    rod(tail, shell, v(0, ...path[i - 1]), v(0, ...path[i]), 0.277, 'cup')
    part(tail, 'rock', i % 2 ? 0x83b72c : 0x579233, 0, ...path[i], 0.337)
  }
  part(tail, 'rock', black, 0, 1.356, 0.73, 0.473, 0.482, 0.6)
  jewel(tail, 0xacff12, 0, 1.35, 0.922, 0.334, 0.32, 0.29)
  spike(tail, acid, [0, 1.297, 0.873], [0, 0.83, 1.155], 0.211)
}

function caster(o, healer) {
  const b = joint(o, 'levitate')
  const robe = healer ? 0x146e64 : 0x512574,
    hem = healer ? 0x36c590 : 0xb359ec,
    magic = healer ? jade : violet
  const glow = enemies[healer ? 'mender' : 'sapper'].color
  loft(
    b,
    robe,
    [
      [0.237, 0.453, 0.27, 0, -0.29],
      [0.639, 0.309, 0.222, 0, -0.099],
      [1.07, 0.216, 0.183],
      [1.27, 0.396, 0.23],
    ],
    15,
    0.133,
  )
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898
    spike(
      b,
      i % 2 ? robe : hem,
      [0.191 * Math.sin(a), 0.717, 0.133 * Math.cos(a) - 0.149],
      [0.637 * Math.sin(a), 0.12 + (i % 3) * 0.072, 0.39 * Math.cos(a) - 0.391],
      0.251,
    )
  }
  part(b, 'cup', gold, 0, 1.037, 0, 0.53, 0.117, 0.443)
  part(b, 'cup', hem, 0, 1.281, 0, 0.987, 0.34, 0.645)
  part(b, 'cup', gold, 0, 1.379, 0, 1.04, 0.081, 0.695)
  part(b, 'rock', black, 0, 1.623, 0, 0.661, 0.667, 0.591)
  if (healer) {
    part(b, 'rock', bone, 0, 1.61, 0.169, 0.662, 0.599, 0.371)
    spike(b, ivory, [0, 1.621, 0.249], [0, 1.241, 0.4], 0.274)
    part(b, 'ring', gold, 0, 1.704, -0.269, 1.147, 1.147, 0.713)
    part(b, 'ring', jade, 0, 1.704, -0.274, 1.019, 1.019, 0.378)
    for (const s of sides) {
      rod(b, gold, v(s * 0.197, 1.716, 0.091), v(s * 0.512, 1.994, 0.099), 0.106)
      spike(b, ivory, [s * 0.503, 1.959, 0.089], [s * 0.59, 2.39, 0.05], 0.105)
      spike(b, ivory, [s * 0.416, 1.913, 0.088], [s * 0.326, 2.331, 0.152], 0.115)
      spike(b, ivory, [s * 0.493, 1.969, 0.114], [s * 0.79, 2.186, 0.097], 0.097)
      for (let i = 0; i < 3; i++)
        spike(
          b,
          i % 2 ? jade : hem,
          [s * 0.28, 1.264, -0.069],
          [s * (0.59 + i * 0.153), 1.803 - i * 0.273, -0.499],
          0.234,
        )
    }
  } else {
    loft(
      b,
      robe,
      [
        [1.41, 0.445, 0.353, 0, -0.063],
        [1.837, 0.366, 0.363, 0, -0.052],
        [2.094, 0.169, 0.231, 0, -0.156],
        [2.257, 0.017, 0.017, 0, -0.461],
      ],
      10,
    )
    part(b, 'rock', black, 0, 1.628, 0.158, 0.621, 0.548, 0.414)
    for (const s of sides) {
      spike(b, black, [s * 0.239, 1.826, 0], [s * 0.623, 2.199, -0.353], 0.204)
      spike(b, gold, [s * 0.256, 1.844, 0.223], [s * 0.321, 1.293, 0.225], 0.126)
      spike(b, hem, [s * 0.137, 1.161, 0], [s * 0.681, 1.683, -0.255], 0.35)
    }
  }
  eyes(b, magic, 0.128, 1.65, 0.329, 0.19, 0.101)
  jewel(b, glow, 0, 1.205, 0.348, 0.264, 0.428, 0.143)
  for (const s of sides) {
    const arm = joint(o, 'cast', s * 0.354, 1.277, 0, s)
    rod(arm, robe, v(), v(s * 0.237, -0.301, 0.22), 0.304, 'cup')
    rod(arm, gold, v(s * 0.197, -0.25, 0.185), v(s * 0.255, -0.313, 0.239), 0.306)
    part(arm, 'rock', black, s * 0.278, -0.242, 0.34, 0.225)
    part(arm, 'gem', magic, s * 0.318, -0.06, 0.493, 0.237, 0.359, 0.246)
    part(arm, 'ring', gold, s * 0.318, -0.06, 0.493, 0.37, 0.38, 0.641, 0, 0.97)
  }
}

function cannon(o) {
  for (const s of sides) {
    part(o, 'box', black, s * 0.48, 0.313, 0, 0.425, 0.566, 1.329)
    for (let i = -2; i <= 2; i++) {
      part(o, 'box', steel, s * 0.483, 0.312, i * 0.275, 0.452, 0.585, 0.203)
      part(o, 'cyl', brass, s * 0.677, 0.322, i * 0.26, 0.207, 0.17, 0.207, Math.PI / 2)
    }
  }
  part(o, 'cyl', brass, 0, 0.613, 0, 1.211, 0.266)
  const b = joint(o, 'recoil')
  part(b, 'rock', red, 0, 0.9, -0.103, 1.48, 1.087, 1.365)
  for (const s of sides) {
    part(b, 'cyl', gold, s * 0.59, 0.956, 0.015, 0.631, 0.204, 0.631, Math.PI / 2)
    part(b, 'cyl', steel, s * 0.681, 0.956, 0.015, 0.528, 0.148, 0.528, Math.PI / 2)
    rod(b, black, v(s * 0.457, 1, -0.396), v(s * 0.534, 1.61, -0.626), 0.232)
    rod(b, brass, v(s * 0.522, 1.524, -0.6), v(s * 0.554, 1.652, -0.646), 0.304)
    part(b, 'gem', flame, s * 0.551, 1.635, -0.641, 0.199, 0.236, 0.196)
  }
  for (const [z, w, d, c] of [
    [0.423, 0.873, 0.465, brass],
    [0.696, 0.692, 0.51, steel],
    [0.65, 0.733, 0.09, flame],
    [0.93, 0.908, 0.203, gold],
    [1, 0.798, 0.125, black],
    [1.056, 0.647, 0.058, flame],
    [1.084, 0.494, 0.035, black],
  ]) {
    part(b, 'cyl', c, 0, 0.925, z, w, d, w, 0, Math.PI / 2)
  }
  jewel(b, 0xff360b, 0, 0.926, 1.112, 0.375, 0.369, 0.15)
  part(b, 'rock', black, 0, 1.405, 0.09, 0.61, 0.405, 0.441)
  part(b, 'gem', flame, 0, 1.421, 0.295, 0.39, 0.108, 0.08)
}

// Two-sided, scalloped membranes with raised spines, hinged at the shoulder.
function wings(o, y, z, large = false) {
  for (const s of sides) {
    const w = joint(o, 'wing', s * 0.247, y, z, s)
    const wrist = [s * 0.653, 0.578, 0.015]
    const tips = [
      [s * 0.037, -0.135, -0.149],
      [s * 0.469, -0.309, -0.591],
      [s * 0.983, -0.231, -0.662],
      [s * 1.489, 0.032, -0.362],
      [s * 1.812, 0.438, -0.163],
    ]
    const vein = large ? 0x631630 : 0x452058,
      membrane = large ? 0xff4621 : 0xdb3187
    for (let i = 1; i < tips.length; i++) {
      const a = tips[i - 1],
        b = tips[i]
      const fold = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 + 0.162, (a[2] + b[2]) * 0.5 + 0.068]
      const patch = [...wrist, ...a, ...fold, ...b]
      sculpt(
        w,
        [...patch, ...patch],
        [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6],
        i % 2 ? membrane : large ? 0xbd2327 : 0x952693,
      )
      spike(w, vein, wrist, b, 0.085)
    }
    rod(w, vein, v(), v(...wrist), 0.124)
    spike(w, vein, wrist, tips[4], 0.148)
    spike(w, ivory, wrist, [s * 0.67, 0.78, 0.011], 0.096)
    if (large) w.scale.set(1.198, 1.83, 1)
  }
}
function wyrmHead(o, x, y, z, c, glow) {
  part(o, 'rock', c, x, y, z, 0.683, 0.615, 0.737)
  part(o, 'rock', black, x, y - 0.159, z + 0.252, 0.439, 0.329, 0.643)
  part(o, 'rock', c, x, y - 0.071, z + 0.288, 0.485, 0.262, 0.636)
  part(o, 'rock', ivory, x, y - 0.24, z + 0.322, 0.423, 0.149, 0.484)

  for (const s of sides) {
    spike(
      o,
      ivory,
      [x + s * 0.185, y + 0.183, z - 0.036],
      [x + s * 0.394, y + 0.46, z - 0.389],
      0.207,
    )
    spike(o, c, [x + s * 0.164, y, z], [x + s * 0.529, y + 0.085, z - 0.227], 0.283)
    spike(
      o,
      bone,
      [x + s * 0.159, y - 0.112, z + 0.498],
      [x + s * 0.176, y - 0.29, z + 0.49],
      0.089,
    )
    part(o, 'gem', glow, x + s * 0.154, y + 0.071, z + 0.294, 0.18, 0.098, 0.133, s * 0.356)
    part(o, 'rock', black, x + s * 0.098, y - 0.064, z + 0.559, 0.051, 0.046, 0.097)
  }
}
function drake(o) {
  const b = joint(o, 'soar')
  part(b, 'rock', 0x472270, 0, 1.842, 0, 0.721, 0.76, 1.242)
  part(b, 'rock', 0xef5b94, 0, 1.728, 0.101, 0.537, 0.537, 1.154)
  wyrmHead(b, 0, 1.987, 0.516, 0x623191, flame)
  jewel(b, 0xff4aae, 0, 2.176, 0.734, 0.114, 0.152, 0.126)
  wings(o, 1.94, -0.071)
  for (const s of sides) {
    rod(b, 0x482267, v(s * 0.21, 1.792, -0.199), v(s * 0.331, 1.392, -0.33), 0.17, 'cap')
    spike(b, bone, [s * 0.331, 1.392, -0.344], [s * 0.367, 1.285, -0.114], 0.124)
  }
  const t = joint(o, 'tail', 0, 1.82, -0.406)
  rod(t, 0x642d89, v(), v(0, -0.317, -0.683), 0.321, 'cap')
  spike(t, 0x642d89, [0, -0.296, -0.629], [0, 0.041, -1.421], 0.232)
  part(t, 'gem', violet, 0, -0.013, -1.303, 0.25, 0.425, 0.271, 0, -1.105)
}

// Three suits of heavy armor share a walk cycle and different weapon rigs.
function giant(o, style = 'iron') {
  const storm = style === 'storm',
    king = style === 'king'
  const b = joint(o, 'march'),
    c = storm ? 0x435fa2 : king ? 0x50172d : 0x732737,
    armor = storm ? 0x88acdc : king ? 0x31203f : steel,
    glow = storm ? frost : flame
  legs(o, 0.375, 0.842, 0, c, armor, 1.56)
  loft(
    b,
    c,
    [
      [0.694, 0.58, 0.448],
      [0.965, 0.443, 0.383],
      [1.48, 0.81, 0.511],
      [1.737, 0.642, 0.383],
    ],
    8,
  )
  part(b, 'cyl', black, 0, 0.934, 0, 1.187, 0.218, 0.968)
  part(b, 'gem', gold, 0, 0.934, 0.497, 0.414, 0.392, 0.126)
  part(b, 'rock', armor, 0, 1.487, 0.084, 1.595, 0.779, 1.13)
  part(b, 'rock', gold, 0, 1.41, 0.526, 0.791, 0.74, 0.238)
  part(b, 'rock', black, 0, 1.41, 0.583, 0.635, 0.631, 0.207)
  jewel(b, storm ? 0x67ecff : 0xff4809, 0, 1.41, 0.678, 0.487, 0.501, 0.272)
  part(b, 'rock', black, 0, 1.995, 0.195, 0.796, 0.797, 0.774)
  part(b, 'cap', armor, 0, 2.179, 0.195, 0.913, 0.371, 0.804)
  part(b, 'gem', glow, 0, 1.995, 0.56, 0.626, 0.151, 0.113)
  part(b, 'gem', gold, 0, 2.026, 0.604, 0.136, 0.647, 0.137)
  for (const s of sides) {
    part(b, 'rock', armor, s * 0.182, 1.821, 0.49, 0.273, 0.336, 0.24, -s * 0.23)
    spike(b, ivory, [s * 0.325, 2.134, 0.095], [s * 0.69, 2.547, -0.16], 0.238)
    part(b, 'rock', gold, s * 0.806, 1.623, 0.034, 0.984, 0.681, 0.994)
    part(b, 'rock', armor, s * 0.806, 1.751, 0.034, 0.971, 0.723, 1.02)
    for (let i = 0; i < 3; i++)
      spike(
        b,
        storm ? frost : king ? gold : ivory,
        [s * (0.712 + i * 0.164), 1.946 - i * 0.036, 0.077],
        [s * (0.798 + i * 0.334), 2.45 - i * 0.228, 0.09],
        0.203,
      )
    const fist = joint(o, storm ? 'floatFist' : 'swing', s * 0.929, 1.57, 0.046, s)
    if (!storm) rod(fist, c, v(), v(s * 0.158, -0.556, 0.072), 0.411)
    part(fist, 'rock', armor, s * 0.149, -0.652, 0.239, 0.807, 0.811, 0.936)
    part(fist, 'cyl', gold, s * 0.149, -0.491, 0.237, 0.742, 0.104, 0.842)
    for (let j = -1; j <= 1; j++)
      part(
        fist,
        'rock',
        j === 0 ? glow : edge,
        s * 0.149 + j * 0.172,
        -0.692,
        0.591,
        0.178,
        0.377,
        0.237,
      )
    if (king && s === 1) {
      rod(fist, brass, v(0.107, -1.117, 0.72), v(0.107, -0.235, 0.742), 0.172)
      part(fist, 'gem', gold, 0.107, -0.368, 0.741, 0.937, 0.239, 0.212)
      part(fist, 'gem', red, 0.107, 0.536, 0.849, 0.473, 2.013, 0.223, 0, 0.125)
      part(fist, 'gem', flame, 0.107, 0.536, 0.927, 0.238, 1.977, 0.109, 0, 0.125)
    }
  }
  if (storm) {
    part(b, 'ring', gold, 0, 2.066, -0.381, 1.823, 1.823, 0.821)
    for (let i = -2; i <= 2; i++)
      part(b, 'gem', frost, i * 0.332, 2.938 - i * i * 0.064, -0.382, 0.132, 0.524, 0.222, -i * 0.4)
  }
  if (king) {
    wings(o, 1.973, -0.227, true)
    part(b, 'cup', gold, 0, 2.309, 0.223, 1.052, 0.267, 1.013)
    for (let i = -2; i <= 2; i++) {
      spike(
        b,
        gold,
        [i * 0.19, 2.342, 0.592],
        [i * 0.399, 3.19 - Math.abs(i) * 0.145, 0.479],
        0.229,
      )
      part(b, 'gem', flame, i * 0.193, 2.347, 0.699, 0.141, 0.263, 0.146)
    }
  }
  if (storm || king) o.scale.setScalar(storm ? 1.79 : 1.61)
}

function ram(o) {
  const b = joint(o, 'bound')
  part(b, 'rock', 0x691d27, 0, 0.814, -0.124, 1.428, 1.241, 1.984)
  for (let i = 0; i < 4; i++) {
    part(
      b,
      'rock',
      i % 2 ? steel : brass,
      0,
      0.979,
      0.126 - i * 0.289,
      1.57 - i * 0.042,
      1.191,
      0.719,
    )
    spike(b, gold, [0, 1.364, 0.14 - i * 0.289], [0, 1.893, -0.088 - i * 0.289], 0.23)
  }
  part(b, 'rock', black, 0, 1.009, 0.599, 1.31, 1.322, 1.208)
  part(b, 'rock', brass, 0, 0.816, 1.035, 0.857, 0.893, 0.68)
  part(b, 'rock', steel, 0, 0.69, 1.193, 0.685, 0.457, 0.471)
  part(b, 'gem', gold, 0, 1.298, 1.054, 0.436, 0.861, 0.31)
  jewel(b, 0xff5621, 0, 1.319, 1.199, 0.233, 0.487, 0.151)
  for (const s of sides) {
    part(b, 'gem', flame, s * 0.305, 1.074, 1.138, 0.34, 0.15, 0.179, s * 0.402)
    part(b, 'rock', black, s * 0.148, 0.754, 1.392, 0.135, 0.113, 0.097)
    let last = v(s * 0.353, 1.232, 0.65)
    for (let i = 0; i <= 12; i++) {
      const a = i * 0.479 - 0.464,
        r = 0.667 - i * 0.036
      const p = v(s * (0.86 + r * Math.sin(a)), 1.097 + r * Math.cos(a), 0.632 + i * 0.032)
      rod(b, i % 3 === 0 ? brass : gold, last, p, 0.454 - i * 0.032, 'cap')
      last = p
    }
    for (const k of sides) {
      const hoof = joint(o, 'step', s * 0.407, 0.654, k * 0.472, k * s)
      part(hoof, 'cap', black, 0, -0.22, 0, 0.547, 0.752, 0.563)
      part(hoof, 'cyl', gold, 0, -0.236, 0, 0.528, 0.138, 0.536)
      part(hoof, 'cap', steel, 0, -0.511, 0.056, 0.563, 0.29, 0.652)
    }
  }
  o.scale.setScalar(1.83)
}

function hydra(o) {
  part(o, 'rock', steel, 0, 0.513, 0, 1.911, 1.017, 1.473)
  part(o, 'cyl', brass, 0, 0.299, 0, 1.981, 0.173, 1.442)
  part(o, 'rock', black, 0, 0.751, 0.216, 1.383, 1.098, 1.27)
  part(o, 'ring', gold, 0, 0.823, 0.784, 0.79, 0.79, 0.903)
  jewel(o, 0xff4908, 0, 0.82, 0.838, 0.626, 0.633, 0.334)
  for (let i = -1; i <= 1; i++) {
    const neck = joint(o, 'serpent', i * 0.422, 0.671, -0.21, i)
    let last = v()
    for (let j = 1; j <= 6; j++) {
      const a = j / 6
      const next = v(
        i * (0.845 * Math.sin(a * 1.865)),
        a * (1.592 - Math.abs(i) * 0.454),
        a * a * 1.144 - 0.635 * a,
      )
      rod(neck, j % 2 ? brass : steel, last, next, 0.476, 'cup')
      part(neck, 'rock', j % 2 ? gold : edge, next.x, next.y, next.z, 0.454)
      last = next
    }
    wyrmHead(neck, last.x, last.y + 0.06, last.z + 0.061, 0x2f8882, flame)
  }
  for (const s of sides) {
    const skid = joint(o, 'tripod', s * 0.716, 0.435, 0, s)
    for (let i = -1; i <= 1; i++) {
      rod(skid, brass, v(), v(s * 0.362, 0.235, i * 0.581), 0.252)
      spike(skid, steel, [s * 0.341, 0.262, i * 0.534], [s * 0.53, -0.497, i * 0.781], 0.352)
    }
  }
  o.scale.setScalar(1.84)
}

const builders = {
  drone: beetle,
  runner: hound,
  raider,
  climber: scorpion,
  sapper: (o) => caster(o, false),
  gunner: cannon,
  drake,
  brute: giant,
  mender: (o) => caster(o, true),
}
const bosses = [
  ram,
  hydra,
  (o) => giant(o, 'storm'),
  (o) => hound(o, true),
  (o) => giant(o, 'king'),
]
export function enemyModel(type, map = 0) {
  const root = group()
  const build = type === 'boss' ? bosses[map] : builders[type]
  build(root)
  for (const g of [root, ...root.children.filter((c) => c.isGroup)]) {
    const m = bake(g)
    if (m) m.receiveShadow = true
  }
  return root
}
export function poseCreature(o, e) {
  const t = e.age,
    hit = Math.sin((Math.max(0, e.strike) * Math.PI) / 0.42)
  const phase = e.stride * (e.type === 'runner' ? 3.65 : e.armor ? 2.72 : 4.45)
  const gait = Math.sin(phase),
    lift = Math.cos(phase)
  for (const j of o.children) {
    const { motion, side: s, y, z } = j.userData
    switch (motion) {
      case 'step':
        j.rotation.x = s * gait * 0.521
        j.position.y = y + 0.089 * Math.max(0, lift * s)
        break
      case 'march':
        j.position.y = y + 0.062 * Math.abs(gait)
        j.rotation.y = 0.104 * gait
        j.rotation.x = hit * 0.119
        break
      case 'swing':
        j.rotation.x = -s * gait * 0.35 - hit * 0.882
        break
      case 'floatFist':
        j.position.y = y + 0.156 * Math.sin(t * 3 + s)
        j.position.z = z + hit * 0.496
        break
      case 'chop':
        j.rotation.x = -gait * 0.24 + hit * 1.211
        break
      case 'bound':
        j.position.y = y + 0.08 * Math.abs(gait)
        j.rotation.x = lift * 0.085 + hit * 0.231
        break
      case 'gallop':
        j.rotation.x = s * gait * 0.799
        j.position.y = y + 0.112 * Math.max(0, lift * s)
        break
      case 'tail':
        j.rotation.y = 0.346 * Math.sin(t * 4.5)
        j.rotation.x = gait * 0.224
        break
      case 'tripod':
        j.rotation.y = s * gait * 0.236
        j.position.y = y + 0.158 * Math.max(0, s * lift)
        break
      case 'scuttle':
        j.position.y = y + 0.058 * Math.abs(gait)
        j.rotation.z = 0.047 * gait
        j.position.z = z + hit * 0.22
        break
      case 'sting':
        j.rotation.x = Math.sin(t * 4) * 0.123 + hit * 0.55
        break
      case 'pincer':
        j.rotation.y = -s * (0.181 * gait + hit * 0.367)
        break
      case 'serpent':
        j.rotation.z = 0.086 * Math.sin(t * 3 + s * 2)
        j.rotation.x = 0.098 * Math.cos(t * 4 + s * 3) + hit * 0.338
        break
      case 'recoil':
        j.position.z = z - hit * 0.31
        j.rotation.x = -hit * 0.092
        break
      case 'levitate':
        j.position.y = y + 0.105 * Math.sin(t * 3)
        j.rotation.y = 0.122 * Math.sin(t * 2)
        break
      case 'cast':
        j.position.y = y + 0.105 * Math.sin(t * 3)
        j.rotation.z = s * (0.109 * Math.cos(t * 4) + hit * 0.67)
        break
      case 'soar':
        j.position.y = y + 0.113 * Math.cos(t * 8.5)
        j.rotation.x = hit * 0.328
        break
      case 'wing':
        j.rotation.z = s * (e.armor ? 0.169 + 0.126 * Math.sin(t * 3) : 0.581 * Math.sin(t * 8.5))
        break
    }
  }
}
