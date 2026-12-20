# 63Astra Games

One static site for the seven sibling games. Keep awesome-boxing, awesome-fighter, awesome-racing, awesome-rts, awesome-shooter, awesome-towers and awesome-tycoon alongside this folder. The build uses their Vite builds, artwork and locally bundled fonts. It refreshes each game's dist directory and rebuilds this folder's dist.

## Local development

Use Node 24 and npm in awesome-63astra-games. Run `npm run dev` to build and serve at http://127.0.0.1:4173. Run `npm run build` after changes. Use `npm run preview` to serve an existing build.

The build installs missing sibling dependencies with npm ci. Run npm ci in the affected game after a lockfile change. Run `npm test` after building to check the hub and all seven game launch screens. The test uses Playwright from awesome-boxing and a local Chrome or Edge executable on Windows. Set BROWSER_PATH to select a browser elsewhere.

## Netlify

For a manual deployment, drop this folder's **dist** directory into [Netlify Drop](https://app.netlify.com/drop). All game code and assets are included. Serve at the site root because the games request absolute paths.

For continuous deployment, commit all eight folders in one repository, including the games' public files, lockfiles and awesome-tycoon/preview.png. Set the Netlify **base directory** to `awesome-63astra-games`. The included netlify.toml runs `npm run build` and publishes `dist` relative to that base. The Netlify build performs a clean install for each game.

## Play modes

The library supports phone layouts. The games were designed for desktop keyboards, mice and WebGL. Favorites use local browser storage. Returning to the library closes the running game.

Last Train Rumble and Rimefront support local play here. Their online features depend on separate Node WebSocket services, both using /play. Static hosting does not start either service. Online menus inside those games still appear. For network play, run the individual games with their own servers as described in their READMEs.
