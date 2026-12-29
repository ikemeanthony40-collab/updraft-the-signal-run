import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
    addDecorativeTween,
    prefersReducedMotion
} from '../src/motion-preferences.js';
import { initializeApplication } from '../src/startup.js';

const mainSource = readFileSync(
    new URL('../src/main.js', import.meta.url),
    'utf8'
);
const htmlSource = readFileSync(
    new URL('../index.html', import.meta.url),
    'utf8'
);

test('reads the system reduced-motion preference and defaults safely', () => {
    assert.equal(prefersReducedMotion({
        matchMedia: query => {
            assert.equal(query, '(prefers-reduced-motion: reduce)');
            return { matches: true };
        }
    }), true);
    assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: false }) }), false);
    assert.equal(prefersReducedMotion({}), false);
});

test('skips decorative tweens only for reduced-motion users', () => {
    const config = { repeat: -1 };
    const calls = [];
    const tweenManager = {
        add: value => {
            calls.push(value);
            return value;
        }
    };

    assert.equal(addDecorativeTween(tweenManager, config, true), null);
    assert.equal(calls.length, 0);
    assert.equal(addDecorativeTween(tweenManager, config, false), config);
    assert.deepEqual(calls, [config]);
});

test('keeps wind and beacon-collection feedback animations intact', () => {
    const collectionStart = mainSource.indexOf('updateCollection()');
    const collectionEnd = mainSource.indexOf('createWindCurrents(', collectionStart);
    const collectionSource = mainSource.slice(collectionStart, collectionEnd);
    const windStart = collectionEnd;
    const windEnd = mainSource.indexOf('createStars(', windStart);
    const windSource = mainSource.slice(windStart, windEnd);

    assert.match(collectionSource, /this\.tweens\.add\(/);
    assert.match(windSource, /this\.tweens\.add\(/);
});

test('initializes the game and removes the loading state only when ready', async () => {
    let ready;
    let failed = false;
    const result = await initializeApplication({
        loadApplication: async () => ({
            startGame: callback => {
                ready = callback;
            }
        }),
        onReady: () => { ready = 'ready'; },
        onFailure: () => { failed = true; }
    });

    assert.equal(result, true);
    assert.equal(typeof ready, 'function');
    ready();
    assert.equal(ready, 'ready');
    assert.equal(failed, false);
});

test('shows startup failure for module loading and game initialization errors', async () => {
    const errors = [];

    assert.equal(await initializeApplication({
        loadApplication: async () => { throw new Error('module load failed'); },
        onReady() {},
        onFailure: error => errors.push(error.message)
    }), false);

    assert.equal(await initializeApplication({
        loadApplication: async () => ({
            startGame: () => { throw new Error('game init failed'); }
        }),
        onReady() {},
        onFailure: error => errors.push(error.message)
    }), false);

    assert.deepEqual(errors, ['module load failed', 'game init failed']);
});

test('associates the pilot-name label with its input', () => {
    assert.match(mainSource, /nameLabel\.htmlFor\s*=\s*['"]pilot-name['"]/);
    assert.match(mainSource, /nameInput\.id\s*=\s*['"]pilot-name['"]/);
});

test('provides visible loading and initialization-failure states in the page shell', () => {
    const fallbackScript = htmlSource.match(/<script>\s*([\s\S]*?)<\/script>/);

    assert.match(htmlSource, /id="startup-status"[^>]*role="status"/);
    assert.match(htmlSource, /Preparing your flight/);
    assert.match(htmlSource, /could not be started/i);
    assert.match(htmlSource, /Reload game/);
    assert.match(htmlSource, /addEventListener\('error'/);
    assert.match(htmlSource, /addEventListener\('unhandledrejection'/);
    assert.match(htmlSource, /window\.updraftStartupFeedback/);
    assert.ok(fallbackScript, 'standalone fallback script exists before module startup');
    assert.doesNotThrow(() => new Function(fallbackScript[1]));
});