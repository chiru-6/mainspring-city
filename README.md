# Mainspring

**Live: https://chiru-6.github.io/mainspring-city/**

An explorable 3D city built on seven giant gears, running in the browser with three.js. Everything you see is generated in code: no downloaded models, textures or sounds.

## What it does

- **Gears that really mesh.** Each district stands on an involute gear (module 2 m, 20° pressure angle). One sun gear drives six planets, and the phase of each is solved so a tooth always meets a gap. `test/mesh.mjs` checks 18,935 contact points and finds no overlaps.
- **Walking between moving floors.** Meshing gears have the same rim speed at the pitch point, so that is where people and the player step from one turning district to the next. The walker lives in the local frame of the gear underfoot.
- **A live simulation.** Up to 260 residents have homes, jobs and daily routines. Wind and water wind a mainspring; gears, trains, lamps and workshops unwind it. If it runs low, the whole city slows down.
- **Building.** 241 plots can be built on, cleared, moved and undone. Changes feed straight back into the simulation and are saved in the browser.
- **Seven interiors.** A clock tower with a working escapement and a pendulum with a true 7.2 s period, a mainspring whose coils pack as real ones do, a mill, an observatory, a glasshouse, a foundry and a tavern.

## Techniques

- One material and one vertex format for the whole city, so a district's streets and props are one draw call and its houses another.
- Surface detail from a generated `DataArrayTexture`.
- Street lamps stand on rings, so the shader finds the nearest from the angle alone. Every lamp lights its surroundings at the cost of three.
- Townspeople are a single instanced mesh that walks in the vertex shader.
- Buildings are modelled flat, then bent round the curve of their street.

## Run it

```
npx serve site
```

Any static file server works. There is no build step.

## Tests

```
node test/mesh.mjs   # gear geometry
node test/sim.mjs    # three simulated days: people, trains, power, saving
```

The tests import three.js, so run `npm install` first.

## Layout

| File | Contents |
| --- | --- |
| `site/js/plan.js` | gears, streets, plots |
| `site/js/sim.js` | the simulation, with no graphics in it |
| `site/js/kit.js` | geometry builder and involute gears |
| `site/js/landmarks.js` | the seven interiors and their machinery |
| `site/js/houses.js` | buildings for plots |
| `site/js/material.js` | the shared shader |
| `site/js/city.js`, `world.js` | the turning and the fixed parts of the scene |
| `site/js/walk.js`, `main.js`, `sound.js` | movement, interface, synthesised audio |

Built with Claude.
