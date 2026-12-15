# Jett Lu

Personal portfolio website showcasing projects, technical interests, and background in software engineering.  
Built with HTML, CSS, and JavaScript, and hosted via GitHub Pages.

Live site: https://jett-lu.github.io

## Overview

This site serves as a central hub for presenting my work, experience, and technical focus areas.  
It uses HTML, CSS, and vanilla JavaScript, emphasizing clarity, accessibility, and maintainability. The arcade games use locally bundled Three.js renderers.

## Features

- Responsive, mobile-friendly single-page layout
- Interactive JavaScript-based arcade games demonstrating frontend logic
- Direct links to resume, GitHub, and contact information
- Clean, minimal design focused on readability and usability
- Deployed using GitHub Pages for simplicity and reliability

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript and Three.js (pixel arcade)
- GitHub Pages (hosting)

## Local Development

Serve the repository over HTTP so the arcade's JavaScript modules can load:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765. There is no build step or runtime CDN dependency.

## 3D Pixel Arcade

The pixel arcade is the default experience. A discreet **Legacy mode** link beneath the footer opens the ASCII/2D games (`?mode=legacy`); **Pixel mode** switches back. The URL preserves the choice on refresh. Both modes share gameplay fixes and locally saved high scores; legacy mode does not load the Three.js renderers.

All five games have pixel-art Three.js scenes filling flat carousel frames. Score displays share the portfolio's Arial font. Portfolio sections retain their 2D layout.

- **Asteroids:** an elevated view behind a modeled spacecraft, layered stars, distant asteroid silhouettes, and rotating irregular rocks.
- **Space Invaders:** four colourful rows of volumetric pixel aliens against a layered starfield, with gameplay energy bolts and small destruction fragments.
- **Racing:** a sunset skyline, palm-lined three-lane road, and solid cars.
- **Brick Breaker:** a flat grid with beveled rainbow blocks, a lit sphere, cyan-accented paddle, shadows, and voxel destruction fragments. The ball bounces at the grid edges, with no raised fence or bottom warning line.
- **Snake:** a straight green grid, shaded voxel segments, directional eyes, and a red apple with a stem and leaf. The idle snake forms a horizontal line facing the apple.

Asteroids, Invaders, Brick Breaker and Snake have individual perspective camera and lighting profiles, with a straight overhead neutral view. Gameplay coordinates map onto the horizontal world plane as `(x - 200, elevation, y - 300)`. Camera fitting keeps the entire playable field visible, and preview and gameplay share the same scene, camera and object scale. Mouse movement smoothly tilts previews to reveal geometry and layered starfield parallax, returning to an exactly aligned neutral view on exit. Spaceship previews never draw projectiles; gameplay shooting is unchanged. Racing retains its original camera, renderer and synthwave environment. Snake snaps immediately to each new grid cell on the original 135 ms game tick.

- Press **Play**, then use left/right arrow keys or the two sides of the game. Racing changes lanes, Asteroids rotates, Invaders and Brick Breaker move horizontally, and Snake turns relative to its current direction. **Help** describes each game.
- Press an arrow key or tap the game after game over to restart. **Back** returns to the carousel.
- The existing score storage, Help, and scroll-to-pause behavior are preserved.
- Brick Breaker collisions include the ball's visible radius and bounce from the contacted brick edge. Racing checks the full distance travelled each frame so faster traffic cannot skip through the player.
- The carousel remains centred within the available page width, and keyboard focus moves to the selected game when an end arrow disappears.
- Moving the mouse over the selected preview gently shifts perspective, like looking into a small diorama. The camera returns to centre on mouse leave and stays fixed during gameplay. Touch input and reduced-motion preferences disable this effect.
- Only the selected preview animates, at up to 30 fps; offscreen and reduced-motion previews stay still. The four redesigned scenes render at 200 × 300, while Racing retains 160 × 240. All use DPR 1 and crisp pixel scaling. Brick Breaker and Snake use 512 × 512 directional shadow maps. The two space scenes use directional lighting without shadow maps. Preview animation never advances the game simulation. Original formations, brick layout, collision bounds and grid dimensions remain unchanged.
- If WebGL cannot initialize or its context is lost, the original 2D renderer remains available.

`game-visuals.js` owns Racing and re-exports the four views from `arcade-visuals.js`; `script.js` owns gameplay and controls. Reusable model pools, instanced grids/bricks/voxels and bounded fragment pools limit allocation and draw calls. The new views release GPU resources on context loss, rebuild them on restoration, and dispose listeners, shadow maps and renderers on teardown. Three.js 0.186.1 and its MIT license are in `vendor/three/`. The JavaScript files are jsDelivr's Terser-minified copies of the versioned npm build; the core is stored as `three.core.js` to match the module's relative import. Their bytes were compared against the recorded CDN URLs, and the license against npm's integrity-verified archive. `vendor/three/provenance.json` records the sources and SHA-256 checksums. All scene models and textures are generated locally; no external model assets are required.

## Manual checks

After editing, use the local HTTP server to check:

- All five games in pixel and legacy modes: Help, Play, controls, pause, retry, and return to the carousel.
- Keyboard navigation, section links, mobile layout, and project refresh.
- Browser console errors and failed asset requests.

## Deployment and external services

Publish the desired branch's repository root with GitHub Pages and enable HTTPS in the repository's Pages settings. The experimental branch is not automatically the published branch. No environment variables, secrets, API keys or backend are needed. Keep `vendor/three/`, the icons and `Resume_JettLu.pdf` with the root files. Update the HTML/module version query strings when changing cached CSS or JavaScript.

Projects use GitHub's public REST API, with request timeouts and optional session caching. API failures or rate limits show a useful fallback; a failed refresh retains existing cards. High scores use optional local storage and remain usable if storage is blocked. Never add a GitHub token to the browser code.

Direct section links are realigned after the initial project cards load. Any wheel, touch, pointer or keyboard interaction cancels that adjustment so loading cannot pull the visitor away from their chosen position.

The page's meta Content Security Policy restricts scripts and API connections. The `frame-ancestors` directive requires an HTTP response header and cannot be enforced by a meta tag; use a host/proxy with configurable response headers if embedding protection is required. See [MDN's frame-ancestors reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors).

## Goals and Design Philosophy

- Keep the site simple, fast, and easy to maintain
- Avoid unnecessary frameworks or build tooling
- Prioritize accessibility, readability, and clean structure
- Serve as a clear entry point to projects and technical work

## License

This project is licensed under the MIT License.
