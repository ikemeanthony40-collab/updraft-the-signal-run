import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import baseConfig from './vite.config.js';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const customPhaserBundle = resolve(projectRoot, 'build/custom-phaser/phaser-custom.js');
const codeSplitting = baseConfig.build.rolldownOptions.output.codeSplitting;

export default defineConfig({
    ...baseConfig,
    resolve: {
        ...baseConfig.resolve,
        alias: {
            ...baseConfig.resolve?.alias,
            phaser: customPhaserBundle
        }
    },
    build: {
        ...baseConfig.build,
        rolldownOptions: {
            ...baseConfig.build.rolldownOptions,
            output: {
                ...baseConfig.build.rolldownOptions.output,
                codeSplitting: {
                    ...codeSplitting,
                    groups: codeSplitting.groups.map((group) => ({
                        ...group,
                        test: /\/(?:node_modules\/phaser|build\/custom-phaser)\//
                    }))
                }
            }
        }
    }
});