import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const noticesFile = resolve(projectRoot, 'THIRD_PARTY_NOTICES.md');

const copyThirdPartyNotices = {
    name: 'copy-third-party-notices',
    writeBundle(outputOptions) {
        if (!outputOptions.dir) return;

        copyFileSync(
            noticesFile,
            resolve(projectRoot, outputOptions.dir, 'THIRD_PARTY_NOTICES.md')
        );
    }
};

export default defineConfig({
    // GitHub Pages serves this project from /updraft-the-signal-run/.
    base: '/updraft-the-signal-run/',
    plugins: [copyThirdPartyNotices],
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        {
                            name: 'phaser',
                            test: /\/node_modules\/phaser\//
                        }
                    ]
                }
            }
        }
    }
});
