# Build the 63Astra Games portal

Create a single Netlify-ready website in `awesome-63astra-games/` that lets users browse and play the sibling `awesome-*` games. Build and publish the games with the portal so they share one Netlify deployment. If the portal already exists, extend its existing build and catalog.

## Inspect the repository

1. Find the sibling game projects. Exclude `awesome-63astra-games` itself. Use each game's README, `package.json`, build config, and public assets to confirm its display name, genre, build command, and cover image. When extending the portal, use the current build and catalog lists as the baseline and add the games requested in the task.
2. Check each game's production output and runtime asset URLs. Inspect URLs in HTML and CSS as well as URLs assembled in JavaScript for textures, fonts, models, audio, and other assets. Check which modes require a server.
3. Use the artwork shipped with each game for its catalog card and featured panel. Preserve asset credits and licenses wherever the build publishes those assets.

## Create the library and player

- Put the portal source in `site/`. The existing shell uses plain HTML, CSS, and JavaScript. Catalog entries in `site/app.js` contain a stable game ID, title, genre, cover image URL, and short description. Keep game IDs consistent between the catalog, build, and existing favorites.
- Provide a responsive game library with a featured carousel, genre filter, favorites stored in the browser, and a random game button. Give controls accessible names, visible keyboard focus, and pressed states where applicable.
- Link each card to `#play/<id>`. When selected, load the game at `/<id>/` in a titled iframe. Allow fullscreen and focus the game after load so keyboard controls work. Keep a Library link available and remove the iframe when the player closes so the game stops running.
- Keep the desktop control requirements visible where useful. Last Train Rumble and Rimefront rely on separate Node WebSocket services for online modes. Label those games as local play in the static portal and document the server requirement.

## Assemble the publish directory

1. Use Node.js 24 and npm. Put the build entry point in `build.js` and expose it as `npm run build`. Start with a clean portal `dist/`, copy in `site/`, then run the declared production build in each registered sibling project. Use the game's lockfile with `npm ci --include=dev` in a clean environment so tools such as Vite are installed.
2. Make the game entry page available at `dist/<id>/index.html`. For a game built and verified with relative asset paths, copy its entire output under `dist/<id>/`. The existing Cold Ridge integration uses this layout. Check runtime-generated URLs as well as the bundler's base setting before choosing it.
3. Preserve root-relative URLs for existing games that rely on them. The current build places those entry pages in their game directories and copies the required assets to their original paths under the publish root. Share identical files. If two different files target the same path, fail with the game and destination in the error. Resolve the conflict by giving the asset a unique path and updating its references, or by using a verified relative build. For example, Towers uses `/towers-valley.png` so Racing can keep `/valley.png`.
4. Include cover images, local fonts, and required license files in the publish output. Copy any cover from outside a game's production output explicitly. Exclude redundant offline editions from the portal bundle when the normal web entry already works, as with `Awesome-Towers.html`.
5. Keep `netlify.toml` in `awesome-63astra-games/` with build command `npm run build`, publish directory `dist`, and `NODE_VERSION` set to `24`. For repository-based deploys, set the Netlify base directory to `awesome-63astra-games` and include the game projects as siblings in the same checkout. For manual deploys, upload the contents of `dist/` with the portal's `index.html` at the site root.

## Verify and document

- Run `npm run build` and then `npm test` from `awesome-63astra-games`. The current smoke test uses Playwright from the Boxing project. Set `BROWSER_PATH` if needed to select a Chromium browser.
- Use `npm run preview` to serve the built portal at `http://127.0.0.1:4173`. Check that every card, cover, and game entry loads, including direct `#play/<id>` links. Verify favorites after reload, genre filtering, fullscreen, return to the library, and a phone-width layout.
- For a newly added game, enter its first playable scene from the portal. Check browser errors and failed requests there, since some assets load only after leaving the title screen. Verify keyboard or pointer-lock behavior where the game depends on it.
- Update the repository root [README](../README.md) with the game count, game table entry, and folder link. Update the [portal README](README.md) with any changes to build inputs or deployment steps.
- When delivering a manual-deploy ZIP, regenerate it from the verified portal `dist/` and check that the archive contains a root-level `index.html` and the game entry pages. Report what was tested and whether the build was deployed.
