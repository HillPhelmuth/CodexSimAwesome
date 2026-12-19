// Bake menu art from the very same miniatures used by the instanced renderer.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import process from 'node:process'
import { Buffer } from 'node:buffer'
const host = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-portraits',
  server: { host: '127.0.0.1', port: 0, open: false },
  optimizeDeps: { include: ['three'] },
})
await host.listen()
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p))
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(host.resolvedUrls.local[0] + 'src/game/catalog.js')
  const sheets = await page.evaluate(async () => {
    const { model } = await import('/src/game/models.js')
    const T = await import('/node_modules/three/build/three.module.js')
    const { types } = await import('/src/game/catalog.js')
    const output = [],
      side = 184
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(side * 2, side * 2)
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50)
    const sun = new T.DirectionalLight('#ffe6c5', 2.6),
      rim = new T.DirectionalLight('#8bcaff', 3)
    sun.position.set(-4, 7, 6)
    rim.position.set(3, 5, -4)
    scene.add(sun, rim, new T.HemisphereLight(0xfff8ed, 0xb9cbde, 1.68))
    const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })
    for (let f = 0; f < 3; f++) {
      const sheet = document.createElement('canvas')
      sheet.width = 5 * side
      sheet.height = 4 * side
      const ctx = sheet.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      for (const [index, name] of [...types, 0, 1, 2, 3, 4, 5, 6, 7, 8].entries()) {
        const shape = model(name, f, '#1788dc')
        const mesh = new T.Mesh(shape, mat)
        scene.add(mesh)
        cam.position.set(index < 10 ? 4 : 3, index < 10 ? 5 : 2.9, 8)
        cam.lookAt(0, 0, 0)
        cam.updateMatrixWorld()
        const bounds = new T.Box3(),
          v = new T.Vector3(),
          pos = shape.attributes.position
        for (let j = 0; j < pos.count; j++)
          bounds.expandByPoint(v.fromBufferAttribute(pos, j).applyMatrix4(cam.matrixWorldInverse))
        const center = bounds.getCenter(new T.Vector3()),
          size = bounds.getSize(new T.Vector3()),
          r = 0.529 * Math.max(size.x, size.y)
        cam.left = center.x - r
        cam.right = center.x + r
        cam.top = center.y + r
        cam.bottom = center.y - r
        cam.updateProjectionMatrix()
        renderer.render(scene, cam)
        ctx.drawImage(renderer.domElement, (index % 5) * side, Math.floor(index / 5) * side, side, side)
        scene.remove(mesh)
        shape.dispose()
      }
      output.push(sheet.toDataURL('image/webp', 0.955).split(',')[1])
    }
    renderer.dispose()
    return output
  })
  for (const [f, bytes] of sheets.entries())
    await writeFile('public/miniatures-' + f + '.webp', Buffer.from(bytes, 'base64'))
} finally {
  await browser.close()
  await host.close()
}
