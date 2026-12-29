import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

await build({ configFile: resolve(projectRoot, 'vite.custom-engine.config.js') });
await build({ configFile: resolve(projectRoot, 'vite.custom-production.config.js') });