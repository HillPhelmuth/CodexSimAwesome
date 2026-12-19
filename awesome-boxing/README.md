# Ringside

Play a three-round heavyweight exhibition as Marcus Cole or Rafael Vega against an adaptive computer opponent. Each round lasts 90 seconds. The two 20-second breaks let you direct your cutman.

![In-engine broadcast view of Cole and Vega](gameplay.png)

## Play locally

Use Node.js 22.13+ or 24 LTS and a desktop browser with WebGL 2 and hardware acceleration. From this directory run

```sh
npm ci
npm run dev
```

Open the local URL that Vite prints. Choose **Fight now** to box as Cole, **Select fighter** to change corners, or **Difficulty** to adjust your opponent. New games default to **Easy**. Press **Enter** to skip the entrances. The fighters face one another automatically.

All models, sounds, fonts and textures load locally. The first bout loads the arena and WebAssembly physics module. Rematches reuse the loaded assets. For deployment, run `npm run build` and serve `dist/` at the site root with an HTTP server. Use `npm run preview` to check it locally.

### Controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Step in / back out | W / S | Left stick up / down |
| Circle left / right | A / D | Left stick left / right |
| Jab / cross | J / K | X / Y |
| Hook / uppercut | U / I | A / B |
| Aim punches at the body | Hold Shift | Hold LT |
| High guard | Hold Space | Hold RT |
| Body guard | Hold Shift + Space | Hold LT + RT |
| Slip left / right | Tap Q / E | LB / RB |
| Toggle broadcast / first person | C | Click right stick |
| Pause / resume | Esc | Start |
| Skip walk or replay | Enter | A |
| Navigate / select / back | Arrows / Enter / Esc | D-pad / A / B |

Tap once per punch. Step in with **W** and tap **J K J** quickly for a jab, cross and second jab. Tap **J J** for a double jab. You can queue two follow-ups while the first punch is in progress. Each press remembers whether you were aiming at the body. Raising your guard or tapping a slip clears waiting punches.

Watch the thin gold stamina bar under your health. Plant your feet for a hard cross or hook. Mix in body shots to drain your rival’s stamina. When your opponent covers up, switch targets or step out and release guard to recover faster.

### Between rounds and scoring

Repeated impacts to one side cause bruising, swelling and cuts around that eye. Swelling narrows the screen, especially in first person. Pick **Swelling** for the enswell, **Bleeding** for Vaseline or **Recovery** for ice and extra rest. If you wait six seconds, the corner chooses based on your condition. **Next round** preserves the treatment even if you skip its animation.

The count and recovery are automatic. A fighter who stays down loses by KO. Severe eye damage or three knockdowns in a round can cause a TKO. A stoppage triggers slow-motion playback of the recorded poses. If both fighters go the distance, one ten-point-style scorecard weighs damage, clean punches, blocks and knockdowns. Tied totals produce a draw.

### Settings

Choose **Difficulty** on the main menu or pause with **Esc** to change it during a bout. The round clock and both fighters’ condition stay intact. The game saves your selection in this browser under `ringside-settings`.

| Level | What to expect |
| --- | --- |
| Easy | Slower single attacks, longer openings, 48% incoming damage and faster stamina recovery |
| Rookie | More pressure and defense, 74% incoming damage and a smaller recovery bonus |
| Contender | Full damage, occasional combinations and counters to repeated attacks |
| Champion | Frequent combinations, faster decisions and aggressive counters |

Auto graphics adjusts resolution and scene detail. Try Performance on slower GPUs. You can switch off blood, mute the mix, or turn ringside flashes and camera shake down to zero. Losing window focus pauses play.

## Verification

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

The simulation tests include full-length rounds. The Playwright checks use the built files, shorten clocks for transitions and write screenshots into `.cache/`. They use installed Chrome and Edge in their standard Windows locations. Elsewhere set `BROWSER_PATH` to a Chromium executable or install Playwright Chromium with `npx playwright install chromium`.

## How the fight works

- `src/game.js` runs combat at 120 Hz. Glove sweeps test high and low guards and head or torso contact. Rotation, velocity, stance, angle and fatigue contribute to impact.
- `src/exchange.js` handles buffered combinations and separate spring responses for the head, trunk and guard. `src/difficulty.js` sets the opponent’s pace and the player’s recovery.
- `src/pose.js` blends retargeted motion capture with world-space foot plants, toe pivots and staggered hip, shoulder and wrist timing. `src/actor.js` maps poses onto skinned rigs and drives face shapes, skin displacement, sweat and injuries.
- `src/fall.js` starts a Rapier jointed rigid-body simulation from the impact pose. Punch location and impulse influence the fall. Getting up blends back to the standing rig.
- `src/arena.js` manages the cameras, sprung ropes, canvas marks, sweat and blood particles, corner tools, fog and light shafts. `src/audio.js` mixes local recordings and synthesized low-frequency impacts.
- `src/anatomy.js`, `src/skin.js` and `src/groom.js` shape and shade the fighters. `src/leather.js` and `src/fabric.js` define the equipment materials. `src/optics.js` renders the stands separately from the ring, controls depth of field and builds the reflection environment.
- `src/runtime.js` handles input, preferences and timing. React draws the menus and broadcast graphics.

The [title art](preview.png) and publicity portraits are still images. The live fighters are 3D characters with photographic textures mapped across the head, body, gloves, trunks and boots. Their muscles, hair, skin highlights and injuries move with the geometry. The broadcast camera tightens at punching distance and widens as the fighters move or separate. Press **C** for a [first-person view](first-person.png). Skin ripples, tissue damage, fatigue, rope tension and lighting are gameplay approximations. The cutman appears as a gloved hand and tools in close-up. The fighters share the same basic moveset.

See [artwork and asset sources](ART.md) and [distribution credits](public/credits.txt).
