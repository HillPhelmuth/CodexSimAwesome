import { PI, half } from './shapes.js'
import { species, weapons } from './game.js'

const pitch = 0x15121c,
  coal = 0x2b2835,
  steel = 0x655d67,
  gold = 0xd49954,
  bone = 0xffd999
const red = 0x932426,
  gut = 0x5b111d

// Local positive Z faces the target. All creatures use a two-unit skeleton.
export function monster(b, e, time) {
  const k = e.kind,
    ratio = e.hp / e.max,
    t = time * 7 + e.id,
    h = e.height
  const tint = species[k][4],
    ash = e.flash > 0 ? '#ffe7be' : k === 'b' ? 0x818b39 : k === 'w' ? 0x365077 : red
  const heavy = k === 'c' || k === 'i',
    wing = k === 'w',
    beast = k === 'g',
    thin = k === 's'
  const pan = heavy ? 0x494052 : thin ? 0x672043 : ash
  const glow = e.aim ? '#fff7aa' : tint
  const top = beast ? 1.23 : 1.64
  b.local(
    e.x,
    e.y,
    e.z,
    e.yaw,
    () => {
      const body = beast ? 0.85 : 1.13
      const width = heavy ? 1.44 : thin ? 0.56 : beast ? 1.13 : k === 'b' ? 1.2 : 0.88
      if (wing) {
        for (const s of [-1, 1]) {
          b.local(
            s * 0.27,
            1.2,
            0,
            0,
            () => {
              b.rock(s * 0.76, 0.13, -0.13, 1.66, 0.85, 0.21, ash, 0, 0, s * 0.3)
              for (let j = 0; j < 4; j++) {
                b.cone(
                  s * (0.46 + j * 0.31),
                  -0.23 + j * 0.1,
                  -0.24,
                  0.32,
                  1.05,
                  0.13,
                  j % 2 ? tint : coal,
                  -0.35,
                  0,
                  PI + s * 0.53,
                )
              }
              b.box(0.86 * s, 0.44, 0, 1.5, 0.095, 0.13, gold, 0, 0, s * 0.32)
              b.cone(1.68 * s, 0.76, 0, 0.22, 0.88, 0.2, bone, 0, 0, -s * 1.21)
            },
            1,
            0,
            s * Math.sin(t * 1.3) * 0.36,
          )
        }
        b.cone(0, 0.55, 0, 0.48, 1, 0.5, ash, 0, 0, PI)
      } else {
        for (const s of [-1, 1]) {
          const stride = Math.sin(t * 1.35) * s * (thin ? 0.03 : 0.23)
          for (const z of beast ? [-0.56, 0.43] : [0]) {
            b.local(
              s * width * 0.28,
              0.82,
              z,
              0,
              () => {
                b.rock(0, -0.22, 0.04, 0.43, 0.58, 0.48, ash, 0.31)
                b.box(0, -0.57, -0.04, 0.24, 0.52, 0.28, pan, -0.34)
                b.rock(0, -0.76, 0.08, 0.4, 0.25, 0.56, pitch)
                b.cone(0, -0.72, 0.31, 0.15, 0.31, 0.18, bone, half)
              },
              1,
              stride + (z < 0 ? 0.34 : 0),
            )
          }
        }
      }
      b.rock(0, body, 0, width, 0.99, beast ? 1.69 : 0.72, ratio < 0.35 ? gut : pan)
      b.rock(0, body - 0.36, 0, width * 0.65, 0.56, 0.58, gut)
      for (let j = 0; j < 3; j++)
        b.box(0, body - 0.34 + j * 0.129, 0.26, width * 0.58, 0.082, 0.14, ratio < 0.4 ? red : steel)
      if (k === 'b') {
        b.ball(0, 1.18, -0.26, 1.41, 1.25, 1.24, 0x737e31)
        for (let j = -1; j <= 1; j++) b.ball(j * 0.36, 1.62, -0.29, 0.48, 0.51, 0.48, tint)
      }
      if (heavy || thin) {
        b.ring(0, 1.73, -0.31, k === 'c' ? 1.43 : 0.92, tint, 0, 0, time)
        if (k === 'c')
          for (let j = 0; j < 11; j++) {
            const a = (j * PI) / 10
            b.cone(
              Math.cos(a) * 0.88,
              1.72 + Math.sin(a) * 0.88,
              -0.32,
              0.09,
              0.45,
              0.08,
              gold,
              0,
              0,
              a - half,
            )
          }
      }
      for (const s of [-1, 1]) {
        if (ratio < 0.32 && s === -1 && !heavy) continue
        const ax = s * width * 0.52
        if (!beast) {
          b.local(
            ax,
            1.38,
            0,
            0,
            () => {
              b.rock(s * 0.09, -0.27, 0, 0.33, 0.62, 0.39, ash)
              b.rock(s * 0.12, -0.56, 0.14, 0.44, 0.52, 0.45, pan, -0.64)
              if (thin || k === 'a' || heavy) {
                b.tube(s * 0.13, -0.48, 0.4, 0.3, 0.72, 0.3, coal, half)
                b.tube(s * 0.13, -0.48, 0.77, 0.21, 0.043, 0.21, glow, half)
              } else
                for (const i of [-1, 1]) b.cone(s * 0.13 + i * 0.09, -0.78, 0.36, 0.1, 0.47, 0.12, bone, 2.46)
            },
            1,
            e.aim ? -0.86 : Math.sin(t) * 0.13 * s,
          )
        }
        if (ratio > 0.65 || (s === 1 && ratio > 0.31)) {
          b.rock(ax, body + 0.24, 0.01, heavy ? 0.88 : 0.52, 0.47, 0.68, heavy ? steel : pan)
          b.cone(ax + s * 0.14, body + 0.53, 0.08, 0.18, heavy ? 0.73 : 0.44, 0.21, bone, 0, 0, -s * 0.42)
          b.box(
            width * s * 0.23,
            body + 0.13,
            0.32,
            width * 0.45,
            0.22,
            0.19,
            heavy ? coal : ash,
            0,
            0,
            s * 0.13,
          )
        } else {
          b.rock(ax, body + 0.1, 0, 0.31, 0.41, 0.46, gut)
          b.rock(ax, body + 0.1, 0.2, 0.14, 0.13, 0.18, tint)
        }
      }
      b.ring(0, body + 0.06, 0.41, 0.46, gold)
      b.rock(0, body + 0.06, 0.4, ratio < 0.66 ? 0.43 : 0.22, 0.34, 0.16, glow, 0, time * 3)
      b.local(
        0,
        top + Math.sin(t) * 0.018,
        beast ? 0.57 : 0.14,
        0,
        () => {
          b.rock(0, 0.01, 0, 0.68, 0.66, 0.61, ash)
          b.rock(0, 0, 0.15, 0.58, 0.55, 0.43, bone)
          b.rock(0, -0.19, 0.24, 0.41, 0.21, 0.21, pitch)
          for (const s of [-1, 1]) {
            b.cone(s * 0.34, 0.22, 0, 0.205, 0.47, 0.19, heavy ? gold : coal, 0, 0, -s * 0.97)
            b.cone(s * 0.5, 0.5, -0.06, 0.123, beast ? 0.38 : 0.55, 0.14, bone, -0.24, 0, s * 0.18)
            b.box(0.13 * s, 0.018, 0.325, 0.256, 0.145, 0.081, pitch, 0, s * 0.16, s * 0.27)
            b.box(0.124 * s, 0.01, 0.37, 0.157, 0.064, 0.043, glow, 0, s * 0.13, s * 0.27)
            b.cone(0.129 * s, -0.209, 0.33, 0.087, 0.223, 0.085, bone, 0, 0, PI)
          }
          if (thin) b.ring(0, 0.021, 0.406, 0.32, glow)
          if (e.aim) b.rock(0, 0.037, 0.47, 0.35, 0.35, 0.35, glow)
        },
        beast ? 1.39 : 1,
      )
    },
    h / 2,
  )
}

// Separate camera space keeps the gauntlet and muzzle clear of world geometry.
export function viewModel(b, p, time) {
  const w = p.weapon,
    accent = weapons[w].color
  const kick = p.flash / 0.105,
    drop = Math.sin((p.swap / 0.13) * half)
  const bob = Math.sin(p.bob) * 0.012,
    rolling = Math.sin(time * 2.2) * 0.004
  b.local(
    w === 1 ? 0.094 : 0.151,
    -0.241 + rolling + Math.abs(bob) - drop * 0.3,
    -0.36 + kick * 0.057,
    0.138,
    () => {
      const stock = w === 1 ? 0.27 : 0.21
      b.box(0, -0.09, 0.07, stock, 0.216, 0.49, coal)
      for (let j = 0; j < 5; j++)
        b.box(0, -0.054, 0.11 - j * 0.064, stock + 0.024, 0.17, 0.042, j % 2 ? steel : pitch)
      b.box(0, 0.017, 0.024, stock + 0.03, 0.07, 0.27, steel)
      b.box(0, 0.049, 0.024, stock, 0.018, 0.27, coal)
      for (const s of [-1, 1]) {
        b.box(s * stock * 0.48, 0.061, 0, 0.014, 0.018, 0.34, gold)
        b.box(s * 0.041, 0.062, 0.01, 0.01, 0.009, 0.15, accent, 0, s * 0.25)
      }
      b.box(0, 0.066, 0.01, 0.016, 0.02, 0.22, gold)
      b.box(0, 0.064, -0.017, 0.097, 0.019, 0.012, gold)
      for (const s of [-1, 1]) {
        b.rock(s * 0.173, -0.155, 0.04, 0.21, 0.2, 0.48, 0x532b25, -0.25, 0, s * 0.32)
        for (let j = 0; j < 3; j++)
          b.rock(s * 0.16, -0.127 + j * 0.018, -0.032 - j * 0.04, 0.135, 0.14, 0.092, steel)
      }
      if (w === 1) {
        for (const s of [-1, 1]) {
          b.tube(0.092 * s, 0.026, -0.34, 0.177, 0.65, 0.177, steel, half)
          b.tube(0.092 * s, 0.026, -0.342, 0.181, 0.52, 0.181, coal, half)
          for (let j = 0; j < 6; j++) {
            const z = -0.118 - j * 0.102
            b.tube(s * 0.092, 0.026, z, 0.194, 0.032, 0.194, j === 0 || j === 5 ? gold : steel, half)
            b.box(s * 0.092, 0.118, z, 0.013, 0.009, 0.071, accent)
          }
          b.box(s * 0.166, 0.073, -0.154, 0.045, 0.069, 0.22, 0x952c1e)
          b.box(s * 0.17, 0.108, -0.154, 0.024, 0.005, 0.11, gold)
          b.box(s * 0.095, 0.13, -0.057, 0.048, 0.045, 0.12, steel)
        }
        b.box(0, 0.093, -0.34, 0.042, 0.068, 0.69, steel)
        b.box(0, 0.136, -0.55, 0.009, 0.011, 0.28, gold)
        b.box(0, 0.153, -0.63, 0.018, 0.052, 0.024, accent)
      } else if (!w) {
        b.box(0, 0.041, -0.25, 0.164, 0.15, 0.55, steel)
        b.box(0, 0.12, -0.24, 0.096, 0.02, 0.51, coal)
        for (let j = 0; j < 6; j++)
          b.box(0, 0.132, -0.13 - j * 0.04, 0.115, 0.012, 0.016, j < 2 ? accent : steel)
        b.box(0, 0.143, -0.49, 0.018, 0.051, 0.025, accent)
        for (const s of [-1, 1]) b.box(s * 0.055, 0.148, -0.069, 0.033, 0.046, 0.063, gold)
      } else {
        b.tube(0, 0.01, -0.26, 0.302, 0.54, 0.302, coal, half)
        const count = w === 2 ? 6 : 4
        for (let j = 0; j < count; j++) {
          const a = (j * PI * 2) / count + (w === 2 ? time * (p.cool[w] > 0 ? 16 : 1) : PI / 4)
          const x = Math.sin(a) * 0.142,
            y = 0.01 + Math.cos(a) * 0.142
          b.tube(x, y, -0.37, 0.085, 0.66, 0.085, steel, half)
          b.tube(x, y, -0.37, 0.086, 0.23, 0.086, accent, half)
          b.tube(x, y, -0.61, 0.098, 0.14, 0.098, pitch, half)
        }
        if (w === 4) b.ball(0, 0.05, -0.64, 0.29, 0.31, 0.33, accent)
        for (const z of [-0.15, -0.56]) b.tube(0, 0.01, z, 0.391, 0.042, 0.391, w === 3 ? red : gold, half)
        if (w === 3) {
          b.box(0, 0.166, -0.34, 0.179, 0.12, 0.49, red)
          for (let j = 0; j < 5; j++)
            b.box(0, 0.224, -0.18 - j * 0.069, 0.125, 0.02, 0.031, j === 1 ? accent : pitch)
          b.ring(0, 0.215, -0.572, 0.141, steel)
        } else if (w === 4) {
          for (const d of [-1, 1]) {
            b.cone(d * 0.142, 0.18, -0.46, 0.127, 0.56, 0.141, 0x823ab6, -1.2)
            b.box(d * 0.145, 0.195, -0.36, 0.022, 0.048, 0.42, accent, 0.31)
          }
          b.rock(0, 0.198, -0.28, 0.109, 0.134, 0.15, accent, 0, time * 3)
        } else {
          b.box(0, 0.183, -0.27, 0.071, 0.069, 0.113, pitch)
          b.box(0, 0.193, -0.209, 0.036, 0.018, 0.011, accent)
        }
        for (const side of [-1, 1]) {
          b.box(0.12 * side, 0.132, -0.058, 0.087, 0.068, 0.282, steel, 0, 0, -side * 0.7)
          b.box(0.12 * side, 0.152, -0.049, 0.051, 0.04, 0.266, accent, 0, 0, -side * 0.7)
        }
      }
      if (kick > 0.43) {
        const f = kick * (w === 1 ? 0.49 : 0.27)
        b.rock(0, 0.1, -0.84, f * 1.42, f, f * 1.6, accent, 0, time * 100, time * 54)
        b.rock(0, 0.12, -0.79, f, f * 0.85, f, '#fff2af')
      }
    },
    w === 1 ? 0.81 : 0.695,
    0.009 + kick * (w === 1 ? 0.21 : 0.085) - drop * 0.28,
    bob * 2 + drop * 0.31,
  )
}
