import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const phaserEntry = resolve(projectRoot, 'node_modules/phaser/src/phaser-no-physics.js');

const verifyPhaserModules = {
    name: 'verify-custom-phaser-modules',
    generateBundle(_outputOptions, outputBundle) {
        const modules = Object.values(outputBundle)
            .filter((output) => output.type === 'chunk')
            .flatMap((output) => Object.keys(output.modules))
            .map((id) => id.replaceAll('\\', '/'));

        const allowedPhysicsHelpers = [
            '/src/physics/arcade/GetCollidesWith.js',
            '/src/physics/arcade/components/Collision.js'
        ];
        const includedForbidden = modules.filter((id) => {
            const isPhysicsModule = id.includes('/node_modules/phaser/src/physics/');
            const isAllowedPhysicsHelper = allowedPhysicsHelpers.some((suffix) => id.endsWith(suffix));
            const isSoundRuntime = id.includes('/node_modules/phaser/src/sound/') &&
                !id.includes('/node_modules/phaser/src/sound/events/');
            const isWorld3D = id.includes('/node_modules/phaser/src/gameobjects/world3d/');

            return (isPhysicsModule && !isAllowedPhysicsHelper) || isSoundRuntime || isWorld3D;
        });

        if (includedForbidden.length > 0) {
            this.error(`The custom Phaser bundle includes excluded modules: ${includedForbidden.join(', ')}`);
        }

        const requiredRenderers = [
            /\/node_modules\/phaser\/src\/renderer\/canvas\//,
            /\/node_modules\/phaser\/src\/renderer\/webgl\//
        ];
        const missingRenderer = requiredRenderers.some((pattern) => !modules.some((id) => pattern.test(id)));
        const phaserChunk = Object.values(outputBundle).find((output) => output.type === 'chunk');

        if (phaserChunk.code.includes('global.Phaser')) {
            this.error('The custom Phaser bundle must use the browser globalThis instead of the Node global identifier.');
        }

        if (missingRenderer) {
            this.error('The custom Phaser bundle must include both Canvas and WebGL renderer modules.');
        }

        console.log('[custom Phaser] Excluded Arcade/Matter systems, World3D, and Phaser Sound runtime; retained Canvas and WebGL.');
    }
};

export default defineConfig({
    root: projectRoot,
    define: {
        'typeof CANVAS_RENDERER': 'true',
        'typeof WEBGL_RENDERER': 'true',
        'typeof WEBGL_DEBUG': 'false',
        'typeof FEATURE_SOUND': 'false',
        global: 'globalThis'
    },
    plugins: [verifyPhaserModules],
    build: {
        outDir: resolve(projectRoot, 'build/custom-phaser'),
        emptyOutDir: true,
        copyPublicDir: false,
        lib: {
            entry: phaserEntry,
            formats: ['es'],
            fileName: () => 'phaser-custom.js'
        }
    }
});