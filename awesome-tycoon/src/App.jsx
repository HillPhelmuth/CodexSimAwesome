import { useEffect, useState, useReducer, useRef } from 'react'
import {
  Banknote,
  TrendingUp,
  Users,
  Smile,
  Sun,
  Moon,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Settings,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Target,
  Bell,
  Layers,
  Plus,
  Minus,
  RotateCcw,
  RotateCw,
  Scan,
  Undo2,
  Redo2,
  Copy,
  ClipboardPaste,
  Eraser,
  X,
  Check,
  Flag,
  PartyPopper,
  TriangleAlert,
  CloudRain,
  MapPin,
  ArrowUpRight,
} from 'lucide-react'
import { clock, money, tiers, night, milestones, events, nowDay, seasons } from './game/catalog'
import { runtime } from './game/runtime'
import { getSnapshot } from './game/sim'
import { Art } from './Art'
import Panels from './Panels'
import './App.css'

function Button({ title, children, action, active = false, extra = '' }) {
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      onClick={action}
      className={'icon ' + extra + (active ? ' active' : '')}
    >
      {children}
    </button>
  )
}
function Header({ u, s }) {
  const g = u.g
  const weather = g.event?.type === 2 ? <CloudRain /> : night(g) ? <Moon /> : <Sun />
  return (
    <header>
      <button className="brand" aria-label="Park overview" onClick={() => u.open('Goals')}>
        <Art type="logo" />
        <span>
          NEON<b>MIDWAY</b>
        </span>
      </button>
      <div className="stats">
        {[
          [Banknote, 'Cash', g.options.free ? '∞' : money(g.cash), 'green', 'Finances'],
          [
            TrendingUp,
            'Profit today',
            (s.net > 0 ? '+' : '') + money(s.net),
            s.net < 0 ? 'pink' : 'green',
            'Finances',
          ],
          [Users, 'Guests', g.guests.length, 'cyan', 'Guests'],
          [Smile, 'Happiness', Math.round(g.satisfaction) + '%', 'gold', 'Guests'],
        ].map(([Icon, k, v, color, p]) => (
          <button onClick={() => u.open(p)} key={k} className={'stat ' + color}>
            <Icon />
            <span>
              <small>{k}</small>
              <strong>{v}</strong>
            </span>
          </button>
        ))}
      </div>
      <button className="stat clock" title="Market and calendar" onClick={() => u.open('Market')}>
        {weather}
        <span>
          <small>
            Day {s.day} · {seasons[g.season]}
          </small>
          <strong>{clock(g)}</strong>
        </span>
      </button>
      <div className="speeds">
        {[0, 1, 2, 4].map((n) => (
          <Button
            key={n}
            title={n ? n + '× speed' : 'Pause'}
            active={n === g.speed}
            action={() => u.action('speed', { value: n === 0 && !g.speed ? 1 : n })}
          >
            {n === 0 ? g.speed ? <Pause fill="currentColor" /> : <Play fill="currentColor" /> : n + '×'}
          </Button>
        ))}
      </div>
      <Button
        title={u.prefs.sound ? 'Mute' : 'Enable audio'}
        action={() => u.pref('sound', !u.prefs.sound)}
      >
        {u.prefs.sound ? <Volume2 /> : <VolumeX />}
      </Button>
      <Button title="Game menu" action={() => u.open('Menu')}>
        <Settings />
      </Button>
    </header>
  )
}
function Mission({ u, s }) {
  const g = u.g,
    next = milestones[s.tier + 1],
    ok = s.goals.every(([, a, b]) => a >= b)
  const progress = next ? g.visits : s.goals.filter(([, a, b]) => a >= b).length
  const goal = next || 5
  return (
    <div className="missions">
      <div className="panel mission">
        <div className="row">
          <button className="objective" onClick={() => u.open('Goals')}>
            <Target size={18} />{' '}
            {g.mode === 'Sandbox' ? 'Sandbox' : g.won ? 'Endless play' : 'Park goals'}
          </button>
          <Button
            title={u.minimized ? 'Show goals' : 'Minimize goals'}
            action={() => {
              u.set({ minimized: !u.minimized })
            }}
          >
            {u.minimized ? <ChevronDown /> : <ChevronUp />}
          </Button>
        </div>
        {!u.minimized && (
          <button onClick={() => u.open('Goals')} className="task">
            <span className="row">
              <b>
                {g.won
                  ? 'Destination Park'
                  : ok
                    ? 'Grand opening ready!'
                    : next
                      ? 'Welcome ' + next + ' guests'
                      : 'Grand opening'}
              </b>
              <ChevronRight size={18} />
            </span>
            <span className="row">
              <span className="track">
                <i style={{ width: Math.min(100, (100 * progress) / goal) + '%' }} />
              </span>
              <strong>
                {progress} <em>/ {goal}</em>
              </strong>
            </span>
          </button>
        )}
      </div>
      {u.prefs.guide && !u.minimized && g.time < 80 && s.goals[0][1] <= 2 && (
        <div className="tip panel">
          <button onClick={() => u.open('Rides')}>
            <Flag size={15} /> Build your next ride
          </button>
          <Button title="Dismiss tip" action={() => u.pref('guide', false)}>
            <X />
          </Button>
        </div>
      )}
      {g.event && (
        <button className="tip panel" onClick={() => u.open('Market')}>
          <TriangleAlert size={17} />
          {events[g.event.type][0]} · {Math.ceil(g.event.end - g.time)}s<ChevronRight size={14} />
        </button>
      )}
      {g.cash < 0 && !g.options.free && (
        <button className="tip panel danger" onClick={() => u.open('Finances')}>
          Get emergency funds · {120 - g.shortfall}s
        </button>
      )}
      {s.alerts.length > 0 && (
        <button className="tip panel" onClick={() => u.open('Alerts')}>
          <TriangleAlert size={16} />
          {s.alerts.length} park alert{s.alerts.length === 1 ? '' : 's'}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  )
}
const tools = ['Rides', 'Shops', 'Paths', 'Scenery', 'Staff', 'Finances', 'Research', 'Expand']
function Controls({ u, s }) {
  const view = (...args) => u.view.control(...args)
  return (
    <>
      <div className="shortcuts panel">
        <Button title="Alerts" action={() => u.open('Alerts')} active={u.panel === 'Alerts'}>
          <Bell />
          {s.alerts.length > 0 && <i className="dot" />}
        </Button>
        <Button
          title="Heatmaps"
          active={!!u.layer || u.panel === 'Heatmaps'}
          action={() => u.open('Heatmaps')}
        >
          <Layers />
        </Button>
        <Button title="Market" action={() => u.open('Market')} active={u.panel === 'Market'}>
          <TrendingUp />
        </Button>
      </div>
      <div className="camera panel">
        <Button title="Zoom in" action={() => view('zoom', 1.25)}>
          <Plus />
        </Button>
        <Button title="Zoom out" action={() => view('zoom', 0.8)}>
          <Minus />
        </Button>
        <Button title="Rotate left" action={() => view('rotate', -1)}>
          <RotateCcw />
        </Button>
        <Button title="Rotate right" action={() => view('rotate', 1)}>
          <RotateCw />
        </Button>
        <Button title="Reset camera" action={() => view('home')}>
          <Scan />
        </Button>
      </div>
      <div className="dockWrap">
        {u.tool && (
          <div className="toolInfo panel">
            <b>{u.title()}</b>
            {!['erase', 'copy', 'land', 'inlet', 'outlet', 'path', 'queue', 'plaza'].includes(
              u.tool,
            ) && (
              <button
                onClick={() => {
                  u.set({ rot: (u.rot + 1) % 4 })
                }}
              >
                <RotateCw size={15} /> R · {u.rot * 90}°
              </button>
            )}
            <Button title="Cancel tool" action={u.cancel}>
              <X />
            </Button>
          </div>
        )}
        <nav className="panel">
          {tools.map((k) => (
            <button
              key={k}
              className={'dock ' + (u.panel === k ? 'active' : '')}
              onClick={() => u.open(k)}
            >
              <Art type={k} />
              <span>{k}</span>
            </button>
          ))}
        </nav>
      </div>
      <div className="editing panel">
        <Button title="Undo (Ctrl+Z)" action={() => u.action('undo')}>
          <Undo2 />
        </Button>
        <Button title="Redo (Ctrl+Y)" action={() => u.action('redo')}>
          <Redo2 />
        </Button>
        <Button
          title="Copy blueprint (Ctrl+C)"
          active={u.tool === 'copy'}
          action={() => u.build('copy')}
        >
          <Copy />
        </Button>
        <Button
          title="Paste blueprint (Ctrl+V)"
          active={u.tool === 'paste'}
          action={() => u.build('paste')}
        >
          <ClipboardPaste />
        </Button>
        <Button
          title="Demolish"
          active={u.tool === 'erase'}
          extra="pink"
          action={() => u.build('erase')}
        >
          <Eraser />
        </Button>
      </div>
    </>
  )
}
function State({ u, s }) {
  const g = u.g
  return (
    <>
      {!g.speed && !g.bankrupt && (
        <button className="paused panel" onClick={() => u.action('speed', { value: 1 })}>
          <Pause size={14} fill="currentColor" /> Paused <Play size={14} />
        </button>
      )}
      {u.layer && (
        <button
          className="legend panel"
          onClick={() => {
            u.set({ layer: null })
          }}
        >
          <Layers size={16} />
          {u.layer}
          <small>Low</small>
          <i className={['Traffic', 'Waiting'].includes(u.layer) ? 'inverse' : ''} />
          <small>High</small>
          <X size={15} />
        </button>
      )}
      {u.message && (
        <div className={'notice panel ' + (u.message.error ? 'pink' : '')} role="status">
          {u.message.error ? <TriangleAlert /> : <Check />}
          {u.message.text}
        </div>
      )}
      {g.time < g.celebrationUntil && g.won && (
        <div className="victory panel">
          <PartyPopper /> Grand opening · Day {nowDay(g)} · {g.visits} visits · {money(g.cash)} cash
        </div>
      )}
      {g.bankrupt && u.panel !== 'Menu' && (
        <div className="scrim">
          <section className="panel closed">
            <h2>Park closed</h2>
            <p>
              Your park ran out of cash. {s.day} days · {g.visits} visits
            </p>
            {!g.debt && (
              <button className="primary" onClick={() => u.action('loan')}>
                Take a $5,000 loan
              </button>
            )}
            <button onClick={() => u.open('Menu')}>
              Load or restart <ArrowUpRight size={16} />
            </button>
          </section>
        </div>
      )}
    </>
  )
}
export default function App() {
  const [u] = useState(runtime)
  const [, refresh] = useReducer((n) => n + 1, 0)
  const mount = useRef(null)
  useEffect(() => u.mount(mount.current, refresh), [u])
  const s = getSnapshot(u.g)
  return (
    <main>
      <div className="stage" ref={mount} />
      <div className="vignette" />
      <Header u={u} s={s} />
      {!['Rides', 'Shops', 'Scenery', 'Paths', 'Expand'].includes(u.panel) && <Mission u={u} s={s} />}
      <Controls u={u} s={s} />
      <State u={u} s={s} />
      {u.panel && <Panels u={u} s={s} key={u.panel} />}
      {u.error && (
        <div className="notice panel">
          <MapPin />
          Enable WebGL 2 in your browser to play. {u.error}
        </div>
      )}
      <span className="sr">{tiers[s.tier]}</span>
    </main>
  )
}
