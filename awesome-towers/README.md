# Awesome Towers

A solo 3D action tower defense game for desktop browsers. Defend a crystal for six waves in each of five fortresses. Keep gear between maps, swap heroes between waves, and build hybrid defenses.

![The Ranger facing a fifth-wave pack at Emberwatch Keep](wave-five.jpg)

## Play

Open `dist/Awesome-Towers.html` in Chrome or Edge to play offline after building. You need WebGL 2, a keyboard, and a mouse. The offline build includes its own fonts and artwork.

For development, use Node.js 24 and npm 11 in the `awesome-towers` directory.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Play campaign**, then **Emberwatch Keep**. Click the battlefield to aim. The field guide is available from the title screen and during play.

## Difficulty and tower levels

Choose a difficulty on the fortress screen. It stays in effect for the whole defense, including checkpoint retries. Select a fortress again to start fresh at a different difficulty.

| Mode | Gate enemies | Health and armor | Enemy damage | Shards per kill | Rune drop |
| --- | ---: | ---: | ---: | ---: | ---: |
| Easy | 80% | 78% | 80% | 85% | Every 5 kills |
| Normal | 100% | 100% | 100% | 100% | Every 4 kills |
| Hard | 120% | 125% | 120% | 125% | Every 3 kills |
| Nightmare | 140% | 155% | 145% | 150% | Every 2 kills |

A violet pickup contains a rune along with the usual shards. Bosses drop three runes. Gather them in combat to upgrade immediately. All remaining runes go into your balance when the wave ends. Runes and towers last for the current fortress. Gear stays in your collection across all difficulties.

Aim at a tower and press **U** during setup or combat. Levels 2 through 5 cost 2, 3, 4 and 5 runes. Each adds 8% of base damage and 5% of base range. Upgraded barricades retaliate for 3 damage per extra level and oil traps deal 2 contact damage per extra level. Selling refunds the runes. A fusion keeps the higher level and refunds the lower tower’s runes. Destroyed towers lose their upgrades.

## Campaign

| Fortress | What to watch | Hazard (H) |
| --- | --- | --- |
| Emberwatch Keep | Tunnels open when the bridge retracts. | Drop the bridge under a pack. |
| The Sunken Foundry | Floods push traffic onto upper lanes. | Sweep the lower lanes. |
| Skyglass Cathedral | The skybridge rotates between waves. | Drop chandeliers over the crossing. |
| Frostpine Pass | Snowbanks divert the road and Rimefang has two armored tusks. | Freeze ordinary foes for 4.5 seconds. |
| Caldera Crown | Watch both elevated crossings and the three seals on the Cinder King. | Erupt the eight grates for six seconds of fire. |

Clear each fortress to unlock the next. A previous Skyglass victory unlocks Frostpine Pass when you load the update.

## Scouting the wave

![All nine enemies and the five fortress bosses](enemies.jpg)

Press **B** during setup to inspect the next wave. The scout shows incoming counts, health on your difficulty, and how each enemy fights. Drag a model to turn it. The **Enemies** tab in the Field guide includes all nine regular enemies and five fortress bosses.

| Wave | Different types | New threats |
| --- | ---: | --- |
| 1 | 3 | Cinderling beetles march in packs. Gloomfangs sprint past defenses. Axe raiders deal double damage to barricades. |
| 2 | 4 | Thornclaws scale the outer walls. |
| 3 | 5 | Hexbinders tether and disable towers. |
| 4 | 7 | Bombardiers shell towers from range. Duskwings fly over barricades, oil traps and spike traps. |
| 5 | 9 | Bulwarks smash the crystal. Briarsages restore 14% of a wounded ally’s maximum health every three seconds. |
| 6 | 10 | One fortress boss joins all nine enemy types. Aim at its gold seals to break the armor. |

## First defense

1. Press **Tab** for an overhead view. Follow the dashed lanes from the gates and the two orange rift markers to the blue crystal. Press **L** to see the lower lane or the underside of the central arch.
2. As the Ranger, place a Ballista Spire near the approach to the crystal. Press **C** to swap to the Vanguard and put a cannon nearby. Swap again and place the Arcanist’s prism beside the cannon. Press **F** when the gold silhouette appears to fuse them.
3. Press **G** when ready. Rifts open once in each of the first two waves and twice in later waves. Each 2.5-second warning gives you time to intercept a pair of enemies on the road or on the upper crossing when the Foundry floods. Stop climbers on the high roads and kill purple sappers to free disabled towers. Shoot the gold weak points on each boss to break its armor. Pick up shards to repair and replace defenses. Uncollected shards return a quarter of their value at wave end.
4. After a wave, inspect your new gear in the armory. Try freezing a crowd with a frost obelisk and using the Vanguard’s slam, or igniting an oil trap with Arcanist firebolts.

![The Ranger defending Emberwatch Keep with a ceiling prism and a frost obelisk](gameplay.jpg)

## Controls

| Input | Action |
| --- | --- |
| Mouse, WASD | Aim and move. Arrow keys can also aim. |
| Space, left Shift | Jump, sprint |
| Left / right mouse | Primary attack / special ability |
| E / V | Leap, blink or grapple / melee strike to trigger nearby totems |
| C / T | Swap hero / equip gear during setup |
| Tab | Switch between overhead and shoulder view during setup |
| WASD, wheel, right drag | Pan, zoom, orbit in tactical view |
| L | Cycle all floors, lower lane and ceiling during tactical setup |
| 1–4, left mouse, Q | Choose defense, place, cancel |
| F | Confirm the highlighted fusion |
| M / X / Z | Move, sell or undo during setup |
| U | Spend runes to level up the targeted defense |
| R / H | Repair targeted tower / trigger the map hazard if available |
| B / G | Scout the next wave / start wave |
| I / P | Field guide / pause |
| Esc | Release the pointer or cancel an action |

Defenses keep working when you change heroes. A tower needs a stable mounting surface with space for its whole base. Traps, barricades, and spires need a floor. Guns and prisms can also mount on walls and ceilings. A tower's actual targets depend on range and clear sight.

## Saves

The game uses browser local storage. The gear collection and the three loadouts persist alongside unlocked maps. A checkpoint stores the current map, wave, hero, crystal health, difficulty, shard and rune balances, and tower levels. Retrying or leaving mid-wave restores the start of that wave. **Save & exit** during setup saves the current layout.

Use the same browser profile and address to continue. A different port or the offline file can have a separate save. Browser settings can restrict local storage for files. If progress is unavailable after reopening the file, serve the game with Vite at a consistent address.

## Verification

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

The simulation tests cover all six fusions, both bridge orientations, movement, combat, gate defenses with and without hero intervention, economy, retries, difficulty scaling, rune accounting, and the complete 30-wave campaign with automated aiming on all four difficulties. The browser test runs against production files in an isolated profile. It also starts the standalone file with networking disabled. It uses installed Chrome or Edge on Windows, Playwright Chromium, or an executable specified by `BROWSER_PATH`.

The production build emits a static site in `dist` for hosting at the root of an origin and a separate portable `Awesome-Towers.html`. The larger JavaScript bundle includes Three.js. React handles the menus and HUD. Gameplay uses a fixed 60 Hz simulation independent of rendering. See [artwork notes](ART.md) for image provenance.
