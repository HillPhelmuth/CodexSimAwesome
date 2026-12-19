import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Keyboard,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Camera,
  Pause,
  Play,
  RotateCcw,
  Flag,
  Sun,
  CloudLightning,
  CloudRain,
  Rotate3d,
  X,
  Download,
  Video,
  House,
  Gamepad2,
  Disc3,
} from 'lucide-react'
import { cars, paints, wheels, Duel, tracks, clamp } from './race'
import { start } from './runtime'
import './App.css'
const colors = ['Cobalt', 'Crimson', 'Pearl', 'Solar', 'Lagoon', 'Graphite']
const time = (t) => new Date(Math.max(0, t) * 1000).toISOString().slice(14, 23)
function Wheel({ style }) {
  return (
    <svg viewBox="-20 -20 40 40" width="35" height="35" fill="none" stroke="currentColor">
      <circle r="17" strokeWidth="2" />
      <circle r="14.6" opacity=".6" />
      {Array.from({ length: [5, 12, 6][style] }, (_, i) => (
        <path
          key={i}
          strokeWidth={style === 2 ? 3 : 1.55}
          transform={'rotate(' + (i * 360) / [5, 12, 6][style] + ')'}
          d={['M-5 -15L0 -3L5 -15', 'M-4 -15L0 -3', 'M0 -15V-3'][style]}
        />
      ))}
      <circle r="3" strokeWidth="2" />
    </svg>
  )
}
function Courses({ track, send }) {
  return (
    <div className="courses" role="group" aria-label="Select track">
      {tracks.map((route, i) => {
        const Weather = [CloudLightning, Sun, CloudRain][i]
        return (
          <button
            key={route.name}
            aria-label={route.name}
            aria-pressed={track === route}
            onClick={() => send('track', i)}
            style={{
              backgroundImage: 'linear-gradient(95deg,#040710e8, #08102055),url(' + route.image + ')',
            }}
          >
            <span className="course-title">{route.name}</span>
            <small>
              <Weather size={16} /> {(route.length / 1000).toFixed(1)} km <span>· {route.layout}</span>
            </small>
          </button>
        )
      })}
    </div>
  )
}
function Icon({ name, children, onClick, extra = '' }) {
  return (
    <button className={'icon ' + extra} aria-label={name} title={name} onClick={onClick}>
      {children}
    </button>
  )
}
function Action({ children, onClick }) {
  return (
    <button className="action" onClick={onClick}>
      <span>{children}</span>
      <ChevronsRight strokeWidth={3} size={31} />
    </button>
  )
}
function Controls({ close }) {
  return (
    <div className="overlay" onClick={close}>
      <section
        className="panel controls"
        role="dialog"
        aria-label="Controls"
        onClick={(e) => e.stopPropagation()}
      >
        <Icon name="Close" onClick={close}>
          <X />
        </Icon>
        <div className="eyebrow">Driver guide</div>
        <h2>CONTROLS</h2>
        <div className="keys">
          <span />
          <Keyboard />
          <Gamepad2 />
          {[
            ['Accelerate', 'W / ↑', 'RT'],
            ['Brake', 'S / ↓', 'LT'],
            ['Steer', 'A D / ← →', 'Left stick'],
            ['Change camera', 'C', 'Y'],
            ['Pause / resume', 'Esc / P', 'Menu'],
            ['Start / confirm', 'Enter', 'A'],
            ['Select car', '← →', 'D-pad ← →'],
            ['Select track', '↑ ↓', 'D-pad ↑ ↓'],
          ].map(([a, b, c]) => (
            <div key={a}>
              <span>{a}</span>
              <b>{b}</b>
              <b>{c}</b>
            </div>
          ))}
        </div>
        <p>
          Cross the finish line first. Brake before tight turns, avoid standing water and watch for the
          rival’s brake lights. Shifting is automatic.
        </p>
        <a href="/racing-credits.txt" target="_blank" rel="noreferrer">
          Sound credits ↗
        </a>
      </section>
    </div>
  )
}
function Garage({ prefs, track, send }) {
  const { id, paint, wheel } = prefs,
    car = cars[id]
  const [title, version] = car.name.split(' ')
  return (
    <>
      <div className="select">
        <div className="selector">
          <Icon name="Previous car" onClick={() => send('car', -1)}>
            <ChevronLeft />
          </Icon>
          <span>
            0{id + 1} <i>/</i> <em>0{cars.length}</em>
          </span>
          <Icon name="Next car" onClick={() => send('car', 1)}>
            <ChevronRight />
          </Icon>
        </div>
        <h1 key={title}>
          {title} <strong>{version}</strong>
        </h1>
        <div className="engine">
          {car.engine} <span /> {car.drive}
        </div>
        <div className="specs">
          {[
            [car.power, 'HP', 'Power'],
            [car.top, 'KM/H', 'Top speed'],
            [car.sprint, 'S', '0 – 100 km/h'],
          ].map(([n, u, l]) => (
            <div key={l}>
              <small>{l}</small>
              <b>{n}</b> <em>{u}</em>
            </div>
          ))}
        </div>
        <div className="options">
          <div>
            <small>
              Paint <em>/</em> <span>{colors[paint]}</span>
            </small>
            <div className="choices">
              {paints.map((c, i) => (
                <button
                  key={c}
                  title={colors[i]}
                  className="swatch"
                  aria-label={colors[i]}
                  aria-pressed={paint === i}
                  style={{ '--color': c }}
                  onClick={() => send('paint', i)}
                />
              ))}
            </div>
          </div>
          <div>
            <small>
              Wheels <em>/</em> <span>{wheels[wheel]}</span>
            </small>
            <div className="choices">
              {wheels.map((w, i) => (
                <button
                  key={w}
                  title={w}
                  aria-label={w}
                  aria-pressed={wheel === i}
                  className="wheel"
                  onClick={() => send('wheel', i)}
                >
                  <Wheel style={i} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="drag">
        <Rotate3d size={19} /> Drag to rotate
      </div>
      <footer>
        <Courses track={track} send={send} />
        <Action onClick={() => send('start')}>Start duel</Action>
      </footer>
    </>
  )
}
function Gauge({ c }) {
  const progress = clamp(c.rpm / 9000)
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 200">
        <circle r="87" cx="100" cy="100" stroke="#ffffff40" />
        <circle
          r="87"
          cx="100"
          cy="100"
          stroke={progress > 0.81 ? '#ff593c' : 'var(--lime)'}
          strokeDasharray={410 * progress + ' 550'}
        />
      </svg>
      <div className="gear">{c.gear}</div>
      <b>{Math.round(c.v * 3.6)}</b>
      <small>KM/H</small>
      <div className="meters">
        <span title="Damage">DMG {Math.round(c.damage * 100)}%</span>{' '}
        <span title="Tire life">
          <Disc3 size={14} /> {Math.round(100 - c.wear * 100)}%
        </span>
      </div>
    </div>
  )
}
function Hud({ state, send }) {
  const { a, b, t, cam, track } = state
  const { length } = track
  let lead = a.s - b.s
  return (
    <>
      <div className="telemetry">
        <div>
          <b>
            {lead >= 0 ? '1' : '2'} <em>/ 2</em>
          </b>
          <small>
            {Math.abs(lead).toFixed(0)} M {lead >= 0 ? 'ahead' : 'behind'}
          </small>
        </div>
        <div>
          <small>{track.name}</small>
          <span>{time(t)}</span>
        </div>
      </div>
      <div className="track">
        <div style={{ width: clamp(a.s / length) * 100 + '%' }} />
        <span style={{ left: clamp(b.s / length) * 100 + '%' }} />
        <Flag size={18} />
      </div>
      {t < 0.82 && (
        <div className="count">
          {t < 0 ? Math.ceil(-t) : 'GO'}
          {t < 0 && (
            <small>
              W / ↑ &nbsp; Accelerate &nbsp; · &nbsp; A D &nbsp; Steer &nbsp; · &nbsp; S &nbsp; Brake
            </small>
          )}
        </div>
      )}
      {cam !== 'cockpit' && <Gauge c={a} />}
      <div className="tools">
        <Icon name="Change camera (C)" onClick={() => send('camera')}>
          <Video />
        </Icon>
        <Icon name="Pause (Esc)" onClick={() => send('pause')}>
          <Pause />
        </Icon>
      </div>
    </>
  )
}
function App() {
  const view = useRef(null),
    active = useRef(null)
  const [state, set] = useState(() => ({
    ...new Duel().snapshot(),
    mode: 'garage',
    prefs: { id: 0, paint: 0, wheel: 0 },
  }))
  const [full, setFull] = useState(false)
  const { mode, prefs, muted, help, t, duration, winner, freeze, error } = state
  const send = (key, value) => active.current?.send(key, value)
  useEffect(() => {
    function fs() {
      setFull(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', fs)
    const game = start(view.current, set)
    active.current = game
    return () => {
      game.stop()
      document.removeEventListener('fullscreenchange', fs)
    }
  }, [])
  return (
    <main className={mode}>
      <div className="backdrop" />
      <div className="stage" ref={view} />
      {mode === 'garage' && (
        <>
          <header>
            <div className="brand">
              <svg viewBox="0 0 58 32">
                <path d="M0 31 20 1H30L10 31ZM14 31 34 1H44L24 31ZM28 31 43 9 56 31H44L42 26H36L38 31Z" />
              </svg>
              AWESOME<span>RACING</span>
            </div>
            <nav>
              <Icon name={muted ? 'Enable audio' : 'Mute audio'} onClick={() => send('sound')}>
                {muted ? <VolumeX /> : <Volume2 />}
              </Icon>
              <button className="help" onClick={() => send('help')} aria-label="Controls">
                <Keyboard />
                <span>Controls</span>
              </button>
              <Icon
                name="Toggle fullscreen"
                onClick={() =>
                  full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </Icon>
            </nav>
          </header>
          <Garage track={state.track} prefs={prefs} send={send} />
        </>
      )}
      {mode === 'race' && <Hud state={state} send={send} />}
      {(mode === 'paused' || mode === 'results') && (
        <div className="overlay">
          <section className="panel">
            <div className="eyebrow">
              {state.track.name} &nbsp; / &nbsp; {time(t)}
            </div>
            <h2>
              {mode === 'paused'
                ? 'PAUSED'
                : winner === 'draw'
                  ? 'DRAW'
                  : winner === 'player'
                    ? 'VICTORY'
                    : state.a.dead
                      ? 'WRECKED'
                      : 'DEFEAT'}
            </h2>
            {mode === 'results' && (
              <p>
                {state.a.dead || state.b.dead ? 'Mechanical failure' : 'Finish line'} &nbsp; · &nbsp;{' '}
                {Math.round(Math.abs(state.a.s - state.b.s))} m gap
              </p>
            )}
            <Action onClick={() => send(mode === 'paused' ? 'pause' : 'start')}>
              {mode === 'paused' ? 'Resume' : 'Rematch'}
            </Action>
            {mode === 'results' ? (
              <button onClick={() => send('replay')}>
                <Video />
                Watch replay
              </button>
            ) : (
              <>
                <button onClick={() => send('start')}>
                  <RotateCcw /> Restart
                </button>
                <button onClick={() => send('help')}>
                  <Keyboard /> Controls
                </button>
              </>
            )}
            <button onClick={() => send('home')}>
              <House /> Garage
            </button>
            <button onClick={() => send('sound')}>
              {muted ? <VolumeX /> : <Volume2 />} Audio {muted ? 'off' : 'on'}
            </button>
          </section>
        </div>
      )}
      {mode === 'replay' && (
        <div className="bar">
          <Icon name={freeze ? 'Play' : 'Pause replay'} onClick={() => send('toggle')}>
            {freeze ? <Play /> : <Pause />}
          </Icon>
          <span>REPLAY</span>
          <input
            aria-label="Replay time"
            type="range"
            min="0"
            max={duration}
            step=".01"
            value={t}
            onChange={(e) => send('seek', Number(e.target.value))}
          />
          {time(t)}
          <Icon name="Change replay camera" onClick={() => send('camera')}>
            <Video />
          </Icon>
          <button onClick={() => send('photo')}>
            <Camera /> Photo
          </button>
          <Icon name="Exit replay" onClick={() => send('back')}>
            <X />
          </Icon>
        </div>
      )}
      {mode === 'photo' && (
        <div className="bar">
          <span>DRAG TO ORBIT · SCROLL TO ZOOM</span>
          <input
            aria-label="Zoom"
            type="range"
            min="3"
            max="14"
            step=".1"
            value={state.zoom}
            onChange={(e) => send('zoom', +e.target.value)}
          />
          <button onClick={() => send('save')}>
            <Download /> Save PNG
          </button>
          <Icon name="Exit photo mode" onClick={() => send('back')}>
            <X />
          </Icon>
        </div>
      )}
      {help && <Controls close={() => send('help')} />}
      {error && (
        <div className="overlay">
          <div className="panel">{error}</div>
        </div>
      )}
    </main>
  )
}
export default App
