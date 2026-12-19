import { useState } from 'react'
import { X, Anvil, Tent, TreePine, ChevronRight } from 'lucide-react'
import { factions, types } from './game/catalog'
import { unitInfo, structureInfo, progress } from './game/intel'
import { Mini } from './Mini'
export function Portrait({ f }) {
  return <div className="portrait" style={{ backgroundPosition: f * 50 + '% center' }} />
}
export function Crest({ f, size = 23 }) {
  const Icon = [Anvil, Tent, TreePine][f]
  return <Icon size={size} color={factions[f].color} />
}
export function Box({ title, kicker, close, children, wide = false }) {
  return (
    <div className="shade">
      <section role="dialog" aria-label={title} className={'box ' + (wide ? 'wide' : '')}>
        <header>
          <div>
            <small>{kicker}</small>
            <h2>{title}</h2>
          </div>
          <button className="square" onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}
export function Settings({ config, setConfig, close }) {
  return (
    <Box title="Settings" kicker="Preferences" close={close}>
      {['music', 'sound'].map((k, i) => (
        <label className="setting" key={k}>
          {i ? 'Sound effects' : 'Music'}
          <input
            type="range"
            min="0"
            max="100"
            value={config[k]}
            onChange={(e) => setConfig({ ...config, [k]: Number(e.target.value) })}
          />
          <b>{config[k]}%</b>
        </label>
      ))}
      <label className="setting">
        Graphics
        <select
          value={config.low ? 'low' : 'high'}
          onChange={(e) => setConfig({ ...config, low: e.target.value === 'low' })}
        >
          <option value="high">High • shadows</option>
          <option value="low">Performance</option>
        </select>
      </label>
      <p>Graphics changes take effect on the next deployment.</p>
      <button className="gold full" onClick={close}>
        Done <ChevronRight />
      </button>
    </Box>
  )
}
function Roster({ f }) {
  const [units, showUnits] = useState(true)
  const entries = units
    ? Array.from({ length: 9 }, (_, i) => unitInfo(f, i))
    : types.map((t) => structureInfo(f, t))
  return (
    <>
      <div className="tabs">
        <button className={units ? 'on' : ''} onClick={() => showUnits(true)}>
          Units
        </button>
        <button className={units ? '' : 'on'} onClick={() => showUnits(false)}>
          Buildings
        </button>
      </div>
      <div className="roster" key={f + (units ? 'units' : 'buildings')}>
        {entries.map((u) => (
          <article key={u.type}>
            <Mini f={f} type={u.type} />
            <div>
              <h3>
                {u.name}{' '}
                <span>
                  {u.category} · Tier {progress[u.tier - 1]}
                </span>
              </h3>
              <div>
                {u.hp} HP{' '}
                {units ? (
                  <>
                    {' '}
                    · {u.dmg} damage · {u.range} range · {u.speed} speed · {u.via}
                  </>
                ) : (
                  <>
                    {' '}
                    · {u.size} × {u.size} tiles
                  </>
                )}
              </div>
              <div>{u.desc}</div>
            </div>
            <div className="price">
              {u.cost ? (
                <>
                  {u.cost} {factions[f].resource}
                  <br />
                  {u.time ? Math.ceil(u.time) + 's' : 'Instant'}
                </>
              ) : (
                'Starting base'
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
const topics = ['Controls', 'Survival', 'Factions']
export function Guide({ close, start }) {
  const [topic, set] = useState(0),
    [f, choose] = useState(0)
  const faction = factions[f]
  return (
    <Box wide title="Field manual" kicker="Command reference" close={close}>
      <div className="tabs">
        {topics.map((t, j) => (
          <button key={t} className={topic === j ? 'on' : ''} onClick={() => set(j)}>
            {t}
          </button>
        ))}
      </div>
      {topic === 0 ? (
        <div className="controls">
          {[
            ['Select / group', 'Click or drag a box • Shift adds • double-click selects a type'],
            ['Give orders', 'Right-click ground, an enemy or a work site • Shift queues orders'],
            ['Attack-move', 'Tap A or M, then click a destination • right-click the minimap'],
            ['Hold / stop', 'H holds position • tap S or X to stop'],
            ['Control groups', 'Ctrl + 0–9 assigns • number selects'],
            ['Camera', 'Hold WASD or arrows • middle drag • Q / E rotate • scroll to zoom'],
            ['Build', 'B opens construction • drag walls • Shift repeats • Esc cancels'],
            ['Commander', 'F activates power • click the portrait for doctrines'],
            ['Production', 'Select a facility to train • right-click ground to set a rally point'],
            ['Unit labels', 'V shows names and health bars • hover a troop to see its role'],
            [
              'Combat',
              'Cyan trails are allied, orange are hostile and green restores health. Red numbers show allied losses.',
            ],
            ['Logistics', 'L shows supply links and active gathering routes'],
            ['Alerts / menu', 'Space centers the last alert • Esc opens the menu'],
          ].map(([k, v]) => (
            <div key={k}>
              <b>{k}</b>
              <span>{v}</span>
            </div>
          ))}
        </div>
      ) : topic === 1 ? (
        <div className="text">
          <h3>Hold the heat relays</h3>
          <p>
            Move troops within three tiles of a gold relay for six uncontested seconds. Each relay adds
            two supplies per second and provides warmth. Destroy the rival headquarters or hold two
            relays for 90 continuous seconds during the final storm at 15:00. Relay time, then
            headquarters health, break ties at 20:00.
          </p>
          <h3>Read the weather</h3>
          <p>
            Snow reduces speed and vision. Cross the river in deep freeze. Seek shelter within six tiles
            of a heater or relay, or nine of home, before eight seconds of blizzard exposure. Leave the
            ice before thaw ends or lose 30% health.
          </p>
          <h3>Exploit the terrain</h3>
          <p>
            High ground increases range and damage. Attack from behind for a bonus. Pines conceal troops.
            Scouts and towers detect ambushes and snares. Use the torch or collapse orders to clear trees
            and break bridges. Workers can right-click ruins to repair, wrecks to salvage, and allied
            construction to assist.
          </p>
          <h3>Last stand</h3>
          <p>
            In survival, hold either headquarters against escalating waves. Every fifth wave includes
            elites. The world pauses when you leave. In raids, bring down the enemy keep in four minutes.
            Remaining troops and destroyed structures earn points.
          </p>
        </div>
      ) : (
        <>
          <div className="tabs">
            {factions.map((a, j) => (
              <button key={j} className={f === j ? 'on' : ''} onClick={() => choose(j)}>
                {a.name}
              </button>
            ))}
          </div>
          <div className="bio">
            <Portrait f={f} />
            <div>
              <h3>{faction.hero}</h3>
              <p>
                {faction.lore} {faction.build}
              </p>
              <b>{faction.perk}</b> • {faction.effect}
            </div>
          </div>
          <Roster f={f} />
        </>
      )}
      {start && (
        <button className="gold full" onClick={start}>
          Play tutorial <ChevronRight />
        </button>
      )}
    </Box>
  )
}
