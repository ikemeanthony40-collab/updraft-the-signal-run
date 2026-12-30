# UPDRAFT: THE SIGNAL RUN

**A browser-based aerial arcade championship: pilot a flying saucer, collect signal beacons, and race two AI rivals through a ten-stage sky run.**

[Source code](https://github.com/ikemeanthony40-collab/updraft-the-signal-run)

## The game

Take control of a human pilot in a neon night sky and compete with ORBIT-7 and VERDANT-9. Steer through moving air currents, use boost at the right moment, and collect every beacon in each stage. Win stage trophies and, across the full championship, aim for the top of the final standings.

The distinctive hook is a direct arcade flight race between the player and two rivals with different targeting styles; wind, beacon choices, and stage victories feed one local ten-stage championship.

### Competitors

- **Human Pilot** — steered by the player, with momentum-based flight, a rechargeable boost, and a nearest-beacon direction and distance indicator.
- **ORBIT-7** — an AI rival with an aggressive targeting profile that is more willing to contest beacons near competitors.
- **VERDANT-9** — an AI rival with a tactical profile that weighs nearby competitors when choosing a beacon.

Both AI rivals select among available beacons, adapt their approach as the stage difficulty increases, and are affected by wind currents.

### Stages and championship

The championship has ten increasingly challenging stages. Beacon counts rise from 10 to 55, stage difficulty increases, and each beacon is worth the stage's displayed points.

| Stage | Name | Beacons | Points per beacon |
|---:|---|---:|---:|
| 1 | First Contact | 10 | 100 |
| 2 | Rising Winds | 15 | 150 |
| 3 | Storm Frontier | 20 | 200 |
| 4 | Sky Dominion | 25 | 250 |
| 5 | Final Signal | 30 | 300 |
| 6 | Cloud Breaker | 35 | 350 |
| 7 | Celestial Rush | 40 | 400 |
| 8 | Storm Conqueror | 45 | 450 |
| 9 | Beyond the Horizon | 50 | 500 |
| 10 | Ultimate Updraft | 55 | 550 |

A stage ends after all its beacons have been collected; the competitor with the highest stage score wins its trophy (ties are possible). Championship standings rank competitors by **stage victories**, then **cumulative points**, then **total beacons collected**. Automated flight starts at stage one and advances through the series. Manual flight lets the pilot choose stages; completing all ten distinct stages completes the championship.

### Flight, wind, and collection

Steering combines direction, momentum, and environmental forces. The sky has marked **Forward Wind** and **Updraft** zones that affect flight. A nearest-beacon marker and navigation readout provide direction, distance, and proximity without steering the human pilot. Collecting a beacon uses a tractor-beam animation and awards the current stage's points to that competitor.

### Practice and pilot records

Practice mode lets pilots select and replay an individual stage without changing official career totals or championship records. Pilot profiles keep competition history, stage results, trophy totals, points, beacon counts, and rival records in the browser's Local Storage. New stage and championship history entries store stable competitor IDs alongside familiar display names. Older ambiguous records are preserved; profiles named after an AI callsign are flagged because earlier totals may combine both competitors. Records are local to that browser and are not synchronized to a server.

## Controls

| Action | Keyboard | Touchscreen |
|---|---|---|
| Steer | Arrow keys or `W` `A` `S` `D` | Move the on-screen joystick |
| Boost | Hold `Shift` | Hold **BOOST** |
| Pause / open flight menu | — | Click or tap the on-screen pause/menu button (**PAUSE**). |

The joystick and boost button track pointer state independently, so releasing one touch control does not cancel the other. The on-screen interface also provides start, stage selection, pause/resume, results, and navigation actions. When the browser loses focus or becomes hidden during an active flight, the flight pauses and held input is cleared; it resumes only if it was running before the interruption.

## Mobile layout

The game is **landscape-first**. During a touch-controlled flight, an overlay asks the player to rotate whenever the device is in portrait orientation; orientation comes from the browser's media-query/screen information with viewport dimensions as a fallback, not a narrow-width threshold. The page does not force an orientation lock. Phaser fits the 16:9 canvas into the available app area and responds to scale changes; responsive CSS compacts the home screen in short landscape viewports and arranges the four control hints and paired start/reset actions, with panel scrolling as a fallback for exceptionally short frames. These layout rules have not been comprehensively verified across rendered viewport sizes. Touch controls respect display safe areas. For the intended mobile layout, rotate to landscape before flying.

## Technology

| Technology | Use |
|---|---|
| JavaScript | Game logic, AI, controls, and records |
| Phaser 4 | Game loop, scenes, and Canvas/WebGL rendering |
| Vite 8 | Development server and bundling |
| HTML and CSS | Page shell, game UI, and responsive controls |
| Web Audio API | Generated game sound effects |
| Browser Local Storage | Local pilot profiles and career history |

## JetBrains development tools

WebStorm was the primary development environment for UPDRAFT, providing the workspace for editing and navigating the project, running the local game and development commands, investigating behavior while debugging, and reviewing test and production-build results. The recorded standard and custom build results are available in the release-verification evidence.

Junie is JetBrains' AI coding agent. In this human-directed project, Junie assisted with code analysis and implementation, troubleshooting, test development and refinement, and project and release documentation. The developer set goals and constraints, reviewed proposed changes and verification results, and made the decisions about what to keep; AI assistance did not replace that review or create the complete game independently.

## Event experience

UPDRAFT's focused, browser-based flight-and-collection loop makes it suitable for the Cloud9 event mini-game category: visitors pilot a flying saucer with keyboard or touchscreen controls, race the two AI rivals, collect signal beacons, and adapt to Forward Wind and Updraft zones. Each stage awards a trophy, while championship standings track stage victories, points, and beacons collected.

A practice stage or single championship stage offers a compact play session; visitors who want a longer challenge can continue through the ten-stage championship. The short-session entry point and longer optional run share the same straightforward goal of flying well and collecting beacons, without requiring multiplayer or special event-only modes.

## Run locally

### Requirements

- Node.js supported by the installed Vite version.
- npm and a modern browser.

### Install and start the development server

```bash
git clone https://github.com/ikemeanthony40-collab/updraft-the-signal-run.git
cd updraft-the-signal-run
npm ci
npm run dev
```

Open the local URL printed by Vite.

### Production build

There are two build paths.

Standard Vite production build:

```bash
npm run build
```

This bundles the regular Phaser distribution. The fresh 2026-12-29 final-audit run produced a 1,548.26 kB Phaser chunk (412.65 kB gzip), 66.05 kB main application JavaScript (18.88 kB gzip), 10.74 kB CSS (2.87 kB gzip), and 3.68 kB HTML (1.58 kB gzip). The full output is in `evidence/release-verification/2026-12-29-final-audit/production-build.txt`.

Custom Phaser production build:

```bash
node scripts/build-custom-phaser.mjs
```

It first builds `build/custom-phaser/phaser-custom.js`, then builds the application into `dist` using that custom Phaser bundle. The custom engine configuration checks that the bundle excludes Phaser physics runtime modules except for two explicitly allowed helper modules, excludes World3D and the Phaser Sound runtime, and retains both Canvas and WebGL renderer modules. There is no npm alias for this script. `npm run build` is the standard Vite build and does not create the custom Phaser bundle.

The first build step produces the intermediate `build/custom-phaser/phaser-custom.js`, measured at 1,601.25 kB (356.57 kB gzip). The second step aliases Phaser to that file and emits `dist/assets/phaser-xIet8UKY.js` as the application's Phaser chunk, measured at 1,240.16 kB (326.37 kB gzip). These measurements describe different outputs at successive build stages: the final application's chunk is produced by processing the intermediate engine in the application build, so the two figures are not interchangeable and do not represent two separate runtime downloads. The custom build also produced 66.05 kB main application JavaScript (18.88 kB gzip), 10.74 kB CSS (2.87 kB gzip), and 3.68 kB HTML (1.59 kB gzip). Both standard and custom build outputs, including Vite's warning for chunks larger than 500 kB, are recorded in `evidence/release-verification/2026-12-29-final-audit/production-build.txt`. The earlier 42-test dated build evidence remains unchanged.

To serve the generated `dist` build locally:

```bash
npm run preview
```

### Automated tests

Run the Node.js built-in test runner directly (there is no `test` script in `package.json`):

```bash
node --test
```

The fresh 2026-12-29 final-audit run passed **55 tests, 0 failed, 0 skipped**. Coverage includes beacon cleanup, keyboard/analog and touch input, flight visibility transitions, frame limits and HUD updates, home activity/format selection, practice record isolation, responsive/orientation helpers, reduced-motion and startup behavior, results navigation, championship save/retry and competitor identity, profile validation, and reset-storage failure. The complete output is saved in `evidence/release-verification/2026-12-29-final-audit/test-results.txt`. The existing dated 42-test log and older root-level evidence remain preserved as historical records.

## Browser support and known limitations

- The app targets modern browsers with ES modules and Canvas or WebGL rendering. The custom Phaser bundle retains both renderers, but support is not represented by a published browser/version matrix.
- An earlier project work record reports visual inspection of Championship + Automated, Championship + Manual, and Practice home-screen states at 952×427, but no browser/version metadata or screenshot was retained. This does not establish behavior at other sizes or verify full gameplay flows. Later IDE Browser and Chromium viewport checks were unreliable: the document remained 764×875 under a reported 952×427 setting, and separate emulation attempts lost their browser connection. The 800×400, 768×432, 1024×600, and 1280×720 matrix remains unverified. Browser engine/version and physical-phone results are unavailable.
- The game is landscape-first on touch devices. Portrait touch flights show rotation guidance rather than a portrait-specific flight layout; no physical-phone test is confirmed.
- Decorative animation responds to `prefers-reduced-motion`; browser and assistive-technology behavior has not been comprehensively tested.
- Audio uses the Web Audio API and is initialized/unlocked on a user pointer or keyboard gesture; browser audio policies apply.
- Career data uses browser Local Storage. Clearing or blocking site storage can remove or prevent saved records; there is no cloud backup or cross-device sync.
- Physical-phone testing is **not confirmed** by the available project information.

## Project layout

```text
index.html                   # Accessible page shell and startup fallback
src/
  main.js                    # Phaser scenes, gameplay, UI, and career flow
  startup.js                 # Startup orchestration and visible failure handling
  motion-preferences.js      # Reduced-motion preference handling
  flight-visibility.js       # Active-flight pause/resume on focus/visibility changes
  home-mode-selection.js     # Home activity/format selection and launch routing
  competitor-identity.js     # Stable human/AI competitor IDs and safe legacy mapping
  championship-records.js    # Championship profile updates and save rollback
  flight-input.js            # Keyboard and analog flight input
  mobile-flight-input.js     # Touch joystick/boost pointer state
  game-performance.js        # Active/idle/focus frame limits and HUD text updates
  responsive-layout.js       # Viewport orientation and rotate-prompt decisions
  pilot-profiles.js          # Profile validation, migration, and safe lookup
  profile-reset.js           # Reset storage failure/success flow
  results-actions.js         # Results and navigation action composition
  beacon-visuals.js          # Beacon animation cleanup
  style.css                  # Game and responsive UI styles
public/
  favicon.svg                # Browser tab icon
scripts/
  build-custom-phaser.mjs    # Custom engine and production build runner
tests/                        # Node.js automated tests
vite.config.js               # Standard Vite configuration
vite.custom-engine.config.js # Custom Phaser bundle and module checks
vite.custom-production.config.js
package.json                 # Project metadata, dependencies, and npm scripts
package-lock.json            # Locked dependency tree
LICENSE                      # MIT licence for project materials the creator is entitled to license
```

See [METHODOLOGY.md](METHODOLOGY.md) for the design and engineering approach and [AI_SHOWCASE.md](AI_SHOWCASE.md) for the AI-assisted workflow case study.

## License

UPDRAFT was created and directed by Anthony Mbadiwe Ikeme with AI assistance. The repository includes an MIT licence for project materials the creator is entitled to license. AI-generated output may not qualify for exclusive copyright protection in every jurisdiction. Third-party components remain subject to their own licences; see THIRD_PARTY_NOTICES.md.

Third-party dependency notices and build-time license information are documented in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). Production builds copy this document into `dist/` alongside the generated game files.
