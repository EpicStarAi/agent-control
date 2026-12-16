# Location visualization for the 2D fallback

The browser's WebGL is disabled. Users should still see the actual 3D location designs, not only agent cards. This upgrade renders six existing Agent Office scenes with headless Chromium/SwiftShader, using a synthetic, idle fixture team and a loopback-only read-only static server. No real credentials, agent tasks, or live user data are used. Only the canvas is captured. Scenes are original to the existing Agent Office source and its license; use that project's licensed code/assets.

- office, starship, scriptorium, mission, noir, wizard.
- The browser switches between the six JPEGs. Its live cards and status feed remain real; the images are static previews, not a live 3D engine.
- A normal WebGL-capable browser still runs the full 3D view. Force the light view with /?view=2d.

## Reproduce on the Office host

1. Apply the base WebGL fallback (see README.md).
2. Use the existing Playwright runtime on /opt/agent-office; set PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE if paths differ.
3. `node render-locations.mjs /opt/agent-office/dist /tmp/office-location-renders`. The optional following names select particular scenes; omit to render all six. The renderer is development-only and loads only a local fixture server.
4. `python3 apply-location-view.py /opt/agent-office /tmp/office-location-renders`, then `npm run build`. Back up the existing adapter, assets and dist before publishing. The patch refuses unknown adapter versions.
5. Open the app in a non-WebGL browser and switch locations. Check the live status feed, image loading, simulation toggle and the regular 3D path in a WebGL browser.

The JPEGs are generated on the deployment host from upstream scene source; the reproduction script and UI live here rather than storing binary fixture renders in Git.
