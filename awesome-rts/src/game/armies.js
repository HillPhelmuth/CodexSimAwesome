// Models face +Z. Team color stays visible on the head, shoulders or back from above.
export function army(role, f, team, { box, round, rock, beam, ring, gem, flag }) {
  const iron = f === 0,
    ember = f === 1,
    grove = f === 2,
    hero = role === 8
  const dark = '#132335',
    steel = '#53687b',
    silver = '#adcfdb',
    wood = '#66351d',
    hide = '#a75c27',
    gold = '#ffb942',
    light = '#fff1cb',
    snow = '#f7ffff',
    flame = '#ff6627',
    crimson = '#b3201d',
    green = '#3cffaa',
    leaves = '#25734a',
    mint = '#bcffda',
    violet = '#a37cff'
  const trim = iron ? steel : ember ? hide : wood,
    accent = iron ? silver : ember ? gold : mint,
    pair = [-1, 1],
    pi = Math.PI
  function wheel(x, z, r, h = r) {
    for (const [radius, c, off] of [
      [r, dark, 0],
      [0.76 * r, trim, 0.028],
      [r * 0.52, gold, 0.061],
      [r * 0.21, steel, 0.086],
    ])
      round(x + Math.sign(x) * off, h, z, radius, radius, 0.119, c, 9, 0, 0, pi / 2)
  }
  function antlers(x, y, z, k) {
    for (const d of pair) {
      beam(x + 0.09 * d * k, y, z, x + 0.35 * d * k, y + 0.31 * k, z - 0.05, 0.039 * k, light, 0.063 * k)
      for (let j = 0; j < 2; j++)
        beam(
          x + (0.18 + j * 0.16) * d * k,
          y + (0.12 + 0.19 * j) * k,
          z - 0.03,
          x + (0.16 + j * 0.25) * d * k,
          y + (0.34 + 0.18 * j) * k,
          z - 0.11,
          0.003,
          light,
          0.036 * k,
        )
    }
  }
  function sigil(x, y, z, r) {
    box(x, y, z, r, r, 0.04, gold, 0, 0, 0.785)
    box(x, y, z + 0.03, r * 0.67, r * 0.67, 0.03, team, 0, 0, 0.785)
  }
  function cross(x, y, z, k) {
    box(x, y, z, 0.32 * k, 0.097 * k, 0.045, green)
    box(x, y, z, 0.098 * k, 0.31 * k, 0.046, green)
  }
  if (role === 5 || (ember && role === 0)) {
    if (grove) {
      rock(0, 0.63, 0, 0.61, trim)
      for (const d of pair)
        for (const j of pair) {
          round(0.38 * d, 0.31, 0.35 * j, 0.19, 0.24, 0.57, wood, 6)
          rock(0.4 * d, 0.47, 0.35 * j, 0.21, steel)
        }
      rock(0, 0.66, 0.59, 0.29, leaves)
      for (const d of pair) gem(0.136 * d, 0.72, 0.81, 0.07, green)
      for (let j = 0; j < 7; j++) {
        const a = j * 0.897
        rock(0.38 * Math.cos(a), 0.94, 0.39 * Math.sin(a), 0.26, steel)
      }
      round(0, 1, 0, 0.44, 0.53, 0.15, team)
      gem(0, 1.23, 0, 0.36, green)
      return
    }
    box(0, 0.37, 0, 0.88, 0.28, 1.36, trim)
    for (const x of pair) for (const z of [-0.46, 0, 0.46]) if (!ember || z) wheel(0.45 * x, z, 0.246)
    for (const d of pair) box(0.42 * d, 0.58, 0, 0.16, 0.19, 1.24, team)
    if (!role) {
      round(0, 0.77, 0, 0.434, 0.434, 1.18, light, 10, pi / 2)
      for (let j = -2; j <= 2; j++) round(0, 0.77, j * 0.26, 0.455, 0.455, 0.058, wood, 10, pi / 2)
      box(0, 1.224, 0, 0.37, 0.061, 1.18, team)
      for (const d of pair) box(0.32 * d, 0.82, 0.61, 0.25, 0.33, 0.19, hide)
      flag(-0.41, 0.86, -0.44, 0.55)
    } else if (iron) {
      round(0, 0.76, 0, 0.38, 0.51, 0.35, team)
      round(0, 0.99, 0, 0.34, 0.4, 0.19, steel)
      for (const d of pair) {
        round(d * 0.23, 1.08, -0.47, 0.08, 0.14, 0.82, dark)
        round(d * 0.23, 1.46, -0.47, 0.11, 0.11, 0.1, gold)
        box(d * 0.28, 0.53, 0.644, 0.17, 0.11, 0.12, light)
      }
      ring(0, 1.19, 0.25, 0.28, 0.054, gold, -0.24)
      gem(0, 1.16, 0.24, 0.197, flame)
    } else {
      for (let j = 0; j < 3; j++)
        ring(0, 0.87 + j * 0.24, 0, 0.39 - 0.08 * j, 0.05, j === 1 ? gold : team, pi / 2)
      for (const d of pair) beam(0.39 * d, 0.43, -0.23, 0.26 * d, 1.33, 0.14, 0.062, wood)
      gem(0, 1.11, 0, 0.31, violet)
      gem(0, 1.48, 0, 0.186, light)
    }
    return
  }
  if (grove && role === 3) {
    gem(0, 0.91, 0, 0.32, team)
    gem(0, 1.05, 0, 0.209, light)
    ring(0, 0.88, 0, 0.35, 0.04, mint, 0.78)
    for (const d of pair)
      for (const j of [0, 1])
        beam(
          0.11 * d,
          0.94,
          0,
          (0.51 - j * 0.16) * d,
          1.35 - j * 0.65,
          -0.3,
          0.01,
          j ? team : green,
          0.13,
        )
    for (let i = 0; i < 3; i++) gem(0, 0.67 - 0.11 * i, -0.17 * i, 0.096 - 0.018 * i, green)
    return
  }
  const mounted = ember && [1, 4, 7, 8].includes(role)
  const massive = !ember && (role === 4 || role === 7)
  if (massive) {
    const elite = role === 7,
      shell = grove ? wood : steel,
      jewel = grove ? green : flame
    for (const d of pair) {
      round(0.215 * d, 0.36, 0, 0.168, 0.196, 0.58, shell, 6)
      box(0.22 * d, 0.14, 0.05, 0.34, 0.26, 0.46, dark)
      box(0.22 * d, 0.33, 0.12, 0.33, 0.11, 0.32, accent)
      beam(0.431 * d, 1.03, 0, 0.59 * d, 0.5, 0.12, 0.165, shell, 0.13)
      round(0.54 * d, 0.61, 0.11, 0.195, 0.181, 0.31, team)
      rock(0.57 * d, 0.42, 0.16, 0.178, dark)
      rock(0.448 * d, 1.06, 0, 0.293, grove ? leaves : team)
      round(0.45 * d, 1.24, 0, 0.17, 0.248, 0.139, elite ? gold : accent, 6)
      if (grove) antlers(0.46 * d, 1.2, 0, 0.53)
      else if (elite) {
        round(d * 0.35, 1.18, -0.32, 0.13, 0.15, 0.78, dark)
        round(d * 0.35, 1.54, -0.32, 0.14, 0.14, 0.09, gold)
        gem(d * 0.35, 1.63, -0.32, 0.084, flame)
      }
    }
    round(0, 0.82, 0, 0.484, 0.316, 0.67, shell, 7)
    round(0, 0.81, 0, 0.436, 0.406, 0.14, team, 7)
    ring(0, 0.92, 0.425, 0.178, 0.052, elite ? gold : accent)
    gem(0, 0.914, 0.44, 0.159, jewel)
    box(0, 1.257, 0.073, 0.42, 0.38, 0.37, dark)
    box(0, 1.28, 0.275, 0.33, 0.072, 0.042, jewel)
    round(0, 1.45, 0.05, 0.203, 0.29, 0.154, elite ? gold : team)
    if (grove) antlers(0, 1.34, 0.07, elite ? 1.36 : 0.95)
    if (elite) {
      flag(-0.21, 1.01, -0.35, 0.94)
      box(0, 0.91, -0.336, 0.59, 0.62, 0.093, team, 0.12)
    }
    return
  }
  const y = mounted ? 0.475 : 0
  if (mounted) {
    const fur = hero || role === 7 ? light : role === 1 ? '#a84b24' : '#48302d'
    for (const d of pair)
      for (const j of pair) {
        beam(d * 0.13, 0.53, j * 0.289, d * 0.164, 0.08, j * 0.36, 0.054, fur, 0.084)
        box(0.165 * d, 0.077, j * 0.36, 0.132, 0.137, 0.18, dark)
      }
    round(0, 0.54, 0, 0.22, 0.258, 0.789, fur, 8, pi / 2)
    beam(0, 0.55, 0.28, 0, 0.99, 0.51, 0.133, fur, 0.208)
    box(0, 0.943, 0.57, 0.264, 0.221, 0.446, fur, 0.38)
    box(0, 1, 0.451, 0.115, 0.18, 0.38, team, 0.39)
    box(0, 0.85, 0.704, 0.28, 0.138, 0.094, wood, 0.38)
    beam(0, 0.62, -0.37, 0, 0.19, -0.64, 0.035, dark, 0.098)
    for (const d of pair) {
      round(0.081 * d, 1.109, 0.49, 0, 0.052, 0.151, fur, 5)
      box(0.215 * d, 0.52, 0, 0.064, 0.314, 0.441, team)
      box(0.215 * d, 0.411, 0, 0.072, 0.051, 0.45, gold)
      box(d * 0.134, 0.984, 0.612, 0.03, 0.048, 0.053, dark, 0.38)
      if (role === 4 || role === 7) {
        box(0.25 * d, 0.526, -0.069, 0.072, 0.409, 0.565, role === 4 ? steel : gold)
        box(0.29 * d, 0.53, -0.069, 0.048, 0.257, 0.417, role === 4 ? crimson : team)
        box(0.16 * d, 0.971, 0.611, 0.042, 0.206, 0.075, role === 4 ? silver : gold, 0.38)
      }
    }
  }
  const jacket = hero ? crimson : role === 6 ? snow : role === 0 ? hide : team
  for (const d of pair) {
    box(d * 0.122, 0.187 + y, 0, 0.168, 0.34, 0.189, trim)
    box(d * 0.129, 0.083 + y, 0.037, 0.189, 0.149, 0.27, dark)
    box(d * 0.136, 0.204 + y, 0.068, 0.168, 0.072, 0.199, accent)
  }
  round(0, 0.47 + y, 0, 0.222, 0.284, 0.41, jacket, 8)
  round(0, 0.318 + y, 0, 0.283, 0.306, 0.06, hero ? gold : dark, 8)
  round(0, 0.443 + y, 0, 0.265, 0.27, 0.09, wood, 8)
  box(0, 0.444 + y, 0.263, 0.101, 0.076, 0.045, gold)
  const cape = hero ? crimson : role === 3 ? '#253a55' : team
  if (role !== 0 && role !== 6) {
    box(0, 0.482 + y, -0.224, 0.469, hero ? 0.719 : 0.517, 0.08, cape, 0.284)
    box(0, 0.464 + y, -0.269, 0.071, hero ? 0.71 : 0.51, 0.041, hero ? gold : accent, 0.284)
  }
  for (const d of pair) {
    beam(0.239 * d, 0.622 + y, 0, 0.285 * d, 0.449 + y, 0.195, 0.078, trim, 0.102)
    rock(0.271 * d, 0.627 + y, 0, 0.135, hero ? gold : role === 6 ? team : accent)
    rock(0.283 * d, 0.46 + y, 0.216, 0.096, wood)
  }
  round(0, 0.724 + y, 0, 0.256, 0.267, 0.113, hero ? snow : ember ? flame : team, 9)
  const hood = role === 3 || role === 6
  rock(0, 0.891 + y, 0, 0.208, grove ? wood : ember ? '#ac5933' : '#f0ae72')
  if (hood || role === 1 || grove) box(0, 0.914 + y, 0.17, 0.282, 0.147, 0.086, dark)
  for (const d of pair) box(0.069 * d, 0.927 + y, 0.219, 0.068, 0.035, 0.029, grove ? green : light)
  if (hero) {
    round(0, 1.04 + y, 0, 0.179, 0.204, 0.118, grove ? leaves : ember ? gold : dark)
    round(0, 0.826 + y, 0.158, 0.134, 0.045, 0.267, grove ? snow : ember ? crimson : steel)
    for (const d of pair) rock(0.237 * d, 0.74 + y, -0.072, 0.148, snow)
    if (grove) antlers(0, 1.02, 0.04, 1.32)
    else if (ember) beam(0, 1.1 + y, 0, 0.198, 1.37 + y, -0.27, 0.047, flame, 0.096)
    else {
      for (let j = -2; j <= 2; j++)
        round(0.081 * j, 1.16, 0.062, 0.012, 0.054, 0.25 - 0.04 * Math.abs(j), gold, 5)
    }
    flag(-0.322, 0.67 + y, -0.248, 0.777)
  } else if (grove) {
    round(0, 1.069, 0, 0.068, 0.273, 0.242, role === 6 ? light : leaves)
    if (role === 2) {
      round(0, 1.132, 0, 0.269, 0.364, 0.122, '#14655a')
      gem(0, 1.262, 0, 0.129, green)
    } else if (role === 6) {
      for (const d of pair) beam(0.096 * d, 1.07, 0, 0.307 * d, 1.325, 0, 0, mint, 0.117)
    } else antlers(0, 1, 0, role === 0 ? 0.61 : 0.83)
  } else if (hood) {
    round(0, 1.023, 0, 0.145, 0.251, 0.23, role === 6 ? snow : dark)
    round(0, 1.216, -0.057, 0.025, 0.181, 0.226, role === 6 ? snow : team, 6, -0.47)
    if (role === 3) box(0, 0.774, -0.254, 0.46, 0.097, 0.226, flame)
  } else if (role === 0) {
    round(0, 1.015, 0, 0.269, 0.281, 0.069, gold)
    round(0, 1.103, 0, 0.134, 0.216, 0.155, '#f49428')
    gem(0, 1.108, 0.203, 0.07, light)
  } else if (role === 2) {
    round(0, 1.044, 0, 0.355, 0.385, 0.057, dark)
    round(0, 1.143, 0, 0.114, 0.319, 0.167, team)
    round(0, 1.136, 0, 0.221, 0.253, 0.045, gold)
  } else {
    round(0, 1.04 + y, 0, 0.182, 0.254, 0.202, team)
    box(0, 1.173 + y, -0.041, 0.081, 0.172, 0.379, role === 4 ? crimson : gold, -0.19)
    box(0, 0.983 + y, 0.229, 0.081, 0.185, 0.061, accent)
  }
  if (role === 1 || role === 4 || role === 7) {
    const w = role === 1 ? 0.28 : 0.211
    round(-0.296, 0.544 + y, 0.285, w, w, 0.088, accent, 8, pi / 2)
    round(-0.296, 0.544 + y, 0.331, w * 0.84, w * 0.84, 0.053, team, 8, pi / 2)
    sigil(-0.296, 0.55 + y, 0.376, 0.164)
    if (ember && role === 4) {
      flag(0.308, 0.55 + y, 0.172, 1)
      for (const d of pair) round(d * 0.27, 1.205, 0, 0.146, 0.181, 0.161, steel)
      beam(0, 1.647, -0.05, 0, 1.931, -0.356, 0.082, crimson, 0.151)
    }
    if (ember && role === 7) {
      ring(0, 1.68, -0.21, 0.321, 0.054, gold)
      for (let j = -3; j <= 3; j++) {
        const angle = j * 0.53
        beam(
          0,
          1.64,
          -0.211,
          0.509 * Math.sin(angle),
          1.64 + 0.546 * Math.cos(angle),
          -0.35,
          0.008,
          j % 2 ? flame : gold,
          0.117,
        )
      }
      gem(0, 1.64, 0.186, 0.085, light)
    }
  } else if (!role) {
    box(0, 0.566, -0.26, 0.43, 0.45, 0.268, trim)
    for (const d of pair) box(0.137 * d, 0.566, -0.26, 0.051, 0.467, 0.307, gold)
    round(0, 0.819, -0.289, 0.105, 0.105, 0.509, light, 7, 0, 0, pi / 2)
    box(0.322, 0.634, 0.216, 0.216, 0.253, 0.194, gold)
    box(0.322, 0.655, 0.312, 0.156, 0.146, 0.029, light)
  } else if (role === 6) {
    cross(0, 0.599, 0.237, 0.789)
    box(0, 0.58, -0.265, 0.42, 0.4, 0.176, dark)
    cross(0, 0.584, -0.366, 1)
    beam(0.343, 0.165, 0.214, 0.343, 1.386, 0.214, 0.03, gold)
    ring(0.344, 1.316, 0.215, 0.194, 0.032, green)
    gem(0.344, 1.316, 0.215, 0.132, mint)
  } else if (role === 2) {
    beam(-0.27, 0.624, 0.218, 0.35, 0.527, 0.353, 0.052, trim)
    gem(0.35, 0.527, 0.409, 0.106, grove ? green : gold)
    for (let j = 0; j < 3; j++) beam(0.027, 0.45, -0.27, -0.33 + j * 0.064, 1.22, -0.239, 0.035, accent)
  } else if (hero) {
    beam(0.347, 0.126 + y, 0.21, 0.347, 1.392 + y, 0.213, 0.038, gold)
    gem(0.347, 1.428 + y, 0.212, 0.151, grove ? green : ember ? flame : team)
  }
}
