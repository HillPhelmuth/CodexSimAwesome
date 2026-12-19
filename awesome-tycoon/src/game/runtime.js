import { catalog as C, key, tiers, landCost, money } from './catalog.js'
import { copyArea, layout } from './layout.js'
import { step, dispatch, restore, serialize, createGame, find } from './sim.js'
import { sound } from './audio.js'
import { createView } from './view.js'

const prefix = 'neon-midway:v1:'
function load(k) {
  try {
    return localStorage.getItem(prefix + k)
  } catch {
    return null
  }
}
function fresh() {
  try {
    return restore(load('auto' + load('mode')))
  } catch {
    return createGame()
  }
}
export function runtime() {
  const prefs = { sound: true, crowd: 0.56, effects: 0.64, low: false, guide: true }
  try {
    Object.assign(prefs, JSON.parse(load('prefs')))
  } catch {
    /* reset invalid settings */
  }
  const u = {
    g: fresh(),
    prefs,
    refresh() {},
    view: null,
    panel: '',
    tool: null,
    rot: 0,
    selected: null,
    layer: null,
    minimized: false,
    tab: 'Team',
    role: 'Operator',
    saveName: 'My midway',
    slot: 0,
    blueprint: [],
    plot: 4,
    graph: 'Profit',
  }
  const audio = sound(u)
  u.set = (props) => {
    Object.assign(u, props)
    u.refresh()
  }
  u.storage = (k, data) => {
    try {
      localStorage.setItem(prefix + k, data)
      return true
    } catch {
      u.notice('Storage full · save unavailable', true)
      return false
    }
  }
  u.pref = (k, v) => {
    prefs[k] = v
    u.storage('prefs', JSON.stringify(prefs))
    if (k === 'sound' && v) audio.unlock()
    u.refresh()
  }
  u.notice = (text, error = false) => {
    u.message = { text, error, until: performance.now() + 2650 }
    if (error) audio.cue('error')
    u.refresh()
  }
  u.save = (auto = false) => {
    const mode = u.g.mode
    if (auto) {
      u.storage('mode', mode)
      u.storage('auto' + mode, serialize(u.g))
    } else if (
      u.storage(
        mode + u.slot,
        JSON.stringify({
          name: u.saveName || 'My midway',
          game: serialize(u.g),
          day: Math.floor(u.g.time / 120) + 1,
        }),
      )
    )
      u.notice('Park saved')
  }
  u.saved = (mode, slot) => {
    try {
      return JSON.parse(load(mode + slot))
    } catch {
      return null
    }
  }
  u.replace = (g) => {
    u.g = g
    u.plot = 4
    u.layer = null
    u.minimized = false
    u.follow = false
    u.target = null
    u.clear()
    u.view?.control('home')
    u.save(true)
    u.refresh()
  }
  u.start = (o) => {
    u.save(true)
    u.replace(createGame(o))
    u.notice(o.sandbox ? 'Sandbox ready' : 'Welcome to Neon Midway!')
  }
  u.load = (mode, slot) => {
    try {
      const value = slot === -1 ? load('auto' + mode) : u.saved(mode, slot)?.game
      const restored = restore(value)
      u.replace(restored)
      u.notice('Park loaded')
    } catch {
      u.notice('No readable save in this slot', true)
    }
  }
  u.action = (type, args = {}) => {
    const error = dispatch(u.g, { type, ...args })
    if (error) {
      u.notice(error, true)
      return false
    }
    audio.cue(type === 'build' ? 'build' : type === 'opening' || type === 'research' ? 'win' : 'tap')
    if (type === 'opening') u.clear()
    u.refresh()
    return true
  }
  u.clear = () => {
    Object.assign(u, { panel: '', selected: null, tool: null, follow: false, rot: 0 })
    u.refresh()
  }
  u.cancel = () => {
    if (u.tool) {
      u.tool = null
      u.rot = 0
    } else if (u.panel || u.selected) u.clear()
    else if (u.layer) u.layer = null
    else u.open('Menu')
    u.refresh()
  }
  u.open = (name) => {
    const same = u.panel === name
    u.clear()
    audio.cue('tap')
    if (!same) {
      u.panel = name
      if (name === 'Expand') {
        u.tool = 'land'
        u.view?.control('expand')
      }
      if (name === 'Menu') u.menuTab = 'Game'
    }
    u.refresh()
  }
  u.build = (tool, id) => {
    const c = C[tool]
    if (c?.tier && !u.g.options.unlocked && u.g.visits < [0, 100, 300, 560][c.tier])
      return u.notice('Unlock at ' + tiers[c.tier])
    if (tool === 'paste' && !u.g.clipboard.length) return u.notice('Copy a selection first', true)
    u.tool = tool
    u.target = id
    u.rot = tool === 'move' ? find(u.g, id).rot : 0
    u.follow = false
    u.selected = null
    if (!c) u.panel = ''
    audio.cue('tap')
    u.refresh()
  }
  u.command = (args) => ({ ...args, tool: u.tool, id: u.target, rot: u.rot, items: u.g.clipboard })
  u.place = ({ x, z, from }) => {
    const g = u.g
    if (u.tool === 'copy') {
      g.clipboard = copyArea(g, from, { x, z })
      if (g.clipboard.length) {
        u.tool = 'paste'
        u.notice(g.clipboard.length + ' pieces copied')
      } else u.notice('Drag over paths or buildings', true)
      return
    }
    const original = u.tool,
      target = u.target
    if (u.action('build', u.command({ x, z, from }))) {
      if (['move', 'inlet', 'outlet'].includes(original)) {
        u.clear()
        u.select(target)
      }
      if (original === 'land') {
        u.clear()
        u.view.control('locate', { x, z })
        u.notice('Plot purchased · connect a path to your gate')
      }
      if (C[original]?.role) {
        const b = layout(g).doors[g.lastBuild]
        u.notice(
          b?.ok
            ? 'Hire or assign a ' + C[original].role.toLowerCase()
            : 'Add a path beside the building',
        )
      }
    }
  }
  u.select = (id, p, locate = false) => {
    u.clear()
    if (id && find(u.g, id)) {
      u.selected = id
      u.panel = 'Inspect'
      if (locate) u.view.control('locate', find(u.g, id))
    } else if (p) {
      const k = key(p.x, p.z)
      if (u.g.litter[k]) u.action('send', { cell: k })
    }
    u.refresh()
  }
  u.title = () =>
    C[u.tool]?.name ||
    {
      copy: 'Drag to copy',
      paste: 'Paste blueprint',
      erase: 'Demolish',
      move: 'Move building',
      inlet: 'Set entrance',
      outlet: 'Set exit',
      land: 'Buy land · ' + money(u.g.options.free ? 0 : landCost(u.g)),
    }[u.tool]
  u.keydown = (e) => {
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey
    if (u.panel === 'Menu' && k !== 'escape') return
    if (ctrl && ['c', 'v', 'z', 'y'].includes(k)) {
      e.preventDefault()
      if (k === 'z' || k === 'y') u.action(k === 'z' && !e.shiftKey ? 'undo' : 'redo')
      else u.build(k === 'c' ? 'copy' : 'paste')
    } else if (k === 'escape') u.cancel()
    else if (k === ' ' || ['1', '2', '3'].includes(k)) {
      e.preventDefault()
      u.action('speed', { value: k === ' ' ? (u.g.speed ? 0 : 1) : 2 ** (+k - 1) })
    } else if (k === 'r' && u.tool) {
      u.rot = (u.rot + 1) % 4
      u.refresh()
    } else if (k === 'delete' && u.selected && find(u.g, u.selected)?.type) u.build('erase')
  }
  u.mount = (container, refresh) => {
    u.refresh = refresh
    try {
      u.view = createView(container, u)
    } catch (err) {
      u.error = err.message
      refresh()
      return
    }
    let frame,
      last = performance.now(),
      lastPaint = 0,
      lastUI = 0,
      saveAt = last
    function run(now) {
      const dt = document.hidden ? 0 : Math.max(0, Math.min(0.55, (now - last) / 1000))
      last = now
      if (u.g.speed && !u.g.bankrupt && u.panel !== 'Menu') {
        const before = u.g.news[0]?.id
        step(u.g, dt * u.g.speed)
        const latest = u.g.news[0]
        if (latest && latest.id !== before && latest.kind === 'unlock') u.notice(latest.message)
      }
      if (now - lastPaint >= 1000 / (prefs.low ? 30 : 75)) {
        u.view.render((now - lastPaint) / 1000)
        lastPaint = now
      }
      if (now - lastUI > 175) {
        if (u.message && u.message.until < now) u.message = null
        if (u.panel === 'Inspect' && !find(u.g, u.selected)) u.clear()
        audio.update(u.g)
        refresh()
        lastUI = now
      }
      if (now - saveAt > 15000) {
        saveAt = now
        u.save(true)
      }
      frame = requestAnimationFrame(run)
    }
    const save = () => u.save(true)
    const hide = () => {
      last = performance.now()
      if (document.hidden) save()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', save)
    window.addEventListener('pointerdown', audio.unlock)
    frame = requestAnimationFrame(run)
    return () => {
      cancelAnimationFrame(frame)
      u.view.destroy()
      audio.close()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', save)
      window.removeEventListener('pointerdown', audio.unlock)
    }
  }
  return u
}
