import { useState } from 'react'
import {
  X,
  Check,
  ArrowRight,
  ChevronRight,
  Lock,
  LocateFixed,
  AlertTriangle,
  MapPin,
  ArrowDownToLine,
  Save,
  Plus,
  Minus,
  Play,
  FerrisWheel,
  IceCreamBowl,
  TreePine,
  Armchair,
  Building2,
  Users,
  Trash2,
  Move,
  Route,
  Store,
  Music2,
  Waves,
  TrainFront,
  Ship,
  Orbit,
  CupSoda,
  Gift,
  Flower2,
  Fence,
  Lamp,
  Palmtree,
  Signpost,
  ArrowUpDown,
  RollerCoaster,
  Flag,
  TrafficCone,
  Copy,
} from 'lucide-react'
import {
  catalog as C,
  tiers,
  milestones,
  money,
  roles,
  levelCost,
  price,
  maxStock,
  capacity,
  queueTime,
  profit,
  revenue,
  tech,
  clamp,
  landCost,
  themes,
  center,
  events,
  trends,
  seasons,
  layers,
  defaults,
  nowDay,
  plot,
} from './game/catalog'
import { layout } from './game/layout'
import { find, problem, hasManager } from './game/sim'
import { Art } from './Art'
import './panels.css'
const names = ['Rides', 'Shops', 'Paths', 'Scenery', 'Expand', 'Finances', 'Research', 'Staff']
const icons = {
  wheel: FerrisWheel,
  carousel: Music2,
  cups: IceCreamBowl,
  train: TrainFront,
  tower: ArrowUpDown,
  ship: Ship,
  swing: Orbit,
  pendulum: Orbit,
  coaster: RollerCoaster,
  launch: RollerCoaster,
  sky: FerrisWheel,
  flume: Waves,
  burger: Store,
  soda: CupSoda,
  gifts: Gift,
  wc: Building2,
  lounge: Users,
  path: Route,
  plaza: Route,
  queue: TrafficCone,
  bench: Armchair,
  bin: Trash2,
  lamp: Lamp,
  tree: TreePine,
  flowers: Flower2,
  hedge: TreePine,
  fountain: Waves,
  sign: Signpost,
  arch: Flag,
  palm: Palmtree,
  planet: Orbit,
  fence: Fence,
}
function Piece({ type }) {
  const Icon = icons[type] || Store
  return (
    <span className="piece" style={{ '--tint': C[type]?.color || '#57dfc4' }}>
      <Icon />
    </span>
  )
}
function Meter({ n, max = 100, bad = false }) {
  return (
    <span className="track">
      <i style={{ width: clamp((n / max) * 100) + '%', background: bad ? 'var(--pink)' : undefined }} />
    </span>
  )
}
function Counter({ n, label, change }) {
  return (
    <div className="row">
      <span>{label}</span>
      <div className="counter">
        <button title={'Decrease ' + label} onClick={() => change(n - 1)}>
          <Minus size={15} />
        </button>
        <b>{money(n)}</b>
        <button title={'Increase ' + label} onClick={() => change(n + 1)}>
          <Plus size={15} />
        </button>
      </div>
    </div>
  )
}
function Toggle({ name, value, onChange, disabled }) {
  return (
    <label className="row">
      <span>{name}</span>
      <input
        type="checkbox"
        checked={!!value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}
function Select({ name, value, choices, change, number = false }) {
  return (
    <label className="row">
      <span>{name}</span>
      <select value={value} onChange={(e) => change(number ? Number(e.target.value) : e.target.value)}>
        {choices.map((e) =>
          Array.isArray(e) ? (
            <option key={e[0]} value={e[0]}>
              {e[1]}
            </option>
          ) : (
            <option key={e}>{e}</option>
          ),
        )}
      </select>
    </label>
  )
}
function Tabs({ items, active, set }) {
  return (
    <div className="tabs">
      {items.map((t) => (
        <button className={t === active ? 'chosen' : ''} key={t} onClick={() => set(t)}>
          {t}
        </button>
      ))}
    </div>
  )
}
function Facts({ data }) {
  return (
    <div className="facts">
      {data.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}
function Catalog({ u, s }) {
  const g = u.g
  return (
    <>
      <p>
        {
          {
            Rides:
              'Place beside a path, then hire an operator. The white mark shows the front. Teacups fit beside the restrooms.',
            Shops: 'Connect a path to each stall. Hire vendors for shops that sell goods.',
            Paths: 'Drag a path from the gate. Queue lanes form a line from the ride entrance.',
            Scenery: 'Nearby scenery lifts guest happiness. Combine pieces for a stronger effect.',
          }[u.panel]
        }
      </p>
      <div className="catalog">
        {Object.entries(C)
          .filter(([, c]) => c.group === u.panel)
          .map(([k, c]) => {
            const locked = s.tier < c.tier
            return (
              <button
                key={k}
                className={'card entry ' + (locked ? 'locked ' : '') + (u.tool === k ? 'chosen' : '')}
                onClick={() => u.build(k)}
              >
                <Piece type={k} />
                <span>
                  <b>{c.name}</b>
                  <em>
                    {locked
                      ? milestones[c.tier] + ' visits'
                      : c.cap
                        ? c.cap + ' seats · ' + c.thrill + '/10 thrill'
                        : c.need
                          ? { bladder: 'Guest comfort', staff: 'Quicker breaks', fatigue: 'Rest stop' }[
                              c.need
                            ] || 'Sells for ' + money(c.price)
                          : c.appeal
                            ? '+' + c.appeal + ' appeal'
                            : k === 'bin'
                              ? 'Prevents litter'
                              : 'Drag to draw'}
                  </em>
                </span>
                <strong>{locked ? <Lock size={16} /> : money(g.options.free ? 0 : c.cost)}</strong>
              </button>
            )
          })}
      </div>
      <button className="secondary" onClick={() => u.build('copy')}>
        <Copy size={16} /> Copy a blueprint
      </button>
    </>
  )
}
function Expansion({ u, s }) {
  const g = u.g
  return (
    <>
      <p>Buy a neighboring 24 × 24 plot. Drag the map with the middle mouse button or use WASD.</p>
      <div className="plots">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            className={(i === u.plot ? 'chosen ' : '') + (i in g.land ? 'owned' : '')}
            onClick={() => {
              if (!(i in g.land) && !u.action('build', { tool: 'land', ...center(i) })) return
              u.set({ plot: i })
            }}
          >
            Plot {i + 1}
            <em>{i in g.land ? themes[g.land[i]] : money(g.options.free ? 0 : landCost(g))}</em>
          </button>
        ))}
      </div>
      <h3>Plot {u.plot + 1} theme</h3>
      {themes.map((t, i) => (
        <button
          key={t}
          className={'card row ' + (g.land[u.plot] === i ? 'chosen' : '')}
          onClick={() => u.action('theme', { plot: u.plot, value: i })}
        >
          {t}
          {s.tier < i ? (
            <small>{milestones[i]} visits</small>
          ) : g.land[u.plot] === i ? (
            <Check size={16} />
          ) : (
            <ChevronRight size={16} />
          )}
        </button>
      ))}
      <p>
        Retro favors flowers and arches. Cosmic favors orbit sculptures. Tropical favors palms. Matching
        decorations earn extra appeal.
      </p>
      <button
        className="primary"
        onClick={() => {
          u.clear()
          u.view.control('locate', center(u.plot))
        }}
      >
        Visit plot {u.plot + 1}
        <MapPin size={17} />
      </button>
    </>
  )
}
function Building({ u, b }) {
  const g = u.g,
    c = C[b.type],
    m = layout(g),
    operational = c.cap || c.need,
    reason = operational && problem(g, b)
  const run = (type, args) => u.action(type, { id: b.id, ...args })
  const worker = find(g, b.worker)
  return (
    <>
      <div className="identity">
        <Piece type={b.type} />
        <div>
          <h2>{c.name}</h2>
          <em>
            {themes[g.land[plot(b.x, b.z)]]} · {c.size} × {c.size}
          </em>
        </div>
      </div>
      {operational ? (
        <>
          <div className="row">
            <b className={reason ? 'gold' : 'green'}>{reason || 'Open'}</b>
            <button className="secondary" onClick={() => run('open')}>
              {b.open ? 'Close' : 'Reopen'}
            </button>
          </div>
          {c.role && (
            <button
              className="card row"
              onClick={() => {
                if (worker) u.select(worker.id)
                else {
                  u.set({ role: c.role, tab: 'Hire' })
                  u.open('Staff')
                }
              }}
            >
              <Users size={16} />
              {worker ? worker.name : 'Hire ' + c.role}
              <ChevronRight size={16} />
            </button>
          )}
          {c.price > 0 && (
            <>
              <Counter
                n={b.price}
                label={c.cap ? 'Ticket price' : 'Item price'}
                change={(value) => run('price', { value })}
              />
              {b.autoPrice != null && <p>Manager price · {money(price(b))}</p>}
              <Facts
                data={[
                  [c.cap ? 'Riders' : 'Customers', b.served],
                  ['Revenue', money(b.takings)],
                  ['Profit today', money(b.daily)],
                  ['Lifetime net', money(b.takings - b.expense)],
                ]}
              />
              <Toggle
                name="Prioritize staffing"
                value={b.priority}
                onChange={(priority) => {
                  run('priority', { value: priority })
                }}
              />
            </>
          )}
          {c.cap && (
            <>
              <h3>Operations</h3>
              <Facts
                data={[
                  ['Queue', b.queue.length + ' · ' + queueTime(g, b) + 's'],
                  ['Seats', b.riders.length + ' / ' + capacity(b)],
                  ['Thrill', c.thrill + ' / 10'],
                  ['Lane length', m.doors[b.id].slots.length],
                ]}
              />
              <p>Utilization · {Math.round((b.riders.length / capacity(b)) * 100)}% this cycle</p>
              <div className="row">
                <b>Condition</b>
                <Meter n={b.condition} bad={b.condition < 35} />
                {Math.round(b.condition)}%
              </div>
              <button className="secondary" onClick={() => run('send')}>
                Dispatch mechanic
              </button>
              <div className="row">
                <button className="secondary" onClick={() => u.build('inlet', b.id)}>
                  Set entrance
                </button>
                <button className="secondary" onClick={() => u.build('outlet', b.id)}>
                  Set exit
                </button>
              </div>
              <h3>Upgrade ride</h3>
              {[
                ['capacity', 'Capacity +2'],
                ['reliability', 'Reliability'],
                ['appeal', 'Appeal'],
              ].map(([k, v]) => (
                <button
                  className="row card"
                  key={k}
                  disabled={b.up[k] >= 2}
                  onClick={() => run('upgrade', { key: k })}
                >
                  {v} · {b.up[k] || 0}/2
                  <strong className="green">{b.up[k] >= 2 ? 'Max' : money(levelCost(b, k))}</strong>
                </button>
              ))}
            </>
          )}
          {!c.cap && !!c.price && (
            <>
              <h3>
                Inventory · {b.stock} / {maxStock(g)}
              </h3>
              <Meter n={b.stock} max={maxStock(g)} />
              <button
                className="primary"
                disabled={b.stock === maxStock(g)}
                onClick={() => run('stock')}
              >
                Restock · {money((maxStock(g) - b.stock) * (g.event?.type === 3 ? 4 : 2))}
              </button>
            </>
          )}
        </>
      ) : (
        <p>
          {c.appeal ? 'Local scenery · +' + c.appeal + ' appeal' : 'Prevents litter within three tiles.'}
        </p>
      )}
      <div className="row">
        <button className="secondary" onClick={() => u.build('move', b.id)}>
          <Move size={15} /> Move
        </button>
        <button
          className="secondary pink"
          onClick={() => {
            if (u.action('build', { tool: 'erase', x: b.x, z: b.z })) u.clear()
          }}
        >
          <Trash2 size={16} /> Sell {money(g.options.free ? 0 : c.cost * 0.6)}
        </button>
      </div>
    </>
  )
}
function Person({ u, b }) {
  const g = u.g,
    id = b.id
  const assign = (props) => u.action('assign', { id, props })
  const options = g.items.filter(
    (a) => C[a.type].role === b.role || (b.role === 'Mechanic' && C[a.type].cap),
  )
  const target = find(g, b.target ?? b.job)
  return (
    <>
      <div className="identity">
        <div className="avatar">{b.name[0]}</div>
        <div>
          <h2>{b.name}</h2>
          <em>{b.kind || b.role + ' · ' + b.trait}</em>
        </div>
      </div>
      <div className="quote">“{b.thought}”</div>
      <button
        className="secondary"
        onClick={() => {
          u.set({ follow: !u.follow })
          u.view.control('locate', b)
          u.refresh()
        }}
      >
        <LocateFixed size={16} />
        {u.follow ? 'Stop following' : 'Follow ' + b.name.split(' ')[0]}
      </button>
      <p>
        {b.state}{' '}
        {target && (
          <button className="cyan" onClick={() => u.select(target.id, null, true)}>
            {C[target.type]?.name} ↗
          </button>
        )}
      </p>
      {b.role ? (
        <>
          <Facts
            data={[
              ['Daily wage', money(b.wage)],
              ['Level', b.level],
            ]}
          />
          <div className="row">
            Energy
            <Meter n={b.energy} />
            {Math.floor(b.energy)}%
          </div>
          <Select
            name="Schedule"
            choices={['All day', 'Early', 'Late']}
            value={b.shift}
            change={(shift) => assign({ shift })}
          />
          <Select
            name="Zone"
            value={b.zone}
            number
            choices={[[-1, 'Park wide'], ...Object.keys(g.land).map((i) => [+i, 'Plot ' + (+i + 1)])]}
            change={(zone) => assign({ zone })}
          />
          {options.length > 0 && (
            <Select
              name="Assignment"
              value={b.fixed || 0}
              number
              choices={[[0, 'Automatic'], ...options.map((a) => [a.id, C[a.type].name + ' #' + a.id])]}
              change={(fixed) => assign({ fixed })}
            />
          )}
          <button className="primary" disabled={b.level >= 3} onClick={() => u.action('train', { id })}>
            {b.level >= 3 ? 'Fully trained' : 'Train · ' + money(b.level * 180)}
          </button>
          <button
            className="secondary pink"
            onClick={() => {
              u.action('fire', { id })
              u.open('Staff')
            }}
          >
            Dismiss employee
          </button>
        </>
      ) : (
        <>
          <Facts
            data={[
              ['Spent', money(b.spent)],
              ['Remaining', money(b.budget)],
            ]}
          />
          {['happy', 'hunger', 'thirst', 'bladder', 'fatigue'].map((k) => (
            <div key={k} className="row need">
              <span>{k === 'happy' ? 'Happiness' : k}</span>
              <Meter n={b[k]} bad={k === 'happy' ? b[k] < 50 : b[k] > 72} />
              <b>{Math.round(clamp(b[k]))}</b>
            </div>
          ))}
          <h3>Spending history</h3>
          {b.history.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
        </>
      )}
    </>
  )
}
function Staff({ u }) {
  const g = u.g,
    role = u.role
  const policy = (key, value) => u.action('policy', { key, value })
  return (
    <>
      <Tabs
        items={['Team', 'Hire', 'Policies']}
        active={u.tab}
        set={(v) => {
          u.set({ tab: v })
        }}
      />
      {u.tab === 'Team' && (
        <>
          <p>{g.staff.length} employees · Select someone to set their shift, zone or assignment.</p>
          <button
            className="primary"
            onClick={() => {
              u.set({ tab: 'Hire' })
            }}
          >
            Hire staff <Plus size={16} />
          </button>
          {g.staff.map((a) => (
            <button key={a.id} className="row card" onClick={() => u.select(a.id, null, true)}>
              <span>
                <b>{a.name}</b>
                <em>
                  {a.role} · {a.trait}
                </em>
              </span>
              <small>{a.state}</small>
            </button>
          ))}
        </>
      )}
      {u.tab === 'Hire' && (
        <>
          <Select
            name="Role"
            choices={Object.keys(roles)}
            value={role}
            change={(v) => {
              u.set({ role: v })
            }}
          />
          <p>
            {
              {
                Manager: 'Oversees pricing and cross-training policies.',
                Operator: 'Staffs one ride at a time.',
                Mechanic: 'Inspects and fixes worn rides.',
                Janitor: 'Removes litter from paths.',
                Vendor: 'Operates a food or gift shop.',
                Entertainer: 'Cheers up nearby guests.',
              }[role]
            }{' '}
            Hiring costs one day’s wages.
          </p>
          {g.candidates[role].map((a, i) => (
            <div key={i} className="card row">
              <span>
                <b>{a.name}</b>
                <em>
                  {a.trait} · {money(a.wage)} / day
                </em>
              </span>
              <button
                className="secondary"
                onClick={() => {
                  if (u.action('hire', { i, role })) u.notice(a.name + ' hired')
                }}
              >
                Hire
              </button>
            </div>
          ))}
        </>
      )}
      {u.tab === 'Policies' && (
        <>
          <Toggle
            name="Auto-dispatch repairs and cleaning"
            value={g.policy.dispatch}
            onChange={(v) => policy('dispatch', v)}
          />
          <Select
            name="Litter priority"
            choices={[
              [1, 'Immediate'],
              [2, 'Balanced'],
              [3, 'Low'],
            ]}
            number
            value={g.policy.clean}
            change={(v) => policy('clean', v)}
          />
          {g.tech.service ? (
            <Select
              name="Repair below"
              choices={[
                [40, '40%'],
                [65, '65%'],
                [85, '85%'],
              ]}
              number
              value={g.policy.repair}
              change={(v) => policy('repair', v)}
            />
          ) : (
            <p>Research Preventive care to change the repair threshold.</p>
          )}
          <Toggle
            name="Automatic restocking"
            disabled={!g.tech.supply}
            value={g.policy.stock && g.tech.supply}
            onChange={(v) => policy('stock', v)}
          />
          {!g.tech.supply && <p>Requires Supply network research.</p>}
          <h3>Manager controls</h3>
          <Toggle
            name="Dynamic prices"
            disabled={!hasManager(g)}
            value={g.policy.pricing}
            onChange={(v) => policy('pricing', v)}
          />
          <Toggle
            name="Cross-cover stalls and rides"
            disabled={!hasManager(g)}
            value={g.policy.cover}
            onChange={(v) => policy('cover', v)}
          />
          <p>
            {hasManager(g)
              ? 'A manager is overseeing these policies.'
              : 'Research Operations office and hire a manager to activate these controls.'}
          </p>
        </>
      )}
    </>
  )
}
function Finances({ u }) {
  const g = u.g,
    l = g.ledger,
    metric = u.graph
  const points = [...g.history.slice(-13), { ...l, guests: g.guests.length, happy: g.satisfaction }]
  const values = points.map((d) =>
    Math.round(
      {
        Profit: profit(d),
        Sales: revenue(d),
        Costs: revenue(d) - profit(d),
        Guests: d.guests,
        Mood: d.happy,
      }[metric],
    ),
  )
  if (values.length === 1) values.unshift(0)
  const hi = Math.max(...values, 1),
    lo = Math.min(0, ...values)
  const y = (n) => 85 - ((n - lo) / (hi - lo)) * 72,
    x = (i) => 8 + (258 * i) / (values.length - 1)
  const line = values.map((n, i) => x(i) + ',' + y(n)).join(' ')
  const fmt = (n) => (['Guests', 'Mood'].includes(metric) ? n : money(n))
  return (
    <>
      <Facts
        data={[
          ['Cash', money(g.cash)],
          ['Net today', money(profit(l))],
        ]}
      />
      <Counter label="Gate price" n={g.admission} change={(value) => u.action('admission', { value })} />
      <h3>Daily trends</h3>
      <Tabs
        items={['Profit', 'Sales', 'Costs', 'Guests', 'Mood']}
        active={metric}
        set={(v) => {
          u.set({ graph: v })
        }}
      />
      <div className="chart">
        <div className="row">
          <small>{fmt(hi)}</small>
          <b className="cyan">{fmt(values.at(-1))} today</b>
        </div>
        <svg viewBox="0 0 274 97">
          {[0, 0.25, 0.5, 0.75, 1].map((n) => (
            <path key={n} d={'M7 ' + (13 + 72 * n) + 'H268'} stroke="#ffffff19" />
          ))}
          <path d={'M7 ' + y(0) + 'H268'} stroke="#8890b1" strokeDasharray="3 4" />
          <polygon points={'8,85 ' + line + ' 266,85'} fill="#49f4de19" />
          <polyline points={line} stroke="#4be6d9" strokeWidth="3" fill="none" strokeLinejoin="round" />
          {values.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill="#6cfff1">
              <title>{fmt(v)}</title>
            </circle>
          ))}
        </svg>
        <div className="row">
          <small>{fmt(lo)}</small>
          <small>{points.length === 1 ? 'Opening' : points.length + ' days'} → today</small>
        </div>
      </div>
      <h3>Day {nowDay(g)} ledger</h3>
      {Object.entries(l)
        .filter(([k]) => k !== 'visits')
        .map(([k, v]) => (
          <div key={k} className="row">
            <em>{k}</em>
            <b className={v < 0 ? 'pink' : 'green'}>{money(v)}</b>
          </div>
        ))}
      <p>Operating profit excludes construction, financing and research.</p>
      <button className="secondary" onClick={() => u.action('loan', { repay: !!g.debt })}>
        {g.debt ? 'Repay ' + money(g.debt) : 'Borrow $5,000 · 4% daily interest'}
      </button>
      <button className="secondary" onClick={() => u.open('Market')}>
        Market & rivals <ArrowRight size={16} />
      </button>
    </>
  )
}
function Guests({ u }) {
  const [filter, set] = useState('')
  const g = u.g
  return (
    <>
      <Facts
        data={[
          ['Total visits', g.visits],
          ['Reputation', Math.round(g.reputation) + '%'],
        ]}
      />
      <input
        placeholder="Search guests or thoughts"
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      {g.guests
        .filter((a) => (a.name + a.kind + a.thought).toLowerCase().includes(filter.toLowerCase()))
        .map((a) => (
          <button key={a.id} className="card row" onClick={() => u.select(a.id, null, true)}>
            <span>
              <b>{a.name}</b>
              <em>
                {a.kind} · {a.state}
              </em>
            </span>
            <strong className={a.happy >= 75 ? 'green' : 'gold'}>{Math.round(a.happy)}%</strong>
          </button>
        ))}
    </>
  )
}
function Overview({ u, s }) {
  const g = u.g,
    b = find(g, u.selected)
  switch (u.panel) {
    case 'Inspect':
      return b ? b.type ? <Building u={u} b={b} /> : <Person u={u} b={b} /> : null
    case 'Guests':
      return <Guests u={u} />
    case 'Staff':
      return <Staff u={u} />
    case 'Expand':
      return <Expansion u={u} s={s} />
    case 'Finances':
      return <Finances u={u} />
    case 'Goals':
      return (
        <>
          <small>
            {g.mode} · Stage {s.tier + 1} of 4
          </small>
          <h2>{tiers[s.tier]}</h2>
          {tiers.map((t, i) => (
            <div className="row" key={t}>
              <span className={i <= s.tier ? 'cyan' : ''}>{t}</span>
              {i <= s.tier ? <Check size={16} /> : <em>{milestones[i]} visits</em>}
            </div>
          ))}
          <h3>Grand opening</h3>
          {s.goals.map(([k, n, max]) => (
            <div className="goal" key={k}>
              <div className="row">
                {k}
                <b className={n >= max ? 'green' : ''}>
                  {n} / {max}
                </b>
              </div>
              <Meter n={n} max={max} />
            </div>
          ))}
          <button
            className="primary"
            disabled={g.won || s.goals.some(([, n, max]) => n < max)}
            onClick={() => u.action('opening')}
          >
            {g.won ? 'Endless play unlocked' : 'Celebrate grand opening'}
          </button>
          <p>
            Build rides on three different themed plots. Keep prices affordable, queues short and
            employees on duty.
          </p>
        </>
      )
    case 'Research':
      return (
        <>
          <p>Fund park-wide improvements with operating profits.</p>
          {Object.entries(tech).map(([k, [name, cost, lev, desc]]) => (
            <button
              className="card study"
              key={k}
              disabled={!!g.tech[k] || s.tier < lev}
              onClick={() => u.action('research', { key: k })}
            >
              <span className="row">
                <b>{name}</b>
                <strong className="cyan">
                  {g.tech[k]
                    ? 'Active'
                    : s.tier < lev
                      ? milestones[lev] + ' visits'
                      : money(g.options.free ? 0 : cost)}
                </strong>
              </span>
              <em>{desc}</em>
            </button>
          ))}
        </>
      )
    case 'Market':
      return (
        <>
          <small>
            {seasons[g.season]} · Day {s.day}
          </small>
          <h2>{trends[g.trend]}</h2>
          <p>
            {
              [
                'Families prefer gentle rides.',
                'Visitors favor high thrills.',
                'Guests are looking for burgers.',
                'Scenery matters more to visitors.',
              ][g.trend]
            }
          </p>
          <div className="card">
            <h3>Seasonal demand</h3>
            <b className="cyan">{['Normal', '+26%', '+4%', '−10%'][g.season]}</b>
            <p>Next season in {3 - ((s.day - 1) % 3)} days</p>
          </div>
          {g.event && (
            <div className="card">
              <h3 className="gold">
                {events[g.event.type][0]} · {Math.ceil(g.event.end - g.time)}s
              </h3>
              <p>{events[g.event.type][1]}</p>
            </div>
          )}
          <h3>Wonder Wharf</h3>
          <p>
            {g.event?.type === 0
              ? 'Rival promotion · admission $6'
              : 'Your nearest rival is charging $9 at the gate.'}
          </p>
          <Counter
            label="Your admission"
            n={g.admission}
            change={(value) => u.action('admission', { value })}
          />
          <button className="secondary" onClick={() => u.open('Finances')}>
            See finances
          </button>
        </>
      )
    case 'Alerts':
      return (
        <>
          <h3>Needs attention</h3>
          {!s.alerts.length && <p className="green">All clear. Your park is running smoothly.</p>}
          {s.alerts.map((a) => (
            <button
              key={a.text + (a.id || 0)}
              className="row card"
              onClick={() =>
                a.id
                  ? u.select(a.id, null, true)
                  : a.cell
                    ? u.action('send', { cell: a.cell })
                    : u.open('Finances')
              }
            >
              <AlertTriangle size={16} className="gold" />
              {a.text}
              <ChevronRight size={14} />
            </button>
          ))}
          <h3>Park news</h3>
          {g.news.map((n) => (
            <p key={n.id}>
              Day {Math.floor(n.time / 120) + 1} · {n.message}
            </p>
          ))}
          <p>Day 1 · Neon Midway opened its gates!</p>
        </>
      )
    case 'Heatmaps':
      return (
        <>
          <p>Select a layer to see where guests slow down, spend money or need help.</p>
          {layers.map((k) => (
            <button
              key={k}
              className={'row card ' + (u.layer === k ? 'chosen' : '')}
              onClick={() => {
                u.set({ layer: u.layer === k ? null : k })
              }}
            >
              {k}
              {u.layer === k ? <Check size={16} /> : <ChevronRight size={16} />}
            </button>
          ))}
          <button
            className="secondary"
            onClick={() => {
              u.set({ layer: null })
              u.clear()
            }}
          >
            Clear overlay
          </button>
        </>
      )
    default:
      return <Catalog u={u} s={s} />
  }
}
function Menu({ u }) {
  const g = u.g,
    [opts, set] = useState({ ...defaults, sandbox: true }),
    [mode, setMode] = useState(g.mode),
    [slot, setSlot] = useState(0)
  const change = (k, v) => set({ ...opts, [k]: v })
  const tab = u.menuTab
  return (
    <div className="scrim">
      <section className="panel menu">
        <div className="row paneHead">
          <h2>Neon Midway</h2>
          <button className="icon" onClick={u.clear} title="Close">
            <X />
          </button>
        </div>
        <div className="body">
          <Tabs
            items={['Game', 'Saves', 'Sandbox', 'Settings', 'Help']}
            active={tab}
            set={(t) => {
              u.set({ menuTab: t })
            }}
          />
          {tab === 'Game' && (
            <>
              <Facts
                data={[
                  [g.mode, 'Day ' + nowDay(g)],
                  ['Lifetime visits', g.visits],
                ]}
              />
              <button className="primary" onClick={u.clear}>
                <Play size={16} /> Resume
              </button>
              <button
                className="secondary"
                onClick={() => {
                  u.set({ menuTab: 'Saves' })
                }}
              >
                <Save size={16} /> Save or load
              </button>
              <button
                className="secondary"
                onClick={() => {
                  u.set({ menuTab: 'Sandbox' })
                }}
              >
                Custom sandbox
              </button>
              <button
                className="secondary"
                onClick={() => {
                  u.set({ menuTab: 'New' })
                }}
              >
                New career
              </button>
              <p>
                The park pauses while this menu is open. Your progress saves locally every 15 seconds.
              </p>
            </>
          )}
          {tab === 'New' && (
            <>
              <h3>Start a new career?</h3>
              <p>This will replace the career autosave. Named saves remain available.</p>
              <button className="primary" onClick={() => u.start({})}>
                Start new career
              </button>
            </>
          )}
          {tab === 'Saves' && (
            <>
              <Tabs items={['Career', 'Sandbox']} active={mode} set={setMode} />
              <button className="secondary" onClick={() => u.load(mode, -1)}>
                Load {mode.toLowerCase()} autosave
              </button>
              {[0, 1, 2].map((i) => {
                const saved = u.saved(mode, i)
                return (
                  <button
                    key={i}
                    className={'card row ' + (i === slot ? 'chosen' : '')}
                    onClick={() => {
                      setSlot(i)
                      u.set({ saveName: saved?.name || 'My midway' })
                    }}
                  >
                    Slot {i + 1} <b>{saved ? saved.name + ' · Day ' + saved.day : 'Empty'}</b>
                  </button>
                )
              })}
              {mode === g.mode && (
                <>
                  <input
                    aria-label="Save name"
                    value={u.saveName}
                    maxLength={28}
                    onChange={(e) => {
                      u.set({ saveName: e.target.value })
                    }}
                  />
                  <button
                    className="primary"
                    onClick={() => {
                      u.set({ slot })
                      u.save(false)
                    }}
                  >
                    <Save size={17} />
                    {u.saved(mode, slot) ? 'Overwrite' : 'Save to'} slot {slot + 1}
                  </button>
                </>
              )}
              {u.saved(mode, slot) && (
                <button className="secondary" onClick={() => u.load(mode, slot)}>
                  <ArrowDownToLine size={17} />
                  Load slot {slot + 1}
                </button>
              )}
            </>
          )}
          {tab === 'Sandbox' && (
            <>
              <Select
                name="Starting funds"
                value={opts.funds}
                choices={[5000, 12000, 30000, 100000]}
                number
                change={(v) => change('funds', v)}
              />
              {[
                ['free', 'Unlimited funds'],
                ['unlocked', 'All rides, themes & research'],
                ['land', 'Own all land'],
              ].map(([k, n]) => (
                <Toggle key={k} name={n} value={opts[k]} onChange={(v) => change(k, v)} />
              ))}
              {[
                ['demand', 'Guest demand'],
                ['wear', 'Ride wear'],
                ['events', 'Event frequency'],
              ].map(([k, n]) => (
                <Select
                  key={k}
                  name={n}
                  choices={[
                    [0, 'Off'],
                    [0.5, 'Low'],
                    [1, 'Normal'],
                    [2, 'High'],
                  ]}
                  number
                  value={opts[k]}
                  change={(v) => change(k, v)}
                />
              ))}
              <Select
                name="Lighting"
                choices={['Cycle', 'Day', 'Night']}
                value={opts.light}
                change={(v) => change('light', v)}
              />
              <p>Starting a sandbox replaces the sandbox autosave. Your career is saved separately.</p>
              <button className="primary" onClick={() => u.start(opts)}>
                Start sandbox
              </button>
            </>
          )}
          {tab === 'Settings' && (
            <>
              <Toggle name="Sound" value={u.prefs.sound} onChange={(v) => u.pref('sound', v)} />
              {['crowd', 'effects'].map((k) => (
                <label key={k} className="row">
                  {k === 'crowd' ? 'Crowd ambience' : 'Sound effects'}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={u.prefs[k]}
                    onChange={(e) => u.pref(k, +e.target.value)}
                  />
                </label>
              ))}
              <Toggle name="Reduced graphics" value={u.prefs.low} onChange={(v) => u.pref('low', v)} />
              <Toggle
                name="Introductory tip"
                value={u.prefs.guide}
                onChange={(v) => u.pref('guide', v)}
              />
            </>
          )}
          {tab === 'Help' && (
            <>
              <h3>Getting started</h3>
              <p>
                Open Expand, buy a plot and extend your paths across the fence. Place a ride next to a
                path, then hire an operator. Select it to adjust price or move its entrance onto a queue
                lane. Use the park goals to track your grand opening.
              </p>
              <p>
                Resupply shops by selecting them. Mechanics and janitors patrol the park automatically.
                Research supply deliveries, then hire a manager to automate pricing.
              </p>
              {[
                ['Pan', 'WASD · arrows · drag'],
                ['Rotate & tilt', 'Q / E · right drag'],
                ['Zoom', 'Wheel · trackpad'],
                ['Pause & speed', 'Space · 1 / 2 / 3'],
                ['Rotate building', 'R'],
                ['Copy area · paste', 'Ctrl+C · drag · Ctrl+V'],
                ['Undo · redo', 'Ctrl+Z · Ctrl+Y'],
                ['Cancel', 'Esc · right click'],
              ].map(([k, v]) => (
                <div key={k} className="row">
                  {k}
                  <em>{v}</em>
                </div>
              ))}
            </>
          )}
        </div>
      </section>
    </div>
  )
}
export default function Panels({ u, s }) {
  const title = u.panel
  if (title === 'Menu') return <Menu u={u} />
  const left = ['Rides', 'Shops', 'Paths', 'Scenery', 'Expand'].includes(title)
  return (
    <section className={'tray panel ' + (left ? 'left' : 'right')}>
      <div className="row paneHead">
        <h2>
          {names.includes(title) && <Art type={title} />}
          {title === 'Inspect' ? 'Inspector' : title}
        </h2>
        <button className="icon" title="Close panel" onClick={u.clear}>
          <X />
        </button>
      </div>
      <div className="body">
        <Overview u={u} s={s} />
      </div>
    </section>
  )
}
