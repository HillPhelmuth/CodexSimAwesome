# Last Train Rumble

A two-player pixel-art fighting game for desktop browsers. The React shell drives a 60 Hz combat engine, canvas renderer and Web Audio score. All game content ships with the app.

## Start playing

Run these commands in the awesome-fighter directory with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Both the development server and the production server include matchmaking. Choose **Arcade** to fight the other three characters. **Versus** offers couch play and individual CPU battles. Change difficulty, volume, keyboard assignments and visual effects with the gear button. Clearing Arcade unlocks a new color for the winning fighter on this browser.

### Controls

| Action | Player 1 | Player 2 | Standard gamepad |
|---|---|---|---|
| Move, jump, crouch | A D W S | Arrow keys | D-pad or left stick |
| Light | F | J | X / west |
| Heavy | G | K | Y / north |
| Special | H | L | A / south |
| Pulse | T | I | B / east |
| Throw | F + G | J + K | X + Y |
| Super | H + T | L + I | A + B |
| Pause or back | Escape | Escape | Start |

Navigate with arrows and Enter or the mouse. In online games and replay takeover, use Player 1 controls for either side. Two players can share a keyboard or use two controllers. Some keyboards limit simultaneous presses. Activate each controller by pressing a button.

- Hold away to block and down-away to guard low. Jump attacks require standing guard. Throws beat guard and parry.
- Press Pulse in the four frames before impact to parry. A missed parry leaves 20 frames of recovery. Tap Pulse on contact to spend one bar and cut recovery short.
- Build up to three bars by landing hits, blocking, taking damage or parrying. Spend all three with Special + Pulse for a super.
- Special, toward + Special and down + Special give each fighter three moves. Switch's neutral Special changes stance. Her power stance delivers longer, harder hits with slower movement and recovery. Directional commands are relative to the fighter's facing.
- Press Escape during offline play for the move list. Fight School teaches eight universal skills and a starter route for each character.

## Practice and replays

Training shows startup, active and recovery frames, frame advantage, damage, hit count and recent inputs. KD means knockdown. Enable Hitboxes for cyan vulnerable areas and red attacks. Freeze and Step advance individual frames. Select Record to control the dummy with Player 1 inputs for up to ten seconds. Stop starts looping the recording. Select Player 2 for independent manual control.

Replays stores up to 20 completed matches in local storage, subject to space. Drag the timeline to pause at a frame, take either fighter and practice against the original opponent's recorded inputs. Retry restores the takeover point. Watch returns to the intact recording. Settings and unlocks are local to each browser and origin.

## Hosting a shared game

```sh
npm run build
npm start
```

The Node server serves dist and accepts WebSocket upgrades at /play on the same origin. It listens on 127.0.0.1 port 4173 by default. Set HOST and PORT for the hosting environment. For example, to play on a trusted local network from PowerShell, run the following after building.

```powershell
$env:HOST = '0.0.0.0'
$env:PORT = '4173'
npm start
```

Both players should open the same server address. Select Online, choose a fighter and either enter Quick Match together or create and share a six-digit room code. Both players must accept a rematch.

For public hosting, run one Node instance behind an HTTPS reverse proxy that passes WebSocket upgrades for /play and routes ordinary requests to the same server. Use a host near both players. Rooms and queues live in memory. Restarting the process clears them. Static file hosting alone supports offline modes only. This is a casual relay without accounts, ranked play or an authoritative anti-cheat service.

The engine uses two frames of online input delay, predicts the last remote input for up to eight frames, then waits if needed. Late inputs trigger resimulation. Confirmed state hashes are compared every 120 frames and again before saving results. A version mismatch, desync or lost connection ends the session. Long pauses from switching tabs or poor connections may stall or disconnect a match. Crossplay is through desktop browsers. No native console build is included.

## Verification

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

Simulation tests exercise combat, the 12 lessons, all ten matchups, replay restoration, controller input, rollback of a predicted knockout and two peers under simulated latency and jitter. The browser suite launches a temporary loopback server and two headless browsers, then plays a complete online match. It uses installed Chrome and Edge on Windows, BROWSER_PATH if specified, or the Playwright Chromium install. Install that browser with npx playwright install chromium if needed.

See [ART.md](ART.md) for original image prompts. Music and impact sounds are synthesized in the browser. The bundled announcer clips are synthesized offline with Windows speech and processed through Web Audio. The optional voice.ps1 script regenerates the recordings on Windows.
