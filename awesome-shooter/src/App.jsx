import { useEffect, useRef, useState } from 'react'
import { Runtime, defaults, read, settingsKey } from './game/runtime.js'
import { maps } from './game/maps.js'
import { formatTime } from './game/game.js'
import './App.css'

const keys = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look'],
  ['Space', 'Jump / release hook'],
  ['Shift', 'Dash'],
  ['E', 'Hold to grapple'],
  ['F', 'Open gate / portal'],
  ['Mouse 1', 'Primary fire'],
  ['Mouse 2', 'Alternate fire'],
  ['1 – 5', 'Select weapon'],
  ['Wheel', 'Cycle weapons'],
  ['Q', 'Previous weapon'],
  ['Tab', 'Hold for map'],
  ['Esc / P', 'Pause'],
]
const symbols = {
  sound: (
    <>
      <path d="M3 9h4l5-5v16l-5-5H3z" />
      <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  mute: <path d="M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6" />,
  expand: <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" />,
  shrink: <path d="M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6" />,
}
function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      {symbols[name]}
    </svg>
  )
}
function Ornament() {
  return (
    <div className="ornament" aria-hidden="true">
      <i />
      <img src="/sigil.svg" alt="" />
      <i />
    </div>
  )
}
function Option({ children, primary, onClick }) {
  return (
    <button className={'choice ' + (primary ? 'primary' : '')} onClick={onClick}>
      <span>{children}</span>
    </button>
  )
}
function Embers() {
  return (
    <div className="embers" aria-hidden="true">
      {Array.from({ length: 54 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 43.211) % 100) + '%',
            animationDuration: 7 + (i % 8) + 's',
            animationDelay: -((i * 2.713) % 15) + 's',
            '--wind': (i % 2 ? -1 : 1) * (10 + i * 1.7) + 'px',
          }}
        />
      ))}
    </div>
  )
}
function Controls() {
  return (
    <>
      <div className="controls">
        {keys.map(([key, action]) => (
          <div key={key}>
            <kbd>{key}</kbd>
            <span>{action}</span>
          </div>
        ))}
      </div>
      <p>
        Close kills drop health and ammo. Finish a foe in the air for armor. Hook onto gold rings or enemies,
        and use cyan pads to launch.
      </p>
      <p>
        Clear the guardians to claim each key. Shoot glowing cracks and look above the galleries for hidden
        shrines.
      </p>
    </>
  )
}
function Settings({ options, change }) {
  return (
    <div className="options">
      {[
        ['volume', 'Master volume', 0, 1, 0.01],
        ['sensitivity', 'Mouse sensitivity', 0.15, 3, 0.05],
        ['fov', 'Field of view', 60, 100, 1],
        ['shake', 'Screen shake', 0, 1, 0.01],
      ].map(([k, title, min, max, step]) => (
        <label key={k}>
          {title}
          <input
            type="range"
            value={options[k]}
            min={min}
            max={max}
            step={step}
            onChange={(e) => change({ [k]: Number(e.target.value) })}
          />
          <output>{k === 'fov' ? options[k] + '°' : Math.round(options[k] * 100) + '%'}</output>
        </label>
      ))}
      {[
        ['mute', 'Mute audio'],
        ['music', 'Music'],
        ['invert', 'Invert vertical look'],
        ['low', 'Reduced effects & resolution'],
      ].map(([k, title]) => (
        <label key={k}>
          {title}
          <input type="checkbox" checked={options[k]} onChange={() => change({ [k]: !options[k] })} />
        </label>
      ))}
      <button className="reset" onClick={() => change(defaults)}>
        Restore defaults
      </button>
    </div>
  )
}

function Results({ game, all }) {
  const rows = game.results()
  const total = (k) => rows.reduce((sum, r) => sum + r[k], 0)
  return (
    <div className="results">
      <div>
        <span>Sector</span>
        <span>Kills</span>
        <span>Secrets</span>
        <span>Time</span>
      </div>
      {(all ? rows : rows.slice(-1)).map((row) => (
        <div key={row.name}>
          <span>{row.name}</span>
          <span>{row.kills}</span>
          <span>{row.found} / 2</span>
          <span>{formatTime(row.time)}</span>
        </div>
      ))}
      {all && (
        <div>
          <span>Total</span>
          <span>{total('kills')}</span>
          <span>{total('found')} / 10</span>
          <span>{formatTime(total('time'))}</span>
        </div>
      )}
    </div>
  )
}

function App() {
  const canvas = useRef(null),
    overlay = useRef(null),
    runtime = useRef(null)
  const [state, setState] = useState({ screen: 'menu' })
  const [options, setOptions] = useState(() => ({ ...defaults, ...read(settingsKey) }))
  const [dialog, setDialog] = useState('')
  const [full, setFull] = useState(false)
  const { screen, save, game, error } = state
  const title = screen === 'menu',
    playing = screen === 'play'
  useEffect(() => {
    const rt = new Runtime(canvas.current, overlay.current, { ...defaults, ...read(settingsKey) }, setState)
    runtime.current = rt
    const fullscreen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', fullscreen)
      rt.dispose()
    }
  }, [])
  useEffect(() => {
    function onKey(e) {
      if (playing || e.repeat) return
      if (e.code === 'Escape') {
        if (dialog) setDialog('')
        else if (screen === 'pause') runtime.current.resume()
      }
      if (e.code === 'Enter' && document.activeElement === document.body) {
        document.querySelector('.choice.primary')?.click()
      }
      if (['ArrowDown', 'ArrowUp'].includes(e.code) && document.activeElement?.tagName !== 'INPUT') {
        const buttons = Array.from(document.querySelectorAll('.choice'))
        const i = buttons.indexOf(document.activeElement)
        buttons[
          i < 0 ? 0 : (i + buttons.length + (e.code === 'ArrowDown' ? 1 : -1)) % buttons.length
        ]?.focus()
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen, playing, dialog])
  function change(props) {
    runtime.current.configure(props)
    setOptions((prev) => ({ ...prev, ...props }))
  }
  const run = (action) => () => {
    setDialog('')
    runtime.current[action]()
  }
  const main = () => {
    setDialog('')
    runtime.current.show('menu')
  }
  const common = (
    <>
      <Option onClick={() => setDialog('Controls')}>Controls</Option>
      <Option onClick={() => setDialog('Settings')}>Settings</Option>
    </>
  )
  const intro = (
    <div className="splash">
      <h1>
        <img src="/iron-vespers.svg" alt="Iron Vespers" draggable="false" />
      </h1>
      <Ornament />
      <nav aria-label="Main menu">
        {save && (
          <Option primary onClick={run('retry')}>
            Continue
          </Option>
        )}
        <Option primary={!save} onClick={save ? () => setDialog('New campaign') : run('start')}>
          New Campaign
        </Option>
        {common}
      </nav>
      {save && (
        <small>
          0{save.index + 1} &nbsp; / &nbsp; {maps[save.index].name}
        </small>
      )}
    </div>
  )
  function panel() {
    if (dialog)
      return (
        <>
          <h2>{dialog}</h2>
          {dialog === 'Settings' ? (
            <Settings options={options} change={change} />
          ) : dialog === 'Controls' ? (
            <Controls />
          ) : (
            <>
              <p>Starting over will replace your saved checkpoint in {maps[save.index].name}.</p>
              <Option primary onClick={run('start')}>
                Start over
              </Option>
            </>
          )}
          <Option onClick={() => setDialog('')}>Back</Option>
        </>
      )
    if (screen === 'error')
      return (
        <>
          <h2>Renderer unavailable</h2>
          <p>Enable WebGL 2 and hardware acceleration to play. {error}</p>
          <Option onClick={main}>Main menu</Option>
        </>
      )
    if (screen === 'result' || screen === 'victory')
      return (
        <>
          <small>
            {screen === 'victory'
              ? 'The Grand Cantor has fallen'
              : '0' + (game.s.index + 1) + '   /   ' + game.map.name}
          </small>
          <h2>{screen === 'victory' ? 'Engine silenced' : 'Sector cleared'}</h2>
          <Results game={game} all={screen === 'victory'} />
          {screen === 'result' ? (
            <Option primary onClick={run('next')}>
              Next level
            </Option>
          ) : (
            <Option primary onClick={main}>
              Main menu
            </Option>
          )}
        </>
      )
    return (
      <>
        <small>
          0{game.s.index + 1} &nbsp; / &nbsp; {game.map.name}
        </small>
        <h2>{screen === 'pause' ? 'Paused' : 'You died'}</h2>
        {screen === 'pause' && (
          <Option primary onClick={run('resume')}>
            Resume
          </Option>
        )}
        <Option primary={screen === 'dead'} onClick={run('retry')}>
          Retry checkpoint
        </Option>
        {common}
        <Option onClick={main}>Main menu</Option>
      </>
    )
  }
  return (
    <main
      className={playing ? 'playing' : ''}
      onPointerDown={() => {
        if (!playing) {
          runtime.current.audio.start(runtime.current.settings)
          runtime.current.audio.play('menu')
        }
      }}
    >
      <canvas className="world" ref={canvas} aria-label="First-person game" />
      <canvas className="hud" ref={overlay} aria-hidden="true" />
      {title && (
        <div className="art">
          <Embers />
        </div>
      )}
      {!playing && (
        <>
          {title && !dialog ? (
            intro
          ) : (
            <div className="veil">
              <section role="dialog" aria-modal="true">
                <Ornament />
                {panel()}
              </section>
            </div>
          )}
          {title && !dialog && (
            <footer>
              <button
                title={options.mute ? 'Enable sound' : 'Mute sound'}
                aria-label={options.mute ? 'Enable sound' : 'Mute sound'}
                onClick={() => change({ mute: !options.mute })}
              >
                <Icon name={options.mute ? 'mute' : 'sound'} />
              </button>
              <button
                title={full ? 'Exit fullscreen' : 'Fullscreen'}
                aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
                onClick={() => {
                  ;(full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(
                    () => {},
                  )
                }}
              >
                <Icon name={full ? 'shrink' : 'expand'} />
              </button>
            </footer>
          )}
        </>
      )}
    </main>
  )
}
export default App
