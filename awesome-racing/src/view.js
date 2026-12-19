import * as T from 'three'
import { lightMap, glowMap, makeCar } from './car'
import { makeWorld } from './world'
import { paints, cars as specs } from './race'
export function createView(host) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const canvas = renderer.domElement
  host.append(canvas)
  const camera = new T.PerspectiveCamera(28, 1, 0.065, 840)
  const scene = new T.Scene(),
    glow = glowMap()
  scene.environment = lightMap()
  const sky = new T.HemisphereLight(0xe4edff, 0x626479, 1.38)
  const key = new T.DirectionalLight(0xffe0cd, 2.8),
    fill = new T.DirectionalLight(0xc4daff, 1.94)
  key.position.set(3, 5, 4)
  fill.position.set(-4, 3, -5)
  scene.add(sky, key, fill)
  const cars = specs.map((_, id) => makeCar(id, glow))
  for (const car of cars) scene.add(car.root)
  const mirror = document.createElement('canvas')
  host.prepend(mirror)
  mirror.style.opacity = 0.26
  mirror.style.filter = 'blur(3px)'
  mirror.style.maskImage = 'linear-gradient(transparent 54%,black 66%,transparent 84%)'
  let W = 0,
    H = 0,
    lastQ = 0,
    world
  function draw(frame, ui) {
    let { a, b } = frame
    const { prefs, mode, angle, quality } = ui,
      garage = mode === 'garage'
    let w = host.clientWidth,
      h = host.clientHeight
    if (w < 1 || h < 1) return
    const q = garage || mode === 'photo' ? 1 : quality
    if (w !== W || h !== H || q !== lastQ) {
      W = w
      H = h
      lastQ = q
      let scale = Math.min(
        devicePixelRatio,
        Math.sqrt((garage || mode === 'photo' ? 3900000 : 2073600) / (w * h)),
      )
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
      camera.aspect = w / h
    }
    const model = cars[a.id],
      rival = cars[b.id]
    model.style(prefs.paint, prefs.wheel)
    const other = specs[b.id]
    rival.style(
      prefs.paint === other.paint ? (other.paint + 2) % paints.length : other.paint,
      other.wheel,
    )
    for (const car of cars) car.root.visible = false
    camera.clearViewOffset()
    mirror.style.display = garage ? 'block' : 'none'
    rival.root.visible = !garage
    model.root.visible = true
    if (garage) {
      if (world) {
        world.group.visible = false
        world.overlay.style.display = 'none'
      }
      scene.background = null
      scene.fog = null
      scene.environmentIntensity = 1.55
      key.intensity = 2.8
      sky.intensity = 1.38
      fill.intensity = 1.94
      model.root.position.set(0, 0, 0)
      model.root.rotation.set(0, 0, 0)
      model.strength.value = 0
      model.shadow.visible = true
      model.update(a)
      const portrait = w / h <= 1.2
      const distance = Math.max(6.55, 4.88 / (portrait ? 0.91 : 0.626) / ((0.445 * w) / h))
      camera.fov = 25
      camera.position.set(
        -Math.sin(angle) * distance,
        0.56 + distance * 0.155,
        -Math.cos(angle) * distance,
      )
      camera.lookAt(0, 0.56, 0)
      camera.setViewOffset(w, h, portrait ? 0 : -w * 0.149, -h * 0.017, w, h)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      mirror.width = w
      mirror.height = h
      const ctx = mirror.getContext('2d')
      ctx.translate(0, h * 1.032 + (2.47 * h) / distance)
      ctx.scale(1, -1)
      ctx.drawImage(canvas, 0, 0, w, h)
    } else {
      if (world?.track !== frame.track) {
        world?.dispose()
        world = makeWorld({ scene, renderer, sky, key, fill, track: frame.track })
      }
      world.group.visible = true
      world.overlay.style.display = 'block'
      world.draw(frame, ui, camera, model, rival)
      renderer.render(scene, camera)
      world.effects(frame, ui, camera)
    }
  }
  return {
    draw,
    capture() {
      const c = document.createElement('canvas')
      c.width = canvas.width
      c.height = canvas.height
      const ctx = c.getContext('2d')
      ctx.drawImage(canvas, 0, 0)
      ctx.drawImage(world.overlay, 0, 0, c.width, c.height)
      return c.toDataURL()
    },
    dispose() {
      world?.dispose()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
      scene.environment.dispose()
      glow.dispose()
      renderer.dispose()
      canvas.remove()
      mirror.remove()
    },
  }
}
