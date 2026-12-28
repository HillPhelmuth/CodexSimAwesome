# Fall Line · Awesome Snowboard

Drop into Kestrel Range, a continuous 4.6 km descent with six starting points. Ride on a shared mountain, invite friends to a private one, or cut a film from a run.

[Watch the updated riding demo](fall-line-riding.mp4) · [Earlier park run](park-run.mp4)

The updated demo combines three in-game replay exports made with simulated controller inputs. It follows Pine Chute at dusk through a powder-to-ice transition and a tree impact near 0:27. Helmet and Chest views start around 0:32 and 0:40. The Switchyard nose grab and rail line begin around 0:47.

![Kestrel Range in the terrain park](preview.jpg)

## Play

Use Node.js 24, npm, and a desktop browser with hardware acceleration and WebGL 2. From `awesome-snowboard`, run these commands.

```sh
npm ci
npm run build
npm start
```

Open [the game](http://127.0.0.1:5187). For development, use `npm run dev` and visit the address Vite prints. Both servers include the multiplayer service. The production build also supports `npm run preview`.

Choose **Ride now** to drop onto Crown Ridge. For a gentler start, choose **Drop points → Glacier Way**. The Spine has unstable snow. Cut across the slope when you see the warning. Choose **Terrain park** on desktop or **Drop points → Switchyard** to start above a line of jumps and rails. Lower Works starts by the winch.

## Controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Edge on snow or spin in air | A / D | Left stick sideways |
| Shift balance | Left / right arrows | Right stick sideways |
| Move forward or back | Up / down arrows | Right stick vertically |
| Tuck | W | Left stick up |
| Brake | S | Left trigger |
| Compress and pop | Hold and release Space | Hold and release A |
| Indy grab in air | Shift | Right bumper |
| Nose / tail grab in air | ↑ / ↓ then Shift | Right stick forward / back then right bumper |
| Use lift, exit early or winch | E | X |
| Change camera | C | Y |
| Restart line | R | B |
| Edit run | F | View |
| Pause | Esc or P | Menu |

The board accelerates with gravity. Lean with your edge to carry speed. Lean back in powder to keep the nose up. Let go of the spin input before touching down. Light assists turn small errors into a skid that costs speed. Settings also offers fully manual recovery.

Set your weight before you grab. The first grab input selects the trick. Release the grab and centre your weight before landing. To try a nose grab on Switchyard, ride straight, tap and release Space near the lip, then hold ↑ and press Shift in the air.

Approach rails along their length. Correct your balance with small inputs. Ride near a red lift station and press E to catch a chair. On the village approach E engages a short tow. At the base you can board the last lift, start again or edit the descent.

## Mountains and saves

Select **Public mountain** on the title screen to create or rejoin a private mountain. Use **Copy link** to invite another rider on the same server. Keep the link private. The browser remembers the most recent private mountain. Keep older links if you want to return to those slopes.

Each mountain has its own snow, weather and avalanche activity. Board cuts affect the next rider. Storms fill tracks, and periodic grooming restores marked trails. Private groups can groom from Settings. The server saves snow and weather to `.data/mountain.sqlite` every six seconds, on emptying a room and at graceful shutdown. Board wear and settings are local to the browser profile. During a disconnect, riding continues locally. Reconnection restarts the line on the server. Offline changes stay separate.

The default server listens only on this computer. For another computer to connect, the host must be reachable. The production server accepts `HOST`, `PORT` and `MOUNTAIN_DIR`. A public installation needs persistent storage and an HTTPS endpoint forwarding both the game files and the WebSocket upgrade at `/ride` with the original Host header. Static hosting alone supports local rides. The included service is intended for small groups. It has no accounts, moderation or managed hosting.

## Edit a film

Press F during a run or choose **Edit run** from pause. Drag the timeline to scrub. Use the in and out buttons to trim. Choose a camera and lens, then set a keyframe with K. Orbit offers angle, height and distance. Matching cameras interpolate between keys. A change of camera cuts at the next key. The speed selector plays the whole edit at normal, half or quarter speed. Space toggles playback. Left and right arrows step through time when a slider is not focused.

**Save replay** stores an editable copy in IndexedDB for this browser profile and site address. Open **Film room** to revisit it. Changing the live mountain does not change recorded snow. Save the edit before starting a different run.

**Export video** plays the trim in real time and downloads a video with game sound. Keep the tab in the foreground. The format depends on browser recording support. Chrome was tested with WebM, VP9 and Opus. Escape cancels the recording. The sample videos are transcodes of game exports.

## Verification

- `npm test` checks rider articulation, grab contact, sightline clearance, impact deflection, slide recovery, landings, terrain, erosion, rail wear, lifts, avalanche release, replay isolation, network sessions and server restart recovery.
- `npm run lint` checks source code.
- `npm run test:browser` builds the game and checks camera changes, edits, saving, reload, actual video download, private invitations, two players and weather. It writes captures to `.cache`.
- `npm run benchmark` measures browser frame timing in three short 1080p viewport samples. Auto quality can change the internal resolution. Results include the renderer and actual resolution.

The browser checks use an installed Chrome or Edge on Windows. Set `BROWSER_PATH` to override the executable. Each test uses a separate temporary world.

## Design notes

The browser predicts motion while the server runs the same 90 Hz board simulation from rider inputs. Snow records compression in half-metre cells. Nearby terrain displacement, spray, surface drag and replay history derive from the run. The mountain uses procedural terrain, illustrated distant peaks and instanced trees. A spring responds to slope curvature and landing loads. The rider uses separate pelvis, chest and head transforms, two-link limb poses, a damped cloth model and surface shaders. Impacts deflect the slide in the mountain plane. A procedural tumble and recovery use sampled body contact points. The follow camera checks the slope along its sightline and fades foreground obstacles in the colour pass, keeping their shadows and collision shapes. Snow scattering, reflections and avalanche flow are visual and gameplay approximations. The original board brands have separate artwork and ride tuning.

The cover, sky panorama and fir cutout were created with ImageGen. Six original effects were made with Sound and encoded as MP3 with short tail fades. The title uses Anton and the interface uses Barlow and Barlow Condensed from Fontsource. Icons come from Lucide. All runtime assets are served locally.
