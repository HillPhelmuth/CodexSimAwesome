# Awesome Racing

A single-player street racing game for desktop browsers. Pick a car and a route to face its rival. Apex V12 and Vortex R race each other. Strata GT brings V8 top speed against the quick-launching, all-wheel-drive Ion X. The first car across the line wins. A catastrophic crash can end the contest early.

| Route | Distance | Conditions |
| --- | --- | --- |
| Raven Pass | 4.8 km | Mountain bends, two tunnels and a storm as the sun sets |
| Ember Canyon | 5.4 km | Dry desert road with long, fast turns |
| Glacier Run | 3.8 km | Steep descent, three tunnels and tight turns as the rain clears |

## Run locally

Use Node.js 22.13+ or 24 LTS, npm, and a desktop browser with hardware acceleration and WebGL 2. Run these commands in `awesome-racing` and open the address printed by Vite.

```sh
npm ci
npm run dev
```

All runtime assets are local. Serve the production build at the web root with `npm run build` followed by `npm run preview`.

## Drive

| Action | Keyboard or mouse | Standard gamepad |
| --- | --- | --- |
| Choose car | Left / Right in garage | D-pad left / right |
| Choose track | Up / Down in garage or click a route | D-pad up / down |
| Start or rematch | Enter | A |
| Accelerate | W or Up | Right trigger |
| Brake | S or Down | Left trigger |
| Steer | A / D or Left / Right | Left stick |
| Switch view | C | Y |
| Pause or resume | Escape or P | Menu |
| Back | Escape | B |
| Mute | M | Use the audio button |

Use the mouse to change paint and wheels. Drag the car to rotate it. The garage remembers your last route and each car’s paint and wheels when browser storage is available. Keyboard or mouse interaction can be required to enable audio. Shifting is automatic.

The car follows sweeping bends with steering assistance. Brake **before** the tight bends, steer into them and ease back onto the throttle. Standing water lengthens stopping distances. The rival can defend the inside line, brake late and leave room to pass. Damage and tire wear last until the next race.

After the race, choose **Watch replay**. Use the timeline to seek, switch between broadcast, chase and cockpit views, or choose **Photo**. Drag to orbit and use the wheel or slider to zoom. **Save PNG** downloads a clean shot without menu controls. A rematch replaces the in-memory replay.

## Verification

- `npm run lint` checks the application source.
- `npm test` checks starts, braking, the rival, impacts, finish order and replays across all 12 car and track combinations.
- `npm run test:browser` builds and exercises the production game in headless Chrome or Edge. If neither is at the standard Windows path, set `BROWSER_PATH` to a Chromium executable or install Playwright Chromium. Screenshots and a sample photo go in `.cache/`.
- Set `BENCH=1` for the browser test to sample three real-time replay segments at 1920 × 1080 in chase and cockpit views. The test accelerates only live driving with scripted gamepad input. It logs the renderer, frame callback rate, median, 95th percentile and intervals above 25 ms. Software rendering can pass functional checks and is unsuitable for a GPU benchmark.

## Design and scope

React handles menus and HUD. The independent simulation advances at 120 Hz and stores 30 replay samples per second plus the exact finish. Three.js renders original procedural cars and a road built from the same elevations, turns and standing water as the driving model. Surface reflections use a mirrored camera and an environment probe. The renderer adjusts reflection frequency, spray and shadow detail to target 60 FPS at 1080p. Results depend on GPU, browser and power mode.

This is an assisted arcade driving model. The cockpit uses a drawn dashboard with animated hands. The first version includes keyboard and standard gamepad controls, paint and wheel choices and basic photo tools. Hardware ray tracing, steering wheel torque, engine swaps, body kits, custom liveries and exposure controls remain outside this release.

The cars and roads are fictional. The garage, distant landscapes and rock texture use generated imagery. The engine mix combines a real exhaust recording, four engine loops and synthesized audio. See [audio credits and licenses](public/racing-credits.txt). Barlow, Barlow Condensed and Anton are packaged locally through Fontsource.
