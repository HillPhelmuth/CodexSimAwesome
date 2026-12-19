# Neon Midway

A desktop amusement park tycoon in React, Vite and Three.js. The artwork is built from original geometry and the soundtrack uses Web Audio. No account, asset CDN or game server is required.

![Neon Midway in afternoon light](./preview.png)

## Play

Use Node 24 and a desktop browser with WebGL 2. From this directory run

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5177 --strictPort
```

Open [Neon Midway](http://127.0.0.1:5177/) using the same address each time to access your local saves. Your park starts running immediately. Use **Space** to freeze the simulation while you build. The gear menu pauses play and contains Help, Saves, Sandbox and Settings. The first click enables audio.

### Your first few days

1. Find the open space on either side of the restrooms. Place Teacups beside the back path and hire an operator. Click the ride to see its entrance, queue, finances and maintenance.
2. Drag queue lanes out from the entrance. Keep a second route to the exit. Long lines spill into normal paths. Inspect the traffic heatmap or follow an individual guest to see the consequences.
3. Keep stalls supplied. Research Fast boarding and Supply network. Hire relief staff to cover breaks and use Staff → Policies to set up automation. Early shifts cover 10 am to 4 pm and late shifts cover 4 pm to 10 pm.
4. Buy adjacent land in Expand. Choose a theme for the selected plot and connect the new paths to the gate. Research Operations office to hire a manager.
5. Click Park goals to plan the grand opening. Operate eight rides across all three themes, attract 150 simultaneous guests, reach 80% happiness and finish two profitable days in a row. Trigger the celebration, then continue in endless play.

One day lasts two minutes at normal speed. Admission, ride tickets and concession sales fund the park. Operating profit excludes land, construction, research and borrowing. Negative cash starts a one-day recovery window. Emergency credit is available in Finances.

### Controls

| Action | Input |
| --- | --- |
| Pan | WASD, arrows, left drag, or middle drag while building |
| Rotate and tilt | Q or E, right drag |
| Zoom | Mouse wheel, trackpad scroll or + and − buttons |
| Inspect | Click a person or building |
| Pause / normal / double / quadruple speed | Space / 1 / 2 / 3 |
| Rotate a placement | R |
| Draw path or queue | Pick a tool, then drag |
| Copy a blueprint | Ctrl+C, then drag a rectangle |
| Paste a blueprint | Ctrl+V, then click |
| Undo / redo construction | Ctrl+Z / Ctrl+Y |
| Cancel | Esc or right click |

### Local saves

Autosaves are separate for career and sandbox and refresh every 15 seconds and on leaving the page. Each mode also has three named slots. Saves belong to the browser profile and site address. Changing the server port or clearing site data affects access to them. Time does not advance while the browser tab is hidden. Undo history is session-only.

## Verification

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

The Node tests exercise the deterministic simulation including a normal career playthrough. The browser tests serve the built files through Playwright request interception and exercise the controls at 1366 × 768 and 1440 × 900. They use installed Chrome and Edge on Windows. Set BROWSER_PATH to a Chromium executable on another system or install Playwright Chromium.

### Code map

- `src/game/catalog.js` contains content, costs, progression and grid helpers.
- `src/game/layout.js` owns placement validation, connectivity, route caching and reversible edits.
- `src/game/sim.js` advances the park in 200 ms ticks. Use `createGame`, `dispatch`, `step`, `getSnapshot`, `serialize` and `restore` independently of React. The runtime applies the selected speed before calling `step`.
- `src/game/runtime.js` links the UI, persistence, keyboard input and rendering. The view, models and sound modules handle presentation.
- `tests/trial.mjs` and `tests/festival.mjs` build reproducible career and high-traffic parks.
