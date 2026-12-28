import { useEffect, useRef, useReducer, useState } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  MapPin,
  MountainSnow,
  Spline,
  Play,
  Pause,
  SkipBack,
  Settings2,
  SlidersHorizontal,
  Gamepad2,
  CloudSnow,
  Sun,
  Sunset,
  Wind,
  LockKeyhole,
  Volume2,
  VolumeX,
  UsersRound,
  X,
  Check,
  Plus,
  ChevronRight,
  Video,
  Timer,
  TriangleAlert,
  Aperture,
  RotateCcw,
  CircleHelp,
  Download,
  Save,
  Trash2,
  Copy,
  Globe2,
  Film,
  Diamond,
  Snowflake,
  Scissors,
  Circle,
} from 'lucide-react'
import { createGame } from './runtime.js'
import { boards, drops, weather, altitude, surfaces, lifts, trail, clamp, END } from './mountain.js'
import { slideAt } from './sim.js'
import { cameras } from './world.js'
import './App.css'

const timecode = (secs) =>
  Math.floor(secs / 60) +
  ':' +
  String(Math.floor(secs % 60)).padStart(2, '0') +
  '.' +
  Math.floor((secs * 10) % 10)
const titles = {
  drop: 'Drop points',
  locker: 'Board room',
  party: 'Mountain access',
  settings: 'Settings',
  controls: 'How to ride',
  films: 'Film room',
  sky: 'Conditions',
}
function Logo() {
  return (
    <div className="logo">
      <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
      Awesome Snowboard
    </div>
  )
}
function IconButton({ icon: Icon, title, onClick, active = false, disabled = false }) {
  return (
    <button
      aria-label={title}
      title={title}
      disabled={disabled}
      className={'icon ' + (active ? 'on' : '')}
      onClick={onClick}
    >
      <Icon size={19} />
    </button>
  )
}
function Sound({ g }) {
  return (
    <IconButton
      title={g.audio ? 'Mute' : 'Enable audio'}
      icon={g.audio ? Volume2 : VolumeX}
      onClick={() => g.settings('audio', !g.audio)}
    />
  )
}
function Sky({ n }) {
  const Icon = [Sun, Sunset, CloudSnow][n] || Wind
  return (
    <>
      <Icon size={17} />
      {weather[n] || 'Dynamic'}
    </>
  )
}
function Session({ g }) {
  const privateRoom = g.room !== 'public'
  return (
    <button className="session" onClick={() => g.panelOpen('party')}>
      <span className={'dot ' + (g.connected ? '' : 'offline')} />
      {!g.connected ? 'Local ride' : privateRoom ? 'Private mountain' : 'Public mountain'}
      <ChevronRight size={16} />
    </button>
  )
}
function Home({ g }) {
  return (
    <main className="cover">
      <header>
        <Logo />
        <div className="row top">
          <Session g={g} />
          <div className="divider" />
          <Sound g={g} />
          <IconButton title="Settings" icon={Settings2} onClick={() => g.panelOpen('settings')} />
        </div>
      </header>
      <section className="title">
        <div className="kicker">
          <b /> Kestrel Range <span> / </span> 3,342 m
        </div>
        <h1 aria-label="Fall Line">
          FALL<span>LINE</span>
        </h1>
        <div className="location">
          <MapPin />
          {drops[g.drop].name}
          <span className="pin" /> <Sky n={g.sky} />
        </div>
        <button className="primary launch" onClick={() => g.start()}>
          Ride now
          <ArrowUpRight size={26} />
        </button>
        <div className="hint">
          <kbd>Enter</kbd> Drop in
        </div>
      </section>
      <footer>
        {[
          [MountainSnow, 'Drop points', 'drop'],
          [Spline, 'Terrain park', 'park'],
          [SlidersHorizontal, 'Board room', 'locker'],
          [Film, 'Film room', 'films'],
          [Gamepad2, 'Controls', 'controls'],
        ].map(([Icon, label, id]) => (
          <button
            key={id}
            className={id === 'park' ? 'park-link' : undefined}
            onClick={() =>
              id === 'park' ? g.start(drops.findIndex((d) => d.tag === 'PARK')) : g.panelOpen(id)
            }
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
        <div className="endnote">
          <span className="slash" /> {g.pad ? 'Gamepad connected' : 'Keyboard'}{' '}
        </div>
      </footer>
    </main>
  )
}
function Select({ opts, value, onChange, disabled = false }) {
  return (
    <div className="choices">
      {opts.map((v, i) => (
        <button
          className={value === i ? 'selected' : ''}
          aria-pressed={value === i}
          disabled={disabled}
          key={v}
          onClick={() => onChange(i)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
function Climate({ g }) {
  return (
    <>
      <div className="sub">Weather on this mountain</div>
      <Select
        opts={['Auto', ...weather]}
        value={g.connecting ? -1 : g.weather + 1}
        disabled={g.connecting}
        onChange={(i) => g.climate(i - 1)}
      />
      <p>
        {g.connecting ? (
          'Connecting to the mountain…'
        ) : (
          <>
            {g.connected
              ? 'Conditions are shared by everyone here.'
              : 'Weather changes apply to this local ride.'}{' '}
            Auto cycles through sun, dusk and storms. Heavy snowfall gradually fills tracks.
          </>
        )}
      </p>
      {g.room !== 'public' && g.connected && (
        <button
          className="line"
          onClick={() => {
            g.groom()
            g.tell('Grooming marked runs')
          }}
        >
          <Snowflake />
          Groom marked runs
        </button>
      )}
    </>
  )
}
function Room({ g }) {
  const [link, setLink] = useState(false)
  const id = g.privateId()
  return (
    <>
      <button
        className={'line ' + (g.room === 'public' ? 'selected' : '')}
        onClick={() => g.changeRoom('public')}
      >
        <Globe2 />
        Public mountain{g.room === 'public' && <Check />}
      </button>
      <p>
        Meet other riders as they drop in. Snow changes persist between visits. The mountain needs a
        running game server for online play.
      </p>
      <button className="line" disabled={!g.connected} onClick={() => g.changeRoom('new')}>
        <Plus />
        Create private mountain
      </button>
      {id && g.room !== id && (
        <button className="line" onClick={() => g.changeRoom(id)}>
          <LockKeyhole />
          Return to private mountain
        </button>
      )}
      <p>Private mountains keep a separate snow history. Anyone with the invitation link can join.</p>
      {g.connected && (
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href)
              g.tell('Invite link copied')
            } catch {
              setLink(true)
            }
          }}
        >
          <Copy />
          Copy {g.room === 'public' ? 'public' : 'private'} link
        </button>
      )}
      {link && <input value={location.href} readOnly onFocus={(e) => e.target.select()} />}
      {['localhost', '127.0.0.1'].includes(location.hostname) && (
        <p>
          This address works on this computer. For remote friends, run the server at a reachable address.
        </p>
      )}
    </>
  )
}
function Locker({ g }) {
  const b = boards[g.board]
  return (
    <>
      <div className="boardview" style={{ '--paint': b.color, '--ink': b.ink }}>
        <div className="deck">
          <i />
          {b.brand}
          <i />
        </div>
        <small>Base wear · {Math.round(100 * g.wear[g.board])}%</small>
      </div>
      {boards.map((item, i) => (
        <button
          className={'line ' + (i === g.board ? 'selected' : '')}
          key={i}
          onClick={() => g.settings('board', i)}
        >
          <b style={{ color: item.color }}>{item.brand}</b>
          {item.model}
          <small>{item.type}</small>
        </button>
      ))}
      <div className="metrics">
        {['edge', 'float', 'flex'].map((k) => (
          <div key={k}>
            <span>{k}</span>
            <i style={{ width: b[k] * 69 + '%' }} />
          </div>
        ))}
      </div>
      <p>Each board retains its own scratches. Pick a twin for spins or a wider nose for deep powder.</p>
    </>
  )
}
function Panel({ g }) {
  const close = () => g.panelOpen('')
  return (
    <div
      className="shade panelshade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="panel" role="dialog" aria-label={titles[g.panel]}>
        <div className="paneltop">
          <div className="kicker">
            <b /> Kestrel Range
          </div>
          <IconButton icon={X} title="Close" onClick={close} />
        </div>
        <h2>{titles[g.panel]}</h2>
        {g.panel === 'drop' && (
          <>
            {drops.map((d, i) => (
              <button
                className={'spot ' + (i === g.drop ? 'selected' : '')}
                key={i}
                onClick={() => {
                  g.settings('drop', i)
                  if (g.screen === 'pause') g.start(i)
                  else close()
                }}
              >
                <em>0{i + 1}</em>
                <div>
                  <strong>{d.name}</strong>
                  <small>
                    {d.tag} · {altitude(d.x, d.s)} M
                  </small>
                  <p>{d.desc}</p>
                </div>
                {i === g.drop ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </>
        )}
        {g.panel === 'party' && <Room g={g} />}
        {g.panel === 'locker' && <Locker g={g} />}
        {g.panel === 'sky' && <Climate g={g} />}
        {g.panel === 'settings' && (
          <>
            <div className="sub">Handling</div>
            <Select
              opts={['Light assists', 'Manual']}
              value={g.assist ? 0 : 1}
              onChange={(i) => g.settings('assist', !i)}
            />
            <p>
              Assists help recover small errors at the cost of speed. Align with the slope to stomp a
              landing.
            </p>
            <div className="sub">Render quality</div>
            <Select
              opts={['Auto', 'Eco', 'High', 'Ultra']}
              value={['Auto', 'Eco', 'High', 'Ultra'].indexOf(g.quality)}
              onChange={(i) => g.settings('quality', ['Auto', 'Eco', 'High', 'Ultra'][i])}
            />
            <p>
              Auto adjusts the rendering resolution to keep turns responsive. Ultra uses extra pixels on
              high-density screens.
            </p>
            <div className="sub">Game sound</div>
            <Select
              opts={['On', 'Off']}
              value={g.audio ? 0 : 1}
              onChange={(i) => g.settings('audio', !i)}
            />
            <Climate g={g} />
          </>
        )}
        {g.panel === 'controls' && (
          <>
            <p>
              Use the board to steer and lean into each turn. Hold to compress, release at the lip and
              ease off rotation before you land.
            </p>
            <div className="controls">
              {[
                ['Move', 'Keys', 'Gamepad'],
                ['Edge / spin', 'A · D', 'Left stick ↔'],
                ['Lean / balance', '← · →', 'Right stick ↔'],
                ['Forward / back', '↑ · ↓', 'Right stick ↕'],
                ['Tuck', 'W', 'Left stick ↑'],
                ['Brake', 'S', 'LT'],
                ['Pop · release', 'Space', 'A'],
                ['Indy grab', 'Shift', 'RB'],
                ['Nose / tail grab', '↑ / ↓ + Shift', 'RS ↑ / ↓ + RB'],
                ['Lift / winch', 'E', 'X'],
                ['Camera', 'C', 'Y'],
                ['Restart', 'R', 'B'],
                ['Film run', 'F', 'View'],
                ['Pause', 'Esc', 'Menu'],
              ].map((row) => (
                <div key={row[0]}>
                  {row.map((cell) => (
                    <span key={cell}>{cell}</span>
                  ))}
                </div>
              ))}
            </div>
            <p>
              Approach a rail along its length. Stay centered with your body. Catch the lift at a red
              station and press E again to jump off. Use the winch on the village approach.
            </p>
          </>
        )}
        {g.panel === 'films' && (
          <>
            {g.live?.frames.length > 1 && (
              <button className="line" onClick={() => g.openFilm()}>
                <Video />
                Latest run
                <ArrowRight />
              </button>
            )}
            <div className="sub">Saved on this device</div>
            {!g.files.length && (
              <p>
                No saved films. Press F during a run to open the editor, then save your first project.
              </p>
            )}
            {g.files.map((f) => (
              <div className="row" key={f.id}>
                <button className="line grow" onClick={() => g.file('load', f.id)}>
                  <Film />
                  {f.name}
                  <small>
                    {timecode(f.end - f.start)} · {new Date(f.created).toLocaleDateString()}
                  </small>
                </button>
                <IconButton
                  title="Delete replay"
                  icon={Trash2}
                  onClick={() => {
                    if (confirm('Delete this saved replay?')) g.file('delete', f.id)
                  }}
                />
              </div>
            ))}
          </>
        )}
        <button className="back" onClick={close}>
          <ArrowLeft size={16} />
          Back
        </button>
      </section>
    </div>
  )
}
function PauseMenu({ g }) {
  return (
    <div className="shade pause">
      <section>
        <div className="kicker">
          <b /> {drops[g.drop].name}
        </div>
        <h2>Paused</h2>
        <button className="primary" onClick={g.pause}>
          <Play />
          Resume
        </button>
        {[
          [RotateCcw, 'Restart run', () => g.start()],
          [MountainSnow, 'Drop points', () => g.panelOpen('drop')],
          [Film, 'Edit run', () => g.openFilm()],
          [Gamepad2, 'Controls', () => g.panelOpen('controls')],
          [Settings2, 'Settings', () => g.panelOpen('settings')],
          [ArrowLeft, 'Main menu', g.home],
        ].map(([Icon, text, fn]) => (
          <button key={text} className="line" onClick={fn}>
            <Icon />
            {text}
          </button>
        ))}
        <p>Your rider is paused. Conditions on the mountain keep changing.</p>
      </section>
    </div>
  )
}
function Hud({ g }) {
  const { p, events, time, snow, people } = g.frame
  const lift = lifts.find((l) => Math.abs(l.bottom - p.s) < 45 && Math.abs(l.x - p.x) < 75)
  const slide = events
    .map((e) => slideAt(e, time))
    .find((e) => e.active && Math.abs(e.s - p.s) < 180 && Math.abs(e.x - p.x) < e.r + 60)
  const gap = p.s - slide?.s
  return (
    <main className="hud">
      <header>
        <div className="badge">
          <img src={import.meta.env.BASE_URL + 'mark.svg'} />
          <div>
            {Math.abs(p.x + 156) < 62 && p.s < 910 ? 'The Spine' : trail(p.s)}
            <small>
              {altitude(p.x, p.s)} m <span> / </span> {surfaces[p.kind]}
            </small>
          </div>
        </div>
        <div className="row glass">
          <div className="row">
            <Sky n={snow.sky} />
          </div>
          <div className="divider" />
          <div className="row">
            {g.room !== 'public' ? <LockKeyhole size={17} /> : <UsersRound size={17} />}
            {g.connected ? people.length + 1 : 'Local'}
          </div>
          <Sound g={g} />
          <IconButton title="Pause" icon={Pause} onClick={g.pause} />
        </div>
      </header>
      {slide && (
        <div className="warning">
          <TriangleAlert />
          Avalanche · {Math.round(Math.abs(gap))} m {gap > 0 ? 'behind' : 'ahead'} · Cut across!
        </div>
      )}
      {(p.notice > 0 || p.grab) && (
        <div className="result" style={{ opacity: p.grab ? 1 : clamp(p.notice * 3) }}>
          {p.grab ? p.trick : p.result}
        </div>
      )}
      {p.rail >= 0 && (
        <div className="balance">
          <i style={{ left: (p.balance + 1) * 50 + '%' }} />
          {Math.floor(p.grind)} m
        </div>
      )}
      {p.charge > 0 && (
        <div className="power">
          <i style={{ width: p.charge * 100 + '%' }} />
        </div>
      )}
      <div className="hudbottom">
        <div className="speed">
          <div>
            {Math.round(p.speed * 3.6)} <small>km/h</small>
          </div>
          <div className="progress">
            <i style={{ width: clamp(p.s / END) * 100 + '%' }} />
          </div>
          <span>
            <Timer size={14} />
            {timecode(p.age)} <span> / </span> {Math.round(END - p.s)} m left
          </span>
        </div>
        <div className="hudactions">
          <button onClick={g.cam}>
            <kbd>C</kbd>
            {cameras[g.view.mode]}
          </button>
          <button onClick={() => g.openFilm()}>
            <kbd>F</kbd> Replay
          </button>
          <button onClick={() => g.start()}>
            <kbd>R</kbd> Restart
          </button>
          <IconButton
            title="Controls"
            icon={CircleHelp}
            onClick={() => {
              g.pause()
              g.panelOpen('controls')
            }}
          />
        </div>
      </div>
      {p.done ? (
        <div className="finish">
          <h2>Base station</h2>
          <div className="row">
            <button className="primary" onClick={() => g.openFilm()}>
              Edit run
            </button>
            <button className="line" onClick={() => g.start()}>
              Ride again
            </button>
          </div>
          <button className="back" onClick={g.home}>
            Main menu
          </button>
        </div>
      ) : null}
      <div className="callout">
        {p.ride || lift || (p.s > 3980 && p.s < 4450) ? (
          <>
            <kbd>E</kbd>
            {p.ride ? 'Exit lift' : lift ? 'Ride chairlift' : 'Winch boost'}
          </>
        ) : p.drop === 4 && p.age < 7 ? (
          <>
            <kbd>Space</kbd> Pop <kbd>Shift</kbd> Indy <kbd>↑ / ↓ + Shift</kbd> Nose / tail
          </>
        ) : p.age < 7 ? (
          <>
            <kbd>A D</kbd> Edge <kbd>← →</kbd> Lean <kbd>Space</kbd> Pop
          </>
        ) : null}
      </div>
    </main>
  )
}
function Editor({ g }) {
  const t = g.tape,
    d = t.frames.at(-1).at,
    at = g.at,
    v = g.view
  const set = g.editTape
  const add = (k, value) => g.editView({ [k]: value })
  const near = t.keys.find((k) => Math.abs(k.at - at) < 0.045)
  return (
    <main className="editor">
      <header>
        <div className="row">
          <IconButton title="Exit editor" icon={ArrowLeft} onClick={g.closeFilm} />
          <Film size={18} /> {t.name}
        </div>
        <div className="row">
          <button className="line" onClick={() => g.file('save')}>
            <Save />
            Save replay
          </button>
          <button className="primary" onClick={g.exportClip}>
            <Download />
            Export video
          </button>
        </div>
      </header>
      <aside>
        <div className="sub">
          <Aperture />
          Camera
        </div>
        <Select opts={cameras} value={v.mode} onChange={(i) => add('mode', i)} />
        {[
          ['fish', 'Fisheye', 0, 1, 0.05],
          ['fov', 'Field of view', 38, 112, 1],
          ...(v.mode === 4
            ? [
                ['yaw', 'Orbit', -3.14, 3.14, 0.02],
                ['distance', 'Distance', 1.5, 21, 0.1],
                ['rise', 'Height', -1, 12, 0.1],
              ]
            : []),
        ].map(([k, label, min, max, step]) => (
          <label key={k}>
            {label}
            <input
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={step}
              value={v[k] || (k === 'fov' ? 61 : 0)}
              onChange={(e) => add(k, +e.target.value)}
            />
          </label>
        ))}
        <div className="row">
          <button className="line grow" onClick={() => g.keyframe()}>
            <Diamond />
            {near ? 'Update' : 'Set'} keyframe
          </button>
          {near && <IconButton title="Delete keyframe" icon={Trash2} onClick={() => g.keyframe(true)} />}
        </div>
      </aside>
      <div className="transport">
        <div className="row tools">
          <IconButton title="Go to start" icon={SkipBack} onClick={() => g.seek(t.start)} />
          <IconButton
            title={g.playing ? 'Pause playback' : 'Play'}
            icon={g.playing ? Pause : Play}
            onClick={g.play}
          />
          <strong>
            {timecode(at)} <span>/ {timecode(d)}</span>
          </strong>
          <div className="divider" />
          <button disabled={at >= t.end - 0.1} onClick={() => set('start', at)}>
            <Scissors />
            In {timecode(t.start)}
          </button>
          <button disabled={at <= t.start + 0.1} onClick={() => set('end', at)}>
            Out {timecode(t.end)}
          </button>
          <div className="grow" />
          <Select
            opts={['¼×', '½×', '1×']}
            value={[0.25, 0.5, 1].indexOf(t.rate)}
            onChange={(i) => set('rate', [0.25, 0.5, 1][i])}
          />
        </div>
        <div className="timeline">
          <i style={{ left: (t.start / d) * 100 + '%', width: ((t.end - t.start) / d) * 100 + '%' }} />
          <input
            aria-label="Scrub run"
            type="range"
            min="0"
            max={d}
            step=".001"
            value={at}
            onChange={(e) => g.seek(+e.target.value)}
          />
          {t.keys.map((k) => (
            <button
              key={k.at}
              aria-label={'Keyframe ' + timecode(k.at)}
              style={{ left: (k.at / d) * 100 + '%' }}
              onClick={() => g.seek(k.at)}
            >
              <Diamond size={14} fill="currentColor" />
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
export default function App() {
  const canvas = useRef(null)
  const [, update] = useReducer((n) => n + 1, 0)
  const [g, start] = useState(null)
  useEffect(() => {
    const game = createGame(canvas.current, update)
    start(game)
    return () => game.destroy()
  }, [])
  return (
    <>
      <canvas ref={canvas} aria-label="Kestrel Range snowboard simulation" />
      {g && (
        <>
          {g.screen === 'home' && <Home g={g} />}
          {g.screen === 'ride' && g.frame && <Hud g={g} />}
          {g.screen === 'pause' && <PauseMenu g={g} />}
          {g.screen === 'edit' &&
            (g.exporting ? (
              <div className="export">
                <Circle size={12} fill="#ff6026" /> Recording {timecode(g.at)} · Esc to cancel
              </div>
            ) : (
              <Editor g={g} />
            ))}
          {g.panel && <Panel g={g} />}
          {g.toast && <div className="toast">{g.toast}</div>}
        </>
      )}
    </>
  )
}
