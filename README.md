# Atlys Air (arcade rebuild)

The stylized arcade rebuild of Atlys Air: a living travel poster you fly through. Free, keyless, no map data dependencies in the M0 look (street layouts may return later as stylized ground patterns).

## Status

M3 plus: six destinations and visa-pain barriers. The full run (gates, combo, near-miss, boost, speed juice, grades, AtlysProtect, result card) over six selectable poster cities, each its own palette, sky, ground, skyline and hero landmark: Dubai (Burj Khalifa and the sail), Paris (Eiffel Tower over the Seine), Bangkok (Wat Arun), Singapore (Marina Bay Sands), Delhi (India Gate and the Qutub Minar), New York (a stepped Empire spire and skyline wall). Along the route, red rejection stamps (DENIED, REJECTED) drift across the lane as barriers to dodge. Hitting one costs an AtlysProtect charge; cleanly passing one feeds the combo. In Delhi the route threads straight through the India Gate archway as a hero moment (only the piers are solid). The brand wordmark (with its built-in jet) is the logo on the start screen, the in-flight HUD and the result card.

M4 (the finishing pass): synthesized audio (an engine bed that pitches with airspeed and boost, a distinct checkpoint chime, a boost whoosh, pickup and hit cues), a mute toggle (the SOUND chip or the M key); full mobile support (a floating drag joystick and a BOOST button on touch devices); adaptive quality that sheds the film grain then the pixel ratio if the frame rate dips, with mobile starting one tier leaner; the sim and audio pause when the tab is hidden; and a live diagnostics overlay on `?debug`.

## Adding a destination

Copy a file in `src/cities/`, change the palette, sun, ground style, layout and landmarks, then add it to `src/cities/index.js`. Landmarks come from `src/world/landmarks.js` (add a builder and key it in `BUILDERS`). Everything else is shared.

## Run

```
npm install
npm run dev
```

Open http://localhost:5176. Steer with WASD or arrows, hold Shift or Space to boost, Q and E rudder, M mutes. Fly through the orange gates, grab coin lines, dodge the red rejection stamps, skim towers for near-miss bonuses. On a phone, drag to steer and hold the BOOST button.

Headless tools (dev server running):
- `npm run shot` captures the static look frame
- `node tools/fly.mjs <label>` autopilots the course and captures motion frames

## How it plays

The flight model is a real force-based aerodynamic sim (lift, drag, thrust, gravity, bank to turn) tuned for arcade feel: brisk cruise, a low ceiling that keeps you in the canyon, and direct turn authority (`turnAssist`) so the stick turns the nose tightly instead of carving a wide realistic arc. All tuning is in `src/world/flight.js`. The course is a hand-placed spline of waypoints in `src/world/course.js`.

## How the look works

No lights, no shadow maps. The sun is fixed per city, so shading is baked into face colors at build time (sun side, shade side cooled toward dusk, lighter tops), shadows are painted onto the ground canvas as skewed shapes, and the sky dome is a four stop gradient shader with the sun disc. Deterministic, identical on every device, and fast enough for phones. All tuning lives in `src/core/palette.js`.

## Attributions

- Jet base model: "Jet" by jeremy on Poly Pizza (CC-BY 3.0), recolored
- Libraries: three.js (MIT), postprocessing (MIT)

## Deployment note

This repository auto deploys on push. Do not push or deploy. Local dev only until approved.
