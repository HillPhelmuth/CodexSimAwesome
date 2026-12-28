# Cold Ridge

A replayable desktop mission above occupied Valden Station in the Swiss Alps. Explore the ridgeline, observe the garrison and civilians, and decide who matches your assignment. Completing the objective starts a live escape to one of two ridge exits.

![Valden from the ridge](gameplay.jpg)

## Start the game

Use a current desktop Chrome or Edge browser with WebGL 2, hardware acceleration, a mouse and keyboard, and stereo audio. From `awesome-sniper`, use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. For a production preview, run `npm run build` followed by `npm run preview`. Serve `dist` over HTTP. The game loads all artwork, fonts and audio locally.

Select **Start mission** and read the assignment. The field kit has a **10.8 kg** limit. Click **Deploy** when the load fits. **Retry** preserves your assignment and lets you change equipment. **New mission** draws another file. Append `?seed=42` to the game URL to replay a specific file.

## Reading the mission

Each file assigns one garrison commander, military courier, intelligence officer or signals officer. The briefing lists a sector, a visual identifier and an action. Other people can match one clue. Look for both clues on one person. A dossier exchange can ask for the giver or the receiver. Watch how possession changes. The routines repeat before the alarm, and neither camera labels a person or records evidence.

![A dossier changes hands in the spotting scope](exchange.jpg)

The player stays on the ridge. The drone can cross the valley and look back at the station. Lock its travel direction with **Space** to pan independently. Wind affects the aircraft, and rain shortens its nominal 90 seconds of powered flight. Switching back preserves its position and remaining battery. Exhausting the battery returns control to the ridge. The mission clock, sentries and nearby threats remain active while flying.

![The occupied plaza from the drone](drone.jpg)

Patrols react to movement, illumination, cover, lens reflections, close drone flybys, echoes and impacts. An alert can escalate to smoke, return fire, flanking patrols and mortar sweeps. The field map shows your position and bearing, the current orders and both exits. After a successful shot, the map opens automatically if you stay still. It does not pause the search.

Reach either amber exit alive. **Space** faces the station when on foot. From there, **A** heads left and **D** heads right along the ridge. Lower the rifle before sprinting. Escaping after detection still completes the mission. A clean extraction keeps the patrols from confirming your position. Hitting a civilian, hitting the wrong uniformed person, losing the assigned person during the alarm or being caught produces a separate debrief.

## Controls

| Input | Action |
| --- | --- |
| Mouse, Space | Look around, face the station |
| WASD, Shift | Move, sprint with rifle lowered |
| X, Z | Toggle crouch, toggle prone |
| V | Brace on a nearby rock or barrier, deploy the selected support, or rest on the ground. Moving releases the support |
| Tab | Open or stow the field map |
| G | Use or stow the drone controller if packed |
| WASD, E / Q, Space in flight | Fly, climb / descend, lock or release course |
| B | Toggle the spotting scope |
| Right click, left click | Raise or lower the rifle, fire while scoped |
| Mouse wheel | Zoom the active optic or drone camera |
| Shift while looking through glass | Hold breath while stamina lasts |
| K, C | Inspect the handheld weather meter and laser, or the taped reference card |
| Up / down, left / right arrows | Dial elevation and windage |
| M, Q / E | Switch between MIL and MOA, level the rifle |
| F | Toggle the lens shade |
| Esc or P | Pause and review the briefing. Losing focus also pauses |

![Rifle optic, mechanical turrets and bubble level](scope.jpg)

## Simulation and visual limits

- The simulation runs at 120 Hz with three projectile updates per tick. Flight uses gravity, density, temperature, drag, spin drift and three wind zones. Rifle ammunition, material responses and acoustics use fictional game parameters.
- The scope has a separate render pass. First focal plane graduations track zoom. Dials move by 0.1 MIL or 0.25 MOA. The card uses a fixed reference atmosphere and the selected load. Only the handheld laser shows measured range. The spotting scale supports visual estimation.
- Pulse, breath, fatigue, stance, equipment mass and support change movement and stability. The suppressor changes the report. Subsonic rounds lack the supersonic crack. Thunder, artillery and passing aircraft provide masking windows. Reflections and impact sounds use travel time.
- Buildings are 3D exteriors. Distant peaks use a panoramic image. Spruces use intersecting textured planes, and nearby grass deforms around the player. Characters use articulated meshes, textured faces, and procedural motion. At high zoom, repeated materials, simplified anatomy and occasional overlap can be visible.
- The renderer uses shadow maps and selectively traces sun rays against simplified ridge cover volumes on the ground. It drops the extra ray pass below 87% quality. It also scales peripheral resolution, lens resolution and rain density. The main buffer is capped at 1920 pixels wide and the separate scope at 1200 pixels. Patrol visibility checks always use the same simulation data.
- See [art and audio provenance](ART.md) and [third-party credits](public/credits.txt).

## Verification

| Command | Coverage |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` | 18 tests covering 135 files, 72 clue pairs, equipment permutations, both reticle units, weather, drone, flight, sound, visibility, extraction and failure cases |
| `npm run build` | Production bundle |
| `npm run test:browser` | Production build and Playwright missions including load limits, tools, movement, focus loss, pause, drone, both exits, retry and reassignment |
| `npm run benchmark` | Browser playthrough, four adaptive performance samples and an identical ridge traversal at two forced quality levels |

The browser checks use installed Chrome or Edge, or the Chromium executable specified in `BROWSER_PATH`. They use ports 5218 and 5219 on localhost and save captures in `.cache`. Measurements use browser animation frames and depend on the GPU, refresh rate and system load.
