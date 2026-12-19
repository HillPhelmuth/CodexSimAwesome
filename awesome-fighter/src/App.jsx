import { useState, useEffect, useReducer, useRef } from 'react'
import {
  Joystick,
  Swords,
  Globe,
  Dumbbell,
  GraduationCap,
  Clapperboard,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  ChevronRight,
  ChevronsRight,
  ArrowLeft,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Check,
  X,
  Wifi,
} from 'lucide-react'
import {
  controls,
  defaults,
  fighters,
  stages,
  labels,
  keyName,
  lessons,
  moves,
  routes,
  VERSION,
} from './game/data'
import { Session } from './game/session'
import { preload } from './game/render'
import { Sound } from './game/audio'
import { replays } from './game/timeline'
import './App.css'

const options = [
  ['Arcade', 'arcade', Joystick],
  ['Versus', 'versus', Swords],
  ['Online', 'online', Globe],
  ['Training', 'training', Dumbbell],
  ['Fight school', 'school', GraduationCap],
  ['Replays', 'replays', Clapperboard],
]
const titleOf = (mode) => options.find((o) => o[1] === mode)?.[0] || 'Versus'
const store = 'last-train:settings'
function settings() {
  try {
    return { ...structuredClone(defaults), ...JSON.parse(localStorage.getItem(store)) }
  } catch {
    return structuredClone(defaults)
  }
}
function Face({ id, alt = false, reverse = false }) {
  return (
    <div
      className="face"
      style={{
        backgroundPosition: (id % 2 ? '100%' : '0%') + ' ' + (id > 1 ? '100%' : '0%'),
        filter: alt ? 'hue-rotate(135deg)' : '',
        transform: reverse ? 'scaleX(-1)' : '',
      }}
    />
  )
}
function Stage({ id }) {
  return (
    <div
      className="stage"
      style={{ backgroundPosition: (id % 2 ? '100%' : '0%') + ' ' + (id > 1 ? '100%' : '0%') }}
    />
  )
}
function Logo() {
  return (
    <h1 aria-label="Last Train Rumble" className="logo">
      <span className="logo-top" data-text="LAST TRAIN">
        LAST TRAIN
      </span>
      <span className="logo-bottom" data-text="RUMBLE">
        RUMBLE
      </span>
      <svg viewBox="0 0 500 25" aria-hidden="true">
        <path fill="#150f2e" d="M0 0H500L420 16 20 24Z" />
        <path fill="#ff5128" d="M0 4H487L397 11 15 19Z" />
        <path fill="#ffb429" d="M0 3H490L45 9Z" />
      </svg>
    </h1>
  )
}
function Hint({ children, text }) {
  return (
    <span className="hint">
      <kbd>{children}</kbd>
      {text}
    </span>
  )
}
function Icon({ icon: Symbol, title, onClick }) {
  return (
    <button className="icon" aria-label={title} title={title} onClick={onClick}>
      <Symbol />
    </button>
  )
}
function Button({ children, onClick, accent = false, ...props }) {
  return (
    <button {...props} onClick={onClick} className={'btn ' + (accent ? 'primary' : '')}>
      <span>{children}</span>
    </button>
  )
}
function Moves({ id, cfg }) {
  const m = moves[id],
    k = cfg.keys[0].map(keyName)
  const combo = ['↓ + ', '→ + ', '', '→ + '][id] + k[6]
  return (
    <section className="moves">
      <h3>
        {fighters[id].name} <small>/ Move list</small>
      </h3>
      {[
        ['Light → Heavy → ' + m[routes[id]].name, k[4] + ' ' + k[5] + ' ' + combo],
        [m.neutral.name, k[6]],
        [m.forward.name, 'Forward + ' + k[6]],
        [m.down.name, 'Down + ' + k[6]],
        ['Throw', k[4] + ' + ' + k[5]],
        ['Pulse parry / cancel', k[7]],
        [m.super.name, k[6] + ' + ' + k[7]],
      ].map(([name, input]) => (
        <div className="row" key={name}>
          {name}
          <b>{input}</b>
        </div>
      ))}
    </section>
  )
}
function Config({ cfg, save, rebind, setRebind }) {
  return (
    <div className="settings grid2">
      <section>
        <h3>Sound & display</h3>
        {['music', 'fx', 'voice'].map((v, i) => (
          <label className="row" key={v}>
            {['Music', 'Effects', 'Announcer'][i]}
            <input
              type="range"
              min="0"
              max="100"
              value={cfg[v]}
              onChange={(e) => save({ ...cfg, [v]: +e.target.value })}
            />
            <b>{cfg[v]}</b>
          </label>
        ))}
        {['shake', 'flashes', 'motion'].map((v, i) => (
          <label className="row" key={v}>
            {['Camera shake', 'Hit flashes', 'Background motion'][i]}
            <input type="checkbox" checked={cfg[v]} onChange={() => save({ ...cfg, [v]: !cfg[v] })} />
          </label>
        ))}
        <label className="row">
          CPU difficulty
          <select value={cfg.difficulty} onChange={(e) => save({ ...cfg, difficulty: +e.target.value })}>
            {labels.map((v, i) => (
              <option key={v} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={() => save(structuredClone(defaults))}>Restore defaults</Button>
      </section>
      <section>
        <h3>
          Controls <small> / Select a key to rebind</small>
        </h3>
        <div className="keyrow legend">
          <span>Action</span>
          <span>P1</span>
          <span>P2</span>
          <Gamepad2 />
        </div>
        {controls.map((c, i) => (
          <div key={c} className="keyrow">
            <span>{c}</span>
            {cfg.keys.map((keys, j) => (
              <button key={j} onClick={() => setRebind([j, i])}>
                {rebind?.[0] === j && rebind[1] === i ? '…' : keyName(keys[i])}
              </button>
            ))}
            <b>{['←', '→', '↑', '↓', 'X', 'Y', 'A', 'B'][i]}</b>
          </div>
        ))}
        <p>Hold away to block. Light + Heavy throws. Special + Pulse unleashes a full-meter super.</p>
      </section>
    </div>
  )
}
function Lab({ s }) {
  const update = (key, value) => {
    s.option(key, value)
  }
  if (s.mode === 'school') {
    const l = lessons[s.lesson]
    const [left, right, up, down, light, heavy, special, pulse] = s.cfg.keys[0].map(keyName)
    const hint =
      [
        right + ' + ' + up,
        left,
        heavy,
        down + ' + ' + special,
        pulse,
        [light, heavy, special].join(' → '),
        heavy + ' → ' + pulse,
        special + ' + ' + pulse,
      ][s.lesson] ?? light + ' → ' + heavy + ' → ' + ['↓ + ', '→ + ', '', '→ + '][s.lesson - 8] + special
    return (
      <div className="coach">
        <b>
          {s.lesson + 1} / {l[0]}
        </b>
        <span>{l[1]}</span>
        <strong>{hint}</strong>
      </div>
    )
  }
  if (s.mode === 'training')
    return (
      <div className="tools">
        <label>
          Dummy
          <select aria-label="Dummy" value={s.dummy} onChange={(e) => s.setDummy(e.target.value)}>
            {['Stand', 'Guard', 'Low guard', 'Jump', 'Jab', 'CPU', 'Player 2', 'Record', 'Playback'].map(
              (v) => (
                <option key={v} disabled={v === 'Playback' && !s.record.length}>
                  {v}
                </option>
              ),
            )}
          </select>
        </label>
        {s.dummy === 'Record' && (
          <button onClick={() => s.setDummy('Playback')}>Stop {s.record.length}f</button>
        )}
        <label>
          Meter
          <select aria-label="Meter" value={s.meter} onChange={(e) => update('meter', e.target.value)}>
            {['Refill', 'Normal', 'Empty'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button className={s.boxes ? 'on' : ''} onClick={() => update('boxes', !s.boxes)}>
          Hitboxes
        </button>
        <button onClick={() => update('frozen', !s.frozen)}>
          {s.frozen ? <Play /> : <Pause />}
          {s.frozen ? 'Run' : 'Freeze'}
        </button>
        <button
          onClick={() => {
            s.frameStep()
          }}
        >
          <StepForward />
          Step
        </button>
        <button onClick={() => s.reset()}>
          <RotateCcw />
          Reset
        </button>
      </div>
    )
  if (s.replay)
    return (
      <div className="tools replay">
        <button
          onClick={() => {
            if (s.g.frame === s.frames.length) s.seek(0)
            update('frozen', !s.frozen)
          }}
        >
          {s.frozen ? <Play /> : <Pause />}
        </button>
        <input
          type="range"
          aria-label="Replay frame"
          min="0"
          max={s.frames.length}
          value={s.g.frame}
          onChange={(e) => s.seek(+e.target.value)}
        />
        <span>{s.g.frame} F</span>
        {s.take == null ? (
          [0, 1].map((i) => (
            <button key={i} disabled={s.g.frame >= s.frames.length} onClick={() => s.takeover(i)}>
              Take P{i + 1}
            </button>
          ))
        ) : (
          <>
            <b>Playing P{s.take + 1}</b>
            <button
              onClick={() => {
                const side = s.take
                s.seek(s.anchor)
                s.takeover(side)
              }}
            >
              Retry
            </button>
            <button onClick={() => s.seek(s.anchor)}>Watch</button>
          </>
        )}
      </div>
    )
}
function Match({ s, pause }) {
  const canvas = useRef()
  useEffect(() => s.attach(canvas.current), [s])
  return (
    <div className={'match ' + (s.g.lab || s.replay ? 'lab' : '')}>
      <canvas ref={canvas} width="1280" height="720" aria-label="Fight" />
      <div className="pause">
        <Icon title={s.net ? 'Leave match' : 'Pause'} icon={s.net ? X : Pause} onClick={pause} />
      </div>
      <Lab s={s} />
    </div>
  )
}
export default function App() {
  const [cfg, setCfg] = useState(settings),
    [sound] = useState(() => new Sound(cfg))
  const [screen, go] = useState('home'),
    [mode, setMode] = useState('arcade'),
    [cursor, select] = useState(0),
    [full, setFull] = useState(false)
  const [ids, setIds] = useState([0, 1]),
    [skins, setSkins] = useState([0, 0]),
    [slot, setSlot] = useState(0),
    [stage, setStage] = useState(0)
  const [s, setSession] = useState(null),
    [overlay, show] = useState(''),
    [rebind, setRebind] = useState(null)
  const [clears, setClears] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ltr:clears') || '[]')
    } catch {
      return []
    }
  })
  const [ladder, setLadder] = useState([]),
    [round, setRound] = useState(0),
    [lesson, setLesson] = useState(0)
  const [, refresh] = useReducer((x) => x + 1, 0)
  const [status, setStatus] = useState(''),
    [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [rematch, setRematch] = useState('')
  const [loading, setLoading] = useState(false)
  const net = useRef(null),
    current = useRef(null),
    assets = useRef(null)
  function save(next) {
    sound.configure(next)
    current.current?.configure(next)
    setCfg(next)
    try {
      localStorage.setItem(store, JSON.stringify(next))
    } catch {
      /* Private mode */
    }
  }
  function mute() {
    save({ ...cfg, mute: !cfg.mute })
  }
  function disconnect() {
    if (net.current) {
      clearInterval(net.current.timer)
      net.current.close()
      net.current = null
    }
  }
  function home() {
    disconnect()
    sound.theme(4)
    setSession(null)
    current.current = null
    show('')
    go('home')
    setStatus('')
    setError('')
    setRematch('')
  }
  function pause() {
    if (!s || overlay === 'result' || s.complete) return
    if (s.net) {
      show(overlay ? '' : 'leave')
      return
    }
    s.togglePause()
    show(s.paused ? 'pause' : '')
    s.keys.clear()
    s.taps.clear()
  }
  function back() {
    if (rebind) {
      setRebind(null)
      return
    }
    if (overlay === 'settings') {
      show(s ? 'pause' : '')
      return
    }
    if (screen === 'match') {
      if (overlay === 'result') home()
      else if (!s.passed) pause()
      else {
        setSession(null)
        current.current = null
        go('school')
      }
      return
    }
    if (screen === 'lobby' && status) {
      disconnect()
      setStatus('')
      return
    }
    if (screen === 'select' && slot) {
      setSlot(0)
      return
    }
    if (screen === 'arena' || screen === 'lobby') {
      go('select')
      return
    }
    if (screen === 'select' && ['cpu', 'local'].includes(mode)) {
      go('versus')
      return
    }
    home()
  }
  function notify(action) {
    if (action === 'end') show('result')
    refresh()
  }
  function run({
    config = { ids, stage, palettes: skins, lab: ['training', 'school'].includes(mode) },
    kind = mode,
    online,
    replay,
    index = lesson,
    arc = round,
  } = {}) {
    const game = new Session({
      mode: kind,
      config,
      settings: sound.cfg,
      sound,
      level: Math.min(3, sound.cfg.difficulty + (kind === 'arcade' ? arc : 0)),
      lesson: index,
      online,
      replay,
      notify,
    })
    current.current = game
    setSession(game)
    setIds(config.ids)
    setStage(config.stage)
    sound.theme(config.ids[1])
    setRematch('')
    go('match')
    show('')
  }
  function pick(kind) {
    setMode(kind)
    setSlot(0)
    setIds([0, 1])
    setSkins([0, 0])
    setStage(0)
    setError('')
    setCode('')
    if (['versus', 'school', 'replays'].includes(kind)) {
      go(kind)
      return
    }
    go('select')
    sound.say('select')
  }
  function choose(id) {
    const next = [...ids]
    next[slot] = id
    setIds(next)
    if (!clears.includes(id)) setSkins(skins.map((v, i) => (slot === i ? 0 : v)))
    sound.say(fighters[id].name.toLowerCase())
    if (mode === 'arcade') {
      const rival = fighters[id].rival
      const route = [...[0, 1, 2, 3].filter((i) => i !== id && i !== rival), rival]
      setRound(0)
      setLadder(route)
      setIds([id, route[0]])
      setStage(route[0])
      go('story')
    } else if (mode === 'online') go('lobby')
    else if (!slot) {
      setSlot(1)
      setStage(id)
    } else go('arena')
  }
  function school(i) {
    setLesson(i)
    const id = Math.max(0, i - 8)
    run({ index: i, kind: 'school', config: { ids: [id, (id + 1) % 4], stage: id, lab: true } })
  }
  function nextArcade() {
    if (round === 2) {
      const next = Array.from(new Set([...clears, ids[0]]))
      setClears(next)
      try {
        localStorage.setItem('ltr:clears', JSON.stringify(next))
      } catch {
        /* private storage */
      }
      go('ending')
    } else {
      setRound(round + 1)
      setIds([ids[0], ladder[round + 1]])
      setStage(ladder[round + 1])
      go('story')
    }
    setSession(null)
    current.current = null
    show('')
  }
  function connect(type) {
    disconnect()
    setError('')
    setStatus('Connecting…')
    const ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play',
    )
    net.current = ws
    const send = (m) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(m))
    }
    const fail = (msg) => {
      if (net.current !== ws) return
      disconnect()
      setError(msg)
      setStatus('')
      setSession(null)
      current.current = null
      show('')
      go('lobby')
    }
    ws.onopen = () => {
      send({ type, version: VERSION, code, id: ids[0], palette: skins[0] })
      ws.timer = setInterval(() => send({ type: 'ping', stamp: Date.now() }), 1700)
    }
    ws.onclose = () => fail('Connection lost. Check that the game server is running.')
    ws.onmessage = (e) => {
      if (net.current !== ws) return
      const m = JSON.parse(e.data),
        game = current.current
      if (m.type === 'error') fail(m.message)
      else if (m.type === 'room') setStatus('Room code  ' + m.code)
      else if (m.type === 'waiting') setStatus('Searching for a rival…')
      else if (m.type === 'start') {
        setStatus('')
        run({ kind: 'online', config: m.config, online: { send, seat: m.seat } })
      } else if (m.type === 'requested') setRematch('Rival requests a rematch')
      else if (game?.net) {
        if (m.type === 'pong') game.ping = Date.now() - m.stamp
        else
          try {
            game.receive(m)
          } catch {
            fail('Input stream interrupted. Match canceled.')
          }
      }
    }
  }
  useEffect(() => {
    const init = () => sound.start()
    const resize = () => setFull(!!document.fullscreenElement)
    window.addEventListener('pointerdown', init)
    window.addEventListener('keydown', init)
    document.addEventListener('fullscreenchange', resize)
    assets.current = preload().catch(() => setError('Could not load the artwork. Reload to retry.'))
    return () => {
      window.removeEventListener('pointerdown', init)
      window.removeEventListener('keydown', init)
      document.removeEventListener('fullscreenchange', resize)
      disconnect()
      sound.destroy()
    }
  }, [sound])
  useEffect(() => {
    const down = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const code = e.code,
        element = e.target
      if (rebind) {
        e.preventDefault()
        if (code !== 'Escape') {
          const keys = cfg.keys.map((a) => a.slice()),
            [j, i] = rebind
          for (const row of keys) {
            const k = row.indexOf(code)
            if (k >= 0) row[k] = keys[j][i]
          }
          keys[j][i] = code
          save({ ...cfg, keys })
        }
        setRebind(null)
        return
      }
      if (code === 'Escape') {
        e.preventDefault()
        if (!e.repeat) back()
        return
      }
      if (['INPUT', 'SELECT'].includes(element.tagName) && screen !== 'match') return
      if (screen === 'match' && !overlay && !s.passed) {
        if (cfg.keys.flat().includes(code)) {
          e.preventDefault()
          if (!e.repeat) {
            s.keys.add(code)
            s.taps.add(code)
          }
        }
        return
      }
      if (code.startsWith('Arrow') || code === 'Enter' || code === 'Space') {
        if (element.tagName === 'SELECT' || element.tagName === 'INPUT') return
        e.preventDefault()
        if (e.repeat) return
        const dir = ['ArrowUp', 'ArrowLeft'].includes(code) ? -1 : 1
        if (screen === 'home' && !overlay) {
          if (code.startsWith('Arrow')) {
            select((cursor + dir + options.length) % options.length)
            sound.cue('nav')
          } else document.querySelector('.hot')?.click()
        } else {
          const list = Array.from(
            document.querySelectorAll(
              (overlay || s?.passed ? '.modal ' : '.page ') + 'button:not(:disabled)',
            ),
          )
          const idx = list.indexOf(element)
          if (code.startsWith('Arrow')) {
            list[(idx < 0 ? 0 : idx + dir + list.length) % list.length]?.focus()
            sound.cue('nav')
          } else list[Math.max(0, idx)]?.click()
        }
      }
    }
    const up = (e) => s?.keys.delete(e.code)
    const blur = () => {
      if (s) {
        s.keys.clear()
        s.taps.clear()
        if (!s.net && !overlay && !s.passed && !s.complete && !s.replay) pause()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  })
  useEffect(() => {
    let prev = []
    const poll = setInterval(() => {
      const p = Array.from(navigator.getGamepads?.() || []).find(Boolean)
      if (!p) return
      const map = {
        0: 'Enter',
        1: 'Escape',
        9: 'Escape',
        12: 'ArrowUp',
        13: 'ArrowDown',
        14: 'ArrowLeft',
        15: 'ArrowRight',
      }
      const now = p.buttons.map((b) => b.pressed)
      for (const [i, code] of Object.entries(map)) {
        if (now[i] && !prev[i] && (i === '9' || !current.current || document.querySelector('.modal')))
          document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
      }
      prev = now
    }, 50)
    return () => clearInterval(poll)
  }, [])
  const active = screen === 'match',
    a = fighters[ids[0]],
    b = fighters[ids[1]]
  const open = async (fn) => {
    setLoading(true)
    await assets.current
    setLoading(false)
    fn()
  }
  const dialogs = {
    settings: 'Settings',
    pause: 'Paused',
    leave: 'Leave match?',
    result:
      s?.g.winner === -1
        ? 'Draw'
        : s?.mode === 'local'
          ? fighters[s.g.ids[s.g.winner]]?.name + ' wins'
          : s?.g.winner === (s?.net?.seat || 0)
            ? 'Victory'
            : 'Defeat',
  }
  return (
    <main
      className={'game ' + (!cfg.motion ? 'still' : '')}
      onClick={(e) => {
        if (e.target.closest('button')) sound.cue('ok')
      }}
    >
      {!active && (
        <>
          <div className={'backdrop ' + (screen === 'home' ? 'hero' : '')} />
          <div className="embers">
            {Array.from({ length: 24 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 29) % 100) + '%',
                  animationDelay: -i * 0.87 + 's',
                  animationDuration: 4 + (i % 6) + 's',
                }}
              />
            ))}
          </div>
          <aside className="utility">
            <Icon
              title={cfg.mute ? 'Unmute' : 'Mute'}
              icon={cfg.mute ? VolumeX : Volume2}
              onClick={mute}
            />
            <Icon title="Settings" icon={Settings} onClick={() => show('settings')} />
            <Icon
              title="Fullscreen"
              icon={full ? Minimize : Maximize}
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()?.catch(() => {})
              }
            />
          </aside>
          {screen === 'home' ? (
            <>
              <Logo />
              <nav className="mainmenu">
                {options.map(([name, kind, Symbol], i) => (
                  <button
                    key={kind}
                    className={cursor === i ? 'hot' : ''}
                    onMouseEnter={() => {
                      if (cursor !== i) sound.cue('nav')
                      select(i)
                    }}
                    onClick={() => pick(kind)}
                  >
                    <Symbol className="menu-icon" />
                    <span>{name}</span>
                    {cursor === i && <ChevronsRight className="chevs" />}
                  </button>
                ))}
              </nav>
            </>
          ) : (
            <div className="sub">
              <header>
                <Icon title="Back" onClick={back} icon={ArrowLeft} />
                <span>{titleOf(mode)}</span>
                <i />{' '}
                <strong>
                  {
                    {
                      select: 'Choose your fighter',
                      arena: 'Select stage',
                      lobby: 'Matchmaking',
                      story: 'Arcade ladder',
                      ending: 'The last stop',
                      versus: 'Select opponent',
                      school: 'Lessons',
                      replays: 'Match archive',
                    }[screen]
                  }
                </strong>
              </header>
              <div className="page" key={screen + slot}>
                {screen === 'versus' && (
                  <div className="twomodes">
                    <button onClick={() => pick('local')}>
                      <Gamepad2 />
                      <b>Local versus</b>
                      <small>Player 1 vs Player 2</small>
                    </button>
                    <button onClick={() => pick('cpu')}>
                      <Joystick />
                      <b>CPU battle</b>
                      <small>Challenge the computer</small>
                    </button>
                  </div>
                )}
                {screen === 'select' && (
                  <>
                    <div className="line">
                      <h2>
                        {slot
                          ? mode === 'local'
                            ? 'Player 2'
                            : mode === 'training'
                              ? 'Training dummy'
                              : 'CPU rival'
                          : 'Player 1'}
                      </h2>
                      <small>{slot ? 'P1  /  ' + a.name : 'Select a portrait to lock in'}</small>
                    </div>
                    <div className="cards">
                      {fighters.map((f, i) => (
                        <button
                          key={i}
                          className="card"
                          style={{ '--color': f.color }}
                          onClick={() => choose(i)}
                        >
                          <Face id={i} alt={clears.includes(i) && skins[slot] === 1} />
                          <span className="number">0{i + 1}</span>
                          <div className="info">
                            <h2>{f.name}</h2>
                            <strong>{f.role}</strong>
                            <p>{f.tip}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="line">
                      <small>
                        {cfg.keys[mode === 'local' ? slot : 0].slice(4, 7).map(keyName).join(' → ')} /
                        Light → Heavy → Special
                      </small>
                      {clears.length > 0 ? (
                        <Button onClick={() => setSkins(skins.map((v, i) => (i === slot ? 1 - v : v)))}>
                          Cleared fighters / {skins[slot] ? 'Alternate' : 'Original'}
                        </Button>
                      ) : (
                        <small>Clear arcade to unlock alternate colors</small>
                      )}
                    </div>
                  </>
                )}
                {screen === 'arena' && (
                  <>
                    <div className="line">
                      <h2>
                        {a.name} <em>vs</em> {b.name}
                      </h2>
                      {mode === 'cpu' && (
                        <label>
                          Difficulty{' '}
                          <select
                            value={cfg.difficulty}
                            onChange={(e) => save({ ...cfg, difficulty: +e.target.value })}
                          >
                            {labels.map((v, i) => (
                              <option key={v} value={i}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                    <div className="arenas">
                      {stages.map((name, i) => (
                        <button
                          key={i}
                          onClick={() =>
                            open(() =>
                              run({
                                config: { ids, palettes: skins, stage: i, lab: mode === 'training' },
                              }),
                            )
                          }
                        >
                          <Stage id={i} />
                          <span>{name}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {screen === 'story' && (
                  <div className="story">
                    <div className="duel">
                      <Face id={ids[0]} alt={skins[0]} />
                      <div>
                        <small>Stop 0{round + 1} / 03</small>
                        <h2>
                          {a.name} <em>VS</em> {b.name}
                        </h2>
                        <strong>{stages[stage]}</strong>
                      </div>
                      <Face id={ids[1]} reverse />
                    </div>
                    <p>{round === 2 ? a.rivalLine : round === 0 ? a.intro : b.intro}</p>
                    <small>
                      {cfg.keys[0].slice(0, 4).map(keyName).join(' ')} MOVE •{' '}
                      {cfg.keys[0].slice(4).map(keyName).join(' ')} ATTACK / PULSE
                    </small>
                    <Button accent onClick={() => open(() => run())}>
                      Fight <ChevronsRight />
                    </Button>
                  </div>
                )}
                {screen === 'ending' && (
                  <div className="story">
                    <Face id={ids[0]} />
                    <h2>{a.name}</h2>
                    <p>{a.ending}</p>
                    <small>Alternate color unlocked</small>
                    <Button accent onClick={home}>
                      Main menu
                    </Button>
                  </div>
                )}
                {screen === 'school' && (
                  <div className="lessons">
                    {lessons.map(([title, , goal], i) => (
                      <button key={i} onClick={() => open(() => school(i))}>
                        <em>{String(i + 1).padStart(2, '0')}</em>
                        <div>
                          <b>{title}</b>
                          <p>{goal}</p>
                        </div>
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                )}
                {screen === 'replays' && (
                  <div className="archive">
                    {!replays().length && (
                      <div className="empty">
                        <Clapperboard />
                        <h2>No replays yet</h2>
                        <p>Your last 20 completed matches will appear here.</p>
                        <Button accent onClick={() => pick('arcade')}>
                          Play arcade
                        </Button>
                      </div>
                    )}
                    {replays().map((r) => (
                      <button
                        key={r.date}
                        onClick={() => open(() => run({ config: r.config, kind: 'replay', replay: r }))}
                      >
                        <Play />
                        {fighters[r.config.ids[0]].name} vs {fighters[r.config.ids[1]].name}
                        <small>{stages[r.config.stage]}</small>
                        <span>{new Date(r.date).toLocaleString()}</span>
                      </button>
                    ))}
                  </div>
                )}
                {screen === 'lobby' && (
                  <div className="online">
                    <Wifi />
                    <h2>{status || a.name}</h2>
                    {error && <p>{error}</p>}
                    {status ? (
                      <Button onClick={back}>Cancel</Button>
                    ) : (
                      <>
                        <Button accent onClick={() => open(() => connect('quick'))}>
                          Quick match
                        </Button>
                        <Button onClick={() => open(() => connect('create'))}>
                          Create private room
                        </Button>
                        <div>
                          <input
                            placeholder="Room code"
                            aria-label="Room code"
                            inputMode="numeric"
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          />
                          <Button
                            disabled={code.length !== 6}
                            onClick={() => open(() => connect('join'))}
                          >
                            Join
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
          <footer>
            <div>
              <Hint text="Navigate">↑ ↓</Hint>
              <Hint text="Select">Enter</Hint>
              {screen !== 'home' && <Hint text="Back">Esc</Hint>}
            </div>
            <span className="credit">
              CREDIT <b>01</b>
            </span>
          </footer>
        </>
      )}
      {active && s && <Match s={s} pause={pause} />}
      {loading && (
        <div className="shade">
          <h2>Loading…</h2>
        </div>
      )}
      {(overlay || s?.passed) && (
        <div className="shade">
          <div className={'modal ' + (overlay === 'settings' || overlay === 'pause' ? 'wide' : '')}>
            {overlay !== 'result' && !s?.passed && <Icon title="Close" icon={X} onClick={back} />}
            <h2>{s?.passed ? 'Lesson clear' : dialogs[overlay]}</h2>
            {overlay === 'settings' && <Config {...{ cfg, save, rebind, setRebind }} />}
            {overlay === 'pause' && (
              <div className="grid2">
                <div className="stack">
                  <Button accent onClick={pause}>
                    Resume
                  </Button>
                  {!s.replay && <Button onClick={() => run()}>Restart</Button>}
                  <Button onClick={() => show('settings')}>Settings</Button>
                  <Button onClick={home}>Main menu</Button>
                </div>
                <Moves id={s.g.ids[0]} cfg={cfg} />
              </div>
            )}
            {overlay === 'leave' && (
              <div className="stack">
                <p>The match continues while this menu is open.</p>
                <Button accent onClick={pause}>
                  Keep fighting
                </Button>
                <Button onClick={home}>Disconnect</Button>
              </div>
            )}
            {s?.passed && (
              <div className="stack">
                <Check />
                <Button
                  accent
                  onClick={() => (lesson < lessons.length - 1 ? school(lesson + 1) : home())}
                >
                  {lesson < lessons.length - 1 ? 'Next lesson' : 'Finish'}
                </Button>
                <Button onClick={() => school(lesson)}>Try again</Button>
                <Button
                  onClick={() => {
                    setSession(null)
                    current.current = null
                    go('school')
                  }}
                >
                  Lessons
                </Button>
              </div>
            )}
            {overlay === 'result' && (
              <div className="stack">
                <h3>
                  {a.name} {s.g.wins[0]} – {s.g.wins[1]} {b.name}
                </h3>
                {rematch && <small>{rematch}</small>}
                {s.net ? (
                  <Button
                    accent
                    disabled={rematch === 'Waiting for rival'}
                    onClick={() => {
                      s.send({ type: 'rematch' })
                      setRematch('Waiting for rival')
                    }}
                  >
                    Rematch
                  </Button>
                ) : mode === 'arcade' && s.g.winner === 0 ? (
                  <Button accent onClick={nextArcade}>
                    {round === 2 ? 'See ending' : 'Next rival'}
                  </Button>
                ) : (
                  <Button accent onClick={() => run()}>
                    Rematch
                  </Button>
                )}
                <Button onClick={home}>Main menu</Button>
                <small>{s.saved ? 'Replay saved' : 'Storage full'}</small>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
