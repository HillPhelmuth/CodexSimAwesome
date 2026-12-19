import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mat } from './mesh.js'

// Two rings of spectators. One draw per material for the entire section.
export async function gallery(scene, actors) {
  const { scene: source } = await new GLTFLoader().loadAsync('/media/fan.glb')
  const piece = (n) => source.getObjectByName(n).geometry
  const skin = (i) => actors[i].root.getObjectByName('Athlete').material.map
  const clock = { value: 0 },
    level = { value: 0 }
  const stand = new T.Group()
  scene.add(stand)
  function section(key, material) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { clock, level })
      shader.vertexShader =
        'uniform float clock,level;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       float id=instanceMatrix[3].x*7.35+instanceMatrix[3].z*5.4;
       float wave=sin(clock*(3.+cos(id))+id);
       float amount=smoothstep(.22,.88,level+sin(id*3.1)*.31);
       float arms=smoothstep(.185,.245,abs(position.x));
       float elbow=clamp((1.315-position.y)*4.,0.,1.);
       float lift=amount*(.62+.24*wave);
       float a=arms*(lift*2.8+.26)*elbow;
       vec2 limb=position.yz-vec2(1.29,.015);
       transformed.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*limb+vec2(1.29,.015);
       transformed.x+=.029*wave*(position.y-.9);
       transformed.y+=amount*(.05+.044*wave);
       transformed.z+=.032*cos(clock*2.+id)*(position.y-.9);
     `,
        )
    }
    const group = new T.InstancedMesh(piece(key), material, 148)
    stand.add(group)
    return group
  }
  const shirt = section('Shirt', mat(0xffffff, 0.83))
  const hair = section(
    'Crop',
    mat(0x241915, 0.7, 0, {
      map: actors[1].root.getObjectByName('Hair').material.map,
      alphaTest: 0.52,
      side: T.DoubleSide,
    }),
  )
  const faces = [0, 1].map((i) => section('Athlete', mat(0x494954, 0.82, 0, { map: skin(i) })))
  const colors = [0x0c1221, 0x22141a, 0x494c58, 0x161c28, 0x29313a, 0x443e37]
  const dummy = new T.Object3D()
  const random = (i) => Math.abs(Math.sin(i * 123.46 + 4) * 21578.9) % 1
  let n = 0
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 78; i++) {
      const a = ((i + 0.42 * row) * Math.PI) / 39
      if (Math.abs(Math.cos(a)) < 0.16) continue
      const radius = 7.93 + 1.41 * row + 0.21 * random(i)
      dummy.position.set(
        Math.sin(a) * radius,
        -1.326 + 0.37 * row + random(n + 342) * 0.19,
        Math.cos(a) * radius,
      )
      dummy.rotation.set(0.12 * random(n + 1), a + Math.PI + 0.57 * (random(n + 21) - 0.5), 0, 'YXZ')
      dummy.scale.set(0.91 + random(n + 2) * 0.21, 0.94 + random(n + 54) * 0.15, 1)
      dummy.updateMatrix()
      shirt.setMatrixAt(n, dummy.matrix)
      shirt.setColorAt(n, new T.Color(colors[Math.floor(random(n + 23) * colors.length)]))
      const face = faces[n % 2]
      face.setMatrixAt(n >> 1, dummy.matrix)
      face.setColorAt(n >> 1, new T.Color().setScalar(0.34 + random(n) * 0.66))
      if (random(n + 3) > 0.31) hair.setMatrixAt(n, dummy.matrix)
      else hair.setMatrixAt(n, new T.Matrix4().makeScale(0, 0, 0))
      n++
    }
  return (game, quality) => {
    level.value = game.energy
    clock.value = game.time
    const size = quality > 0.78 ? n : n / 2
    shirt.count = hair.count = Math.floor(size)
    faces[0].count = Math.ceil(size / 2)
    faces[1].count = Math.floor(size / 2)
  }
}
