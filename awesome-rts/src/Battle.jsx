import { useEffect, useRef, useReducer, useState } from 'react'
import {
  Flag,
  Hammer,
  Clock3,
  Pickaxe,
  Plus,
  Compass,
  LocateFixed,
  Pause,
  Anvil,
  Snowflake,
  Building2,
  Sun,
  CloudSnow,
  Wind,
  Zap,
  Save,
  Coins,
  Gem,
  Users,
  Waypoints,
  ChevronRight,
  Castle,
  BookOpen,
  Settings,
  ArrowRight,
  Tags,
} from 'lucide-react'
import { CommandDeck } from './CommandDeck'
import { Box, Portrait, Settings as Preferences, Guide } from './Shared'
import { factions, types, buildings, clock, CAP } from './game/catalog'
import { playerUnits, level, layoutOf } from './game/sim'
import * as view from './game/view'
import './battle.css'
const lessons = [
  'Drag a box around your troops, or click one to select it.',
  'Right-click the snow to move. Hold WASD to pan, scroll to zoom.',
  'Press B and place a boiler on open ground near home. An engineer will build it.',
  'Select the barracks with the blue banner beside your keep and train a troop.',
  'Right-click a gold relay on the minimap. Hold it for six seconds. Send more troops if needed.',
  'Capture more relays or win combat to reach level 2. Click your commander portrait and choose a doctrine.',
  'Training complete. Destroy the rival keep in the east, or exit through the pause menu.',
]
function Doctrine({ g, close }) {
  const p = g.s.players[g.i],
    f = factions[p.f]
  return (
    <Box title={f.hero} kicker={'Level ' + level(p) + ' • ' + p.xp + ' XP'} close={close}>
      <div className="bio">
        <Portrait f={p.f} />
        <div>
          <h3>{f.skills[p.branch]}</h3>
          <p>{f.powers[p.branch]}</p>
        </div>
      </div>
      <p>
        {level(p) < 2
          ? 'Earn 100 XP to specialize. Capture relays and win battles.'
          : p.reset
            ? 'Retraining used.'
            : p.branch
              ? 'One doctrine change remaining.'
              : 'Choose a doctrine to replace your initial power.'}{' '}
        Each level increases damage and reduces cooldown.
      </p>
      {[1, 2].map((n) => (
        <button
          key={n}
          className={'doctrine full ' + (p.branch === n ? 'on' : '')}
          disabled={level(p) < 2 || p.reset || n === p.branch}
          onClick={() => {
            g.issue({ kind: 'doctrine', type: n })
            close()
          }}
        >
          <b>{f.skills[n]}</b>
          <p>{f.powers[n]}</p>
        </button>
      ))}
    </Box>
  )
}
export default function Battle({ game: g, leave, net, config, setConfig }) {
  const canvas = useRef(null),
    overlay = useRef(null),
    mini = useRef(null),
    [, refresh] = useReducer((n) => n + 1, 0)
  const [fort, setFort] = useState('Winterhold')
  useEffect(() => g.mount(canvas.current, overlay.current, mini.current, refresh, view), [g])
  const { s, i, menu, tool } = g,
    p = s.players[i],
    f = factions[p.f],
    units = playerUnits(s, i),
    hero = units.find((e) => e.type === 8)
  const edit = s.mode === 'editor',
    raid = s.mode === 'raid',
    coop = s.mode === 'survival',
    tutorial = s.mode === 'tutorial'
  const resource = [Anvil, Coins, Gem][p.f],
    Weather = s.weather.cold ? Wind : s.weather.ice ? Snowflake : s.weather.snow ? CloudSnow : Sun
  const Resource = resource
  const idle = units.filter((u) => !u.type && !u.orders.length && (!u.auto || (!u.job && !u.cargo)))
  const resume = () => g.pause(''),
    exit = async () => {
      if (coop && !s.online && !s.result) await g.save()
      leave()
    }
  const win = s.result?.winner === p.team,
    warning = s.events.filter((e) => e.p === -1 || e.p === i).at(-1)
  const prompt = g.message
    ? g.message
    : tool
      ? tool.type
        ? 'Place ' +
          f.buildings.split('|')[types.indexOf(tool.type)] +
          ' • ' +
          buildings[tool.type].desc +
          ' • Right-click cancels'
        : {
            march: 'Attack-move • Choose destination',
            move: 'Choose destination',
            burn: 'Select a tree',
            break: 'Select a bridge',
          }[tool.kind]
      : warning && s.t - warning.t < 5
        ? warning.text
        : g.supply
          ? 'Supply view • Dashed lines show links • L to hide'
          : ''
  const base = s.entities.find((e) => e.p === i && e.type === 'hq')
  return (
    <div
      className={
        'battle ' + (g.panel === 'build' || (edit && g.selected()[0]?.p !== i) ? 'planning' : '')
      }
    >
      <canvas ref={canvas} className="landscape" />
      <canvas ref={overlay} className="overlay" aria-label="Battlefield" />
      <div className="hud topBar">
        <div className="panel stats">
          <button title="Center home" className="homeBtn" onClick={() => g.focus(base || hero)}>
            <Castle />
            <b>{f.name}</b>
          </button>
          <span title={f.resource}>
            <Resource />
            {Math.floor(p.stock)}
            <em>{f.resource}</em>
          </span>
          {!edit && (
            <>
              <span title="Population">
                <Users />
                {units.length}
                <em>/ {CAP}</em>
              </span>
              <span title="Technology tier">
                <Building2 />
                {['', 'I', 'II', 'III'][p.tier]}
              </span>
            </>
          )}
          {coop && (
            <button title="Send 100 resources" onClick={() => g.issue({ kind: 'gift' })}>
              <Plus />
              Ally
            </button>
          )}
        </div>
        <div className="panel time">
          <Clock3 />
          {clock(raid ? 240 - s.t : s.t)}
          {s.online && <em>#{g.code}</em>}
        </div>
        <div className="panel topActions">
          {!edit && (
            <div className="weather" title={s.weather.info}>
              <Weather />
              <div>
                {s.weather.name}
                <em>
                  {s.weather.next} in {clock(s.weather.left)}
                </em>
              </div>
            </div>
          )}
          {!s.online && !edit && (
            <button aria-label="Simulation speed" onClick={() => g.toggleRate()}>
              {g.rate}×
            </button>
          )}
          {!edit && !raid && (
            <button
              aria-label="Supply routes"
              title="Supply routes • L"
              className={g.supply ? 'on' : ''}
              onClick={() => g.toggleSupply()}
            >
              <Waypoints />
            </button>
          )}
          <button
            aria-label="Tactical labels"
            title="Tactical labels • V"
            className={g.labels ? 'on' : ''}
            onClick={() => g.toggleLabels()}
          >
            <Tags />
          </button>
          <button aria-label="Field manual" onClick={() => g.pause('help')}>
            <BookOpen />
          </button>
          <button aria-label="Game menu" onClick={() => g.pause('pause')}>
            <Pause />
          </button>
        </div>
      </div>
      <div className="hud mission">
        <div className="panel">
          <small>
            {edit
              ? 'Fortress editor'
              : coop
                ? 'Wave ' + s.wave
                : raid
                  ? 'Breach the keep'
                  : tutorial
                    ? 'Training • ' + (g.lesson + 1) + ' / 7'
                    : s.t >= 900
                      ? 'Final storm'
                      : 'Hold or destroy'}
          </small>
          <div>
            {edit
              ? 'Build within 10 tiles of the keep.'
              : coop
                ? 'Next wave in ' + clock(s.nextWave - s.t)
                : raid
                  ? 'Enemy stronghold • east bank'
                  : tutorial
                    ? lessons[g.lesson]
                    : s.t < 900
                      ? 'Destroy the enemy keep. Control two relays at 15:00.'
                      : 'Hold two relays • ' + Math.floor(p.hold / 20) + ' / 90s'}
          </div>
          {!edit && !raid && (
            <div className="relays">
              {s.entities
                .filter((e) => e.kind === 'relay')
                .map((e, j) => (
                  <button
                    key={e.id}
                    style={{ color: e.p === i ? '#76e0ff' : e.p >= 0 ? '#ffab76' : '' }}
                    onClick={() => g.focus(e)}
                  >
                    <Flag />
                    {['North', 'Central', 'South'][j]}
                  </button>
                ))}
            </div>
          )}
          {edit && (
            <button className="gold full" onClick={() => g.pause('publish')}>
              Publish <ArrowRight />
            </button>
          )}
        </div>
        {!edit && idle.length > 0 && (
          <button
            className="panel idle"
            onClick={() => {
              g.select(idle.map((e) => e.id))
              g.focus(idle[0])
            }}
          >
            <Pickaxe /> {idle.length} idle
          </button>
        )}
      </div>
      {prompt && (
        <button className="hud panel notice" onClick={() => g.focus(warning)}>
          {prompt}
        </button>
      )}
      <div className="hud bottom">
        <div className="panel map">
          <canvas ref={mini} width="256" height="192" aria-label="Minimap" />
          <Compass size={17} />
        </div>
        <CommandDeck g={g} />
        <div className="rightStack">
          {!edit && (
            <div className="panel hero">
              <button className="face" title="Commander doctrines" onClick={() => g.pause('doctrine')}>
                <Portrait f={p.f} />
                <b>{level(p)}</b>
              </button>
              <div>
                <button
                  className="heroName"
                  onClick={() => {
                    if (hero) {
                      g.select([hero.id])
                      g.focus(hero)
                    } else g.focus(base)
                  }}
                >
                  <LocateFixed />
                  {hero ? f.hero : 'Revive at home'}
                </button>
                <button
                  className="ability"
                  title={f.powers[p.branch]}
                  onClick={() => g.issue({ kind: 'power' })}
                  disabled={p.cd > 0 || !hero}
                >
                  <Zap />
                  {p.cd > 0 ? Math.ceil(p.cd) + 's' : f.skills[p.branch]} <em>F</em>
                </button>
              </div>
            </div>
          )}
          {!raid && (
            <button className="gold build" onClick={() => g.buildMenu()}>
              <Hammer />
              {g.panel && !edit ? 'Commands' : 'Build'} <em>B</em>
            </button>
          )}
        </div>
      </div>
      {menu === 'pause' && (
        <Box
          title={s.online ? 'Game menu' : 'Paused'}
          kicker={s.online ? 'Live match • time continues' : 'Rimefront'}
          close={resume}
        >
          <button className="gold full" onClick={resume}>
            Resume <ChevronRight />
          </button>
          <button className="full" onClick={() => g.pause('help')}>
            <BookOpen />
            Field manual
          </button>
          <button className="full" onClick={() => g.pause('settings')}>
            <Settings />
            Settings
          </button>
          <button className="full" onClick={exit}>
            {coop ? (
              <>
                <Save />
                Save and leave
              </>
            ) : edit ? (
              'Discard and exit'
            ) : (
              'Withdraw to menu'
            )}
          </button>
        </Box>
      )}
      {menu === 'settings' && (
        <Preferences config={config} setConfig={setConfig} close={() => g.pause('pause')} />
      )}
      {menu === 'help' && <Guide close={resume} />}
      {menu === 'doctrine' && <Doctrine g={g} close={resume} />}
      {menu === 'publish' && (
        <Box title="Publish fortress" kicker="Defense snapshot" close={resume}>
          <p>
            Other players on this server can challenge a copy of your fortress. You keep the original
            intact.
          </p>
          <input
            aria-label="Fortress name"
            value={fort}
            onChange={(e) => setFort(e.target.value)}
            maxLength={32}
          />
          <button
            className="gold full"
            disabled={!net || !fort.trim() || p.stock === 1200}
            onClick={() => g.send({ kind: 'publish', layout: layoutOf(s, fort) })}
          >
            {!net
              ? 'Server unavailable'
              : p.stock === 1200
                ? 'Place a defense first'
                : 'Publish defense'}
          </button>
        </Box>
      )}
      {s.result && (
        <Box
          title={s.result.winner < 0 ? 'Draw' : win ? 'Victory' : 'Defeat'}
          kicker={s.result.reason}
          close={leave}
        >
          {Object.entries({
            Time: clock(s.t),
            'Enemies defeated': p.kills,
            Losses: p.losses,
            'Supplies earned': p.earned,
            'Commander level': level(p),
            ...(raid ? { 'Raid score': s.score } : coop ? { Waves: s.wave } : {}),
          }).map(([k, v]) => (
            <div key={k} className="setting">
              {k}
              <b>{v}</b>
            </div>
          ))}
          <button className="gold full" onClick={leave}>
            Main menu <ChevronRight />
          </button>
        </Box>
      )}
    </div>
  )
}
