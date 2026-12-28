import { clamp } from './pose.js'

// Read a visible launch once, independently of the slower tactical clock.
// Commit to one answer and its exit step. Feints draw the same response,
// and a fast first jab can arrive before the opponent has time to move.
function defend(game, f, rival) {
  const { ai, time, difficulty, tuning } = game
  const cue = rival.attack ?? (rival.feint > 0.22 ? 'fake' : null)
  if (cue !== ai.seen) {
    ai.seen = cue
    if (
      cue &&
      !cue.interrupted &&
      !ai.defense &&
      ai.plan &&
      f.range < 1.59 &&
      (!f.attack || f.attack.age > f.attack.duration * 0.65)
    ) {
      const kind = cue.kind ?? 0
      const low = kind >= 4
      const recent = ai.pattern.slice(-4)
      const predictable = recent.length >= 3 && recent.every((k) => k >= 4 === low)
      const read = clamp(
        0.24 +
          tuning.defense * 0.72 +
          (predictable ? 0.24 : 0) +
          (rival.chain > 1 ? 0.11 : 0) -
          0.14 * f.fatigue -
          0.11 * (f.eyes[0].swelling + f.eyes[1].swelling),
        0,
        0.93,
      )
      if (game.random() < read) {
        const pick = game.random()
        const sequence = rival.chain >= 2
        const side = kind === 0 ? 1 : kind === 1 ? -1 : ai.circle
        let move = 'cover'
        if (low) move = 'low'
        else if (f.stamina > 9) {
          if (kind === 2 && pick < 0.72) move = 'roll'
          else if (kind === 3 || (sequence && pick < 0.52)) move = 'pull'
          else if (kind < 2 && pick < 0.8) move = 'slip'
        }
        const delay = Math.max(
          0.045,
          0.145 -
            0.023 * difficulty +
            game.random() * 0.04 -
            (predictable ? 0.046 : 0) -
            (sequence ? 0.02 : 0),
        )
        ai.defense = {
          side,
          move,
          start: time + delay,
          hold: move === 'roll' ? 0.45 : move === 'slip' ? 0.32 : 0.26,
        }
      }
    }
  }
  const response = ai.defense
  if (!response) return
  const { move, side, start, hold } = response
  const age = time - start
  if (age < 0) return ai.intent
  if (age >= hold + 0.22) {
    ai.defense = null
    ai.circle = side
    ai.think = 0
    ai.counterUntil = time + 0.36
    return
  }
  const pivot = age >= hold
  const dodge = move === 'roll' || move === 'slip'
  const slip = !pivot && dodge && !response.shifted && !f.attack && !f.slipTime && f.stun <= 0
  if (slip) response.shifted = true
  const pinned = Math.max(Math.abs(f.pos.x), Math.abs(f.pos.z)) > 2.43
  const direction = pinned ? ai.circle : side
  return {
    slip: slip ? side : 0,
    guard: !pivot && (move !== 'slip' || !response.shifted),
    body: move === 'low',
    forward: pinned ? 0.14 : pivot ? -0.12 : move === 'pull' ? -0.82 : dodge ? 0.04 : -0.3,
    strafe: direction * tuning.movement * (pivot ? 0.96 : dodge ? 0.37 : 0.17),
    lean: side * (pivot ? 0.87 : 0.35),
  }
}

// Plans persist across decisions, so a boxer circles the same way for
// several steps and has to commit to an entry before throwing.
export function decide(game, dt) {
  const f = game.f[game.cpu],
    rival = game.f[game.player],
    ai = game.ai,
    level = game.difficulty
  const tune = game.tuning,
    time = game.time,
    rnd = () => game.random()
  // Commit the opening line on the preparatory step. The lowered
  // shoulder gives a defender time to circle away or meet the shot.
  if (ai.pending) {
    if (f.stun > 0) {
      ai.pending = null
      ai.intent = {}
      ai.think = tune.think
    } else if (time < ai.pending.at) return ai.intent
    else {
      ai.intent = ai.pending.input
      ai.pending = null
      return ai.intent
    }
  }
  // Close the gap after a range-finder falls short. Do not queue
  // another combination from the same unproductive distance.
  if (f.attack?.missed && f.range > 1.22) {
    ai.enter = true
    ai.retreat = 0
  }
  if (f.range < 1.18) ai.enter = false
  const response = defend(game, f, rival)
  if (response) return response
  ai.think -= dt
  if (ai.think > 0) return ai.intent
  const d = f.pos.distanceTo(rival.pos)
  const last = ai.pattern.at(-1)
  const repeat = ai.pattern.length >= 3 && ai.pattern.slice(-3).every((k) => k >= 4 === last >= 4)
  const hurt = f.shock > 20 || f.stamina < 23
  const behind = level >= 2 && f.stats.damage < rival.stats.damage - 16
  const pinned = Math.max(Math.abs(f.pos.x), Math.abs(f.pos.z)) > 2.36
  const defense = clamp(
    tune.defense + (repeat ? 0.16 : 0) - f.eyes.reduce((n, e) => n + e.swelling * 0.12, 0),
  )
  if (time >= ai.changeAt) {
    ai.circle = rnd() < 0.5 ? 1 : -1
    ai.changeAt = time + 1.25 + rnd() * 1.72
    ai.plan = behind || rnd() < 0.36 ? 'press' : rnd() < 0.49 ? 'draw' : 'angle'
  }
  if (pinned) {
    // Choose the exit along the ropes that leads back into open space.
    ai.circle = f.pos.x * Math.cos(f.yaw) - f.pos.z * Math.sin(f.yaw) > 0 ? -1 : 1
  }
  const goal = ai.enter || ai.plan === 'press' ? 1.12 : ai.plan === 'draw' ? 1.43 : 1.28
  const circle = ai.circle
  const input = {
    forward: clamp((d - goal) * 3.6, -0.72, 0.88),
    strafe: circle * (pinned ? 0.76 : ai.plan === 'angle' ? 0.62 : 0.22),
    lean: circle * (ai.plan === 'draw' ? 0.85 : 0.44),
  }
  if (repeat && rnd() < defense * 0.47) {
    if (level && last < 4 && rnd() < 0.46) {
      input.slip = circle
      input.strafe = 0.66 * circle
      input.forward = 0.14
      ai.counterUntil = time + 0.64
    } else {
      input.guard = true
      input.body = level > 0 && last >= 4
      input.forward = pinned ? 0.12 : -0.32
    }
  } else if ((hurt && rnd() < 0.6) || ai.retreat > time) {
    input.forward = pinned ? 0.13 : -0.58
    input.guard = rnd() < 0.37 + 0.12 * level
    input.strafe = circle * (pinned ? 0.83 : 0.55)
    input.lean = -circle * 0.81
  } else if (
    !f.attack &&
    !f.queue.length &&
    f.stun <= 0 &&
    f.stamina > 6 &&
    d < (ai.enter ? 1.21 : 1.45) &&
    time >= ai.readyAt
  ) {
    const followFeint = ai.commitUntil > time
    const canFeint = !followFeint && d > 1.005 && time > ai.fakeAt && f.stamina > 23
    if (canFeint && rnd() < 0.27) {
      input.feint = true
      input.forward = 0.21
      ai.commitUntil = time + 0.85
      ai.fakeAt = time + 3.4 + rnd() * 2
      ai.think = 0.26 + tune.think * 0.31
    } else if (
      followFeint ||
      rnd() < tune.pressure + (behind ? 0.09 : 0) + (level >= 2 && ai.counterUntil > time ? 0.42 : 0)
    ) {
      const far = d > 1.21
      const basic = hurt || far || (!level && rnd() < 0.68)
      const close = d < 1.13
      const punch =
        d > 1.32
          ? 0
          : close && !basic && rnd() < 0.58
            ? rnd() < 0.5
              ? 2
              : 3
            : Math.floor(rnd() * (basic ? 2 : 4))
      const body =
        (d < 1.24 && level > 0 && rival.guard > 0.55 && rival.low < 0.4 && rnd() < 0.7) ||
        (d < 1.32 && rnd() < 0.15 + 0.04 * level)
      const taps = [{ punch, body }]
      if (d < 1.3 && level > 0 && f.stamina > 34 && rnd() < [0, 0.11, 0.31, 0.55][level]) {
        const follow = punch % 2 ? (close && rnd() < 0.63 ? 2 : 0) : close && rnd() < 0.45 ? 3 : 1
        taps.push({ punch: follow, body: !body && rnd() < 0.34 })
        if (level >= 2 && f.stamina > 56 && rnd() < (level === 3 ? 0.35 : 0.15))
          taps.push({ punch: follow % 2 ? (far ? 0 : 2) : 1, body: false })
      }
      input.taps = taps
      // Probe from the edge of range. A retreating target can beat the jab.
      input.forward = far ? (ai.plan === 'press' ? 0.68 : 0.32) : d > 1.1 ? 0.25 : 0
      input.strafe = circle * 0.09
      input.lean = (punch % 2 ? -1 : 1) * 0.28
      ai.commitUntil = 0
      ai.readyAt = time + tune.cooldown * (1 + 0.28 * rnd()) + 0.14 * (taps.length - 1)
      if (rnd() < 0.48) ai.retreat = time + 0.8 + 0.14 * taps.length
    }
  }
  input.forward *= tune.movement
  input.strafe *= tune.movement
  if (!input.feint) ai.think = tune.think * (0.84 + 0.36 * rnd())
  if (input.taps) {
    const lead = input.taps[0]
    lead.heading = f.yaw
    // Pick a cheek or the chin as the step starts. A slip, pull or
    // change of level during the tell can leave the glove in empty air.
    if (!lead.body) {
      const offset = rival.pose.head.clone().sub(rival.pos)
      const lateral = offset.x * Math.cos(f.yaw) - offset.z * Math.sin(f.yaw)
      const cheek = lead.punch === 3 ? 0 : (lead.punch % 2 ? -1 : 1) * 0.061
      lead.aim = { x: clamp(lateral + cheek, -0.225, 0.225), y: clamp(rival.pose.head.y, 1.42, 1.67) }
    }
    ai.pending = { at: time + [0.176, 0.135, 0.095, 0.061][level], input }
    const load = lead.punch % 2 ? -1 : 1
    ai.intent = {
      load,
      lean: -load * 0.6,
      forward: input.forward * 0.25,
      strafe: circle * 0.26 * tune.movement,
    }
  } else ai.intent = input
  return ai.intent
}
