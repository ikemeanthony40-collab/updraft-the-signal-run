# AI-Powered Workflow Case Study

## UPDRAFT: THE SIGNAL RUN — Cloud9 × JetBrains Best AI-Powered Workflow Story

### Summary and attribution

UPDRAFT is a browser arcade game in which a human pilot races two AI rivals through a ten-stage beacon-collection championship. The development record describes a human-directed workflow using JetBrains WebStorm as the IDE and JetBrains Junie as an assistant for code investigation, implementation, tests, and refinement in an isolated project copy.

The developer set the goals, constraints, and acceptance criteria; reviewed changes and test results; and decided what to keep. WebStorm was the working environment for navigating the multi-file Phaser project, inspecting implementation and changes, running the application and project checks, and reviewing test/build results; Junie was the AI coding agent. Junie assisted with focused investigation and implementation, but did not independently design or create the complete game. Suggestions were checked against existing behavior and tests rather than treated as proof. WebStorm was identified in the IDE environment as version 2026.3.2; no reliable Junie version record is available. The repository history does not attribute individual changes to a person or tool, and no shareable Junie transcript or session artifact is available. Accordingly, the AI-assisted development account is first-party, not independently verifiable session evidence.

### How work was organized and reviewed

The documented review approach emphasized scoped tasks: state the desired behavior and preservation constraints, inspect relevant implementation and tests, then review focused changes against regression coverage and requested checks. This summarizes the approach rather than reconstructing an exact Junie session sequence. The developer retained decisions about scope and approval. Review findings sometimes exposed problems not obvious from labels or helper tests, so production wiring was traced before accepting a fix. Examples in the work record include duplicate pause actions, unsafe profile keys and malformed stored data, championship-save rollback/retry, and the possibility of player names colliding with AI callsigns. The mobile joystick/BOOST work illustrates why expected behavior and preservation constraints matter: joystick and boost pointer state should remain independent, while release/cancel/reset cleanup and regression coverage are reviewed across the relevant input code and game wiring. This is an illustration, not a reconstructed prompt or session chronology. Fixes were paired with tests for the underlying behavior, including stable competitor IDs that preserve existing display names and ranking rules.

### Concrete examples

| Area | Work-recorded Junie assistance | Implementation to review |
|---|---|---|
| Custom Phaser production build | Investigated the production dependency footprint and refined the custom bundling workflow. | `scripts/build-custom-phaser.mjs` runs a custom engine build followed by the application build. `vite.custom-engine.config.js` bundles from `phaser-no-physics.js`, checks excluded physics/World3D/Phaser Sound runtime modules, and verifies Canvas and WebGL remain. |
| Mobile joystick and BOOST | Investigated touch edge cases and improved independent pointer tracking and control cleanup. | `src/mobile-flight-input.js` tracks a joystick pointer separately from a set of boost pointers; `src/main.js` handles release/cancel and resets state. `src/flight-input.js` combines keyboard and touch input. |
| Results navigation | Traced duplicate home/exit actions appearing when result actions were composed. | `src/results-actions.js` deduplicates reserved navigation labels while retaining other actions and the pause-screen continue action. |
| Idle rendering and particles | Refined work scheduling outside active play and the lifecycle of ambient effects. | `src/game-performance.js` selects uncapped active gameplay, 30 FPS while inactive and focused, or 15 FPS while unfocused. `src/main.js` emits ambient particle/glow pairs periodically and destroys them after their fade tween. |
| Home screen and mode selection | Refined activity and competition-format choices while preserving the existing game modes and stage-start rules. | `src/main.js` presents Championship/Practice and paired Automated/Manual choices; `src/home-mode-selection.js` routes launches. `src/style.css` styles the selectors and landscape/portrait layouts. Browser confirmation across the requested viewport matrix is not available. |
| Viewport, visibility, and motion handling | Refined orientation decisions and lifecycle cleanup; added active-flight interruption handling and reduced-motion behavior. | `src/responsive-layout.js`, `src/flight-visibility.js`, and `src/motion-preferences.js` support orientation guidance, focus/visibility pause-resume, and the reduced-motion preference. These code paths have automated helper coverage; browser/device behavior is not claimed as verified. |
| Pilot/rival record identity | Added stable identities so a player may keep either AI callsign without merging new career totals. | `src/competitor-identity.js`, `src/championship-records.js`, and `src/pilot-profiles.js` store IDs separately from display names, preserve ambiguous legacy records, and flag profiles whose older totals may overlap. |

### Test, build, and evidence record

The preserved `evidence/release-verification/2026-12-29/` files remain the earlier 42-test record. A fresh final-audit run is recorded separately under `evidence/release-verification/2026-12-29-final-audit/`: 55 tests passed, and both standard and custom builds exited successfully with Vite's >500 kB warning visible. The standard build reported a 1,548.26 kB Phaser chunk / 412.65 kB gzip; the custom build reported a 1,240.16 kB Phaser chunk / 326.37 kB gzip and a 1,601.25 kB generated engine / 356.57 kB gzip. The same-run standard/custom comparison describes two build configurations for the current uncommitted source, not a historical pre-optimization before/after result. Root-level evidence remains older and unchanged.

The new local records include the complete 55-test and standard/custom build command outputs, exit codes, current bundle measurements, Node/npm versions, syntax-check count, dependency listing, audit result, and working-tree base commit. They are captured local outputs, not independently authenticated CI artifacts. The earlier 42-test evidence remains preserved and is clearly separate from this final-audit run.

Earlier project notes report a limited visual inspection of the three home-screen states at 952×427, but browser/version metadata and genuine retained screenshots are unavailable. Later viewport emulation did not reliably match the requested dimensions. Full gameplay/browser flows, other viewport sizes, and physical-device behavior are not verified here. No claim is made that the automated test suite proves rendered browser behavior.

### Lessons and remaining substantiation

- AI-generated code still needs source review and tests against the production configuration; a helper-only test can miss an incorrect integration path.
- AI assistance was most useful when a task had a narrow objective, explicit constraints on behavior to preserve, measurable acceptance criteria, and human review of the implementation and relevant test results before proceeding.
- Preserve older logs and label their source snapshot rather than silently treating them as current evidence.
- Keep measured output distinct from estimates: the final-audit bundle sizes are fresh build measurements; the historical pre-optimization before/after analyzer evidence is still unavailable.
- For bonus judging, capture genuine, permitted WebStorm/Junie workflow artifacts and the actual Junie version if the IDE can report it. No session transcript or version record is currently included, and Git history cannot prove tool usage.
- If presenting browser checks, record browser/version, operating system, viewport, date, and genuine output. Physical-device testing has not been evidenced.
- Confirm the named MIT copyright holder has authority over all included contributions/assets before release.

### Submission links after publication

- Repository: <https://github.com/ikemeanthony40-collab/updraft-the-signal-run>
- Direct case-study link once the current `AI_SHOWCASE.md` is committed to the default `main` branch: <https://github.com/ikemeanthony40-collab/updraft-the-signal-run/blob/main/AI_SHOWCASE.md>

The published documentation and presentation commits cited here are `679885b` (Clarify README build commands and bundle sizes), `b136f8e` (Document JetBrains tools and event experience), and `421a6d4` (Clarify UPDRAFT development methodology). Their changes concern project documentation and presentation; commit history does not independently establish which code changes Junie produced. The AI-assisted development account remains first-party: no shareable Junie transcript/session artifact or reliable Junie version record is available. The repository URL above resolves to the project repository. The direct case-study URL will show this revised document only after `AI_SHOWCASE.md` itself is committed and pushed to `main`; GitHub currently returns 404 for that path. This publication note concerns this file and makes no claim that the rest of the working tree has no uncommitted changes.
