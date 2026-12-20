import { useState, useEffect, useRef, useReducer } from 'react'
import {
  Swords,
  BookOpen,
  Gem,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Pause,
  X,
  Hammer,
  Snowflake,
  BowArrow,
  Target,
  Sparkles,
  Crosshair,
  Zap,
  Diamond,
  Castle,
  Lock,
  Check,
  Waves,
  Wind,
  RotateCcw,
  Crown,
  ArrowUp,
  Flame,
  Bomb,
  Fence,
  Droplets,
  Triangle,
  CircleDot,
  Move,
  CircleHelp,
  ChevronsUp,
  Shield,
} from 'lucide-react'
import { Runtime, Sound, readProfile, equipAtMenu } from './game/runtime.js'
import { range, upgradeCost, maxLevel } from './game/build.js'
import { difficulties, heroes, maps, towers, loot, recipes, waveTips } from './game/content.js'
import Bestiary from './Bestiary.jsx'
import './App.css'

const icons = [
  Fence,
  Waves,
  Bomb,
  ChevronsUp,
  Triangle,
  Snowflake,
  Flame,
  Zap,
  BowArrow,
  Droplets,
  Target,
  CircleDot,
]
const audio = new Sound()
function IconButton({ icon: Icon, label, onClick }) {
  return (
    <button className="iconButton" aria-label={label} title={label} onClick={onClick}>
      <Icon size={19} />
    </button>
  )
}
function SoundButton() {
  const [sound, setSound] = useState(audio.enabled)
  return (
    <IconButton
      icon={sound ? Volume2 : VolumeX}
      label={sound ? 'Mute sound' : 'Enable sound'}
      onClick={() => {
        audio.enabled = !sound
        setSound(!sound)
        audio.play('ui')
      }}
    />
  )
}
function Portrait({ hero }) {
  return <span className="portrait" style={{ backgroundPosition: hero * 50 + '% center' }} />
}
function Gold({ children, action, icon: Icon = Swords }) {
  return (
    <button className="gold" onClick={action}>
      <Icon />
      {children}
      <ChevronRight className="arrow" />
    </button>
  )
}
function Sigil() {
  return (
    <div className="sigil">
      <i />
      <svg viewBox="0 0 100 72" aria-hidden="true">
        <path
          fill="#f7ca73"
          d="M50 0L59 13L56 33L50 45L44 33L41 13Z M5 24L27 32L29 17L39 30L40 44L18 36L33 51L47 56L50 65L53 56L67 51L82 36L60 44L61 30L71 17L73 32L95 24L76 47L62 55L50 72L38 55L24 47Z"
        />
        <path fill="#79fbef" d="M50 6L56 15L50 37L44 15Z" />
        <path fill="#fff0bc" d="M5 24L40 44L18 36ZM95 24L60 44L82 36ZM50 6L50 20L44 15Z" />
      </svg>
      <i />
    </div>
  )
}
function Modal({ title, close, children, wide = false }) {
  return (
    <div className="veil">
      <section role="dialog" aria-label={title} className={'panel ' + (wide ? 'wide' : '')}>
        {close && (
          <div className="exit">
            <IconButton label="Close" icon={X} onClick={close} />
          </div>
        )}
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  )
}
const controls = [
  ['W A S D', 'Move or pan the tactical view'],
  ['Mouse', 'Look and aim · click to capture'],
  ['Shift / Space', 'Sprint / jump'],
  ['Left / right click', 'Attack / special ability'],
  ['E / V', 'Hero movement / melee strike'],
  ['C / T', 'Swap hero / open armory during setup'],
  ['Tab', 'Tactical view · wheel to zoom, right drag to orbit'],
  ['L', 'Cycle all floors, lower lane and ceiling in tactical view'],
  ['1 – 4', 'Select defense · click to place'],
  ['Q', 'Cancel placement'],
  ['F', 'Fuse compatible neighbors'],
  ['M / X / Z', 'Move / sell / undo in setup'],
  ['B / G', 'Scout / start the next wave'],
  ['U', 'Level up the targeted tower with runes'],
  ['R', 'Repair a targeted tower with shards'],
  ['H', 'Trigger the map hazard once per wave when available'],
  ['I / P', 'Field guide / pause'],
]
function Guide({ close }) {
  const [tab, setTab] = useState(0)
  return (
    <Modal title="Field guide" wide close={close}>
      <nav>
        {['Controls', 'Heroes', 'Fusions', 'Enemies'].map((x, i) => (
          <button key={x} className={tab === i ? 'active' : ''} onClick={() => setTab(i)}>
            {x}
          </button>
        ))}
      </nav>
      {tab === 0 && (
        <>
          <p>
            Collect shards to build and repair. Violet runes upgrade one defense at a time, up to
            level {maxLevel}. Each level adds 8% damage and 5% range. Upgraded barricades retaliate
            and oil traps deal contact damage. Fusion keeps the higher level and refunds the other
            tower’s runes. Uncollected runes bank when you clear the wave.
          </p>
          <div className="keylist">
            {controls.map(([k, x]) => (
              <div key={k}>
                <strong>{k}</strong>
                {x}
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 1 &&
        heroes.map((h, i) => (
          <article className="row" key={i}>
            <Portrait hero={i} />
            <div>
              <h3>{h.name}</h3>
              <p>
                {h.travel} · {h.skill} · {h.hint}
              </p>
              <small>
                {towers
                  .slice(4 * i, 4 * i + 4)
                  .map((t) => t.name)
                  .join(' · ')}
              </small>
            </div>
          </article>
        ))}
      {tab === 2 && (
        <>
          <p>
            Switch heroes during setup. Place matching towers side by side on a stable surface. Aim
            at either tower and press F to confirm the golden preview.
          </p>
          <div className="gearGrid">
            {recipes.map(([a, b], i) => (
              <article key={i}>
                <small>
                  {towers[a].name} + {towers[b].name}
                </small>
                <h3>{towers[12 + i].name}</h3>
                <p>{towers[12 + i].desc}</p>
              </article>
            ))}
          </div>
        </>
      )}
      {tab === 3 && <Bestiary />}
    </Modal>
  )
}
function Gear({ profile, close, onChoose, initial = 0 }) {
  const [hero, setHero] = useState(initial)
  return (
    <Modal title="Armory" wide close={close}>
      <nav>
        {heroes.map((h, i) => (
          <button key={i} className={hero === i ? 'active' : ''} onClick={() => setHero(i)}>
            {h.name}
          </button>
        ))}
      </nav>
      <article className="row">
        <Portrait hero={hero} />
        <div>
          <h3>{heroes[hero].weapon}</h3>
          <p>
            {profile.items.length} / {loot.length} items collected · Rewards drop after waves 1, 3,
            5 and 6.
          </p>
        </div>
      </article>
      <div className="gearGrid">
        {[0, 1].map((slot) => (
          <div key={slot}>
            <small>
              {slot ? 'Relic' : 'Weapon'} · {loot[profile.gear[hero][slot]]?.name || 'Standard'}
            </small>
            {loot
              .filter((l) => l.owner === hero && l.slot === slot)
              .map((l) => {
                const active = profile.gear[hero][slot] === l.id,
                  locked = !profile.items.includes(l.id)
                return (
                  <button
                    className={'loot ' + (active ? 'equipped' : '')}
                    disabled={locked}
                    key={l.id}
                    onClick={() => onChoose(l)}
                  >
                    {locked ? <Lock /> : active ? <Check /> : <Diamond />}
                    <div>
                      <h3>{l.name}</h3>
                      <p>{l.desc}</p>
                      <small>
                        {locked
                          ? maps[Math.floor(l.id / 4)].name + ' · Wave ' + [1, 3, 5, 6][l.id % 4]
                          : active
                            ? 'Equipped · Remove'
                            : 'Equip'}
                      </small>
                    </div>
                  </button>
                )
              })}
          </div>
        ))}
      </div>
    </Modal>
  )
}
function Campaign({ profile, back, start, difficulty, choose }) {
  const mode = difficulties[difficulty]
  return (
    <main className="campaign">
      <button className="back" onClick={back}>
        <ChevronLeft />
        Main menu
      </button>
      <div className="campaignTitle">
        <small>Campaign</small>
        <h2>Choose your fortress</h2>
      </div>
      <div className="difficulty" role="group" aria-label="Difficulty">
        {Object.entries(difficulties).map(([id, d]) => (
          <button
            key={id}
            aria-pressed={difficulty === id}
            onClick={() => {
              choose(id)
              audio.play('ui')
            }}
          >
            {d.name}
          </button>
        ))}
      </div>
      <div className="balance" aria-live="polite">
        <span>
          <Swords />
          {Math.round(mode.count * 100)}% gate troops
        </span>
        <span>
          <Shield />
          {Math.round(mode.hp * 100)}% health
        </span>
        <span>
          <Hammer />
          {Math.round(mode.attack * 100)}% damage
        </span>
        <span>
          <Diamond />
          {Math.round(mode.shards * 100)}% shards
        </span>
        <span>
          <Sparkles />1 rune every {mode.interval} kills
        </span>
      </div>
      <div className="levels">
        {maps.map((m, i) => {
          const locked = i > profile.unlocked
          return (
            <button className="level" disabled={locked} onClick={() => start(i)} key={m.name}>
              <div
                className={'levelArt' + (i >= 3 ? ' frontier' : '')}
                style={{ backgroundPosition: (i >= 3 ? (i - 3) * 100 : i * 50) + '% center' }}
              />
              <div className="region">
                0{i + 1} &nbsp; / &nbsp; {m.region} {profile.cleared.includes(i) && <Check />}
              </div>
              <div className="levelText">
                <h3>{m.name}</h3>
                <p>6 waves &nbsp; · &nbsp; {m.boss}</p>
                {locked ? (
                  <small>
                    <Lock size={14} /> Clear {maps[i - 1].name}
                  </small>
                ) : (
                  <small>
                    <Swords size={16} />
                    Enter fortress <ChevronRight size={16} />
                  </small>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </main>
  )
}
function Title({ start, profile }) {
  const [screen, go] = useState('')
  const [difficulty, choose] = useState(profile.difficulty)
  const [replacement, replace] = useState(null)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [, update] = useReducer((x) => x + 1, 0)
  const back = () => go('')
  const saved = profile.checkpoint
  function visit(next) {
    audio.play('ui')
    go(next)
  }
  useEffect(() => {
    const key = (e) => {
      if (e.code === 'Escape') {
        replace(null)
        back()
      }
    }
    const onFull = () => setFull(!!document.fullscreenElement)
    window.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', onFull)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', onFull)
    }
  }, [])
  return (
    <div className="titleScreen">
      <div className="landscape" />
      <div className="embers">
        {Array.from({ length: 30 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 99) + '%',
              bottom: ((i * 13) % 34) + '%',
              animationDelay: -(i % 18) + 's',
              animationDuration: 7 + (i % 9) + 's',
            }}
          />
        ))}
      </div>
      <div className="corner">
        <SoundButton />
        <IconButton
          label="Toggle fullscreen"
          icon={full ? Minimize2 : Maximize2}
          onClick={() =>
            full
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen().catch(() => {})
          }
        />
      </div>
      {screen === 'maps' ? (
        <Campaign
          profile={profile}
          difficulty={difficulty}
          choose={choose}
          start={saved ? replace : (i) => start(i, false, difficulty)}
          back={back}
        />
      ) : (
        <main className="menu">
          <div className="logo">
            <Sigil />
            <h1>
              <span>Awesome</span>
              <strong>Towers</strong>
            </h1>
            <div className="rule">
              <i />
              <b>✦</b>
              <i />
            </div>
          </div>
          <div className="actions">
            <Gold action={() => (saved ? start(saved.map, true) : visit('maps'))}>
              {saved ? 'Continue' : 'Play campaign'}
            </Gold>
            {saved && (
              <button className="lineButton" onClick={() => visit('maps')}>
                <Castle />
                Select fortress
                <ChevronRight />
              </button>
            )}
            <button className="lineButton" onClick={() => visit('gear')}>
              <Shield />
              Armory
              <ChevronRight />
            </button>
            <button className="lineButton" onClick={() => visit('guide')}>
              <BookOpen />
              Field guide
              <ChevronRight />
            </button>
          </div>
        </main>
      )}
      {screen === 'guide' && <Guide close={back} />}
      {replacement !== null && (
        <Modal title="Start a new defense?" close={() => replace(null)}>
          <p>
            Starting {maps[replacement].name} on {difficulties[difficulty].name} will replace your
            wave {saved.wave + 1} checkpoint at {maps[saved.map].name}. Your unlocked maps,
            equipment, and loot will stay.
          </p>
          <Gold action={() => start(replacement, false, difficulty)}>Start fresh</Gold>
          <button className="textBtn" onClick={() => replace(null)}>
            Cancel
          </button>
        </Modal>
      )}
      {screen === 'gear' && (
        <Gear
          profile={profile}
          close={back}
          onChoose={(l) => {
            equipAtMenu(profile, l)
            update()
          }}
        />
      )}
    </div>
  )
}
function Bar({ value, health = false }) {
  return (
    <span className={'bar ' + (health ? 'health' : '')}>
      <i style={{ width: Math.max(0, value) * 100 + '%' }} />
    </span>
  )
}
function Hud({ r }) {
  const { g, tactical, layer, plan, hover } = r
  const { map, hero, tower, hybrid } = r.summary(),
    p = g.player,
    build = g.phase === 'build'
  const boss = g.foes.find((e) => e.type === 'boss')
  const Special = [Hammer, Snowflake, BowArrow][g.hero]
  const hot = [0, 1, 2, 3].map((i) => 4 * g.hero + i)
  return (
    <div className={'hud ' + (tactical ? 'tactical' : '')}>
      <div className="coreplate plate">
        <Gem size={28} />
        <div>
          <small>
            Crystal <b>{g.core} / 500</b>
          </small>
          <Bar value={g.core / 500} />
        </div>
      </div>
      <div className="cash plate">
        <Diamond size={17} />
        {g.cash}
        <span>shards</span>
        <b className="runes">
          <Sparkles size={16} />
          {g.runes} <span>runes</span>
        </b>
      </div>
      <div className="wave plate">
        <small>
          {map.name} · {g.rules.name}
        </small>
        <strong>{build ? 'Build phase' : 'Wave ' + (g.wave + 1) + ' / 6'}</strong>
        <div className="waveRow">
          {waveTips.map((_, i) => (
            <span key={i} className={i <= g.wave ? 'lit' : ''} />
          ))}
        </div>
        <div className="phase">
          {build ? 'Wave ' + (g.wave + 1) + ' of 6' : g.remaining + g.foes.length + ' remaining'}
        </div>
      </div>
      <div className="corner">
        <IconButton label="Field guide" icon={CircleHelp} onClick={() => r.open('guide')} />
        <IconButton label="Pause" icon={Pause} onClick={() => r.open('pause')} />
      </div>
      {build ? (
        <div className="commands">
          <button onClick={() => r.next()} className="goWave">
            Start wave <kbd>G</kbd>
          </button>
          <button onClick={() => r.open('scout')}>
            Scout wave <kbd>B</kbd>
          </button>
          <button onClick={() => r.switchView()}>
            {tactical ? 'Hero view' : 'Tactical view'} <kbd>Tab</kbd>
          </button>
          {tactical && (
            <button onClick={() => r.key('KeyL')}>
              Layer · {layer} <kbd>L</kbd>
            </button>
          )}
          <button onClick={() => r.key('KeyZ')} disabled={!g.history.length}>
            Undo <kbd>Z</kbd>
          </button>
          <button onClick={() => r.open('gear')}>
            Armory <kbd>T</kbd>
          </button>
        </div>
      ) : (
        <div className="commands">
          <button onClick={() => g.trigger()} disabled={!g.hazard}>
            {g.hazard ? map.hazard : 'Hazard spent'} <kbd>H</kbd>
          </button>
        </div>
      )}
      {boss && (
        <div className="boss plate">
          <small>
            {map.boss} · {boss.armor.some((x) => x > 0) ? 'Hit gold weak points' : 'Exposed'}
          </small>
          <Bar health value={boss.hp / boss.max} />
        </div>
      )}
      {!boss && g.toastTime > 0 && <div className="toast">{g.toast}</div>}
      {!tactical && <div className={'crosshair ' + (hover ? 'aimed' : '')} />}
      {p.hurt > 0.2 && <div className="hurt" />}
      {p.dead > 0 && <div className="down">Reviving in {Math.ceil(p.dead)}</div>}
      <div className="hero plate">
        <Portrait hero={g.hero} />
        <div className="heroInfo">
          <strong>{hero.name}</strong>
          <Bar health value={p.hp / 150} />
          <small>{Math.max(0, p.hp)} HP</small>
        </div>
        {build && (
          <button className="swap" onClick={() => r.changeHero((g.hero + 1) % 3)}>
            Swap <kbd>C</kbd>
          </button>
        )}
      </div>
      <div className="skills">
        <div className="skill plate">
          <Special />
          <span>{p.special > 0 ? p.special.toFixed(1) + 's' : hero.skill}</span>
          <kbd>RMB</kbd>
        </div>
        <div className="skill plate">
          <Wind />
          <span>{p.travel > 0 ? p.travel.toFixed(1) + 's' : hero.travel}</span>
          <kbd>E</kbd>
        </div>
      </div>
      <div className="dock">
        {!tactical && !r.locked && !p.dead && (
          <button className="capture" onClick={() => r.lock()}>
            <Crosshair size={17} />
            Click to aim &nbsp; · &nbsp; WASD to move
          </button>
        )}
        {hybrid && (
          <div className="tip fusion">
            <b>
              <Sparkles size={15} />
              {hybrid.name}
            </b>{' '}
            {hybrid.desc} {tower ? 'Place first, then press F.' : 'Press F to fuse.'}{' '}
            {hybrid.id === 12 && g.has(0) && 'Gravity well on center impact.'}
          </div>
        )}
        {tower ? (
          <div className={'tip ' + (plan?.reason ? 'bad' : '')}>
            <b>
              {r.moving ? 'Moving ' : ''}
              {tower.name}
            </b>{' '}
            {plan?.reason ||
              (!plan ? 'Aim at a surface' : (plan.snap ? 'Snapped · ' : '') + tower.desc)}{' '}
            &nbsp; <kbd>Q</kbd> Cancel
          </div>
        ) : hover ? (
          <div className="tip">
            <b>
              {towers[hover.type].name} · Lv {hover.level}
            </b>
            {Math.ceil(hover.hp)} HP · {range(hover).toFixed(1)} m · R Repair
            {build && ' · M Move · X Sell'}
            <div className="levelHint">
              {upgradeCost(hover) === null ? (
                'Max level'
              ) : (
                <>
                  <kbd>U</kbd> Upgrade · {upgradeCost(hover)} runes
                </>
              )}{' '}
              · {hover.type === 0 || hover.type === 9 ? 'Contact damage' : '+8% damage'} / +5% range
              per level
            </div>
          </div>
        ) : (
          <div className="tips">
            {tactical ? (
              <>
                <Move size={14} /> WASD pan · Wheel zoom · Right drag orbit · U Upgrade
              </>
            ) : (
              <>
                LMB Attack &nbsp; · &nbsp; V Melee &nbsp; · &nbsp; Space Jump &nbsp; · &nbsp; P
                Pause
              </>
            )}
          </div>
        )}
        <div className="towerBar">
          {hot.map((id, i) => {
            const item = towers[id],
              Icon = icons[id]
            return (
              <button
                key={id}
                title={item.desc}
                onClick={() => r.select(i)}
                className={
                  'tower ' +
                  (id === r.build ? 'chosen' : '') +
                  (item.cost > g.cash ? ' expensive' : '')
                }
              >
                <kbd>{i + 1}</kbd>
                <Icon size={25} />
                <span>{item.name}</span>
                <b>
                  <Diamond size={10} />
                  {item.cost}
                </b>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
function GameScreen({ options, quit, start }) {
  const canvas = useRef(),
    overlay = useRef(),
    [r, set] = useState(null)
  const [error, fail] = useState('')
  const [, update] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    let runtime
    try {
      runtime = new Runtime(canvas.current, overlay.current, options, update)
      set(runtime)
    } catch (e) {
      console.error(e)
      fail(e.message)
    }
    return () => runtime?.dispose()
  }, [options])
  const g = r?.g,
    panel = r?.panel,
    close = () => r.close()
  return (
    <div className="play">
      <canvas ref={canvas} className="world" aria-label="3D battlefield" />
      <canvas ref={overlay} className="overlay" />
      {error && (
        <Modal title="Could not start WebGL">
          <p>{error}</p>
          <Gold action={quit}>Main menu</Gold>
        </Modal>
      )}
      {r && !panel && <Hud r={r} />}
      {panel === 'guide' && <Guide close={close} />}
      {panel === 'scout' && (
        <Modal wide title={'Scout wave ' + (g.wave + 1)} close={close}>
          <Bestiary game={g} />
        </Modal>
      )}
      {panel === 'gear' && (
        <Gear
          initial={g.hero}
          profile={g.profile}
          close={close}
          onChoose={(l) => {
            g.equip(l.id)
            update()
          }}
        />
      )}
      {panel === 'pause' && (
        <Modal title="Paused" close={close}>
          <p>
            {maps[g.map].name} · {g.rules.name} · Wave {g.wave + 1} / 6
          </p>
          <Gold action={close}>Resume</Gold>
          <div className="stack">
            <button onClick={() => r.open('guide')}>
              <BookOpen />
              Field guide
            </button>
            <button onClick={() => start(g.map, true)}>
              <RotateCcw />
              Restart wave
            </button>
            <button
              onClick={() => {
                if (g.phase === 'build') g.checkpoint()
                quit()
              }}
            >
              <Castle />
              Save &amp; exit
            </button>
            <SoundButton />
          </div>
        </Modal>
      )}
      {['victory', 'lost', 'reward'].includes(panel) && (
        <Modal
          title={
            panel === 'victory'
              ? g.map === maps.length - 1
                ? 'Campaign complete'
                : 'Fortress secured'
              : panel === 'lost'
                ? 'Crystal fallen'
                : 'Wave cleared'
          }
        >
          <div className="result">
            <Crown size={36} />
            <p>
              {maps[g.map].name} · {g.rules.name} · {g.kills} foes defeated
              {panel !== 'lost' && <> · {g.waveRunes} runes found this wave</>}
            </p>
            {panel !== 'lost' && g.reward && (
              <article>
                <small>New gear · {heroes[g.reward.owner].name}</small>
                <h3>{g.reward.name}</h3>
                <p>{g.reward.desc}</p>
              </article>
            )}
            {panel === 'reward' && (
              <p>
                {g.arena.changed ? maps[g.map].shift : 'Main crossing restored.'} {waveTips[g.wave]}
              </p>
            )}
            {panel === 'victory' && g.map < maps.length - 1 && (
              <small>Unlocked · {maps[g.map + 1].name}</small>
            )}
          </div>
          {panel === 'reward' ? (
            <Gold action={close} icon={ArrowUp}>
              Build for wave {g.wave + 1}
            </Gold>
          ) : panel === 'lost' ? (
            <Gold action={() => start(g.map, true)} icon={RotateCcw}>
              Retry wave
            </Gold>
          ) : g.map < maps.length - 1 ? (
            <Gold action={() => start(g.map + 1)}>Next fortress</Gold>
          ) : (
            <Gold action={() => start(0)}>Replay campaign</Gold>
          )}
          <button className="textBtn" onClick={quit}>
            Main menu
          </button>
        </Modal>
      )}
    </div>
  )
}
export default function App() {
  const [profile, setProfile] = useState(readProfile)
  const [options, play] = useState(null)
  const start = (map, resume = false, difficulty = profile.difficulty) => {
    audio.play('ui')
    const nextProfile = resume ? profile : { ...profile, difficulty }
    setProfile(nextProfile)
    play({ map, profile: nextProfile, resume, audio })
  }
  return options ? (
    <GameScreen options={options} start={start} quit={() => play(null)} />
  ) : (
    <Title start={start} profile={profile} />
  )
}
