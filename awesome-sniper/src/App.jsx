import { kitDefault, mass, loads, supports, maxMass } from './game/field.js'
import { Backpack, Plane, TreePine, Volume1, FileOutput, FileInput, Milestone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings2,
  Keyboard,
  ChevronsRight,
  MapPin,
  Clock3,
  ArrowLeft,
  RotateCcw,
  Crosshair,
  Mountain,
  Sunrise,
  X,
  Radio,
  Map as FoldedMap,
  Watch,
  Coffee,
  Binoculars,
  Hand,
  Headphones,
  Shirt,
  ChevronsUp,
  Briefcase,
  ShieldCheck,
  Eye,
} from 'lucide-react'
import { freshSeed, orders, bonusWon } from './game/sim'
import { sound } from './game/sound'
import './App.css'

const keys = [
  ['Look / face station', 'Mouse / Space'],
  ['Move / sprint', 'WASD / Shift'],
  ['Crouch / prone', 'X / Z'],
  ['Set / lift support', 'V'],
  ['Field map', 'Tab'],
  ['Drone / recall', 'G'],
  ['Fly / climb / descend', 'WASD / E / Q'],
  ['Lock drone course', 'Space'],
  ['Raise / lower rifle', 'Right click'],
  ['Fire through scope', 'Left click'],
  ['Magnification', 'Wheel'],
  ['Spotting scope', 'B'],
  ['Steady breath', 'Hold Shift'],
  ['Weather / range', 'K'],
  ['Inspect DOPE card', 'C'],
  ['Elevation', '↑  ↓'],
  ['Windage', '←  →'],
  ['Level rifle', 'Q  E'],
  ['Toggle sunshade', 'F'],
  ['Dial units', 'M'],
  ['Pause / briefing', 'Esc'],
]
const failure = {
  lost: 'Extraction failed',
  civilian: 'Civilian harmed',
  escape: 'Target escaped',
  guard: 'Wrong identity',
  success: 'Mission complete',
}
function Mark() {
  return (
    <div className="mark">
      <svg width="54" height="36" viewBox="0 0 62 40" aria-hidden="true">
        <path
          fill="currentColor"
          d="M1 35 22 3 33 20 40 10 60 36 49 36 40 23 30 36 21 36 27 28 22 19 11 35Z"
        />
        <path fill="currentColor" d="m14 36 8-12 3 5-5 7zM35 36l5-8 6 8z" />
      </svg>
      ALPINE OPS
    </div>
  )
}
function Primary({ children, onClick, disabled }) {
  return (
    <button className="primary" disabled={disabled} onClick={onClick}>
      {children}
      <ChevronsRight size={21} strokeWidth={2.5} />
    </button>
  )
}
function Controls() {
  return (
    <div className="keys">
      {keys.map(([title, k]) => (
        <div key={title}>
          <span>{title}</span>
          <kbd>{k}</kbd>
        </div>
      ))}
    </div>
  )
}
function Garment({ d, ...props }) {
  return (
    <svg
      {...props}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}
const Beanie = (props) => (
  <Garment {...props} d="M4 15v-3a8 8 0 1 1 16 0v3 M3 15h18v5H3z M9 15v-4 M15 15v-4" />
)
const Scarf = (props) => (
  <Garment {...props} d="M3 4q9 3 18 0v6q-9 4-18 0z M6 11v10h5v-9m2 0 1 7h5l-1-8 M6 18h5" />
)
const Vest = (props) => (
  <Garment {...props} d="M3 21V10q3-1 3-7h3l3 7 3-7h3q0 6 3 7v11z M3 14h18M3 17h18M12 10v11" />
)
const intelIcons = {
  give: FileOutput,
  take: FileInput,
  arm: ChevronsUp,
  beret: Beanie,
  bag: Briefcase,
  cap: Beanie,
  shell: Shirt,
  vest: Vest,
  scarf: Scarf,
  bands: ChevronsUp,
  phones: Headphones,
  map: FoldedMap,
  watch: Watch,
  sip: Coffee,
  glass: Binoculars,
  wave: Hand,
  radio: Radio,
}
function Info({ brief }) {
  const Item = intelIcons[brief.identifier.key],
    Action = intelIcons[brief.action.key]
  return (
    <>
      <div className="intel">
        <div>
          <MapPin />
          <p>
            <small>Search area</small>
            {brief.sector}
          </p>
        </div>
        <div>
          <Item style={{ color: brief.identifier.css }} />
          <p>
            <small>Identification</small>
            {brief.identifier.name}
          </p>
        </div>
        <div>
          <Action />
          <p>
            <small>Confirm</small>
            {brief.action.name}
          </p>
        </div>
      </div>
      <p className="copy">
        {brief.action.detail} Confirm <strong>both clues</strong>. A wrong identification or civilian
        casualty ends the mission.
      </p>
      <p className="bonus">
        <ShieldCheck size={17} />
        Secondary objective <b>{brief.bonus}</b>
      </p>
    </>
  )
}
function Kit({ kit, setKit }) {
  const total = mass(kit)
  const choose = (field, value) => setKit({ ...kit, [field]: value })
  return (
    <aside className="kit">
      <div className="kithead">
        <Backpack size={21} /> Field kit{' '}
        <b className={total > maxMass ? 'heavy' : ''}>
          {total.toFixed(1)} / {maxMass} kg
        </b>
      </div>
      <div className="capacity">
        <i
          className={total > maxMass ? 'heavy' : ''}
          style={{ width: Math.min(100, (total / maxMass) * 100) + '%' }}
        />
      </div>
      <small>Ammunition</small>
      <div className="kitrow">
        {Object.entries(loads).map(([k, item]) => (
          <button key={k} aria-pressed={kit.ammo === k} onClick={() => choose('ammo', k)}>
            {item.label}
          </button>
        ))}
      </div>
      <p>{loads[kit.ammo].note}</p>
      <small>Rifle support</small>
      <div className="kitrow">
        {Object.keys(supports).map((k) => (
          <button key={k} aria-pressed={kit.support === k} onClick={() => choose('support', k)}>
            {k}
          </button>
        ))}
      </div>
      <p>
        {kit.support === 'none'
          ? 'Brace on terrain or a barricade'
          : kit.support === 'bipod'
            ? 'Folds out in prone stance'
            : 'Stable at any stance'}
      </p>
      {[
        [Plane, 'drone', 'Recon drone', '2.1'],
        [TreePine, 'ghillie', 'Alpine ghillie', '1.0'],
        [Volume1, 'suppressor', 'Suppressor', '0.55'],
      ].map(([Icon, k, label, kg]) => (
        <button className="toggle" key={k} onClick={() => choose(k, !kit[k])} aria-pressed={kit[k]}>
          <Icon size={17} />
          {label}
          <span>{kg} kg</span>
          <i />
        </button>
      ))}
      {total > maxMass && (
        <p role="alert" className="heavy">
          Over capacity. Remove equipment to deploy.
        </p>
      )}
    </aside>
  )
}
function Settings({ prefs, change }) {
  return (
    <div className="settings">
      {['sensitivity', 'volume'].map((name) => (
        <label key={name}>
          {name === 'sensitivity' ? 'Mouse sensitivity' : 'Master volume'}
          <b>{Math.round(prefs[name] * 100)}%</b>
          <input
            aria-label={name}
            type="range"
            min={name === 'volume' ? 0 : 0.15}
            max={name === 'volume' ? 1 : 2}
            step=".05"
            value={prefs[name]}
            onChange={(e) => change({ [name]: +e.target.value })}
          />
        </label>
      ))}
      <div>
        Turret units
        <div className="options">
          {['MIL', 'MOA'].map((m) => (
            <button key={m} aria-pressed={prefs.unit === m} onClick={() => change({ unit: m })}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={prefs.invert}
          onChange={(e) => change({ invert: e.target.checked })}
        />
        Invert vertical aim
      </label>
    </div>
  )
}
function loadSettings() {
  const defaults = { sensitivity: 0.8, volume: 0.65, unit: 'MIL', muted: false, invert: false }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('cold-ridge')) }
  } catch {
    return defaults
  }
}
export default function App() {
  const [page, setPage] = useState('title'),
    [panel, setPanel] = useState(''),
    [seed, setSeed] = useState(() => {
      const file = Number(new URLSearchParams(location.search).get('seed'))
      return Number.isInteger(file) && file > 0 && file <= 99999 ? file : freshSeed()
    })
  const [result, setResult] = useState(null),
    [full, setFull] = useState(false),
    [prefs, setPrefs] = useState(loadSettings)
  const [kit, setKit] = useState(kitDefault)
  const [order, setOrder] = useState('')
  const [error, setError] = useState('')
  const surface = useRef(),
    overlay = useRef(),
    game = useRef(),
    audio = useRef(null)
  const brief = orders(seed),
    playing = page === 'play',
    pause = page === 'pause',
    title = page === 'title'
  function change(changes) {
    const options = { ...prefs, ...changes }
    setPrefs(options)
    try {
      localStorage.setItem('cold-ridge', JSON.stringify(options))
    } catch {
      /* private browser */
    }
    audio.current?.volume(options)
    game.current?.configure(options)
  }
  function click() {
    if (!audio.current) audio.current = sound()
    audio.current?.volume(prefs)
    audio.current?.ui()
  }
  function menu() {
    game.current?.dispose()
    game.current = null
    setPage('title')
    setPanel('')
    setError('')
  }
  function resume() {
    setPanel('')
    setPage('play')
    game.current?.resume()
  }
  async function deploy() {
    if (game.current && pause) {
      resume()
      return
    }
    if (mass(kit) > maxMass) return
    setOrder('')
    setPage('loading')
    setError('')
    try {
      game.current?.dispose()
      const { start } = await import('./game/runtime')
      game.current = await start(
        surface.current,
        overlay.current,
        seed,
        { ...prefs, kit },
        audio.current,
        (status) => {
          setOrder(status)
          setPanel('')
          setPage('pause')
        },
        (s) => {
          setResult(s)
          setPage('result')
        },
      )
      resume()
    } catch (e) {
      console.error(e)
      setError(
        'Could not load the scene. Check that WebGL 2 and hardware acceleration are enabled, then retry.',
      )
      setPage('brief')
    }
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen().catch(() => {})
  }
  useEffect(() => {
    function sync() {
      setFull(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      game.current?.dispose()
      audio.current?.close()
    }
  }, [])
  useEffect(() => {
    function key(e) {
      if (e.repeat || playing || page === 'loading') return
      if (e.key === 'Escape') {
        if (panel) setPanel('')
        else if (pause) resume()
        else if (page === 'brief') menu()
      } else if (e.key === 'Enter' && !panel && e.target.tagName !== 'BUTTON') {
        click()
        if (title) setPage('brief')
        else if (pause) resume()
        else if (page === 'brief') deploy()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const modal = panel || (!title && !playing)
  return (
    <main
      className={'app ' + page}
      onClickCapture={(e) => {
        if (!playing && e.target.closest('button')) click()
      }}
    >
      <div className="cover" />
      <div className="grade" />
      <div
        className="game"
        style={{ visibility: playing || pause || page === 'result' ? 'visible' : 'hidden' }}
      >
        <canvas ref={surface} aria-label="Alpine station, first person view" />
        <canvas className="overlay" ref={overlay} />
      </div>
      {!playing && (
        <>
          {modal && <div className="scrim" />}
          <header>
            <Mark />
            <nav>
              <button
                aria-label={prefs.muted ? 'Unmute' : 'Mute'}
                title={prefs.muted ? 'Unmute' : 'Mute'}
                onClick={() => change({ muted: !prefs.muted })}
              >
                {prefs.muted ? <VolumeX /> : <Volume2 />}
              </button>
              <button
                aria-label="Settings"
                title="Settings"
                onClick={() => setPanel(panel === 'Settings' ? '' : 'Settings')}
              >
                <Settings2 />
              </button>
              <button aria-label="Fullscreen" title="Toggle fullscreen" onClick={fullscreen}>
                {full ? <Minimize /> : <Maximize />}
              </button>
            </nav>
          </header>
          {title && !panel && (
            <section className="home">
              <div className="eyebrow">
                <i />
                OPERATION 07 · OCCUPIED ALPS
              </div>
              <h1>COLD RIDGE</h1>
              <div className="location">
                <MapPin />
                Valden Ridge, Swiss Alps
                <span />
                <Clock3 />
                06:40
              </div>
              <div className="actions">
                <Primary onClick={() => setPage('brief')}>Start mission</Primary>
                <button className="secondary" onClick={() => setPanel('Controls')}>
                  <Keyboard />
                  Controls
                </button>
              </div>
            </section>
          )}
          {title && !panel && (
            <footer>
              <div>
                <Mountain />
                1,842 M <span /> 46°31′ N &nbsp; 08°02′ E
              </div>
              <div className="windrose">
                <i />
                <i />
                <i />
                <i />
                <i />
                <strong>N</strong>
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <div>
                <Sunrise /> Dawn &nbsp; / &nbsp; Alpine valley
              </div>
            </footer>
          )}
          {modal && (
            <div className="center">
              <section className={'dialog ' + (panel || page)}>
                {panel ? (
                  <>
                    <div className="kicker">Field manual</div>
                    <button aria-label="Close" className="close" onClick={() => setPanel('')}>
                      <X />
                    </button>
                    <h2>{panel}</h2>
                    {panel === 'Controls' ? <Controls /> : <Settings prefs={prefs} change={change} />}
                    <button className="back" onClick={() => setPanel('')}>
                      <ArrowLeft />
                      Back
                    </button>
                  </>
                ) : page === 'brief' || pause ? (
                  <>
                    <div className="kicker">
                      Valden Station &nbsp; / &nbsp; File {String(seed).padStart(5, '0')}
                    </div>
                    <h2>{pause ? 'Mission paused' : brief.role}</h2>
                    {pause && <div className="orders">{order}</div>}
                    <Info brief={brief} />
                    {!pause && <Kit kit={kit} setKit={setKit} />}
                    <div className="orders">
                      <Milestone size={21} />
                      After the shot, reach either amber exit at the east or west end of the ridge. Open the
                      field map with Tab.
                    </div>
                    <div className="quick">
                      <span>
                        <kbd>B</kbd> Spot
                      </span>
                      <span>
                        <kbd>RMB</kbd> Scope
                      </span>
                      <span>
                        <kbd>Wheel</kbd> Zoom
                      </span>
                      <span>
                        <kbd>Shift</kbd> Steady
                      </span>
                      <span>
                        <kbd>G</kbd> Drone
                      </span>
                    </div>
                    <p className="fieldnote">
                      <Eye size={17} />
                      WASD to move. X to crouch, Z to go prone and V to brace. Press Space to face the
                      station. F shades the lens.
                    </p>
                    {error && <p role="alert">{error}</p>}
                    <div className="actions">
                      <Primary disabled={!pause && mass(kit) > maxMass} onClick={deploy}>
                        {pause ? 'Resume' : 'Deploy'}
                      </Primary>
                      <button className="secondary" onClick={() => setPanel('Controls')}>
                        <Keyboard />
                        Controls
                      </button>
                    </div>
                    <button className="back" onClick={menu}>
                      <ArrowLeft />
                      {pause ? 'Abandon mission' : 'Main menu'}
                    </button>
                  </>
                ) : page === 'result' ? (
                  <>
                    <div className="kicker">
                      Debrief &nbsp; / &nbsp;{' '}
                      {result.outcome === 'success' ? 'Objective secured' : 'Mission failed'}
                    </div>
                    <h2>{failure[result.outcome]}</h2>
                    <p className="copy">
                      {
                        {
                          success: result?.search.spotted
                            ? 'You reached the ridge exit under pursuit. The patrol identified your position.'
                            : 'Clean extraction. You completed the assignment and left the ridge unseen.',
                          lost: 'You were caught in the search. The team could not extract you.',
                          civilian: `You hit a civilian. Look for both clues together — ${brief.identifier.name.toLowerCase()} and “${brief.action.name.toLowerCase()}”.`,
                          guard:
                            'You hit another member of the garrison. Confirm both clues before firing.',
                          escape: 'The assigned officer left the village during the alarm.',
                        }[result.outcome]
                      }
                    </p>
                    <div className="intel">
                      <div>
                        <Clock3 />
                        <p>
                          <small>Time</small>
                          {Math.floor(result.t)} s
                        </p>
                      </div>
                      <div>
                        <Crosshair />
                        <p>
                          <small>Shots</small>
                          {result.shots}
                        </p>
                      </div>
                      <div>
                        <ShieldCheck />
                        <p>
                          <small>Secondary</small>
                          {bonusWon(result) ? 'Complete' : 'Missed'}
                        </p>
                      </div>
                    </div>
                    <div className="actions">
                      <Primary
                        onClick={() => {
                          const next = freshSeed()
                          setSeed(next === seed ? (seed % 99999) + 1 : next)
                          setPage('brief')
                        }}
                      >
                        New mission
                      </Primary>
                      <button className="secondary" onClick={() => setPage('brief')}>
                        <RotateCcw />
                        Retry
                      </button>
                    </div>
                    <button className="back" onClick={menu}>
                      <ArrowLeft />
                      Main menu
                    </button>
                  </>
                ) : (
                  <div className="load">
                    <Crosshair />
                    Preparing overlook
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </main>
  )
}
