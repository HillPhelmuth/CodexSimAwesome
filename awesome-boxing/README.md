# Ringside

Play a three-round heavyweight exhibition as Marcus Cole or Rafael Vega against an adaptive computer opponent. Each round lasts 90 seconds. The two 20-second breaks let you direct your cutman.

![In-engine broadcast view of Cole and Vega](gameplay.png)

[Watch a 13-second gameplay sample with sound](ringside-gameplay.mp4). Scripted inputs drive both boxers through a feint, a blocked jab, a slip, a combination and an uppercut. The game simulates the fall, count and return to action.

[Watch the new first-person sample with sound](first-person-gameplay.mp4). Both fighters use scripted inputs in the live game. The opening exchange shows how the gloves frame the opponent during a block. The camera follows the first part of the fall before switching to the count.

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
| Feint a jab | F | Click left stick |
| Aim punches at the body | Hold Shift | Hold LT |
| High guard | Hold Space | Hold RT |
| Body guard | Hold Shift + Space | Hold LT + RT |
| Slip left / right | Tap Q / E | LB / RB |
| Roll under a hook | Hold Space, tap Q or E | Hold RT, tap LB or RB |
| Pull back behind high guard | Hold Space + S | Hold RT and move back |
| Toggle broadcast / first person | C | Click right stick |
| Pause / resume | Esc | Start |
| Skip walk or replay | Enter | A |
| Navigate / select / back | Arrows / Enter / Esc | D-pad / A / B |

Tap **F** to show the lead hand without committing to a punch. Circle to take your head off the centerline or slip with **Q** or **E** and counter on the way back.

Tap once per punch. Step in with **W** and tap **J K J** quickly for a jab, cross and second jab. Tap **J J** for a double jab. You can queue two follow-ups while the first punch is in progress. Each press remembers whether you were aiming at the body. Raising your guard or tapping a slip clears waiting punches.

Watch the thin gold stamina bar under your health. Long flurries cost more with each follow-up, and a missed punch takes extra effort to stop. Step out and release your guard between combinations to recover. Body punches reduce your rival’s stamina, slow recovery and briefly make it harder to move.

Watch for the opponent’s shoulder to dip before an attack. Slip outside the straight, roll under a hook or pull back out of range. The opponent learns to anticipate repeated head or body shots. Try a feint to draw out the defense, then change levels before the opponent pivots away.

### Between rounds and scoring

Repeated impacts to one side cause bruising, swelling and cuts around that eye. Swelling narrows the screen, especially in first person. Pick **Swelling** for the enswell, **Bleeding** for Vaseline or **Recovery** for ice and extra rest. If you wait six seconds, the corner chooses based on your condition. **Next round** preserves the treatment even if you skip its animation.

In first person you see the opening of a knockdown through your boxer’s eyes, whether you land the punch or take it. The view then cuts to the elevated camera. The count and recovery are automatic. The standing boxer walks to a white neutral corner. If the downed boxer beats the count, both return to punching distance. The round clock and punch inputs stay paused until the “Back to center” banner clears. A fighter who stays down loses by KO. Severe eye damage or three knockdowns in a round can cause a TKO. A stoppage triggers slow-motion playback of the recorded poses. If both fighters go the distance, one ten-point-style scorecard weighs damage, clean punches, blocks and knockdowns. Tied totals produce a draw.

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
node tools/balance.mjs
```

The simulation tests include full-length rounds, both first-person perspectives at three aspect ratios, close-range exchanges, evasions, stamina, knockdowns and slow-motion replay. The Playwright checks use the built files, shorten clocks for transitions and write screenshots into `.cache/`. They use installed Chrome and Edge in their standard Windows locations. Elsewhere set `BROWSER_PATH` to a Chromium executable or install Playwright Chromium with `npx playwright install chromium`.

The balance drill runs six fixed seeds per difficulty and style. Each trial lasts up to 24 seconds or the first knockdown. It compares repeated head attacks, mixed targets and a scripted defender who responds to the opponent’s shoulder after 150 ms. The table shows landed and thrown punches across the six trials. Use these results to compare builds. A human player’s timing will vary.

## How the fight works

- `src/game.js` runs combat at 120 Hz. Glove sweeps test high and low guards and head or torso contact. Rotation, velocity, stance, angle and fatigue contribute to impact.
- `src/exchange.js` handles buffered combinations and separate spring responses for the head, trunk and guard. `src/difficulty.js` sets the opponent’s pace and the player’s recovery.
- `src/pose.js` blends retargeted motion capture with world-space foot plants, toe pivots and staggered hip, shoulder and wrist timing. `src/actor.js` maps poses onto skinned rigs and drives face shapes, skin displacement, sweat and injuries.
- `src/fall.js` uses Rapier joints for the collapse. Foot placement, fatigue, current velocity and impact direction affect which knee buckles and where the boxer lands. `src/count.js` plans the neutral-corner exit and stages recovery from the landing position through a supported kneel.
- `src/tactics.js` alternates pressure, circling, feints and counterpunching. Difficulty controls the pace and complexity of combinations.
- `src/firstPerson.js` adjusts the field of view and headroom with distance. A separate render pass positions the player’s arms and gloves clear of the lens. Contact and replay use the original poses in ring space.
- `src/arena.js` manages the cameras, sprung ropes, canvas marks, sweat and blood particles, corner tools, fog and light shafts. `src/audio.js` layers leather and bass transients, briefly lowers the crowd on contact and brings up the cheers as the exchange builds.
- `src/anatomy.js`, `src/skin.js` and `src/groom.js` shape and shade the fighters. `src/leather.js` and `src/fabric.js` define the equipment materials. `src/optics.js` renders the stands separately from the ring, controls depth of field and builds the reflection environment.
- `src/runtime.js` handles input, preferences and timing. React draws the menus and broadcast graphics.

The [title art](preview.png) and publicity portraits are still images. The live fighters are 3D characters with photographic textures mapped across the head, body, gloves, trunks and boots. Their muscles, hair, skin highlights and injuries move with the geometry. The broadcast camera tightens at punching distance and widens as the fighters move or separate. Press **C** for a [first-person view](first-person.png). Skin ripples, tissue damage, fatigue, rope tension and lighting are gameplay approximations. The cutman appears as a gloved hand and tools in close-up. The fighters share the same basic moveset.

See [artwork and asset sources](ART.md) and [distribution credits](public/credits.txt).
