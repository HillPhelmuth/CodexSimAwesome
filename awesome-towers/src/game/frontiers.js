import * as T from 'three'
import { part, jewel, bake, group, ink, gold, brass } from './models.js'

function pine(parent, x, y, z, h) {
  part(parent, 'cyl', 0x432b34, x, y + 0.19 * h, z, 0.093 * h, 0.38 * h, 0.093 * h)
  for (let j = 0; j < 4; j++) {
    const width = h * (0.54 - 0.079 * j),
      level = y + h * (0.33 + 0.18 * j)
    part(parent, 'cone', j % 2 ? 0x135169 : 0x103954, x, level, z, width, 0.43 * h, width, 0, 0, j)
    part(
      parent,
      'cone',
      0xe3fcff,
      x,
      level + 0.06 * h,
      z,
      width * 0.91,
      0.389 * h,
      width * 0.91,
      0,
      0,
      j + 0.19,
    )
  }
}
function pass(world) {
  const { upper, bottom, arena: a } = world
  const z = a.cross,
    h = a.h
  const b = a.snowbank
  const snow = (world.snow = group(bottom, b.p.x, 0, b.p.z))
  part(snow, 'box', 0xbadffa, 0, 1.43, 0, b.size.x, 2.85, b.size.z)
  for (let j = -6; j <= 6; j++) {
    part(snow, 'rock', 0xf3fffe, j * 0.58, 2.747, 0, 1.04, 0.87 + 0.3 * Math.sin(j * 5), 2.25)
    part(snow, 'gem', 0x88deff, j * 0.565, 1.48, 1, 0.61, 3.17, 0.465, j * 0.036)
  }
  bake(snow).castShadow = true
  for (const k of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      pine(bottom, k * (22.6 + Math.sin(j * 7)), 3.7, -24 + j * 4, 4.7 + 2 * Math.cos(j * 4))
      part(bottom, 'rock', 0xdeefff, k * 21.93, -0.49, -24 + j * 4, 2.38, 2.56, 6.41)
    }
    for (const p of [-19, -8, -2, 6, 15]) {
      pine(bottom, k * (14.23 + Math.cos(p)), 0, p, 5 + Math.sin(p) * 1.42)
    }
    for (const p of [-6, 3.5]) {
      const x = p < 0 ? 4.8 : 16
      part(bottom, 'rock', 0xe3f7ff, k * x, p < 0 ? 1.94 : 4.67, p, p < 0 ? 2.3 : 3.2, 0.635, 3.65)
    }
    for (const p of [-10, z, 10]) {
      part(upper, 'rock', 0xe9ffff, k * a.side, h, p, 4.09, 0.46, 2.66)
      for (let j = 0; j < 4; j++) {
        const x = k * (a.side - 2.12 + j * 0.34)
        part(
          upper,
          'cone',
          j % 2 ? 0x55b1fb : 0xb9efff,
          x,
          h - 0.54,
          p + 1.826,
          0.422,
          1.3 + Math.sin(j * 3.6),
          0.401,
          Math.PI,
        )
      }
    }
    for (let j = 0; j < 20; j++) {
      const x = k * (0.25 + j * 0.387)
      part(
        upper,
        'rock',
        0xf1ffff,
        x,
        h + 0.033,
        z + 2.05,
        0.94,
        0.366 + 0.177 * Math.sin(j * 41),
        1.01,
      )
      const len = 0.33 + 0.97 * (Math.sin(j * 8.15 + k) + 1) * 0.5
      part(
        upper,
        'cone',
        j % 3 ? 0x87d7ff : 0xcfffff,
        x,
        h - 0.84 - len * 0.47,
        z + 2.292,
        0.288,
        len,
        0.275,
        Math.PI,
      )
    }
    for (let j = 0; j < 8; j++) {
      const x = k * (4.58 + Math.sin(j * 2.7) * 0.42)
      const p = -18 + j * 4.48
      part(bottom, 'rock', 0xdbeafa, x, -0.095, p, 1.31, 0.551, 2.417)
      for (let i = -1; i <= 1; i++)
        part(
          bottom,
          'gem',
          i === 0 ? 0x5aacf9 : 0xa5eaff,
          x + 0.28 * i,
          0.295,
          p,
          0.397,
          1.27 - 0.5 * Math.abs(i),
          0.487,
          -i * 0.33,
        )
    }
    jewel(upper, 0x42dfff, k * 5.34, h - 0.421, z + 2.56, 0.42, 0.798)
  }
}

function crown(world) {
  const { upper, bottom, arena: a } = world
  const lava = (world.lava = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 flow;
      void main(){
        flow=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 flow;
      uniform float time;
      void main(){
        float x=flow.x*18.,y=flow.y*14.+time*3.;
        float heat=.56+.28*sin(x+sin(y+.521*x))+.15*cos(x*2.32+y*.85)+.05*cos(y*4.);
        vec3 col=mix(vec3(.47,.019,.006),vec3(1.,.67,.024),smoothstep(.13,.99,heat));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }))
  for (const p of a.vents) {
    part(bottom, 'cyl', ink, p.x, 0.021, p.z, 2.22, 0.038, 2.22)
    part(bottom, 'disc', lava, p.x, 0.051, p.z, 1.85, 1.85, 1.85, 0, -Math.PI / 2)
    part(bottom, 'ring', brass, p.x, 0.068, p.z, 2.16, 2.16, 1, 0, Math.PI / 2)
    for (let i = -2; i <= 2; i++)
      part(
        bottom,
        'box',
        0x37213a,
        p.x + i * 0.352,
        0.076,
        p.z,
        0.175,
        0.058,
        1.862 - i * i * 0.159,
      )
  }
  for (const k of [-1, 1]) {
    for (let j = 0; j < 17; j++) {
      const y = 4.74 + Math.sin(j * 8.5) * 2.1
      part(
        bottom,
        'cyl',
        j % 2 ? 0x512835 : 0x34233b,
        k * 23,
        y * 0.72,
        j * 3 - 25,
        2.764,
        y * 1.77,
        3.85,
      )
      if (j % 3 === 0)
        part(bottom, 'box', lava, k * 21.64, y * 0.697, j * 3 - 25, 1.217, y * 1.41, 1.499)
    }
    for (const z of [-17, -9, 1, 10, 16]) {
      const x = k * (7.69 + 0.55 * Math.cos(z))
      part(bottom, 'rock', 0x43263c, x, -0.113, z, 2.25, 0.913, 2.36)
      for (let j = -1; j <= 1; j++) {
        part(
          bottom,
          'gem',
          j === 0 ? 0xa5182f : 0x6a233d,
          x + j * 0.46,
          0.849,
          z,
          0.782,
          3.845 - Math.abs(j) * 1.377,
          0.852,
          -j * 0.24,
        )
      }
      jewel(bottom, 0xff4309, x, 0.905, z + 0.222, 0.49, 2.723)
    }
    for (const p of [a.cross, 6]) {
      const h = a.h
      for (let j = 0; j < 6; j++) {
        const x = k * (1.19 + 1.39 * j)
        part(upper, 'box', brass, x, h - 0.489, p + 1.98, 0.186, 1.004, 0.222)
        part(upper, 'gem', gold, x, h - 0.566, p + 2.12, 0.32, 0.72, 0.373)
      }
      part(upper, 'box', 0x311827, k * 4.526, h - 0.38, p + 1.565, 9.032, 0.714, 0.82)
      part(upper, 'box', lava, k * 4.526, h - 0.322, p + 2.014, 9.032, 0.138, 0.115)
      part(upper, 'box', brass, k * 4.526, h - 0.722, p + 2.014, 9.032, 0.146, 0.191)
      for (const x of [5, 8.5]) {
        part(upper, 'cup', 0x442539, k * x, h + 0.35, p, 0.976, 0.8, 0.976)
        part(upper, 'cyl', gold, k * x, h + 0.731, p, 1.075, 0.124, 1.075)
        jewel(upper, 0xff211b, k * x, h + 1.396, p, 0.823, 1.732)
      }
    }
  }
}

export function decorate(world) {
  if (world.arena.map === 3) pass(world)
  if (world.arena.map === 4) crown(world)
}
