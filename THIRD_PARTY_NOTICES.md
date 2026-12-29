# Third-Party Notices

This document records third-party notices applicable to code included in the browser game and identifies the licenses declared by the dependency tree. It supplements, and does not replace, the repository's MIT `LICENSE` for the original project materials.

## Notices for code included in the browser game

The production browser output includes Phaser 4.3.0 and its `eventemitter3` 5.0.4 dependency. Vite 8.4.5 contributes its module-preload helper to the application entry. The following notices are reproduced from the corresponding installed package license files.

### Phaser 4.3.0 — MIT

Source: `node_modules/phaser/LICENSE.md`

```text
The MIT License (MIT)

Copyright (c) 2026 Richard Davey, Phaser Studio Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### eventemitter3 5.0.4 — MIT

Source: `node_modules/eventemitter3/LICENSE`

```text
The MIT License (MIT)

Copyright (c) 2014 Arnout Kazemier

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Vite 8.4.5 module-preload helper — MIT

Source: `node_modules/vite/LICENSE.md`, “Vite core license” section

```text
MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The Vite package's separate bundled-dependency catalog is not an inventory of code in this game output; the Vite package itself is a build-time tool and is not shipped with the browser game.

## Build-time dependency license inventory

The following 44 entries and license identifiers are from `package-lock.json`. This inventory describes the locked dependency tree, not the contents of the browser bundle. Platform-specific optional packages are listed even when they are not installed on this host. Phaser and `eventemitter3` are runtime dependencies also identified above as code included in the browser game; Vite and the remaining bundler/toolchain dependencies are used for development or builds and are not thereby included in the game output.

| Package | Locked version | Declared license |
|---|---:|---|
| `@oxc-project/types` | 0.163.0 | MIT |
| `@rolldown/binding-android-arm-eabi` | 1.5.1 | MIT |
| `@rolldown/binding-android-arm64` | 1.5.1 | MIT |
| `@rolldown/binding-darwin-arm64` | 1.5.1 | MIT |
| `@rolldown/binding-darwin-x64` | 1.5.1 | MIT |
| `@rolldown/binding-freebsd-x64` | 1.5.1 | MIT |
| `@rolldown/binding-linux-arm-gnueabihf` | 1.5.1 | MIT |
| `@rolldown/binding-linux-arm64-gnu` | 1.5.1 | MIT |
| `@rolldown/binding-linux-arm64-musl` | 1.5.1 | MIT |
| `@rolldown/binding-linux-ppc64-gnu` | 1.5.1 | MIT |
| `@rolldown/binding-linux-s390x-gnu` | 1.5.1 | MIT |
| `@rolldown/binding-linux-x64-gnu` | 1.5.1 | MIT |
| `@rolldown/binding-linux-x64-musl` | 1.5.1 | MIT |
| `@rolldown/binding-openharmony-arm64` | 1.5.1 | MIT |
| `@rolldown/binding-wasm32-wasi` | 1.5.1 | MIT |
| `@rolldown/binding-win32-arm64-msvc` | 1.5.1 | MIT |
| `@rolldown/binding-win32-x64-msvc` | 1.5.1 | MIT |
| `@rolldown/pluginutils` | 1.1.2 | MIT |
| `detect-libc` | 2.1.2 | Apache-2.0 |
| `eventemitter3` | 5.0.4 | MIT |
| `fdir` | 6.5.0 | MIT |
| `fsevents` | 2.3.3 | MIT |
| `lightningcss` | 1.33.0 | MPL-2.0 |
| `lightningcss-android-arm64` | 1.33.0 | MPL-2.0 |
| `lightningcss-darwin-arm64` | 1.33.0 | MPL-2.0 |
| `lightningcss-darwin-x64` | 1.33.0 | MPL-2.0 |
| `lightningcss-freebsd-x64` | 1.33.0 | MPL-2.0 |
| `lightningcss-linux-arm-gnueabihf` | 1.33.0 | MPL-2.0 |
| `lightningcss-linux-arm64-gnu` | 1.33.0 | MPL-2.0 |
| `lightningcss-linux-arm64-musl` | 1.33.0 | MPL-2.0 |
| `lightningcss-linux-x64-gnu` | 1.33.0 | MPL-2.0 |
| `lightningcss-linux-x64-musl` | 1.33.0 | MPL-2.0 |
| `lightningcss-win32-arm64-msvc` | 1.33.0 | MPL-2.0 |
| `lightningcss-win32-x64-msvc` | 1.33.0 | MPL-2.0 |
| `nanoid` | 3.3.20 | MIT |
| `napi-windows-process-start-time` | 0.1.0 | MIT |
| `phaser` | 4.3.0 | MIT |
| `picocolors` | 1.1.1 | ISC |
| `picomatch` | 4.0.7 | MIT |
| `postcss` | 8.5.35 | MIT |
| `rolldown` | 1.5.1 | MIT |
| `source-map-js` | 1.3.0 | BSD-3-Clause |
| `tinyglobby` | 0.2.17 | MIT |
| `vite` | 8.4.5 | MIT |

## MPL-2.0 and toolchain distribution

`lightningcss` 1.33.0 and its platform packages are declared MPL-2.0 and are build-time CSS tooling, not code identified in the browser game output. MPL-2.0 applies to its covered software, not to the game or its separate source files merely because the tool is used. If distributing Lightning CSS or other covered software in executable form, the license requires that the corresponding source form be made available and recipients be told how to obtain it; license notices in the covered source must not be removed or materially altered. Include the complete `node_modules/lightningcss/LICENSE` when distributing that package and comply with the license for any modifications to covered files.

The dependency table gives declared lockfile license identifiers; it is not a substitute for the full license and notice files when distributing the dependencies themselves. In particular, the installed `@rolldown/binding-win32-x64-msvc` metadata declares MIT but its package root has no license file, and several optional platform packages are not installed on this host. These build-only packages are not identified as code in the browser game output; obtain and preserve their applicable notices before redistributing those package artifacts.