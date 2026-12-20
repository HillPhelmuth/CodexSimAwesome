import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import {
  Axe,
  Bird,
  Bomb,
  Bug,
  Crown,
  Dog,
  Shield,
  Sprout,
  WandSparkles,
  Footprints,
  Rotate3D,
} from 'lucide-react'
import { enemies, enemyHealth, maps, wavePlan } from './game/content.js'
import { enemyModel, poseCreature } from './game/creatures.js'

const icons = {
  drone: Bug,
  runner: Dog,
  raider: Axe,
  climber: Footprints,
  sapper: WandSparkles,
  gunner: Bomb,
  drake: Bird,
  brute: Shield,
  mender: Sprout,
  boss: Crown,
}
const entries = Object.keys(enemies).flatMap((type) =>
  type === 'boss'
    ? maps.map(({ boss }, map) => ({ type, map, name: boss }))
    : [{ type, name: enemies[type].name }],
)

// One renderer for the whole guide, even while switching between entries.
// Use private materials here so closing the preview cannot dispose battle textures.
function Exhibit({ entry }) {
  const canvas = useRef(null),
    stage = useRef(null)
  useEffect(() => {
    const el = canvas.current
    if (!el.getContext('webgl2', { alpha: true, antialias: true })) return
    const renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
    const scene = new T.Scene()
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    const key = new T.DirectionalLight(0xffebc3, 3.94)
    key.position.set(12, 22, 19)
    const rim = new T.DirectionalLight(0x90eaff, 3.1)
    rim.position.set(-9, 5, -15)
    scene.add(key, rim, new T.HemisphereLight(0xd9edff, 0xef9da2, 1.64))
    const tex = new T.TextureLoader().load(document.getElementById('brush').content)
    tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    const armor = new T.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.62 })
    armor.color.setScalar(1.62)
    const lens = new T.MeshBasicMaterial({ vertexColors: true })
    stage.current = { renderer, scene, camera, armor, lens }
    return () => {
      renderer.dispose()
      tex.dispose()
      armor.dispose()
      lens.dispose()
      stage.current = null
    }
  }, [])
  useEffect(() => {
    if (!stage.current) return
    const { scene, renderer, camera, armor, lens } = stage.current
    const el = canvas.current
    const { type, map } = entry
    const model = enemyModel(type, map)
    model.traverse((m) => {
      if (m.isMesh) m.material = m.material.isMeshStandardMaterial ? armor : lens
    })
    scene.add(model)
    // Frame the full sweep of the wings, legs and tail, including side views.
    const bounds = new T.Box3()
    for (let i = 0; i < 8; i++) {
      poseCreature(model, {
        type,
        age: i * 0.186,
        stride: i * 0.37,
        strike: 0,
        armor: type === 'boss',
      })
      model.rotation.y = (i * Math.PI) / 4
      bounds.expandByObject(model, true)
    }
    const { y } = bounds.getCenter(new T.Vector3())
    const size = bounds.getSize(new T.Vector3())
    camera.position.set(0, y + 2.8, 19)
    camera.lookAt(0, y, 0)
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el
      if (!w || !h) return
      const radius =
        Math.max(size.y * 1.14 + size.z * 0.1, (Math.max(size.x, size.z) * 1.07 * h) / w) * 0.5
      camera.top = radius
      camera.bottom = -radius
      camera.right = (radius * w) / h
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(w, h, false)
    })
    resize.observe(el)
    let angle = type === 'runner' || type === 'climber' || map === 3 ? -0.76 : -0.39
    let rotated = false
    function grab(e) {
      el.setPointerCapture(e.pointerId)
      rotated = true
    }
    function rotate(e) {
      if (el.hasPointerCapture(e.pointerId)) angle += e.movementX * 0.015
    }
    el.addEventListener('pointerdown', grab)
    el.addEventListener('pointermove', rotate)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    renderer.setAnimationLoop((now) => {
      const t = still ? 0.5 : (now - start) * 0.001
      model.rotation.y = angle + (rotated ? 0 : 0.245 * Math.sin(t * 0.88))
      poseCreature(model, {
        type,
        age: t,
        strike: 0,
        stride: 0.23 + t * 0.94,
        armor: type === 'boss',
      })
      renderer.render(scene, camera)
    })
    return () => {
      renderer.setAnimationLoop(null)
      el.removeEventListener('pointerdown', grab)
      el.removeEventListener('pointermove', rotate)
      resize.disconnect()
      scene.remove(model)
      model.traverse((m) => m.geometry?.dispose())
    }
  }, [entry])
  return (
    <div className="exhibit">
      <canvas ref={canvas} aria-label={entry.name + ' model'} />
      <span>
        <Rotate3D size={16} /> Drag to turn
      </span>
    </div>
  )
}

export default function Bestiary({ game }) {
  const plan = game && wavePlan(game.map, game.wave, game.rules)
  const counts = new Map()
  if (plan)
    for (const id of [...plan.gate, ...plan.rifts.flat()]) counts.set(id, (counts.get(id) || 0) + 1)
  const list = plan
    ? entries.filter(({ type, map }) => counts.has(type) && (type !== 'boss' || map === game.map))
    : entries
  const [index, select] = useState(0)
  const entry = list[index]
  const { type, name, map } = entry
  const data = enemies[type]
  return (
    <div className="bestiary">
      <div className="roster">
        <small>
          {plan
            ? plan.gate.length + plan.rifts.length * 2 + ' enemies · ' + list.length + ' types'
            : 'Enemies & bosses'}
        </small>
        <div className="species">
          {list.map((item, i) => {
            const Icon = icons[item.type]
            return (
              <button key={item.name} aria-pressed={index === i} onClick={() => select(i)}>
                <Icon
                  size={18}
                  color={'#' + enemies[item.type].color.toString(16).padStart(6, '0')}
                />
                {item.name}
                {plan && <b>×{counts.get(item.type)}</b>}
              </button>
            )
          })}
        </div>
        <p>
          {plan
            ? plan.gate.length + ' at the gates · ' + plan.rifts.length * 2 + ' from rifts'
            : 'Orange rifts send pairs of attackers past your front line. Check the routes before each wave.'}
        </p>
      </div>
      <article className="specimen">
        <Exhibit entry={entry} />
        <h3>{name}</h3>
        <small>
          {data.role}
          {game
            ? ' · ' + enemyHealth(type, game.map, game.wave, game.rules) + ' HP'
            : map !== undefined
              ? ' · ' + maps[map].name
              : ''}
        </small>
        <p>
          {map !== undefined && maps[map].tip + ' '}
          {data.hint}
        </p>
      </article>
    </div>
  )
}
