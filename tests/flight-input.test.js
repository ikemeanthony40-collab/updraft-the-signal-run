import assert from 'node:assert/strict';
import test from 'node:test';
import { combineFlightInput } from '../src/flight-input.js';

test('preserves keyboard directions and normalized diagonal movement', () => {
    assert.deepEqual(combineFlightInput({ left: true }), {
        horizontal: -1,
        vertical: 0,
        boostRequested: false
    });

    const diagonal = combineFlightInput({ right: true, up: true });
    assert.ok(Math.abs(diagonal.horizontal - Math.SQRT1_2) < 1e-12);
    assert.ok(Math.abs(diagonal.vertical + Math.SQRT1_2) < 1e-12);
});

test('keeps analog joystick deflection proportional and clamps its range', () => {
    assert.deepEqual(combineFlightInput({ joystickX: 0.4, joystickY: -0.2 }), {
        horizontal: 0.4,
        vertical: -0.2,
        boostRequested: false
    });

    const diagonal = combineFlightInput({ joystickX: 1, joystickY: 1 });
    assert.ok(Math.abs(diagonal.horizontal - Math.SQRT1_2) < 1e-12);
    assert.ok(Math.abs(diagonal.vertical - Math.SQRT1_2) < 1e-12);
});

test('supports simultaneous directional input and touch boost', () => {
    const input = combineFlightInput({
        right: true,
        joystickY: -0.5,
        touchBoost: true
    });

    assert.ok(Math.abs(input.horizontal - (2 / Math.sqrt(5))) < 1e-12);
    assert.ok(Math.abs(input.vertical + (1 / Math.sqrt(5))) < 1e-12);
    assert.equal(input.boostRequested, true);
});

test('combines keyboard and touch boost and ignores invalid joystick axes', () => {
    assert.deepEqual(combineFlightInput({
        left: true,
        joystickX: Number.NaN,
        keyboardBoost: true
    }), {
        horizontal: -1,
        vertical: 0,
        boostRequested: true
    });
});