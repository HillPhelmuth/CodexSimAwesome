# Iron Vespers

A five-level desktop FPS. Fight through the foundries beneath a cathedral, hunt down the colored keys, and silence the Grand Cantor.

## Play locally

Use a current desktop version of Chrome or Edge with WebGL 2 enabled, a mouse, and a keyboard. The project was tested with Node 24 and npm 11. From this directory run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Click **New Campaign** to capture the mouse and start sound. Use **Esc** or **P** to pause. The two lower-left title buttons toggle sound and fullscreen. Settings include sensitivity, inverted look, field of view, shake, audio, and a lower-resolution graphics mode.

| Input | Action |
| --- | --- |
| WASD / mouse | Move / aim |
| Space | Jump or kick off a grapple |
| Shift | Dash in your movement direction, including in midair |
| Hold E | Pull toward an enemy or a gold ring. Release to coast |
| Left / right mouse | Primary / alternate attack |
| 1–5, wheel, Q | Select a weapon, cycle, or switch back |
| F | Open a gate or enter a portal |
| Hold Tab | Pause to read the automap |
| Esc or P | Pause and release the pointer |

## Surviving the descent

- Run forward in the opening arena to pick up **Judgment**. Weapons draw straight from reserves. Brand has unlimited shots. Switch weapons between attacks to keep firing.
- Kills within nine metres drop health and ammunition. Finish a monster in midair or just after hooking to earn armor too. Move through the drops to claim them.
- Listen for the rising sniper tone and move off the pink line. Get monsters between you and hostile projectiles to provoke infighting.
- Clear the guardians in each marked room before collecting its key or seal. The compass points toward an objective. The map shows paths, nearby enemies, hazards, keys, and the exit gate. Use launch pads and gold rings for high galleries.
- There are two secrets per level. Look for fractured walls and isolated high ledges. Rewards include early weapons and permanent increases to health, armor, or reserve capacity for the campaign.
- When the Grand Cantor raises a blue shield, follow the luminous tethers to the guardians. Destroy them to expose the crown.

| Slot | Weapon | Primary | Alternate |
| --- | --- | --- | --- |
| 1 | Brand | Precision bolt | Hold to charge a piercing beam |
| 2 | Judgment | Twin spread | Concentrated knockback blast |
| 3 | Ravager | Sustained rotary fire | Six-shot burst |
| 4 | Cataclysm | Explosive orb | Place a sticky orb, then use again to detonate |
| 5 | Absolution | Plasma stream | Chain lightning |

## Progress

The game saves at level start and on first entry into each encounter. Retry and Continue restore the latest checkpoint, with at least 60 health at encounter checkpoints. Level transitions carry weapons, ammunition, and upgrades forward. Choosing New Campaign over an existing run asks for confirmation. Finishing the campaign clears the checkpoint.

Saves and settings use browser local storage, scoped to the current browser profile, host, and port. If storage is blocked, the current session still supports retry. No backend or external asset requests are required.

## Development

- `npm test` runs the fixed-step simulation tests. The route test uses normal movement and pickup collision with injected damage to isolate travel and progression. Separate tests exercise combat.
- `npm run lint` checks the source and tests.
- `npm run build` emits a locally bundled production site in `dist`. Serve it from the root of a web origin using `npm run preview` or another static server.
- After building, `npm run test:browser` runs Playwright against the production files. It detects Chrome and Edge at standard Windows locations, falls back to Playwright Chromium, or accepts a Chromium executable in `BROWSER_PATH`. The test uses isolated browser profiles, fresh play, and seeded checkpoints for the death and end-of-level scenarios.

React handles menus. The simulation in `src/game/game.js` runs at 90 Hz independently of the Three.js view. Maps define rooms, ramps, encounter waves, key locations and shortcuts. The Web Audio score and effects are synthesized locally.

## Art

The game uses original procedural meshes, textures, sound, and SVG lettering. Barlow Condensed, Rajdhani, and Teko are bundled via Fontsource. The title illustration in [public/vespers.png](public/vespers.png) was generated with the built-in image generation tool.

<details>
<summary>Title illustration prompt</summary>

Use case: stylized-concept. Ultra wide 16:9 full-bleed key art illustration for the opening screen of original gothic metal first person videogame Iron Vespers. ART ONLY, no text or marks at all. Arresting iconic composition like a masterfully screenprinted heavy-metal album cover, moody limited palette of deep inky black, warm charcoal and searing vermilion with thin hot gold accents, painterly gritty engraved pen-and-ink detail. On the RIGHT HALF a gigantic menacing towering armored horned skull demon, seen from waist up, hunched in 3/4 profile turning toward the left, looking down at viewer, its massively detailed sinister bone skull face with glowing ember eyes sits at x=73%, y=36%, two huge ribbed curved obsidian horns, smoke trailing, bared sharp fangs, a great jagged black silhouette, layered medieval gothic iron spiked pauldrons, battle worn plate with ornate antique gold trim, huge chains hanging diagonally over its chest, molten cracks through armor. Dramatically rimlit from behind by a large flat blazing orange-red circular setting sun framing the horned head. Against a vast blood-red sky, shattered gothic cathedral spires in the mist at center and far right, tiny ruined causeway and glowing lava at its feet, flicks of fire, ash and smoke drifting in foreground. Very strong hierarchy, richly detailed handmade brushwork, high contrast, atmospheric, stylish and striking. The left 40% is deep dark near-black smoky textured negative space fading naturally into the art with only subtle distant cathedral silhouettes for a superimposed menu to be added later. No lettering, no logo, no graphics or UI, no borders, no watermark. Landscape 2048x1152.

</details>
