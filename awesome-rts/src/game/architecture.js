// Architectural motifs are shared by role. Materials and rooflines are faction-specific.
export function architecture(name, f, team, up, kit) {
  const { box, round, rock, beam, ring, flag, gem } = kit
  const iron = f === 0,
    nomad = f === 1,
    forest = f === 2
  const black = '#192c3d',
    metal = '#41566a',
    plate = '#748ca0',
    brass = '#c17d32',
    gold = '#ffcc66',
    light = '#fff2a4',
    fire = '#ff711e',
    pine = '#14504c',
    leaf = '#49936b',
    wood = '#653927',
    oak = '#aa6236',
    bone = '#f5e4bd',
    snow = '#f4fcff',
    red = '#ac3119',
    canvas = '#dc7135',
    green = '#76ffd4'
  const post = iron ? black : nomad ? wood : '#3c3027',
    wall = iron ? plate : nomad ? canvas : pine,
    trim = iron ? brass : nomad ? bone : leaf
  const sides = [-1, 1],
    pi = Math.PI
  function circle(n, r, fn, offset = 0) {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * pi) / n + offset
      fn(r * Math.sin(a), r * Math.cos(a), a, j)
    }
  }
  function drum(x, y, z, r, h, c) {
    round(x, y, z, r, r, h, c, 12)
    for (const sign of sides) round(x, y + sign * h * 0.39, z, r * 1.055, r * 1.055, 0.07, post, 12)
    round(x, y + h * 0.52, z, r * 0.81, r, 0.055, trim, 12)
  }
  function stack(x, z, h, r = 0.15) {
    round(x, h / 2, z, r * 0.9, r * 1.26, h, metal)
    for (const y of [h * 0.52, h - 0.29, h]) round(x, y, z, r * 1.24, r * 1.24, 0.095, brass)
    round(x, h + 0.05, z, r, r, 0.03, black)
    round(x, h + 0.07, z, r * 0.65, r * 0.65, 0.025, fire)
  }
  function window(x, y, z, a = 0, w = 0.22, h = 0.36) {
    const step = (d) => [x + Math.sin(a) * d, y, z + Math.cos(a) * d]
    box(x, y, z, w + 0.09, h + 0.1, 0.085, post, 0, a)
    box(...step(0.05), w, h, 0.055, fire, 0, a)
    box(...step(0.078), w * 0.65, h * 0.8, 0.018, light, 0, a)
    box(...step(0.09), 0.035, h, 0.02, post, 0, a)
  }
  function entry(z, w = 0.56, y = 0) {
    box(0, y + 0.55, z, w + 0.23, 0.98, 0.18, post)
    box(0, y + 0.49, z + 0.09, w, 0.82, 0.09, wood)
    for (let j = -2; j <= 2; j++)
      box(j * w * 0.193, y + 0.48, z + 0.14, w * 0.168, 0.75, 0.04, j % 2 ? oak : wood)
    for (const d of sides) {
      box(d * w * 0.65, y + 0.55, z + 0.13, 0.095, 1.05, 0.14, trim)
      box(0, y + 0.48 + d * 0.25, z + 0.18, w, 0.065, 0.04, post)
    }
    box(0, y + 0.95, z + 0.16, w + 0.3, 0.1, 0.22, gold)
    box(0, y + 0.52, z + 0.22, 0.078, 0.078, 0.065, gold, 0, 0, 0.785)
    for (let j = 0; j < 3; j++)
      box(0, y + 0.23 - j * 0.087, z + 0.12 + j * 0.118, w + 0.23, 0.11, 0.17, iron ? plate : oak)
  }
  function shield(x, y, z, w) {
    box(x, y, z, w, w, 0.08, brass, 0, 0, 0.785)
    box(x, y, z + 0.04, w * 0.84, w * 0.84, 0.08, team, 0, 0, 0.785)
    box(x, y, z + 0.09, w * 0.35, w * 0.35, 0.06, bone, 0, 0, 0.785)
  }
  function plinth(r) {
    if (forest) {
      round(0, 0.04, 0, r * 0.98, r * 1.06, 0.23, wood)
      circle(9, r * 0.83, (x, z) =>
        beam(0.3 * x, 0.68, 0.3 * z, x * 1.31, 0.08, z * 1.31, 0.12, wood, 0.24),
      )
    } else {
      box(0, 0.11, 0, r * 1.94, 0.27, r * 1.78, post)
      box(0, 0.26, 0, r * 1.95, 0.1, r * 1.8, nomad ? oak : plate)
      for (const d of sides)
        for (const j of sides) box(d * r * 0.88, 0.19, j * r * 0.79, 0.23, 0.39, 0.23, trim)
    }
  }
  function roof(x, y, z, w, d, shade) {
    for (const k of sides) {
      box(x + k * w * 0.49, y, z, w * 1.22, 0.13, d, shade, 0, 0, -k * 0.55)
      for (const j of sides)
        box(x + k * w * 0.49, y - 0.02, z + j * d * 0.49, w * 1.22, 0.16, 0.08, oak, 0, 0, -k * 0.55)
      box(x + k * w * 0.4, y + 0.13, z, w * 0.92, 0.11, d * 0.94, snow, 0, 0, -k * 0.55)
      for (const j of [-0.34, 0, 0.34])
        box(x + k * w * 0.51, y + 0.08, z + j * d, w * 1.23, 0.073, 0.045, post, 0, 0, -k * 0.55)
    }
    box(x, y + w * 0.32 + 0.086, z, 0.16, 0.14, d + 0.12, trim)
  }
  function pavilion(x, y, z, r, h) {
    round(x, y + h * 0.5, z, r * 0.81, r, h, bone, 10)
    round(x, y + 0.15, z, r * 0.98, r * 1.04, 0.27, red, 10)
    circle(10, r, (a, b) => beam(x + a, y, z + b, x + a * 0.85, y + h, z + b * 0.85, 0.038, wood))
    round(x, y + h, z, r * 1.09, r * 1.09, 0.2, team, 10)
    round(x, y + h + 0.41 * r, z, r * 0.25, r * 1.17, 0.82 * r, canvas, 10)
    round(x, y + h + 0.18 * r, z, r * 0.95, r * 1.055, 0.09 * r, red, 10)
    round(x, y + h + 0.27 * r, z, r * 0.851, r * 0.95, 0.085 * r, bone, 10)
    circle(10, r * 1.182, (a, b) => beam(x + a, y + h, z + b, x, y + h + r * 1.052, z, 0.026 * r, brass))
    round(x, y + h + 0.95 * r, z, 0.06, r * 0.45, 0.53 * r, red, 10)
    gem(x, y + h + 1.24 * r, z, r * 0.11, gold)
  }
  function bud(x, y, z, r, c = green) {
    round(x, y, z, r * 0.91, 0, r * 1.25, c, 6)
    round(x, y + r * 0.97, z, 0, r * 0.91, r * 0.79, c, 6)
    circle(6, r * 0.62, (a, b) =>
      beam(x + a, y - 0.4 * r, z + b, x + a * 1.73, y + 0.69 * r, z + b * 1.73, 0.006, leaf, r * 0.21),
    )
  }
  function canopy(x, y, z, r) {
    circle(8, r * 0.61, (a, b, angle, j) => {
      beam(
        x,
        y + 0.46 * r,
        z,
        x + a * 1.88,
        y - 0.16 * r,
        z + b * 1.88,
        0.025,
        j % 2 ? leaf : pine,
        0.39 * r,
      )
      beam(
        x,
        y + 0.5 * r,
        z,
        x + a * 1.45,
        y + 0.13 * r,
        z + b * 1.45,
        0.03,
        j % 3 ? pine : snow,
        0.26 * r,
      )
    })
    rock(x, y + 0.34 * r, z, r * 0.43, leaf)
  }
  function treehouse(x, y, z, r, h) {
    round(x, y + h * 0.44, z, r * 0.46, r * 0.8, h, wood, 7)
    circle(6, r * 0.63, (a, b, angle) => {
      beam(x + a * 1.28, y, z + b * 1.28, x + a * 0.6, y + 0.6 * h, z + b * 0.6, 0.11, oak, 0.15)
      beam(x + a * 0.6, y + 0.48 * h, z + b * 0.6, x + a * 1.2, y + h, z + b * 1.2, 0.08, wood, 0.14)
      window(x + a, y + 0.68 * h, z + b, angle, 0.17, 0.28)
    })
    canopy(x, y + h, z, r)
  }
  function furnace(x, y, z, r, h) {
    round(x, y + h * 0.5, z, r * 0.86, r, h, fire, 12)
    circle(12, r, (a, b, angle, j) => {
      box(x + a * 0.91, y + h * 0.51, z + b * 0.91, j % 2 ? 0.14 : 0.085, h, 0.12, post, 0, angle)
      if (j % 2) box(x + a * 0.98, y + h * 0.68, z + b * 0.98, 0.09, h * 0.29, 0.06, gold, 0, angle)
    })
    for (const n of [0, 0.22, 0.83, 1])
      round(x, y + n * h, z, r * 1.1, r * 1.1, 0.095, n === 0.83 ? brass : post, 12)
    round(x, y + h + 0.13, z, r * 0.51, r * 1.05, 0.28, metal, 12)
    round(x, y + h + 0.28, z, r * 0.54, r * 0.54, 0.095, gold)
  }
  if (name === 'trap') {
    round(0, 0.065, 0, 0.49, 0.52, 0.11, post)
    round(0, 0.14, 0, 0.37, 0.4, 0.07, team)
    gem(0, 0.24, 0, 0.17, iron ? '#9eeeff' : nomad ? gold : green)
    circle(8, 0.39, (x, z) => beam(x, 0.15, z, x * 0.74, 0.42, z * 0.74, 0.004, trim, 0.084))
  } else if (name === 'wall' || name === 'gate') {
    const gate = name === 'gate'
    if (iron && !gate) {
      box(0, 0.52, 0, 1, 0.97, 0.82, metal)
      for (const d of sides)
        for (let j = 0; j < 3; j++)
          box(d * 0.243, 0.24 + j * 0.31, 0, 0.461, 0.28, 0.883, j === 1 ? plate : '#94a2b0')
    }
    if (!iron && !gate)
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 0.2,
          h = 1.06 + (j % 2) * 0.17
        round(x, h * 0.5, 0, 0.116, 0.15, h, j % 2 ? wood : oak, 6)
        round(x, h + 0.12, 0, 0.01, 0.132, 0.29, forest ? leaf : bone, 6)
        if (forest) beam(x, 0.7, 0, x + 0.24, 1.32, 0.22, 0.016, pine, 0.09)
      }
    for (const d of sides) {
      box(d * 0.4, 0.69, 0, 0.17, 1.41, 0.8, post)
      box(d * 0.4, 1.35, 0, 0.21, 0.15, 0.86, up ? gold : snow)
      if (!gate) box(0, 0.64, d * 0.43, 1, 0.17, 0.13, team)
      else {
        for (const h of [0.27, 0.95, 1.19]) box(d * 0.4, h, 0, 0.205, 0.084, 0.842, trim)
        if (iron) for (const z of sides) box(d * 0.4, 0.78, 0.43 * z, 0.086, 0.23, 0.038, light)
        else if (forest) bud(d * 0.42, 1.53, 0, 0.169)
        else round(d * 0.4, 1.49, 0, 0.02, 0.192, 0.32, red, 6)
      }
    }
    if (gate) {
      box(0, 1.37, 0, 1.15, 0.22, 0.77, wall)
      for (const d of sides) {
        beam(d * 0.344, 0.87, 0.32, d * 0.162, 1.3, 0.32, 0.046, trim)
        box(0, 1.438, 0.421 * d, 1.12, 0.071, 0.076, team)
      }
    }
    if (iron) box(0, gate ? 1.54 : 1.04, 0, 1.04, 0.11, 0.98, snow)
    if (up || gate) shield(0, gate ? 1.32 : 0.65, 0.48, 0.29)
  } else if (name === 'heater') {
    round(0, 0.14, 0, 0.52, 0.67, 0.26, post)
    if (iron) {
      furnace(0, 0.31, 0, 0.39, 1.05)
      for (const d of sides) {
        beam(d * 0.52, 0.32, 0, d * 0.52, 1.04, 0, 0.09, brass)
        beam(d * 0.52, 1.07, 0, d * 0.28, 1.07, 0, 0.085, brass)
      }
    } else if (nomad) {
      circle(5, 0.4, (x, z) => beam(x, 0.23, z, -0.36 * x, 0.94, -0.36 * z, 0.075, oak))
      round(0, 0.75, 0, 0.55, 0.29, 0.34, brass)
      circle(6, 0.29, (x, z, a, j) =>
        beam(x, 0.89, z, x * 0.46, 1.42 + 0.23 * Math.cos(j), z * 0.49, 0, fire, 0.18),
      )
      round(0, 1.27, 0, 0, 0.27, 0.79, light)
    } else {
      for (let j = 0; j < 2; j++) canopy(0, 0.31 + 0.25 * j, 0, 0.57 - j * 0.08)
      bud(0, 1.04, 0, 0.42, '#ffca47')
    }
  } else if (name === 'tower') {
    if (forest) {
      treehouse(0, 0, 0, 0.65, 1.97)
      bud(0, 2.51, 0, 0.32)
    } else {
      for (const d of sides)
        for (const j of sides) {
          beam(0.47 * d, 0.03, 0.47 * j, 0.3 * d, 1.93, 0.3 * j, 0.076, post, 0.114)
          beam(0.42 * d, 0.32, 0.42 * j, -0.32 * d, 1.55, 0.32 * j, 0.038, trim)
        }
      round(0, 1.62, 0, 0.69, 0.47, 0.25, post)
      round(0, 1.81, 0, 0.68, 0.68, 0.21, team)
      circle(8, 0.57, (x, z, a) => box(x, 2, z, 0.28, 0.32, 0.16, up ? gold : wall, 0, a))
      if (iron) {
        drum(0, 2.06, 0, 0.34, 0.52, metal)
        gem(0, 2.44, 0, 0.19, fire)
      } else pavilion(0, 1.91, 0, 0.47, 0.36)
    }
    if (up) ring(0, 2.08, 0, 0.63, 0.06, gold, pi / 2)
    flag(-0.42, 1.9, 0, 0.89)
  } else if (name === 'hq') {
    plinth(1.51)
    if (iron) {
      box(0, 0.91, 0, 2.53, 1.27, 2.41, metal)
      box(0, 1.39, 0, 2.72, 0.21, 2.52, team)
      box(0, 1.53, 0, 2.78, 0.09, 2.58, snow)
      for (const d of sides) {
        stack(d * 1.08, -0.99, d === 1 ? 3.21 : 3.58, 0.205)
        for (const j of [-1, 0, 1]) window(1.28 * d, 0.84, j * 0.59, (pi / 2) * d)
        round(d * 1.09, 1.05, 1.03, 0.39, 0.46, 1.73, plate)
        for (const y of [0.42, 1.51, 1.94]) round(d * 1.09, y, 1.03, 0.47, 0.47, 0.108, post)
        round(d * 1.09, 1.72, 1.03, 0.45, 0.45, 0.24, team)
        round(d * 1.09, 2.27, 1.03, 0.052, 0.53, 0.62, metal)
        round(d * 1.09, 2.42, 1.03, 0, 0.37, 0.48, snow)
        window(d * 1.09, 1.09, 1.43, 0, 0.16, 0.38)
        flag(d * 1.1, 2.51, 1, 0.72)
        beam(d * 0.91, 1.65, -0.95, d * 0.59, 2.85, -0.32, 0.07, brass)
      }
      furnace(0, 1.55, -0.16, 0.83, 1.69)
      circle(8, 0.73, (x, z, a) => box(x, 3.35, z - 0.16, 0.145, 0.55, 0.15, brass, 0, a))
      round(0, 3.6, -0.16, 0.38, 0.5, 0.14, post)
      gem(0, 3.78, -0.16, 0.25, fire)
      entry(1.24, 0.83, 0.18)
      shield(0, 1.58, 1.32, 0.44)
    } else if (nomad) {
      pavilion(0, 0.33, -0.24, 1.34, 1.46)
      for (const d of sides) {
        pavilion(d * 1.06, 0.25, 1, 0.53, 0.79)
        flag(1.28 * d, 1.12, -0.78, 1.56)
        for (const z of [-0.66, 0.42]) round(1.43 * d, 0.42, z, 0.42, 0.42, 0.23, wood, 10, 0, 0, pi / 2)
      }
      entry(1, 0.74, 0.11)
      flag(0, 3.36, -0.26, 1.03)
    } else {
      treehouse(0, 0.21, 0, 1.48, 1.86)
      canopy(0, 2.64, 0, 1.06)
      bud(0, 3.42, 0, 0.55)
      entry(1.01, 0.65, 0.23)
      circle(
        5,
        1.28,
        (x, z) => {
          beam(x * 0.61, 0.54, z * 0.61, x, 1.61, z, 0.09, oak, 0.18)
          bud(x, 1.71, z, 0.23)
        },
        pi / 5,
      )
      flag(-1.13, 1.33, 0, 1.2)
    }
  } else if (name === 'depot') {
    plinth(1)
    if (iron) {
      for (const d of sides) {
        drum(d * 0.46, 1, -0.24, 0.41, 1.54, d > 0 ? '#d4882f' : '#cb6e24')
        round(d * 0.46, 1.86, -0.24, 0.15, 0.36, 0.18, metal)
        round(d * 0.46, 1.98, -0.24, 0.16, 0.16, 0.15, post)
        round(d * 0.46, 1, -0.24, 0.42, 0.42, 0.26, team, 12)
        ring(d * 0.46, 1.09, 0.18, 0.16, 0.027, gold)
        box(d * 0.46, 1.09, 0.19, 0.22, 0.038, 0.04, light, 0, 0, 0.78)
      }
      beam(-0.46, 2, -0.24, 0.46, 2, -0.24, 0.07, brass)
      for (let j = 0; j < 3; j++) drum(-0.61 + 0.43 * j, 0.54, 0.59, 0.204, 0.54, metal)
      flag(0.79, 0.45, 0.49, 0.93)
    } else if (nomad) {
      for (const d of sides) box(d * 0.87, 0.88, 0.22, 0.075, 1.34, 1.11, wood)
      for (let j = 0; j < 7; j++) {
        const x = (j - 3) * 0.28
        box(x, 1.54, 0, 0.282, 0.14, 1.8, j % 2 ? bone : red, 0.24)
        box(x, 1.15, 0.84, 0.28, 0.28, 0.08, j % 2 ? bone : team)
      }
      box(0, 0.47, 0.71, 1.94, 0.41, 0.47, wood)
      for (let j = 0; j < 6; j++) rock(j * 0.29 - 0.73, 0.77, 0.72, 0.16, j % 2 ? gold : leaf)
      flag(-0.78, 1.72, -0.63)
    } else {
      circle(5, 0.61, (x, z, a, j) => {
        const h = 1.18 + 0.36 * Math.cos(j)
        treehouse(x, 0.1, z, 0.48, h)
        bud(x, h + 0.46, z, 0.16)
      })
      flag(0, 1.46, 0, 0.77)
    }
  } else if (name === 'camp') {
    plinth(1)
    if (iron) {
      box(0, 0.79, 0, 1.76, 1.06, 1.56, wall)
      box(0, 1.28, 0, 1.91, 0.21, 1.73, team)
      roof(0, 1.65, 0, 1.02, 1.89, '#374961')
      for (const d of sides) {
        for (const j of [-1, 1]) window(d * 0.88, 0.85, j * 0.41, (d * pi) / 2, 0.36)
        box(d * 0.81, 0.83, 0.78, 0.13, 1.21, 0.16, post)
        box(d * 0.61, 1.08, 0.84, 0.32, 0.93, 0.065, team)
        box(d * 0.61, 1.13, 0.89, 0.21, 0.21, 0.05, bone, 0, 0, 0.785)
      }
      entry(0.84, 0.53, 0.08)
    } else if (nomad) {
      for (const d of sides) pavilion(d * 0.43, 0.27, -0.21, 0.55, 0.71)
      for (let j = 0; j < 6; j++) box(-0.83 + j * 0.34, 0.64, 0.76, 0.084, 0.76, 0.085, wood)
      box(0, 0.83, 0.77, 1.95, 0.08, 0.08, oak)
    } else {
      treehouse(0, 0.14, -0.07, 0.98, 1.4)
      circle(5, 0.76, (x, z) => bud(x, 0.57, z, 0.23), 0)
    }
    shield(0, iron ? 1.44 : 1, 0.96, 0.36)
    for (const d of sides) flag(d * 0.84, 1.53, -0.56, d === 1 ? 1.09 : 0.84)
  } else if (name === 'works') {
    plinth(1)
    if (iron) {
      box(0, 0.83, -0.18, 1.7, 1.14, 1.5, metal)
      for (const d of sides) stack(d * 0.59, -0.48, d === 1 ? 3.14 : 2.61, 0.214)
      furnace(0, 0.34, 0.42, 0.58, 1.33)
      for (const d of sides) ring(d * 0.62, 0.84, 0.65, 0.29, 0.062, brass)
    } else if (nomad) {
      box(0, 0.75, -0.27, 1.67, 1, 1.34, oak)
      roof(0, 1.48, -0.3, 0.88, 1.42, red)
      for (const d of sides) {
        ring(0.48 * d, 0.7, 0.61, 0.39, 0.08, post)
        for (let j = 0; j < 4; j++)
          box(0.48 * d, 0.7, 0.61, 0.81, 0.066, 0.07, brass, 0, 0, (j * pi) / 4)
      }
    } else {
      treehouse(0, 0.18, 0, 1, 1.48)
      for (const d of sides) {
        beam(d * 0.34, 0.18, 0.65, d * 0.91, 1.85, 0.65, 0.084, wood, 0.19)
        bud(d * 0.91, 1.94, 0.65, 0.23)
      }
      rock(0, 0.59, 0.72, 0.49, metal)
    }
    flag(-0.81, 1.38, 0.43, 0.82)
  } else if (name === 'lab') {
    plinth(1)
    if (nomad) pavilion(0, 0.28, 0, 0.89, 0.77)
    else if (forest) treehouse(0, 0.18, 0, 1, 1.44)
    else {
      drum(0, 0.89, 0, 0.86, 1.19, metal)
      circle(8, 0.84, (x, z, a) => window(x, 0.88, z, a, 0.21, 0.5), pi / 8)
      round(0, 1.55, 0, 0.83, 1, 0.24, team, 12)
      round(0, 1.85, 0, 0.4, 0.91, 0.46, '#39748c', 12)
      entry(0.78, 0.41, 0.1)
    }
    const y = 2.56
    for (let j = 0; j < 3; j++)
      ring(0, y, 0, 0.53 + j * 0.058, 0.046, j === 1 ? trim : gold, 0.42 + j * 0.89, j)
    gem(0, y, 0, 0.26, forest ? green : light)
    flag(-0.8, 1, 0, 0.84)
  }
}
