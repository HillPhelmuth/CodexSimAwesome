# Rimefront

A desktop, real-time strategy game set in a frozen industrial frontier. Choose **Tutorial** for a guided opening or **Skirmish** to fight a complete match. Use a mouse and keyboard and a WebGL 2 desktop browser such as Chrome or Edge. On slower hardware select **Settings → Graphics → Performance** before deploying.

## Run locally

Use Node.js 24 and npm from this directory.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5184 --strictPort
```

Open [Rimefront](http://127.0.0.1:5184/). Use the same browser profile and address each time to retain your identity, settings, high score and local survival save. A click enables audio. The development server includes the multiplayer service.

## Your first match

1. Start an Iron Dominion skirmish. Engineers already gather iron. Select the keep and turn on **Auto workers** to maintain ten engineers. Select the smaller barracks to train Sentinels, Marksmen and Rangers.
2. Press **B** to build. Drag a line of ramparts, leave an opening for a gate and add a watchtower. An engineer must reach each site. Select a building for upgrades, training, relocation or dismantling. Select a worker and right-click unfinished or damaged friendly buildings to help.
3. Send a group to a gold heat relay. Hold the ground within three tiles for six uncontested seconds. Relays provide heat and two supplies per second. Use **L** to see supply coverage and worker destinations.
4. Build an academy and advance to tier II for the forge. Tier III unlocks elite troops. The population cap is 80. Production queues hold six orders each.
5. Destroy the rival headquarters at any time. Starting at 15:00, holding two of three heat relays continuously for 90 seconds also wins. At 20:00, the most cumulative relay time during the final storm wins. Remaining headquarters health breaks a tie. Identical scores and health yield a draw.

### Controls

| Action | Input |
| --- | --- |
| Select troops | Click, drag a box or double-click a unit type. Shift adds to selection |
| Give orders | Right-click a destination, target, resource, wreck or damaged building. Shift queues orders |
| Set rally point | Select a production building and right-click ground |
| Attack-move | Tap A or M, then click. Right-click the minimap for a distant order |
| Hold position / stop | H / tap S or X |
| Assign / recall group | Ctrl + number / number |
| Move the camera | Hold WASD or arrows, move to a screen edge, middle drag or click the minimap |
| Rotate / zoom | Q and E / mouse wheel |
| Construction | B, select a structure, click to place. Drag walls and hold Shift to repeat |
| Supply overlay | L |
| Unit labels and health | V toggles the overlay. Hover a troop to see its role |
| Commander | Click the name to select and center. Click the portrait for doctrines. F activates a power |
| Alerts / game menu | Space centers the latest alert. Escape cancels placement, closes a panel or opens the menu |

### Reading the battlefield

The command panel has shortcuts to your production sites, workers and army. Select a group and click a portrait to narrow the selection to one type. Hover or focus construction and recruitment cards to compare health, cost, timing, requirements and special abilities. Select a building to check its queue or cancel the last order. Open **Field manual → Factions** for a complete illustrated roster.

Cyan trails come from allies and orange trails from enemies. Green crosses and positive numbers show healing. Red numbers are friendly losses, pale gold numbers are damage dealt to opponents. Rapid hits on one unit are summed. Watch for flank, charge, high ground, ambush and weather indicators. Red minimap pulses locate attacks on your forces. High graphics mode also shows team-colored silhouettes where trees or rooftops obscure known troops.

### Factions and tactics

- **Iron Dominion** engineers haul ore to the keep or a powered fuel depot. Extend the grid with depots spaced at most 12 tiles apart. The Ironclad, Siege crawler and Colossus slow down and lose damage after 35 seconds away from the network. Sentinels gain armor when holding position.
- **Ember Caravan** traders shuttle between home and markets. Long routes pay more. Select a trader and right-click a market to assign a route. Move camps and markets to follow the front. Riders hit harder on the charge. Salvage pays double.
- **Verdant Covenant** tenders carry sap from pines. Connected groves near trees produce additional sap. Buildings grow within nine tiles of a linked grove or the Great heart. Concealed troops regenerate in forests and ambush enemies for extra damage.

Troops gain range on high ground and deal more damage from above or behind. Use **Surge** for a short burst of speed. Scouts and towers expose traps. Select troops and use **Burn forest** or **Collapse** on a tree or bridge. Workers can restore a broken bridge. Destroyed units leave salvage for 95 seconds.

Commander level rises every 100 XP, up to level five. Kills and captures earn XP. At level two choose a specialized power. You can switch branches once per match. After a commander falls, wait 30 seconds and queue a revival at home.

Snowfall reduces speed and vision. A deep freeze opens river crossings. During blizzards, stay within nine tiles of headquarters or six of a heater or friendly relay. Exposed troops take damage after eight seconds. Thaw gives 25 seconds to leave the ice. Stranded units are pushed ashore and lose 30% of maximum health.

## Survival, raids and private rooms

**Survival** pairs two factions against escalating waves. Elite enemies arrive every fifth wave. Both headquarters must fall for a loss. Allies share vision and can repair each other's structures or transfer 100 supplies. A solo run has an AI partner and one local IndexedDB slot. The game saves every 15 simulated seconds, at wave changes and on **Save and leave**. Replacing the local run overwrites that slot.

**Base raids** gives a commander and 1,200 points for an expedition. Destroy the eastern keep in four minutes. Structures destroyed, troops left and a breach bonus determine the score. Three practice forts are built in. Choose **Build defense** to arrange a 1,200-point fortress, then publish the snapshot to the server. Other players challenge a fresh copy with automated defenders. Only completed shared raids create server reports. Offline owners can review them later.

**Private room** is available in Skirmish and Survival. Each human should open the same server using a distinct browser profile or device. The host creates a room and shares its six-digit code. The second player chooses a faction, enters the code and joins. The host chooses the map. Online menus leave the clock running.

A dropped skirmish connection has a 90-second grace period. Withdrawing concedes. Co-op pauses on disconnect, and both original commanders must return with their original browser identities. Use **Survival → Private room → Resume room** or enter the saved code. No simulation advances while suspended.

## Self-hosting

```sh
npm run build
npm start
```

The production Node process serves the built game on [127.0.0.1:4173](http://127.0.0.1:4173/) and accepts WebSockets at `/play`. To host on a trusted LAN, set `$env:HOST = '0.0.0.0'` and optionally `$env:PORT = '4173'` in PowerShell before starting. Players connect to the host's LAN address. A static file server alone supports solo play and practice raids.

Use one server process for a group. Keep its SQLite file outside the static site directory. The default is `rimefront.sqlite` in the project root. Set `RIME_DB` to change that path. Persistent co-op worlds, published snapshots and reports live in this file. In-progress skirmishes and raids live in memory. Browser identity is an anonymous random token in local storage. Clearing site data loses access to reserved seats. This is a private, self-hosted game with no account recovery or public matchmaking service.

## Verification

```sh
npm run lint
npm test
npm run build
npm run test:browser
npm run test:presentation
npm run test:balance
```

Run `npm run portraits` after changing the 3D models to rebuild the three WebP sheets in `public/`. The presentation suite checks menus and tactical overlays with every faction, captures multiple desktop viewport sizes and stages a mixed battle using an isolated survival save.

Node tests exercise all nine faction pairings, terrain, weather, logistics, powers, victory rules, server restarts and raid reports. The browser suite uses a temporary loopback server, isolated browser contexts and an in-memory database. It uses installed Chrome or Edge on Windows, `BROWSER_PATH` if supplied, or Playwright Chromium. Test screenshots go to `test-output/`. The optional balance script simulates one full bot match per map.

The simulation advances at 20 Hz. The browser runs solo matches locally. The server owns multiplayer state and streams visibility-filtered updates. The battlefield uses original instanced Three.js geometry and Web Audio synthesis. [Art prompts](ART.md) document the original title scene and commander portraits.
