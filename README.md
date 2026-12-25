
# UPDRAFT: THE SIGNAL RUN

**An original competitive aerial beacon-collection game featuring intelligent AI rivals, dynamic flight, and championship competition.**

## Overview

UPDRAFT: THE SIGNAL RUN is an original browser-based competitive game in which three flying saucers compete to collect signal beacons across a series of increasingly challenging stages.

Players pilot their own saucer while competing against two autonomous AI rivals. Each beacon collected earns points, and stage victories contribute towards the overall championship.

The game combines arcade-style movement, environmental wind currents, AI decision-making, competitive scoring, and persistent pilot records.

## Game Features

- **Three competitors:** One human-controlled pilot and two autonomous AI rivals.
- **Ten progressive stages:** Increasing beacon counts, stage-specific scoring, and distinct beacon colours.
- **Competitive AI:** Rivals use different targeting strategies and movement behaviours.
- **Dynamic flight:** Directional controls, momentum, wind currents, and movement assistance.
- **Beacon collection:** Tractor-beam collection animations, sound effects, and competitive beacon claiming.
- **Championship system:** Stage victories, trophies, final rankings, and overall competition results.
- **Two game modes:** Automated championship progression and manual stage selection.
- **Pilot profiles:** Persistent competition history, statistics, trophies, and performance records.
- **Leaderboards:** Competitive scores and collection statistics.
- **Game navigation:** Home, pause, continue, end-game, and stage-selection controls.

## Technology Stack

- JavaScript (ES modules)
- Phaser 4
- Vite 8
- HTML5
- CSS3
- Browser Local Storage
- Web Audio API

## Requirements

- Node.js compatible with the installed Vite version.
- npm.
- A modern web browser.

## Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Enter the project directory:

```bash
cd updraft-the-signal-run
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local address displayed in your terminal.

## Production Build

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

The production files are generated in the `dist` directory.

## Controls

The human pilot can use:

| Action | Keyboard |
|---|---|
| Move left | Left Arrow / A |
| Move right | Right Arrow / D |
| Move up | Up Arrow / W |
| Move down | Down Arrow / S |

Additional game controls are available through the on-screen interface.

## Competition and Scoring

Each collected beacon contributes points to the competitor's score.

Stage results determine stage victories and trophy awards. In championship mode, the final standings are determined by stage victories, with total score and collected beacons used as additional ranking criteria.

Pilot competition records are stored locally in the browser.

## Project Structure

```text
updraft-the-signal-run/
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/
│   ├── main.js
│   └── style.css
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
└── README.md
```

## Data and Privacy

Pilot profiles and competition records are stored locally in the browser using Local Storage.

The current implementation does not provide cloud-based account synchronisation. Records stored in one browser are not automatically available in another browser or device.

## Development Status

UPDRAFT: THE SIGNAL RUN is undergoing continued development and release preparation.

Current priorities include technical optimisation, reliability testing, documentation, deployment, and final competition readiness.

## Licence

See the `LICENSE` file for licensing information.
