import assert from 'node:assert/strict';
import test from 'node:test';
import {
    getFrameLimit,
    setTextIfChanged
} from '../src/game-performance.js';

test('uses full refresh for gameplay, a reduced idle rate, and a lower blurred rate', () => {
    assert.equal(getFrameLimit(true, true), 0);
    assert.equal(getFrameLimit(false, true), 30);
    assert.equal(getFrameLimit(true, false), 15);
    assert.equal(getFrameLimit(false, false), 15);
});

test('updates HUD text only when the displayed value changes', () => {
    const calls = [];
    const textObject = {
        text: 'BOOST 100% | READY',
        setText(value) {
            this.text = value;
            calls.push(value);
        }
    };

    assert.equal(
        setTextIfChanged(textObject, 'BOOST 100% | READY'),
        false
    );
    assert.equal(
        setTextIfChanged(textObject, 'BOOST 99% | RECHARGING'),
        true
    );
    assert.deepEqual(calls, ['BOOST 99% | RECHARGING']);
});