import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  ArrowRight,
  Check,
  ChevronRight,
  ChevronsRight,
  Clock3,
  CornerDownLeft,
  Expand,
  Gamepad2,
  MapPin,
  Minimize,
  Pause,
  Play,
  Settings2,
  Volume2,
  VolumeX,
  X,
  UsersRound,
  Gauge,
  RotateCcw,
} from 'lucide-react'
import { runtime, readPrefs, defaults } from './runtime.js'
import { levels } from './difficulty.js'
import { eyeTime } from './presentation.js'
import { roster } from './roster.js'
import './App.css'

function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 56 36" aria-hidden="true">
        <path d="M0 35 21 1h12L12 35zm17 0L35 6l6 10-12 19zm17 0 9-15 10 15z" />
      </svg>
      <b>PRIME</b> BOXING
    </div>
  )
}
const buttons = [
  ['Move in / out', 'W  S', 'Left stick ↑ ↓'],
  ['Circle', 'A  D', 'Left stick ← →'],
  ['Jab / Cross', 'J  K', 'X  Y'],
  ['Hook / Uppercut', 'U  I', 'A  B'],
  ['Target body', 'Hold Shift', 'LT'],
  ['Feint', 'F', 'Left stick click'],
  ['High guard', 'Space', 'RT'],
  ['Body guard', 'Shift + Space', 'LT + RT'],
  ['Slip left / right', 'Q  E', 'LB  RB'],
  ['Switch camera', 'C', 'Right stick click'],
  ['Pause / Resume', 'Esc', 'Start'],
  ['Skip sequence', 'Enter', 'A'],
]
function Controls() {
  return (
    <>
      <h2>Controls</h2>
      <table>
        <thead>
          <tr>
            <th>Action</th>
            <th>Keyboard</th>
            <th>Gamepad</th>
          </tr>
        </thead>
        <tbody>
          {buttons.map(([a, k, g]) => (
            <tr key={a}>
              <td>{a}</td>
              <td>{k}</td>
              <td>{g}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Hold high guard and slip to roll under a hook. Back up with your guard high to pull away. Feint
        to draw a reaction, then change levels. Release guard between exchanges to catch your breath.
      </p>
    </>
  )
}
function Difficulty({ s, change, action, g }) {
  return (
    <>
      <h2>Difficulty</h2>
      <p>{g ? 'Changes apply when you resume.' : 'Choose how hard your opponent fights.'}</p>
      {levels.map(({ name, description }) => (
        <button
          key={name}
          className="level"
          data-nav
          aria-pressed={s.difficulty === name}
          onClick={() => {
            change({ difficulty: name })
            action('back')
          }}
        >
          <span>
            <b>{name}</b>
            <span>{description}</span>
          </span>
          {s.difficulty === name && <Check />}
        </button>
      ))}
    </>
  )
}
function Options({ s, change }) {
  const cycle = (title, name, values) => (
    <button
      data-nav
      className="option"
      onClick={() => change({ [name]: values[(values.indexOf(s[name]) + 1) % values.length] })}
    >
      {title}
      <strong>
        {s[name]} <ChevronRight />
      </strong>
    </button>
  )
  const slider = (title, name) => (
    <label className="option">
      {title}
      <input
        data-nav
        type="range"
        value={Math.round(s[name] * 100)}
        onChange={(e) => change({ [name]: Number(e.target.value) / 100 })}
      />
    </label>
  )
  return (
    <>
      <h2>Settings</h2>
      {cycle(
        'Difficulty',
        'difficulty',
        levels.map((level) => level.name),
      )}
      {cycle('Camera', 'camera', ['Broadcast', 'First person'])}
      {cycle('Graphics', 'graphics', ['Auto', 'High', 'Performance'])}
      {slider('Master volume', 'volume')}
      {slider('Ringside flashes', 'flash')}
      {slider('Camera shake', 'shake')}
      {['Blood', 'Sound'].map((label, i) => (
        <button
          key={label}
          className="option"
          data-nav
          onClick={() => change(i ? { muted: !s.muted } : { blood: !s.blood })}
        >
          {label}
          <strong>
            {(i ? !s.muted : s.blood) ? 'On' : 'Off'}
            <ChevronRight />
          </strong>
        </button>
      ))}
      <button className="minor" data-nav onClick={() => change(defaults)}>
        <RotateCcw /> Restore defaults
      </button>
    </>
  )
}
function Select({ s, change, action }) {
  return (
    <>
      <h2>Choose your fighter</h2>
      <div className="choices">
        {roster.map((f, i) => (
          <button
            className={'pick id' + i + (s.player === i ? ' chosen' : '')}
            key={i}
            data-nav
            onClick={() => change({ player: i })}
          >
            <div className="portrait" />
            <h3>{f.name}</h3>
            <small>
              {f.record} &nbsp; / &nbsp; {f.weight} LB &nbsp; / &nbsp; {f.reach}″ REACH
            </small>
            <b>
              {i === s.player ? (
                <>
                  <Check /> Your corner
                </>
              ) : (
                'Select'
              )}
            </b>
          </button>
        ))}
      </div>
      <button data-nav className="action" onClick={() => action('start')}>
        Fight now <ChevronsRight />
      </button>
    </>
  )
}
function Home({ s, action, change }) {
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const fn = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fn)
    return () => document.removeEventListener('fullscreenchange', fn)
  }, [])
  return (
    <main>
      <header>
        <Brand />
        <div className="icons">
          <button
            className="icon"
            title={s.muted ? 'Unmute' : 'Mute'}
            onClick={() => change({ muted: !s.muted })}
          >
            {s.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button className="icon" title="Fullscreen" onClick={() => action('fullscreen')}>
            {full ? <Minimize /> : <Expand />}
          </button>
        </div>
      </header>
      <section className="intro">
        <div className="tag">Heavyweight exhibition</div>
        <h1>RINGSIDE</h1>
        <div className="details">
          <MapPin />
          Las Vegas, NV
          <span />
          <Clock3 />3 × 90 sec rounds
        </div>
        <nav>
          <button data-nav className="action" onClick={() => action('start')}>
            Fight now <ChevronsRight />
          </button>
          <button data-nav className="link difficulty-link" onClick={() => action('difficulty')}>
            <Gauge /> Difficulty <strong>{s.difficulty}</strong>
            <ChevronRight />
          </button>
          {[
            [UsersRound, 'Select fighter', 'select'],
            [Gamepad2, 'Controls', 'controls'],
            [Settings2, 'Settings', 'settings'],
          ].map(([Icon, title, id]) => (
            <button data-nav className="link" key={id} onClick={() => action(id)}>
              <Icon />
              {title}
            </button>
          ))}
        </nav>
      </section>
      <footer>
        <div className="hints">
          <kbd>
            <ArrowUp />
          </kbd>
          <kbd>
            <ArrowDown />
          </kbd>
          Navigate
          <kbd>
            <CornerDownLeft />
          </kbd>
          Select
        </div>
        <button className="match" title="Change fighter" onClick={() => action('select')}>
          <i />
          {roster[0].name}
          <em>vs</em>
          {roster[1].name}
          <i />
        </button>
      </footer>
    </main>
  )
}
const clock = (n) => Math.floor(Math.ceil(n) / 60) + ':' + String(Math.ceil(n) % 60).padStart(2, '0')
function Hud({ g, s, action }) {
  const { phase, f, elapsed: t, player } = g
  const me = f[player],
    { eyes } = me
  const fp = s.camera === 'First person'
  const skip = (
    <button className="skip" data-nav onClick={() => action('skip')}>
      Skip <ChevronsRight />
    </button>
  )
  if (phase === 'walk')
    return (
      <>
        <div className="letterbox" />
        <aside className={'lower id' + (t < 3.15 ? 0 : 1)}>
          <small>{t > 6.3 ? 'Main event' : t < 3.15 ? 'Red corner' : 'Blue corner'}</small>
          <h3>{t > 6.3 ? 'Cole vs Vega' : roster[t < 3.15 ? 0 : 1].name}</h3>
          {t <= 6.3 && (
            <span>
              {roster[t < 3.15 ? 0 : 1].record} &nbsp; · &nbsp; {roster[t < 3.15 ? 0 : 1].weight} LB
            </span>
          )}
        </aside>
        {skip}
      </>
    )
  if (phase === 'corner')
    return (
      <>
        <div className="corner">
          <small>
            Round {g.round} complete &nbsp; / &nbsp; {clock(20 - t)}
          </small>
          <h2>In the corner</h2>
          <p>
            {g.choice
              ? g.treated
                ? 'Treatment complete'
                : 'Cutman at work'
              : 'Choose a priority for your cutman'}
          </p>
          {['Swelling', 'Bleeding', 'Recovery'].map((a, i) => (
            <button
              className={'care' + (g.choice === a ? ' active' : '')}
              data-nav
              key={a}
              disabled={!!g.choice}
              onClick={() => action(a)}
            >
              {a}
              <span>{['Enswell', 'Vaseline', 'Ice & rest'][i]}</span>
            </button>
          ))}
          <small>{g.choice ? '' : 'Auto-select in ' + Math.ceil(6 - t) + 's'}</small>
          <button className="minor" data-nav onClick={() => action('skip')}>
            Next round <ArrowRight />
          </button>
        </div>
      </>
    )
  if (phase === 'count')
    return (
      <>
        {fp && Math.abs(t - eyeTime) < 0.195 && (
          <div className="eye-cut" style={{ opacity: clamp(1.24 - Math.abs(t - eyeTime) * 6.4) }} />
        )}
        <div className="lower">
          <small>{roster[g.down].name}</small>
          <h3>Knockdown &nbsp; {Math.floor(t) + 1}</h3>
        </div>
      </>
    )
  if (phase === 'ready')
    return (
      <div className="lower">
        <small>
          Round {g.round} &nbsp; / &nbsp; {clock(g.remaining)}
        </small>
        <h3>Back to center</h3>
      </div>
    )
  if (phase === 'replay')
    return (
      <>
        <div className="lower">
          <small>Slow motion</small>
          <h3>{g.method} Replay</h3>
        </div>
        {skip}
      </>
    )
  return (
    <>
      <div className="peripheral" style={{ '--hurt': clamp(1 - me.hitAge * 2.8) }} />
      {eyes.map((e, i) => (
        <div
          key={i}
          className={'lid side' + i}
          style={{
            opacity: clamp(e.swelling * (fp ? 2 : 1)),
            width: (fp ? e.swelling * 45 : e.swelling * 19) + '%',
            backgroundColor: s.blood ? 'rgba(105,0,0,' + e.flow * 0.75 + ')' : 'transparent',
          }}
        />
      ))}
      <div className="hud">
        {f.map((box, i) => (
          <div key={i} className={'bars id' + i}>
            <div className="name">
              {roster[i].last}
              <small>{i === player ? 'You' : 'CPU'}</small>
            </div>
            <div className="meter">
              <i style={{ width: box.health + '%' }} />
            </div>
            <div className="meter stamina">
              <i style={{ width: box.stamina + '%' }} />
            </div>
          </div>
        ))}
        <div className="clock">
          <b>{clock(g.remaining)}</b>
          <small>Rd {g.round} / 3</small>
        </div>
      </div>
      <div className="gameActions">
        <button className="icon" title="Pause" onClick={() => action('pause')}>
          <Pause />
        </button>
        <button className="minor" onClick={() => action('camera')}>
          <kbd>C</kbd>
          {fp ? 'Broadcast' : 'First person'}
        </button>
      </div>
      {t < 1.6 && g.remaining > 88 && <div className="round">Round {g.round}</div>}
    </>
  )
}
function clamp(x) {
  return Math.max(0, Math.min(1, x))
}
function Result({ g, action }) {
  return (
    <>
      <small>Official result &nbsp; / &nbsp; {g.method}</small>
      <h2>{g.winner < 0 ? 'Draw' : roster[g.winner].last + ' wins'}</h2>
      <table className="results">
        <thead>
          <tr>
            <th>Cole</th>
            <th>Fight stats</th>
            <th>Vega</th>
          </tr>
        </thead>
        <tbody>
          {g.cards.map(([a, b], i) => (
            <tr key={i}>
              <td>{a}</td>
              <td>Round {i + 1}</td>
              <td>{b}</td>
            </tr>
          ))}
          {['thrown', 'landed', 'body', 'blocked', 'downs'].map((k) => (
            <tr key={k}>
              <td>{g.f[0].stats[k]}</td>
              <td>{k === 'downs' ? 'Knockdowns' : k === 'body' ? 'Body shots' : k}</td>
              <td>{g.f[1].stats[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button data-nav className="action" onClick={() => action('start')}>
        Rematch <RotateCcw />
      </button>
      <button data-nav className="minor" onClick={() => action('home')}>
        Main menu
      </button>
    </>
  )
}
export default function App() {
  const view = useRef(),
    engine = useRef()
  const [page, setPage] = useState('home'),
    [settings, set] = useState(readPrefs),
    [hud, display] = useState({})
  useEffect(() => {
    const r = runtime(view.current, setPage, (g, s) => {
      display({ g })
      set(s)
    })
    engine.current = r
    return () => r.dispose()
  }, [])
  const action = (k) => engine.current.action(k)
  const change = (p) => set(engine.current.change(p)),
    props = { s: settings, action, change, g: hud.g }
  return (
    <div className="app">
      <canvas
        ref={view}
        className={
          'stage' +
          (page === 'play' ||
          page === 'pause' ||
          page === 'result' ||
          (hud.g && page !== 'home' && page !== 'loading')
            ? ' visible'
            : '')
        }
      />
      {page === 'home' && <Home {...props} />}
      {page === 'play' && hud.g && <Hud {...props} />}
      {page === 'loading' && (
        <div className="loading">
          <Brand />
          <h2>Entering the arena</h2>
          <i />
        </div>
      )}
      {!['home', 'play', 'loading'].includes(page) && (
        <section className="overlay">
          <div className={'panel ' + page}>
            {!['result', 'error'].includes(page) && (
              <button className="icon close" title="Back" onClick={() => action('back')}>
                <X />
              </button>
            )}
            {page === 'select' && <Select {...props} />}
            {page === 'controls' && <Controls />}
            {page === 'settings' && <Options {...props} />}
            {page === 'difficulty' && <Difficulty {...props} />}
            {page === 'pause' && (
              <>
                <small>Round {hud.g.round} / 3</small>
                <h2>Fight paused</h2>
                <button data-nav className="action" onClick={() => action('play')}>
                  Resume <Play />
                </button>
                <button className="option" data-nav onClick={() => action('difficulty')}>
                  Difficulty{' '}
                  <strong>
                    {settings.difficulty} <ChevronRight />
                  </strong>
                </button>
                {[
                  ['Controls', 'controls'],
                  ['Settings', 'settings'],
                  ['End bout', 'home'],
                ].map(([title, id]) => (
                  <button data-nav key={id} className="option" onClick={() => action(id)}>
                    {title}
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            {page === 'result' && hud.g && <Result {...props} />}
            {page === 'error' && (
              <>
                <h2>Arena unavailable</h2>
                <p>Check that WebGL 2 and hardware acceleration are available, then reload the game.</p>
              </>
            )}
            {!['result', 'pause'].includes(page) && (
              <button className="minor back" onClick={() => action(page === 'error' ? 'home' : 'back')}>
                <ArrowLeft />
                Back
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
