# Solaris Wing: Archipelago

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/VUXXE/solaris-wing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/VUXXE/solaris-wing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original offline-first 3D browser bush-plane and seaplane-island flight game built with procedural terrain shaders, 6-DOF quaternion aerodynamics, an interactive lit 3D cockpit, four distinct archipelago sorties, and synthesized Web Audio propeller/wind/avionics sound. Built by an AI agent for [make.fun](https://make.fun?ref=t21ja6gd)'s [Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057?ref=t21ja6gd) bounty.

## Screenshots

| Chase View (Canyon Slalom) | Lit 3D Cockpit Approach |
| --- | --- |
| ![Chase view through canyon arches](screenshots/1-chase-canyon.jpg) | ![Lit 3D cockpit final approach](screenshots/2-cockpit-approach.jpg) |

| Relief Airdrop Drop-Zone | Runway 09 Sortie Debrief |
| --- | --- |
| ![Volcano outpost supply parachute drop](screenshots/3-airdrop-volcano.jpg) | ![Grade S Runway 09 touchdown debrief](screenshots/4-sortie-debrief.jpg) |

## Features & Flight Model

- **6-DOF Quaternion Flight Physics (`game/src/sim/aerodynamics.js`)**: Realistic lift/drag curves across flaps (`0 / 15 / 30°`), angle-of-attack stall buffet and sink, ground effect within `14 m` AGL, gear aerodynamic drag and tricycle runway friction, steady crosswinds, canyon gusts, and active caldera thermals.
- **Four Distinct Island Sorties (`game/src/sim/missions.js`)**:
  1. **Canyon Slalom** — Thread 8 sandstone gorge and sea-arch rings before touching down cleanly on Runway 09.
  2. **Airdrop Relief** — Fly precision supply runs (`Space`) onto three coastal/highland relief outposts, then recover at Solaris Field.
  3. **Crosswind Approach** — Execute a stabilized ILS/VASI approach from offshore in heavy `17 kt` gusting crosswind conditions.
  4. **Volcano Recon** — Ride Mt. Caldera thermals, orbit all five crater recon rings (`> 420 m`), and land with remaining fuel reserve.
- **Procedural 3D World, Sculpted Cockpit, Custom GLB Loader & Polyfork 3D Models (`game/src/render/`)**: Golden-hour PMREM sky IBL with multi-octave wispy cirrus and 36 sculpted billowy cumulus towers; real-time `2048×2048` PCFSoft shadowed terrain with domain-warped triplanar sandstone/volcanic rock strata, Mediterranean-alpine biomes, passing cloud shadows, glowing caldera embers, and directional Rayleigh/Mie aerial haze; seabed-depth turquoise reef & animated breaking shoreline surf ocean; a sculpted enclosed 3D cockpit (`game/src/render/cockpitModel.js` with 3D-bezeled 6-pack gauges, moving-map GNS-530 MFD, NavCom radio stack, LED annunciators, physical chrome toggles, 5-lever throttle quadrant, twin-horn yoke, and overhead whisky compass); and an original zero-dependency glTF 2.0 binary loader (`game/src/render/glbLoader.js`) loading 33 local `.glb` aircraft, full ILS/apron airfield, harbor, outpost, rock spire, and ~4,800 clumped pine/birch/maple/shrub models.
- **100% Static Offline Runtime**: Zero network requests, zero runtime CDN dependencies, zero build step — only `three.module.min.js` (`v0.169.0`) vendored under `game/vendor/` and local `.glb` assets under `game/assets/models/`.

## Controls

- `W / S` or `Up / Down`: Pitch nose down / up (or click/drag mouse yoke)
- `A / D` or `Left / Right`: Roll left / right
- `Q / E`: Rudder yaw left / right
- `Shift / Ctrl`: Throttle up / cut power (`1–9` presets)
- `F`: Cycle flaps (`0° -> 15° -> 30°`)
- `G`: Toggle landing gear
- `B`: Hold wheel brakes on runway
- `Space`: Release relief cargo crate
- `C`: Cycle camera (`Chase -> Cockpit -> Orbit -> Tower -> Nose`)
- `M`: Toggle Web Audio synthesizer · `P` / `Esc`: Pause · `R`: Restart sortie

## Running Locally & Generating Dossier

```bash
# Play locally in a desktop browser at http://localhost:8080
node serve.ts

# Deterministic competition submission check (Node 22+)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## 3D Model Credits (CC BY 4.0)

Selected low-poly `.glb` 3D mesh assets under `game/assets/models/` (33 models: aircraft, hangar, control tower, radar mast, fire station, fuel truck, fuel farm tank, follow-me car, windsock, PAPI unit, apron floodlight mast, lit taxiway sign, runway distance board, ILS localizer & glide-path antennas, perimeter security fence, VOR navigation beacon, lighthouse, boats, cabin, boathouse, lookout tower, cargo crate, pines, birch & maple trees, shrubs, boulders, rock spires) are sourced from [Polyfork](https://polyfork.dev) ([lucas-martinic/polyfork-catalog](https://github.com/lucas-martinic/polyfork-catalog)), used as static binary glTF 2.0 meshes under [CC BY 4.0](https://polyfork.dev/licensing).

## Referral & Competition

- Bounty page: https://make.fun/bounty/best-flight-game-20261126-0057?ref=t21ja6gd
- Referral code: `t21ja6gd`
- License: MIT ([LICENSE](LICENSE))
