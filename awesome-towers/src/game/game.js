import { Arena, near, v, core, raised } from './arena.js'
import {
  difficulties,
  difficultyKey,
  towers,
  enemies,
  loot,
  heroes,
  maps,
  blankProfile,
  waveTips,
  wavePlan,
  enemyHealth,
} from './content.js'
import {
  invested,
  upgradeCost,
  power,
  reach,
  mount,
  encode,
  decode,
  proposal,
  center,
} from './build.js'
import { body, movePlayer, damage, field, updateTower } from './combat.js'

// Keep specialists visible side by side on the broad lower road. The gate,
// rift and crystal positions stay fixed, as do ledges and narrow walkways.
const formation = {
  runner: 1.12,
  drone: -0.25,
  raider: 0.66,
  sapper: 0.45,
  mender: 1.32,
  gunner: -1.06,
  drake: -0.94,
  brute: -0.28,
}
export class Game {
  constructor(map = 0, profile = blankProfile(), resume = false) {
    this.profile = profile
    const saved = resume ? profile.checkpoint : null
    this.map = saved?.map ?? map
    this.difficulty = difficultyKey(saved?.difficulty ?? profile.difficulty)
    this.rules = difficulties[this.difficulty]
    this.runes = saved?.runes ?? 0
    this.waveRunes = 0
    this.arena = new Arena(this.map)
    this.wave = saved?.wave ?? 0
    this.arena.shift(this.wave)
    this.hero = saved?.hero ?? 2
    this.cash = saved?.cash ?? 275
    this.core = saved?.core ?? 500
    this.kills = saved?.kills ?? 0
    this.towers = saved?.towers.map(decode) ?? []
    this.nextId = Math.max(0, ...this.towers.map((t) => t.id)) + 1
    this.history = []
    this.player = {
      p: v(0, 0, 12),
      hp: 150,
      dead: 0,
      attack: 0,
      special: 0,
      travel: 0,
      walk: 0,
      swing: 0,
      vy: 0,
      hurt: 0,
    }
    this.phase = 'build'
    this.foes = []
    this.fields = []
    this.drops = []
    this.effects = []
    this.yaw = 0
    this.pitch = -0.125
    this.hazard = true
    this.time = 0
    this.shake = 0
    this.sound = () => {}
    this.save = () => {}
    this.reward = null
    this.message(waveTips[this.wave], 4)
  }
  message(text, time = 2) {
    this.toast = text
    this.toastTime = time
  }
  fx(kind, p, color, r, end, source) {
    if (this.effects.length > 155) return
    const duration =
      kind === 'ring'
        ? 0.46
        : kind === 'burst'
          ? 0.39
          : kind === 'beam'
            ? 0.24
            : kind === 'hammer'
              ? 0.32
              : 0.19
    this.effects.push({
      kind,
      source,
      p: p.clone(),
      color,
      r,
      end: end?.clone(),
      life: duration,
      duration,
    })
  }
  has(item) {
    const l = loot[item]
    return this.profile.gear[l.owner][l.slot] === item
  }
  equip(item) {
    if (this.phase !== 'build' || !this.profile.items.includes(item)) return
    const l = loot[item]
    this.profile.gear[l.owner][l.slot] = this.has(item) ? -1 : item
    this.save()
  }
  swap(hero) {
    if (this.phase !== 'build' || !heroes[hero]) return
    this.hero = hero
    Object.assign(this.player, { dash: null, special: 0, travel: 0, attack: 0 })
    this.fx('burst', raised(this.player.p), heroes[hero].color, 2)
    this.sound('place')
  }
  checkpoint() {
    const { map, wave, core, cash, kills, hero } = this
    this.profile.checkpoint = {
      map,
      difficulty: this.difficulty,
      runes: this.runes,
      wave,
      core,
      cash,
      kills,
      hero,
      towers: this.towers.map(encode),
    }
    this.save()
  }
  record() {
    if (this.phase === 'build') {
      this.history.push({ runes: this.runes, cash: this.cash, towers: this.towers.map(encode) })
      if (this.history.length > 100) this.history.shift()
    }
  }
  undo() {
    const last = this.history.pop()
    if (last && this.phase === 'build') {
      this.runes = last.runes
      this.cash = last.cash
      this.towers = last.towers.map(decode)
      this.message('Build undone')
      this.sound('ui')
    }
  }
  place(plan, moving = null) {
    if (!plan || plan.reason || this.player.dead || (moving && this.phase !== 'build')) return null
    const { t } = plan
    if (!moving && (this.cash < towers[t.type].cost || Math.floor(t.type / 4) !== this.hero))
      return null
    this.record()
    let result = moving
    if (moving) {
      moving.p.copy(t.p)
      moving.n.copy(t.n)
    } else {
      result = mount(t.type, t.p, t.n, this.nextId++)
      this.towers.push(result)
      this.cash -= towers[t.type].cost
    }
    this.fx('ring', raised(t.p, 0.1), 0x5bfaff, 2)
    this.sound('place')
    return result
  }
  merge(t) {
    if (!this.towers.includes(t) || this.player.dead) return
    const pair = proposal(this, t)
    if (!pair || pair.other.disabled > 0 || t.disabled > 0) return
    this.record()
    const { other, result } = pair
    result.id = this.nextId++
    this.runes += invested(t) + invested(other) - invested(result)
    result.hp = Math.round(
      (towers[result.type].hp * (t.hp + other.hp)) / (towers[t.type].hp + towers[other.type].hp),
    )
    this.towers = this.towers.filter((o) => o !== other && o !== t)
    this.towers.push(result)
    this.message(towers[result.type].name + ' forged')
    this.fx('burst', center(result), 0xffdb85, 3)
    this.sound('win')
    return result
  }
  upgrade(t) {
    if (
      !t ||
      this.player.dead ||
      !this.towers.includes(t) ||
      !['build', 'fight'].includes(this.phase)
    )
      return false
    const cost = upgradeCost(t)
    if (cost === null || this.runes < cost) {
      this.message(cost === null ? 'Already at maximum level' : 'Need ' + cost + ' runes')
      return false
    }
    this.record()
    this.runes -= cost
    t.level++
    this.fx('burst', center(t), 0xe697ff, 2)
    this.message(towers[t.type].name + ' · Level ' + t.level)
    this.sound('win')
    return true
  }
  repair(t) {
    if (!t || this.player.dead) return
    const amount = Math.min(this.cash * 6, towers[t.type].hp - t.hp, 120)
    if (amount <= 0) {
      this.message(this.cash ? 'Already at full health' : 'Not enough shards')
      return
    }
    this.record()
    t.hp += amount
    this.cash -= Math.ceil(amount / 6)
    this.fx('burst', center(t), 0x65ffbc, 1.4)
    this.sound('place')
  }
  sell(t) {
    if (!t || this.phase !== 'build' || !this.towers.includes(t)) return
    this.record()
    this.cash += Math.floor((towers[t.type].cost * t.hp) / towers[t.type].hp)
    this.runes += invested(t)
    this.towers.splice(this.towers.indexOf(t), 1)
    this.sound('ui')
  }
  start() {
    if (this.phase !== 'build') return
    this.checkpoint()
    this.phase = 'fight'
    this.history.length = 0
    this.hazard = this.map !== 0 || !this.arena.bridge.off
    this.spawnTime = 0.7
    this.plan = wavePlan(this.map, this.wave, this.rules)
    this.count = this.plan.gate.length
    this.waveRunes = 0
    this.gateLeft = this.count
    this.breaches = this.plan.rifts.length
    this.remaining = this.count + this.breaches * 2
    this.breachTime = 3.6
    this.message(waveTips[this.wave], 4)
    this.sound('wave')
  }
  spawn(type, lane, sign = 1) {
    const path = this.arena.route(lane, sign)
    if ((lane === 'low' || lane === 'rift') && !this.arena.flooded && formation[type]) {
      for (const p of path.slice(1, -1)) {
        if (this.map === 3 && p.z < 0) continue
        const spread = p.clone()
        spread.x += sign * formation[type]
        if (this.arena.clear(spread, 0.85)) p.copy(spread)
      }
    }
    const { speed, amount } = enemies[type]
    const life = enemyHealth(type, this.map, this.wave, this.rules)
    const e = {
      id: this.nextId++,
      type,
      lane,
      sign,
      path,
      index: 1,
      p: path[0].clone(),
      hp: life,
      max: life,
      speed: speed * (1 + this.wave * 0.045) * (lane === 'high' ? 1.18 : 1),
      loot: Math.round(amount * this.rules.shards),
      age: 0,
      flash: 0,
      cd: 0,
      stun: 0,
      freeze: 0,
      oil: 0,
      burn: 0,
      poison: 0,
      yaw: 0,
      stride: 0,
      strike: 0,
      heal: 0,
    }
    if (type === 'boss')
      e.armor = [[180], [240], [145, 145], [165, 165], [125, 125, 125]][this.map].map((n) =>
        Math.round(n * this.rules.hp),
      )
    this.foes.push(e)
    return e
  }
  // Flanking pairs are counted up front, but appear independently of the gate packs.
  // The warning, route preview and spawn all use the same two positions.
  breach(dt) {
    if (!this.breaches) return
    const time = this.breachTime
    this.breachTime -= dt
    if (time > 2.5 && this.breachTime <= 2.5) {
      this.message(
        this.arena.flooded
          ? 'Rifts opening on the upper crossing!'
          : 'Rifts opening on the main road!',
        2.4,
      )
      this.sound('wave')
    }
    if (this.breachTime > 0) return
    for (const sign of [-1, 1]) {
      const type = this.plan.rifts[this.plan.rifts.length - this.breaches][sign === 1 ? 1 : 0]
      const e = this.spawn(type, 'rift', sign)
      this.fx('burst', raised(e.p, 0.5), 0xff6020, 2)
      this.remaining--
    }
    this.breaches--
    this.breachTime = 7.5
  }
  spawnNext() {
    const i = this.count - this.gateLeft,
      w = this.wave
    const type = this.plan.gate[i]
    let lane = type === 'climber' ? 'climb' : this.arena.lanes()[i % 3]
    if (type === 'boss') {
      lane = 'low'
      this.message(maps[this.map].tip, 5)
    }
    this.spawn(type, lane, i % 2 ? 1 : -1)
    this.gateLeft--
    this.remaining--
    this.spawnTime =
      i % 4 === 3 ? Math.max(1.1, 2.05 - w * 0.15 - this.map * 0.12) : w < 2 ? 0.52 : 0.36
  }
  trigger() {
    if (!this.hazard || this.phase !== 'fight' || this.player.dead) return
    this.hazard = false
    this.sound('slam')
    this.shake = 0.45
    const a = this.arena
    a.drop = true
    this.hazardTime = 1.7
    if (this.map === 0) {
      a.bridge.off = true
      for (const e of this.foes) {
        if (e.lane !== 'high') continue
        if (e.index < 4) {
          e.path = a.route('high', e.sign)
        } else if (e.index === 4) {
          const x = Math.max(-a.side + 3.2, Math.min(a.side - 3.2, e.p.x))
          e.path = [e.p.clone(), v(x, 0, -10), ...a.route('low', e.sign).slice(2)]
          e.index = 1
          e.falling = true
          damage(this, e, 85)
        }
      }
      this.message('Bridge down · Attackers diverted')
    } else if (this.map === 1) {
      for (const e of this.foes)
        if (e.p.y < 2) {
          e.stun = 3
          damage(this, e, 95)
          if (!e.armor) {
            e.p.z = Math.max(-26, e.p.z - 3)
            this.fx('burst', e.p, 0x84eeff, 2)
          }
        }
      this.message('Floodgates open · Lower lanes swept')
    } else if (this.map === 2) {
      for (const e of this.foes)
        if (Math.abs(e.p.z - a.cross) < 7) {
          damage(this, e, 245)
          e.stun = 3
        }
      this.message('Chandeliers fell across the central crossing')
    } else if (this.map === 3) {
      for (const e of this.foes) {
        damage(this, e, 95, 'ice')
        if (!e.armor) e.freeze = 4.5
        this.fx('burst', body(e), 0x97faff, 1.9)
      }
      this.message('Blizzard · Attackers frozen for 4.5 seconds')
    } else {
      for (const vent of a.vents) {
        field(this, vent, 4, 6)
        for (const e of this.foes) if (near(e.p, vent, 4)) damage(this, e, 195, 'fire')
      }
      this.message('Eruption · The vents burn for six seconds')
    }
  }
  hurtPlayer(amount) {
    const p = this.player
    if (p.hurt > 0 || p.dead) return
    p.hp -= amount
    p.hurt = 0.65
    this.shake = 0.16
    if (p.hp <= 0) {
      p.dead = 4
      p.dash = null
      this.message('Reviving at the crystal…', 4)
    }
  }
  advance(e, dt) {
    if (e.freeze <= 0) e.age += dt
    for (const key of ['cd', 'strike', 'heal', 'flash', 'freeze', 'burn', 'oil', 'stun', 'poison'])
      e[key] -= dt
    if (e.burn > 0 || e.poison > 0) damage(this, e, 21 * dt, 'tick')
    if (e.hp <= 0 || e.freeze > 0 || e.stun > 0) return
    const here = body(e)
    if (e.type === 'mender' && e.heal <= 0) {
      const ally = this.foes.find(
        (other) =>
          other !== e &&
          !other.armor &&
          other.hp > 0 &&
          other.hp < other.max &&
          near(here, body(other), 5.5) &&
          this.arena.sight(here, body(other)),
      )
      if (ally) {
        ally.hp = Math.min(ally.max, ally.hp + Math.ceil(ally.max * 0.14))
        e.heal = 3
        e.strike = 0.42
        this.fx('beam', here, enemies.mender.color, 0.11, body(ally))
        this.fx('ring', raised(ally.p, 0.25), enemies.mender.color, 1.4)
      } else e.heal = 0.22
    }
    const target =
      e.type !== 'drake' &&
      this.towers.find(
        (t) =>
          t.hp > 0 &&
          t.disabled <= 0 &&
          (e.type === 'sapper'
            ? near(here, center(t), 11)
            : e.type === 'gunner'
              ? near(here, center(t), 13)
              : [0, 13].includes(t.type) && near(here, center(t), 2.3 * reach(t))) &&
          this.arena.sight(here, center(t)),
      )
    if (target) {
      const dest = center(target)
      e.yaw = Math.atan2(dest.x - e.p.x, dest.z - e.p.z)
      if (e.type === 'sapper') {
        e.strike = 0.42
        e.link = target
        target.disabled = 6
        e.stun = 1.8
        this.fx('beam', here, 0xcb66ff, 0.13, dest)
        this.message('Sapper! Destroy it to restore power', 1.6)
      } else if (e.cd <= 0) {
        e.strike = 0.42
        if (e.type === 'gunner' && [0, 13].includes(target.type) && this.has(3)) {
          damage(this, e, 60 * power(target))
          this.fx('beam', dest, 0x80eaff, 0.11, here)
        } else {
          target.hp -= Math.round(
            (e.armor ? 88 : e.type === 'gunner' ? 39 : e.type === 'raider' ? 44 : 22) *
              this.rules.attack,
          )
          this.fx('beam', here, 0xff533d, 0.07, dest)
        }
        if (target.type === 13) damage(this, e, 25 * power(target), 'ice')
        if (target.type === 0)
          damage(this, e, 3 * (target.level - 1), this.has(15) ? 'ice' : 'normal')
        e.cd = 1.15
      }
      return
    }
    if (e.cd <= 0 && near(here, raised(this.player.p), e.armor ? 6 : 2.6)) {
      e.strike = 0.42
      this.hurtPlayer(Math.round((e.armor ? 44 : 17) * this.rules.attack))
      e.cd = 1.2
    }
    const goal = e.path[e.index]
    const d = goal.clone().sub(e.p)
    if (d.lengthSq() < 0.02) {
      e.p.copy(goal)
      e.index++
      e.falling = false
      if (e.index === e.path.length) {
        if (e.cd <= 0) {
          e.strike = 0.42
          this.core = Math.max(
            0,
            this.core -
              Math.round((e.armor ? 75 : e.type === 'brute' ? 26 : 12) * this.rules.attack),
          )
          this.fx('beam', here, 0xff6821, 0.14, raised(core, 2))
          this.shake = 0.2
          this.sound('hit')
          e.cd = 1
        }
        e.index--
      }
    } else {
      e.stride += dt * e.speed * (e.oil > 0 ? 0.43 : 1)
      e.yaw = Math.atan2(d.x, d.z)
      e.p.add(
        d.setLength(Math.min(d.length(), dt * (e.falling ? 13 : e.speed * (e.oil > 0 ? 0.43 : 1)))),
      )
    }
  }
  finish() {
    // All rune drops bank on a successful defense, even on the final kill.
    for (const drop of this.drops) this.runes += drop.runes
    // Only a quarter of uncollected shards return with the end-of-wave grant.
    this.cash += Math.floor(this.drops.reduce((sum, d) => sum + d.amount, 0) / 4) + 60
    this.drops = []
    this.fields = []
    this.hazardTime = 0
    for (const t of this.towers) {
      t.disabled = 0
      t.cd = 0
    }
    const index = this.map * 4 + [0, -1, 1, -1, 2, 3][this.wave]
    this.reward = null
    if (![1, 3].includes(this.wave) && !this.profile.items.includes(index)) {
      this.profile.items.push(index)
      this.reward = loot[index]
    }
    if (this.wave === 5) {
      this.phase = 'victory'
      this.profile.unlocked = Math.max(
        this.profile.unlocked,
        Math.min(maps.length - 1, this.map + 1),
      )
      if (!this.profile.cleared.includes(this.map)) this.profile.cleared.push(this.map)
      this.profile.checkpoint = null
      this.save()
      this.sound('win')
      return
    }
    this.wave++
    this.arena.shift(this.wave)
    this.hazard = true
    this.phase = 'build'
    Object.assign(this.player, { hp: 150, dead: 0, dash: null, p: v(0, 0, 12), vy: 0, hurt: 0 })
    this.yaw = 0
    this.pitch = -0.125
    this.sound('win')
    this.checkpoint()
    this.message(this.arena.changed ? maps[this.map].shift : 'Main crossing restored', 4)
  }
  step(dt, input = {}) {
    if (this.phase === 'lost' || this.phase === 'victory') return
    this.time += dt
    this.toastTime -= dt
    this.shake = Math.max(0, this.shake - dt)
    this.hazardTime = Math.max(0, (this.hazardTime || 0) - dt)
    this.effects = this.effects.filter((f) => (f.life -= dt) > 0)
    movePlayer(this, dt, input)
    if (this.phase !== 'fight') return
    this.breach(dt)
    this.spawnTime -= dt
    if (this.spawnTime <= 0 && this.gateLeft > 0) this.spawnNext()
    for (const t of this.towers) t.disabled = Math.max(0, t.disabled - dt)
    for (const e of this.foes) this.advance(e, dt)
    this.towers = this.towers.filter((t) => t.hp > 0)
    for (const t of this.towers) updateTower(this, t, dt)
    for (const f of this.fields) {
      f.life -= dt
      for (const e of this.foes) if (near(f.p, e.p, f.r)) damage(this, e, 34 * dt * f.power, 'fire')
    }
    this.fields = this.fields.filter((f) => f.life > 0)
    this.foes = this.foes.filter((e) => {
      if (e.hp <= 0 && e.link) e.link.disabled = 0
      return e.hp > 0
    })
    this.drops = this.drops.filter((d) => {
      if (!near(d.p, this.player.p, 3) || this.player.dead) return true
      this.cash += d.amount
      this.runes += d.runes
      if (d.runes)
        this.message(
          '+' + d.runes + ' rune' + (d.runes > 1 ? 's' : '') + ' · Aim at a tower and press U',
          1.3,
        )
      this.player.hp = Math.min(150, this.player.hp + 7)
      this.sound('coin')
      return false
    })
    if (this.core <= 0) {
      this.phase = 'lost'
      this.sound('lost')
    } else if (!this.foes.length && !this.remaining) this.finish()
  }
}
