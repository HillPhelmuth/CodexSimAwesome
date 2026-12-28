import { Sound } from './audio.js'
import { levels, difficultyIndex } from './difficulty.js'
export const defaults = {
  camera: 'Broadcast',
  difficulty: levels[0].name,
  difficultyVersion: 2,
  graphics: 'Auto',
  blood: true,
  flash: 0.74,
  shake: 0.51,
  volume: 0.75,
  muted: false,
  player: 0,
}
export function readPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem('ringside-settings')) || {}
    // Legacy saves included the old default even if only sound was changed.
    if (!saved.difficultyVersion && saved.difficulty === 'Contender') delete saved.difficulty
    return { ...defaults, ...saved, difficulty: levels[difficultyIndex(saved.difficulty)].name }
  } catch {
    return { ...defaults }
  }
}
const punches = ['KeyJ', 'KeyK', 'KeyU', 'KeyI']
export function controller(pad, old = []) {
  const held = (i) => !!pad?.buttons[i]?.pressed
  const press = (i) => held(i) && !old[i]
  const axis = (i) => (Math.abs(pad?.axes[i] || 0) > 0.21 ? pad.axes[i] : 0)
  const taps = [2, 3, 0, 1].flatMap((button, punch) => (press(button) ? [{ punch, body: held(6) }] : []))
  return {
    held,
    press,
    buttons: pad?.buttons.map((b) => b.pressed) || [],
    move: {
      forward: -axis(1),
      strafe: -axis(0),
      body: held(6),
      guard: held(7),
      feint: press(10),
      slip: press(4) ? 1 : press(5) ? -1 : 0,
      punch: taps[0]?.punch ?? null,
      taps,
    },
  }
}
export function runtime(canvas, update, publish) {
  let game,
    arena,
    sound,
    screen = 'home',
    last = 0,
    acc = 0,
    hudAt = 0,
    disposed = false,
    keys = {},
    queued = {},
    pad = [],
    lastStick = 0
  let settings = readPrefs(),
    frame
  const screenTo = (name) => {
    screen = name
    keys = {}
    queued = {}
    acc = 0
    update(name)
    document.activeElement?.blur()
    if (game && name !== 'play' && name !== 'result') sound?.ctx.suspend()
    else sound?.ctx.resume()
  }
  const wake = () => {
    if (!sound && window.AudioContext) {
      sound = new Sound()
      sound.update(game, settings)
    }
  }
  const change = (patch) => {
    settings = { ...settings, ...patch }
    if (game && patch.difficulty) game.setDifficulty(difficultyIndex(settings.difficulty))
    try {
      localStorage.setItem('ringside-settings', JSON.stringify(settings))
    } catch {
      /* preferences are optional */
    }
    sound?.update(game, settings)
    return settings
  }
  const toggleCam = () =>
    change({ camera: settings.camera === 'Broadcast' ? 'First person' : 'Broadcast' })
  async function start() {
    if (screen === 'loading') return
    wake()
    sound?.ctx.resume()
    game?.dispose()
    game = null
    screenTo('loading')
    try {
      const [{ Bout }, { physicsReady }, stage] = await Promise.all([
        import('./game.js'),
        import('./fall.js'),
        import('./arena.js'),
      ])
      const [, view] = await Promise.all([physicsReady, arena || stage.stage(canvas), sound?.ready])
      if (disposed) {
        view.dispose()
        return
      }
      arena = view
      arena.reset()
      game = new Bout({
        player: settings.player,
        difficulty: difficultyIndex(settings.difficulty),
        seed: Math.random() * 4294967295,
      })
      game.step()
      arena.draw(game, settings, 0.016)
      publish(game, settings)
      screenTo('play')
      last = performance.now()
    } catch (e) {
      console.error(e)
      screenTo('error')
    }
  }
  function action(key) {
    if (screen === 'loading') return
    wake()
    if (key === 'start') return start()
    if (key === 'home') {
      game?.dispose()
      game = null
      publish(null, settings)
      screenTo('home')
      sound?.update(null, settings)
      return
    }
    if (key === 'back')
      return action(
        screen === 'play'
          ? 'pause'
          : screen === 'pause'
            ? 'play'
            : game && screen !== 'result'
              ? 'pause'
              : 'home',
      )
    if (['pause', 'play', 'controls', 'settings', 'select', 'difficulty'].includes(key)) screenTo(key)
    if (key === 'skip') game?.skip()
    if (key === 'camera') toggleCam()
    if (key === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen()?.catch(() => {})
    }
    if (['Swelling', 'Bleeding', 'Recovery'].includes(key)) game?.care(key)
    if (game) publish(game, settings)
  }
  const menu = (code) => {
    const els = [...document.querySelectorAll('[data-nav]:not(:disabled)')]
    if (!els.length) return
    const index = els.indexOf(document.activeElement)
    const next = code === 'ArrowDown' || code === 'ArrowRight'
    if (code === 'Enter') els[Math.max(0, index)].click()
    else if (document.activeElement.type === 'range' && ['ArrowLeft', 'ArrowRight'].includes(code)) {
      const el = document.activeElement
      if (next) el.stepUp()
      else el.stepDown()
      el.dispatchEvent(new Event('input', { bubbles: true }))
    } else
      els[
        index < 0 ? (next ? 0 : els.length - 1) : (index + (next ? 1 : -1) + els.length) % els.length
      ].focus()
  }
  // Retain order and target if multiple key presses arrive before a render.
  const tap = (punch, body) => {
    if (game?.phase !== 'fight') return
    queued.taps ??= []
    if (queued.taps.length < 3) queued.taps.push({ punch, body: !!body })
  }
  const keydown = (e) => {
    const k = e.code
    if (e.repeat) return
    if (k === 'Escape') {
      if (screen !== 'home' && screen !== 'result') action('back')
      return
    }
    if ((screen !== 'play' || game?.phase === 'corner') && (k.startsWith('Arrow') || k === 'Enter')) {
      if (k === 'Enter' && document.activeElement.matches('button:not([data-nav])')) return
      e.preventDefault()
      menu(k)
      return
    }
    if (screen !== 'play') return
    if (['Space', 'Enter', 'KeyC', ...punches].includes(k)) e.preventDefault()
    if (k === 'KeyC') action('camera')
    if (k === 'KeyF') queued.feint = true
    if (k === 'Enter') action('skip')
    keys[k] = true
    if (punches.includes(k)) tap(punches.indexOf(k), e.shiftKey || keys.ShiftLeft || keys.ShiftRight)
    if (k === 'KeyQ' || k === 'KeyE') queued.slip = k === 'KeyQ' ? 1 : -1
  }
  const keyup = (e) => {
    delete keys[e.code]
  }
  const blur = () => {
    if (screen === 'play') action('pause')
    keys = {}
    queued = {}
  }
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', blur)
  function loop(now) {
    const seconds = Math.max(0, Math.min(0.15, (now - last) / 1000))
    last = now
    const input = controller(navigator.getGamepads?.().find(Boolean), pad)
    pad = input.buttons
    if (input.press(9) && game && screen !== 'result') action('back')
    else if (screen === 'play' && game.phase !== 'corner') {
      if (input.press(11)) action('camera')
      if (input.press(0) && game.phase !== 'fight') action('skip')
      else for (const strike of input.move.taps) tap(strike.punch, strike.body)
      if (input.move.slip) queued.slip = input.move.slip
      if (input.move.feint) queued.feint = true
    } else if (screen !== 'loading') {
      const stick = Math.sign(input.move.forward)
      if (input.press(12) || (stick === 1 && !lastStick)) menu('ArrowUp')
      if (input.press(13) || (stick === -1 && !lastStick)) menu('ArrowDown')
      lastStick = stick
      if (input.press(14)) menu('ArrowLeft')
      if (input.press(15)) menu('ArrowRight')
      if (input.press(0)) menu('Enter')
      if (input.press(1) && screen !== 'home') action('back')
    }
    if (screen === 'play') {
      const held = {
        forward: (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) || input.move.forward,
        strafe: (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0) || input.move.strafe,
        guard: keys.Space || input.move.guard,
        body: keys.ShiftLeft || keys.ShiftRight || input.move.body,
      }
      acc += seconds
      while (acc >= 1 / 120) {
        game.step({ ...held, ...queued })
        queued = {}
        acc -= 1 / 120
      }
      for (const e of game.events) {
        arena.emit(e, settings)
        sound?.emit(e)
      }
      game.events.length = 0
      if (now > hudAt || game.phase === 'result') {
        publish(game, settings)
        sound?.update(game, settings)
        hudAt = now + 50
      }
      arena.draw(game, settings, seconds)
      if (game.phase === 'result') {
        screenTo('result')
        sound?.update(null, settings)
      }
    }
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  return {
    action,
    change,
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', blur)
      arena?.dispose()
      sound?.ctx.close()
      game?.dispose()
    },
  }
}
