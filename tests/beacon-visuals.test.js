import assert from 'node:assert/strict';
import test from 'node:test';
import { destroyBeaconVisual } from '../src/beacon-visuals.js';

test('beacon cleanup stops the parent and glow tweens before destroying it', () => {
    const targets = [];
    let destroyed = false;
    const visual = {
        active: true,
        destroy() {
            destroyed = true;
        }
    };
    const outerGlow = {};
    const beacon = { visual, outerGlow };
    const tweens = {
        killTweensOf(target) {
            targets.push(target);
        }
    };

    destroyBeaconVisual(tweens, beacon);

    assert.deepEqual(targets, [visual, outerGlow]);
    assert.equal(destroyed, true);
});