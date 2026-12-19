import { useState } from 'react'
import {
  Shield,
  Minus,
  Crosshair,
  Package,
  Footprints,
  Eye,
  Timer,
  Flame,
  Heart,
  Pickaxe,
  Users,
  Anvil,
  Coins,
  Gem,
  Hand,
  Fence,
  MoveUpRight,
  RotateCcw,
  Zap,
  Sparkles,
  CircleStop,
  LockKeyhole,
  MapPin,
  Flag,
} from 'lucide-react'
import { types, label, buildings, trains, times, factions, CAP } from './game/catalog'
import { structureInfo, unitInfo, progress, rangeOf, unitState } from './game/intel'
import { visible, playerUnits, attackProfile, movementSpeed } from './game/sim'
import { Mini } from './Mini'
import './deck.css'

function Action({ title, icon: Icon, onClick, sub, active, tip, disabled }) {
  return (
    <button
      className={'action ' + (active ? 'on' : '')}
      title={tip || title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon size={20} />
      <span>{title}</span>
      {sub != null && <em>{sub}</em>}
    </button>
  )
}
function Price({ f, value }) {
  const Icon = [Anvil, Coins, Gem][f]
  return (
    <span className="price">
      <Icon size={13} />
      {value}
    </span>
  )
}
function Tile({ item, blocked, active, inspect, choose, count }) {
  const { name, f, type, category, cost, time } = item
  return (
    <button
      className={'tile ' + (blocked ? 'locked ' : '') + (active ? 'on' : '')}
      aria-label={type === 8 ? 'Revive' : name}
      aria-disabled={!!blocked}
      onPointerEnter={() => inspect(type)}
      onPointerLeave={() => inspect(null)}
      onFocus={() => inspect(type)}
      onBlur={() => inspect(null)}
      onClick={() => {
        if (!blocked) choose()
      }}
    >
      <Mini f={f} type={type} />
      <div className="tileText">
        <strong>{name}</strong>
        <span className="role">
          {blocked ? (
            <>
              <LockKeyhole size={11} />
              {blocked}
            </>
          ) : (
            category
          )}
        </span>
        <div className="costs">
          <Price f={f} value={cost} />
          <span>
            <Timer size={12} />
            {time ? Math.ceil(time) + 's' : 'Instant'}
          </span>
        </div>
      </div>
      {!!count && <b className="owned">×{count}</b>}
    </button>
  )
}
function Facts({ item }) {
  return (
    <div className="facts">
      <span title="Maximum health">
        <Heart />
        {item.hp} HP
      </span>
      {item.size ? (
        <span title="Footprint">
          <MapPin />
          {item.size} × {item.size}
        </span>
      ) : (
        <>
          <span title="Base damage">
            <Crosshair />
            {item.dmg} hit
          </span>
          <span title="Base range">
            <Eye />
            {item.range} range
          </span>
          <span title="Movement in tiles per second">
            <Footprints />
            {item.speed}/s
          </span>
        </>
      )}
    </div>
  )
}
function Preview({ item, reason }) {
  return (
    <div className="details preview">
      <div className="identity">
        <Mini {...item} />
        <div>
          <small>
            {item.category} · Tier {progress[item.tier - 1]}
          </small>
          <strong>{item.name}</strong>
          <div className="costs">
            <Price f={item.f} value={item.cost} />
            <span>
              <Timer size={13} />
              {item.time ? Math.ceil(item.time) + 's' : 'Instant'}
            </span>
          </div>
        </div>
      </div>
      <Facts item={item} />
      <p>{item.desc}</p>
      {reason && <b className="requirement">{reason}</b>}
    </div>
  )
}
function Health({ value, max }) {
  const h = Math.max(0, Math.ceil(value)),
    pct = (100 * h) / max
  return (
    <div className="vital">
      <div>
        <i
          style={{
            width: pct + '%',
            background: pct < 30 ? '#f77964' : pct < 60 ? '#f1be72' : '#79dfbc',
          }}
        />
      </div>
      <span>
        {h} / {max} HP
      </span>
    </div>
  )
}
function Group({ g, units }) {
  const groups = [...new Set(units.map((u) => u.type))]
  const first = units[0],
    sameType = groups.length === 1
  if (sameType)
    return (
      <div className="details group">
        <div className="identity">
          <Mini type={first.type} f={first.f} />
          <div>
            <small>{units.length} selected</small>
            <strong>{label(first)}</strong>
          </div>
        </div>
        <Health value={units.reduce((n, u) => n + u.hp, 0)} max={units.reduce((n, u) => n + u.max, 0)} />
        <Facts item={unitInfo(first.f, first.type)} />
        <p>{unitInfo(first.f, first.type).desc}</p>
      </div>
    )
  return (
    <div className="details group">
      <div className="lineTitle">
        <strong>{units.length} selected</strong>
        <small>{groups.length} types</small>
      </div>
      <Health value={units.reduce((n, u) => n + u.hp, 0)} max={units.reduce((n, u) => n + u.max, 0)} />
      <div className="squad">
        {groups.map((k) => {
          const part = units.filter((u) => u.type === k),
            u = part[0]
          return (
            <button
              key={k}
              title={'Select ' + label(u) + ' • ' + part.length}
              onClick={() => g.select(part.map((e) => e.id))}
            >
              <Mini type={k} f={u.f} />
              <b>{part.length}</b>
            </button>
          )
        })}
      </div>
      <p>Click a portrait to select that troop type.</p>
    </div>
  )
}
function Inspect({ g, e }) {
  const { s } = g,
    unit = e.kind === 'troop'
  const item = unit ? unitInfo(e.f, e.type) : structureInfo(e.f, e.type)
  const q = e.queue?.[0],
    status = unit
      ? unitState(s, e)
      : e.work
        ? 'Building ' + Math.floor(100 * (1 - e.work / e.total)) + '%'
        : e.offline
          ? 'Supply cut'
          : q
            ? 'Training'
            : e.up
              ? 'Reinforced'
              : 'Active'
  const own = e.p === g.i
  const range = rangeOf(s, e),
    speed = unit && own ? movementSpeed(s, e) : e.speed
  const attack = own && (unit || e.type === 'tower' || e.type === 'hq') ? attackProfile(s, e) : null
  const pace =
    unit &&
    own &&
    (e.frozen > s.t
      ? 'Frozen'
      : e.exposure > 6
        ? 'Cold'
        : e.fuel === 0
          ? 'Low fuel'
          : s.weather.snow
            ? 'Snow'
            : '')
  return (
    <div className="details">
      <div className="identity">
        <Mini f={e.f} type={e.type} />
        <div>
          <small>{item.category}</small>
          <strong>{label(e)}</strong>
          <span className={'condition ' + (e.offline || e.frozen > s.t || e.fuel === 0 ? 'bad' : '')}>
            {status}
            {e.fuel != null ? ' · Fuel ' + e.fuel + 's' : ''}
          </span>
        </div>
      </div>
      <Health value={e.hp} max={e.max} />
      {(unit || attack) && !q && (
        <div className="facts">
          <span
            title={
              attack
                ? 'Damage per hit before target and terrain bonuses. Attacks every ' +
                  Number(attack.interval.toFixed(2)) +
                  's.'
                : 'Base damage'
            }
          >
            <Crosshair />
            {attack ? Math.round(attack.strength) : e.dmg} hit
          </span>
          <span title="Reach in tiles including elevation">
            <Eye />
            {Number(range.toFixed(2))} range
          </span>
          {unit ? (
            <span className={speed < e.speed ? 'slow' : ''} title={'Base speed ' + e.speed + ' tiles/s'}>
              <Footprints />
              {Number(speed.toFixed(2))}/s {pace && pace !== status ? pace : ''}
            </span>
          ) : (
            <span>
              <Timer />
              {Number(attack.interval.toFixed(2))}s
            </span>
          )}
        </div>
      )}
      {unit ? (
        <p>{item.desc}</p>
      ) : q ? (
        <div className="trainingQueue">
          <span>
            {e.queue.length} queued · {unitInfo(e.f, q.type).name} ·{' '}
            {q.time > 0 ? Math.ceil(q.time) + 's' : 'Waiting for space'}
          </span>
          <div className="queueBar">
            <i style={{ width: 100 * (1 - Math.max(0, q.time) / times[q.type]) + '%' }} />
          </div>
          <div className="slots">
            {Array.from({ length: 6 }, (_, j) => (
              <span key={j}>{e.queue[j] && <Mini type={e.queue[j].type} f={e.f} />}</span>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p>{item.desc}</p>
          {e.work > 0 && <b>{Math.ceil(e.work)}s of work left</b>}
          {e.offline && <b>Reconnect to your supply network.</b>}
        </>
      )}
    </div>
  )
}
function Overview({ g, all }) {
  const { s, i } = g,
    f = s.players[i].f
  const bases = s.entities.filter((e) => e.p === i && trains[e.type])
  const base = bases.find((e) => e.type === 'hq')
  const army = all.filter((e) => e.type !== 0),
    workers = all.filter((e) => !e.type)
  const options = [
    ...['hq', 'camp', 'works'].map((type) => {
      const matches = bases.filter((e) => e.type === type)
      return (
        matches.length && [
          label(matches[0]),
          matches[0].type,
          [matches[0]],
          matches.length > 1 ? matches.length + ' sites' : 'Production',
        ]
      )
    }),
    workers.length && ['Workers', 0, workers, workers.length + ' gathering units'],
    army.length && ['Army', army[0].type, army, army.length + ' troops'],
  ].filter(Boolean)
  return (
    <>
      <div className="details homeInfo">
        <small>Command overview</small>
        <strong>{factions[f].name}</strong>
        {base && <Health value={base.hp} max={base.max} />}
        <p>
          {s.mode === 'raid'
            ? 'Select your expedition. Attack the keep on the eastern bank.'
            : 'Click a shortcut or select units on the battlefield. Right-click to give orders.'}
        </p>
      </div>
      <div className="shortcuts">
        {options.map(([text, type, items, hint]) => (
          <button
            key={text}
            className="shortcut"
            aria-label={'Select ' + text}
            onClick={() => {
              g.select(items.map((e) => e.id))
              g.focus(items[0])
            }}
          >
            <Mini f={f} type={type} />
            <strong>{text}</strong>
            <span>{hint}</span>
          </button>
        ))}
      </div>
    </>
  )
}
function buildingReason(g, t) {
  const { s, i } = g,
    p = s.players[i],
    b = buildings[t]
  if (p.tier < b.tier) return 'Requires tier ' + progress[b.tier - 1]
  if (p.stock < b.cost) return 'Need ' + (b.cost - p.stock) + ' more'
  if (s.mode !== 'editor' && !p.f && !s.entities.some((e) => e.p === i && e.type === 0))
    return 'No engineer'
}
function trainReason(g, a, item, all) {
  const p = g.s.players[g.i]
  if (a.work) return 'Building'
  if (a.offline) return 'Supply cut'
  if (p.tier < item.tier) return 'Requires tier ' + progress[item.tier - 1]
  if (item.type === 8 && (p.revive > 0 || a.queue.some((e) => e.type === 8)))
    return p.revive > 0 ? Math.ceil(p.revive) + 's recovery' : 'Reviving'
  if (all.length >= CAP) return 'Army full'
  if (a.queue.length === 6) return 'Queue full'
  if (p.stock < item.cost) return 'Need ' + (item.cost - p.stock) + ' more'
}
function Commands({ g, a, sel }) {
  const { s, i } = g,
    p = s.players[i],
    f = factions[p.f],
    edit = s.mode === 'editor'
  const issue = (kind, type) => () => g.issue({ kind, type })
  const tool = (kind, type, id) => () => g.setTool(kind, type, id)
  if (a.kind === 'building')
    return (
      <>
        {a.type === 'hq' && !edit && (
          <Action
            title="Auto workers"
            sub={a.auto ? 'On' : 'Off'}
            tip="Maintain up to 10 workers"
            icon={Users}
            active={a.auto}
            onClick={issue('auto')}
          />
        )}
        {a.queue.length > 0 && (
          <Action
            title="Cancel last"
            sub={'+' + unitInfo(a.f, a.queue.at(-1).type).cost}
            tip="Remove the last order and refund its cost"
            icon={RotateCcw}
            onClick={issue('cancel')}
          />
        )}
        {!edit && a.type === 'lab' && (
          <>
            <Action
              title="Next tier"
              sub={p.tier >= 3 ? 'Max' : p.tier * 240}
              disabled={a.work > 0 || a.offline || p.tier >= 3 || p.stock < p.tier * 240}
              icon={MoveUpRight}
              tip={p.tier === 1 ? 'Unlock advanced production and heavy units' : 'Unlock elite units'}
              onClick={issue('research', 'tier')}
            />
            <Action
              title={f.perk}
              icon={Sparkles}
              tip={f.effect}
              sub={p.perk ? 'Done' : 200}
              disabled={a.work > 0 || a.offline || p.perk || p.stock < 200}
              onClick={issue('research', 'perk')}
            />
          </>
        )}
        {!edit && !a.up && ['wall', 'gate', 'tower'].includes(a.type) && (
          <Action
            title="Reinforce"
            icon={Shield}
            disabled={a.work > 0 || a.offline || p.stock < 50}
            sub={50}
            tip="Adds 180 HP and increases tower damage"
            onClick={issue('upgrade')}
          />
        )}
        {!edit && p.f === 1 && ['camp', 'works', 'depot', 'heater', 'lab'].includes(a.type) && (
          <Action title="Relocate" icon={Package} onClick={tool('pack', a.type, a.id)} />
        )}
        {a.type !== 'hq' && (
          <Action
            title="Dismantle"
            sub={'+' + Math.floor(buildings[a.type].cost * (edit ? 1 : 0.5))}
            icon={Minus}
            tip="Remove this structure and recover supplies"
            onClick={issue('remove')}
          />
        )}
      </>
    )
  const skills = sel.filter((e) => e.type >= 1 && e.type <= 7),
    remaining = Math.min(...skills.map((e) => (e.skill || 0) - s.t))
  const worker = sel.find((e) => e.type === 0)
  return (
    <>
      <Action title="Move" icon={Footprints} onClick={tool('move')} />
      <Action
        title="Attack move"
        sub="A"
        icon={Crosshair}
        onClick={tool('march')}
        tip="Advance and engage enemies along the route"
      />
      <Action
        title="Hold"
        sub="H"
        icon={Hand}
        active={sel.every((e) => e.hold)}
        onClick={issue('hold')}
        tip="Stand ground and attack in range"
      />
      <Action title="Stop" sub="S" icon={CircleStop} onClick={issue('stop')} />
      {!!skills.length && (
        <Action
          title="Surge"
          icon={Zap}
          tip="Boost movement and attack speed for 7s • frontline gains armor"
          sub={remaining > 0 ? Math.ceil(remaining) + 's' : '7s'}
          disabled={remaining > 0}
          onClick={issue('skill')}
        />
      )}
      {worker && (
        <Action
          title="Auto gather"
          sub={worker.auto ? 'On' : 'Off'}
          active={worker.auto}
          icon={Pickaxe}
          onClick={issue('auto')}
        />
      )}
      <Action title="Burn forest" icon={Flame} onClick={tool('burn')} tip="Select a tree to ignite" />
      <Action title="Collapse" tip="Target a bridge" icon={Fence} onClick={tool('break')} />
      {sel.some((e) => e.type === 8) && (
        <Action
          title={f.skills[p.branch]}
          sub={Math.ceil(p.cd) || 'F'}
          disabled={p.cd > 0}
          icon={Sparkles}
          tip={f.powers[p.branch]}
          onClick={issue('power')}
        />
      )}
    </>
  )
}
export function CommandDeck({ g }) {
  const [over, inspect] = useState(null)
  const { s, i } = g,
    p = s.players[i],
    f = p.f,
    edit = s.mode === 'editor'
  const sel = g.selected().filter((e) => visible(s, i, e)),
    a = sel[0],
    own = a?.p === i,
    all = playerUnits(s, i)
  const building = g.panel === 'build' || (edit && !own)
  const train = own && !edit ? trains[a.type] : null
  const itemType = building
    ? typeof over === 'string'
      ? over
      : g.tool?.type
    : train?.includes(over)
      ? over
      : null
  if (building) {
    const item = itemType ? structureInfo(f, itemType, edit) : null
    return (
      <div className="panel inspector construction">
        {item ? (
          <Preview item={item} reason={buildingReason(g, itemType)} />
        ) : (
          <div className="details intro">
            <small>Construction · Tier {progress[p.tier - 1]}</small>
            <strong>{edit ? 'Fortress defenses' : 'Build structures'}</strong>
            <p>
              {edit
                ? 'Place defenses within 10 tiles of the keep. Select a structure to remove it for a full refund.'
                : factions[f].build}
            </p>
            <p>Hover to inspect. Click to place. Drag walls or hold Shift to repeat.</p>
          </div>
        )}
        <div className="plans">
          {types.slice(1).map((type) => (
            <Tile
              key={type}
              item={structureInfo(f, type, edit)}
              count={s.entities.filter((e) => e.type === type && e.p === i).length}
              blocked={buildingReason(g, type)}
              active={type === g.tool?.type}
              inspect={inspect}
              choose={() => g.setTool('build', type)}
            />
          ))}
        </div>
      </div>
    )
  }
  const kind = a?.kind
  const item = typeof itemType === 'number' ? unitInfo(f, itemType) : null
  return (
    <div className={'panel inspector ' + (train ? 'production' : '')}>
      {!a ? (
        <Overview g={g} all={all} />
      ) : kind !== 'building' && kind !== 'troop' ? (
        <>
          <div className="details">
            <small>Terrain</small>
            <strong>{label(a)}</strong>
            {!!a.max && <Health value={a.hp} max={a.max} />}
          </div>
          <p>
            {
              {
                relay: 'Hold nearby ground for six seconds to capture heat and supplies.',
                ore: 'Assign workers here to gather ore.',
                bridge: 'Send troops to collapse a bridge or workers to restore it.',
                tree: 'Hide troops here, gather sap or burn the forest to expose enemies.',
                scrap: 'Recover salvage before it disappears.',
              }[a.kind]
            }
          </p>
        </>
      ) : (
        <>
          {item ? (
            <Preview item={item} reason={trainReason(g, a, item, all)} />
          ) : sel.length > 1 && sel.every((e) => e.kind === 'troop') ? (
            <Group g={g} units={sel} />
          ) : (
            <Inspect g={g} e={a} />
          )}
          {own ? (
            train ? (
              <div className="recruit">
                <div className="trainingCards">
                  {train
                    .filter((k) => k !== 8 || !all.some((e) => e.type === 8))
                    .map((k) => {
                      const recruit = unitInfo(f, k)
                      return (
                        <Tile
                          key={k}
                          item={recruit}
                          inspect={inspect}
                          blocked={trainReason(g, a, recruit, all)}
                          choose={() => g.issue({ kind: 'train', type: k })}
                        />
                      )
                    })}
                </div>
                <div className="utilities">
                  <span>
                    {a.queue.length
                      ? a.queue.length + ' queued · ' + Math.ceil(Math.max(0, a.queue[0].time)) + 's'
                      : 'Right-click to set rally'}
                  </span>
                  <Commands g={g} sel={sel} a={a} />
                </div>
              </div>
            ) : (
              <div className="commands">
                <Commands g={g} a={a} sel={sel} />
              </div>
            )
          ) : (
            <div className="foreign">
              <Flag />
              <strong>{factions[a.f].name}</strong>
              {p.team === s.players[a.p].team ? 'Ally' : 'Enemy'}
            </div>
          )}
        </>
      )}
    </div>
  )
}
