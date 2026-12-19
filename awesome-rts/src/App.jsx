import { useEffect, useState, useRef, useEffectEvent, lazy, Suspense } from 'react'
import {
  Swords,
  ShieldHalf,
  Castle,
  BookOpen,
  Settings as Gear,
  Volume2,
  VolumeX,
  Maximize,
  ChevronRight,
  ArrowRight,
  Plus,
  Minus,
  Users,
  User,
  GraduationCap,
  Radio,
  ScrollText,
  Copy,
} from 'lucide-react'
import { maps, factions, costs, BUDGET, clock } from './game/catalog'
import { createGame, examples } from './game/sim'
import { Session, storeRun } from './game/session'
import { Box, Settings, Guide, Portrait } from './Shared'
import { Mini } from './Mini'
import { unitInfo } from './game/intel'
import { audio } from './audio'
const Battle = lazy(() => import('./Battle'))
import './App.css'

const modes = [
  ['skirmish', 'Skirmish', '1v1  •  15–20 min', Swords],
  ['survival', 'Survival', 'Co-op  •  Endless', ShieldHalf],
  ['raid', 'Base raids', 'Asynchronous  •  4 min', Castle],
]
const name = (mode) => modes.find((m) => m[0] === mode)?.[1]
const initialArmy = [1, 1, 1, 2, 2, 3, 4, 5, 6, 7]
function RaidUnit({ f, type }) {
  const u = unitInfo(f, type)
  return (
    <>
      <Mini f={f} type={type} />
      <span title={u.desc}>
        <b>
          {u.name} · {u.cost}
        </b>
        {u.category} · {u.hp} HP · {u.range} range
      </span>
    </>
  )
}
function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: 90 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 31.43) % 107) - 7 + '%',
            animationDuration: 9 + ((i * 17.52) % 16) + 's',
            animationDelay: -((i * 27) % 35) + 's',
            width: 1 + (i % 3),
            height: 1 + (i % 3),
            opacity: 0.16 + (i % 6) * 0.1,
          }}
        />
      ))}
    </div>
  )
}
function Sigil() {
  return (
    <svg className="sigil" viewBox="0 0 280 66" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.4">
        <path d="M0 35H96L116 23 140 47 164 23 184 35H280M54 39H96L113 49 140 20 167 49 184 39H226" />
        <path d="M94 35L111 35 140 5 169 35H186M109 35L140 57 171 35M123 50L140 64 157 50" />
        <path d="M140 1V63M114 18L166 48M166 18L114 48M129 10L140 21 151 10M129 56L140 45 151 56M112 28H131L122 12M168 28H149L158 12M112 38H131L122 54M168 38H149L158 54" />
      </g>
      <path
        fill="currentColor"
        d="M140 18l5 11 10 4-10 4-5 11-5-11-10-4 10-4zM81 35l6-4 6 4-6 4zm106 0 6-4 6 4-6 4z"
      />
    </svg>
  )
}
function FactionSelect({ f, choose }) {
  return (
    <>
      <small>Your faction</small>
      <div className="factions">
        {factions.map((v, j) => (
          <button key={v.name} onClick={() => choose(j)} className={j === f ? 'on' : ''}>
            <Portrait f={j} />
            <span>
              <b>{v.name}</b>
              {v.style}
            </span>
          </button>
        ))}
      </div>
      <div className="lore">
        <b>{factions[f].hero}</b> • {factions[f].lore}
      </div>
    </>
  )
}
function App() {
  const [screen, show] = useState(''),
    [f, choose] = useState(0),
    [map, area] = useState(0),
    [diff, setDiff] = useState(1),
    [rival, setRival] = useState(1)
  const [config, configure] = useState(
    () => JSON.parse(localStorage.rimeConfig || 'null') || { music: 25, sound: 55, low: false },
  )
  const [game, play] = useState(null),
    [slot, setSlot] = useState(null),
    [net, network] = useState(false),
    [online, setOnline] = useState(false),
    [code, setCode] = useState(''),
    [wait, setWait] = useState(null),
    [error, alert] = useState('')
  const [data, directory] = useState({ forts: [], reports: [] }),
    [army, muster] = useState(initialArmy),
    [fort, select] = useState(0)
  const socket = useRef(null),
    current = useRef(null),
    fx = useRef(null),
    seated = useRef(false),
    pending = useRef(null)
  const sound = (k) => fx.current?.(k)
  const send = (m) => {
    if (socket.current?.readyState !== 1) return 'Server unavailable'
    if (['join', 'create', 'raid'].includes(m.kind)) seated.current = true
    if (m.kind === 'leave') {
      seated.current = false
      pending.current = null
    }
    socket.current.send(JSON.stringify(m))
  }
  function start(s, i = 0) {
    const session = new Session(
      s,
      i,
      JSON.parse(localStorage.rimeConfig || 'null') || config,
      send,
      sound,
    )
    current.current = session
    play(session)
    show('')
    setWait(null)
    alert('')
  }
  const local = (mode, opts = {}) =>
    start(createGame({ f, other: rival, map, mode, difficulty: diff, ...opts }))
  function leave() {
    if (current.current?.s.online || wait) send({ kind: 'leave' })
    pending.current = null
    seated.current = false
    current.current = null
    play(null)
    show('')
    alert('')
    setWait(null)
    setOnline(false)
    setSlot(null)
    storeRun()
      .then(setSlot)
      .catch(() => {})
  }
  const networkStart = useEffectEvent(start)
  useEffect(() => {
    let disposed = false,
      timer
    storeRun()
      .then(setSlot)
      .catch(() => {})
    function connect() {
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play',
      )
      socket.current = ws
      ws.onopen = () => {
        const token =
          localStorage.rimeIdentity ||
          Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) =>
            x.toString(16).padStart(2, '0'),
          ).join('')
        localStorage.rimeIdentity = token
        send({ kind: 'hello', token })
        if (pending.current) send({ kind: 'join', code: pending.current })
      }
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data),
          g = current.current
        if (m.kind === 'directory') {
          directory(m)
          network(true)
        }
        if (m.kind === 'state') {
          if (!seated.current) return
          pending.current = m.s.mode === 'raid' || m.s.result ? null : m.code
          if (!g?.s.online) {
            networkStart(m.s, m.i)
            current.current.code = m.code
          } else g.s = m.s
          setWait(null)
          alert('')
        }
        if (m.kind === 'wait') {
          if (!seated.current) return
          pending.current = m.code
          if (m.mode === 'survival' && m.started) localStorage.rimeRoom = m.code
          setWait(m)
          alert('')
        }
        if (m.kind === 'error') {
          if (g) g.note(m.text)
          alert(m.text)
        }
        if (m.kind === 'published') {
          current.current = null
          play(null)
          show('raid')
          select(3)
          alert('Fortress published')
        }
        if (m.kind === 'state' && m.s.mode === 'survival') {
          if (m.s.result) localStorage.removeItem('rimeRoom')
          else localStorage.rimeRoom = m.code
        }
      }
      ws.onclose = () => {
        if (disposed) return
        network(false)
        if (current.current?.s.online && !current.current.s.result) {
          setWait({ code: current.current.code, started: true })
          if (current.current.s.mode === 'raid') alert('Raid ended when the connection closed.')
        }
        timer = setTimeout(connect, 3200)
      }
    }
    connect()
    return () => {
      disposed = true
      clearTimeout(timer)
      socket.current?.close()
    }
  }, []) // The connection persists across screens. Sessions read the current audio settings from storage.
  useEffect(() => {
    const back = (e) => {
      if (e.key === 'Escape' && !game && !wait) show('')
    }
    window.addEventListener('keydown', back)
    return () => window.removeEventListener('keydown', back)
  }, [game, wait])
  function settings(c) {
    localStorage.rimeConfig = JSON.stringify(c)
    fx.current = audio(c)
    configure(c)
  }
  function open(page) {
    show(page)
    alert('')
    setOnline(false)
    if (page === 'raid') send({ kind: 'directory' })
  }
  const close = () => open('')
  const forts = examples.concat(data.forts),
    target = forts[fort] || forts[0],
    spent = army.reduce((n, i) => n + costs[i], 0)
  const muted = !config.sound && !config.music
  const joinPanel = (
    <div className="join">
      <input
        placeholder="6-digit code"
        aria-label="Room code"
        value={code}
        maxLength={6}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
      />
      <button disabled={!net || code.length !== 6} onClick={() => send({ kind: 'join', code, f })}>
        Join room
      </button>
    </div>
  )
  return (
    <div
      className="app"
      onPointerDownCapture={(e) => {
        if (!fx.current) fx.current = audio(config)
        if (e.target.closest('button')) sound('click')
      }}
    >
      {game ? (
        <Suspense
          fallback={
            <div className="shade">
              <h2>Entering the frost…</h2>
            </div>
          }
        >
          <Battle
            key={game.s.mode}
            game={game}
            leave={leave}
            net={net}
            config={config}
            setConfig={settings}
          />
        </Suspense>
      ) : (
        <main className="home">
          <Snow />
          <div className="mainMenu">
            <div className="wordmark">
              <Sigil />
              <h1>Rimefront</h1>
              <div className="tag">
                <span />
                Real-time strategy
                <span />
              </div>
            </div>
            <nav>
              {modes.map(([k, t, subtitle, Icon]) => (
                <button key={k} className={'mode ' + k} onClick={() => open(k)}>
                  <div className="modeIcon">
                    <Icon size={32} strokeWidth={1.6} />
                  </div>
                  <div>
                    <strong>{t}</strong>
                    <em>{subtitle}</em>
                  </div>
                  <ChevronRight className="chev" size={23} />
                </button>
              ))}
            </nav>
            <div className="training">
              <button onClick={() => local('tutorial', { f: 0, other: 1, map: 0 })}>
                <GraduationCap />
                Tutorial
              </button>
              <i />
              <button onClick={() => open('guide')}>
                <BookOpen />
                Field manual
              </button>
            </div>
          </div>
          <footer>
            <div className="connection">
              <i className={net ? 'lit' : ''} />
              {net ? 'Connected' : 'Local play'}
              <span />
              v1.0
            </div>
            <div className="actions">
              <button
                aria-label={muted ? 'Enable audio' : 'Mute audio'}
                title="Audio"
                onClick={() => settings({ ...config, sound: muted ? 55 : 0, music: muted ? 25 : 0 })}
              >
                {muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button
                title="Fullscreen"
                aria-label="Fullscreen"
                onClick={() =>
                  document.fullscreenElement
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()?.catch(() => {})
                }
              >
                <Maximize />
              </button>
              <button title="Settings" aria-label="Settings" onClick={() => open('settings')}>
                <Gear />
              </button>
            </div>
          </footer>
        </main>
      )}
      {screen === 'settings' && <Settings config={config} setConfig={settings} close={close} />}
      {screen === 'guide' && (
        <Guide close={close} start={() => local('tutorial', { f: 0, other: 1, map: 0 })} />
      )}
      {['survival', 'skirmish'].includes(screen) && (
        <Box wide title={name(screen)} kicker="Deployment" close={close}>
          <div className="tabs">
            <button className={!online ? 'on' : ''} onClick={() => setOnline(false)}>
              <User />
              Solo vs AI
            </button>
            <button className={online ? 'on' : ''} onClick={() => setOnline(true)}>
              <Users />
              Private room
            </button>
          </div>
          <FactionSelect f={f} choose={choose} />
          <small>Battlefield</small>
          <div className="maps">
            {maps.map((m, j) => (
              <button key={j} className={j === map ? 'on' : ''} onClick={() => area(j)}>
                <b>{m.name}</b>
                <span>{m.detail}</span>
              </button>
            ))}
          </div>
          {online ? (
            <>
              <div className="join">
                {net ? (
                  <>
                    <Radio size={17} />
                    Host a game or join with a code.
                  </>
                ) : (
                  'Server unavailable'
                )}
                {joinPanel}
              </div>
              {screen === 'survival' && localStorage.rimeRoom && (
                <button
                  className="full"
                  onClick={() => send({ kind: 'join', code: localStorage.rimeRoom })}
                >
                  Resume room {localStorage.rimeRoom}
                </button>
              )}
            </>
          ) : (
            <div className="join">
              <label>
                {screen === 'survival' ? 'AI ally' : 'Opponent'}
                <select value={rival} onChange={(e) => setRival(+e.target.value)}>
                  {factions.map((a, j) => (
                    <option key={j} value={j}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Difficulty
                <select value={diff} onChange={(e) => setDiff(+e.target.value)}>
                  {['Easy', 'Normal', 'Hard'].map((a, j) => (
                    <option key={j} value={j}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {error && <p className="warn">{error}</p>}
          {!online && screen === 'survival' && slot && (
            <button className="full" onClick={() => start(slot)}>
              Resume fortress • Wave {slot.wave} • {clock(slot.t)}
            </button>
          )}
          <button
            disabled={online && !net}
            className="gold full"
            onClick={() => (online ? send({ kind: 'create', mode: screen, f, map }) : local(screen))}
          >
            {online
              ? 'Create room'
              : slot && screen === 'survival'
                ? 'Replace save with new fortress'
                : 'Start ' + name(screen).toLowerCase()}{' '}
            <ArrowRight />
          </button>
        </Box>
      )}
      {screen === 'raid' && (
        <Box wide title="Base raids" kicker="Four-minute expeditions" close={close}>
          <div className="join">
            <button onClick={() => local('editor')}>
              <Castle size={17} />
              Build defense
            </button>
            <button onClick={() => show('reports')}>
              <ScrollText size={17} />
              Reports
            </button>
          </div>
          <FactionSelect f={f} choose={choose} />
          <label className="join">
            Target fortress
            <select value={fort} onChange={(e) => select(+e.target.value)}>
              {forts.map((v, j) => (
                <option key={j} value={j}>
                  {v.name} • {j < 3 ? 'Practice' : 'Shared #' + v.id}
                </option>
              ))}
            </select>
          </label>
          <p>
            {factions[target.f].name} • {target.count ?? target.items.length} defenses. Destroy the keep
            before time runs out.
          </p>
          <div className="join">
            <small>Expedition • commander included</small>
            <b>
              {spent} / {BUDGET}
            </b>
          </div>
          <div className="army">
            {factions[f].units.map((u, j) =>
              j > 0 ? (
                <div key={j}>
                  <RaidUnit f={f} type={j} />
                  <button
                    disabled={!army.includes(j)}
                    aria-label={'Remove ' + u}
                    onClick={() => muster(army.filter((a, index) => index !== army.indexOf(j)))}
                  >
                    <Minus />
                  </button>
                  {army.filter((a) => a === j).length}
                  <button
                    disabled={spent + costs[j] > BUDGET}
                    aria-label={'Add ' + u}
                    onClick={() => muster([...army, j])}
                  >
                    <Plus />
                  </button>
                </div>
              ) : null,
            )}
          </div>
          {error && <p className="warn">{error}</p>}
          <button
            className="gold full"
            disabled={!army.length || (!!target.id && !net)}
            onClick={() =>
              target.id
                ? send({ kind: 'raid', id: target.id, f, army })
                : local('raid', { army, layout: target })
            }
          >
            Launch raid <ArrowRight />
          </button>
        </Box>
      )}
      {screen === 'reports' && (
        <Box
          title="Raid reports"
          kicker={'Best expedition • ' + (localStorage.raidBest || 0)}
          close={() => open('raid')}
        >
          {!data.reports.length && <p>Shared attacks and defenses will appear here.</p>}
          {data.reports.map((r, j) => (
            <div key={j} className="join">
              <span>
                {r.defense ? 'Defense' : 'Raid'} • {r.name}
              </span>
              <b>
                {!!r.won !== !!r.defense ? 'Victory' : 'Defeat'} • {r.score}
              </b>
            </div>
          ))}
        </Box>
      )}
      {wait && (
        <Box
          title={wait.started ? 'Game suspended' : 'Room ready'}
          kicker={name(wait.mode) || 'Private match'}
          close={leave}
        >
          <p>
            {!net
              ? 'Reconnecting to server…'
              : wait.started
                ? 'Waiting for the original commanders to reconnect.'
                : 'Share this code with your opponent or ally. Both players must use the same server.'}
          </p>
          <button className="code full" onClick={() => navigator.clipboard?.writeText(wait.code)}>
            {wait.code} <Copy />
          </button>
          {error && <p className="warn">{error}</p>}
          <button className="full" onClick={leave}>
            Return to main menu
          </button>
        </Box>
      )}
    </div>
  )
}
export default App
