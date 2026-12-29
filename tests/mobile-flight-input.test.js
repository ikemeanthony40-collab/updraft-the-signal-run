import assert from 'node:assert/strict';
import test from 'node:test';
import {
    beginBoostPointer,
    beginJoystickPointer,
    createMobileFlightInputState,
    releaseBoostPointer,
    releaseJoystickPointer,
    resetMobileFlightInputState,
    setJoystickDirection
} from '../src/mobile-flight-input.js';

test('joystick and boost keep independent pointer state through either release order', () => {
    const state = createMobileFlightInputState();

    assert.equal(beginJoystickPointer(state, 11), true);
    assert.equal(beginBoostPointer(state, 22), true);
    assert.equal(setJoystickDirection(state, 11, 0.6, -0.4), true);

    assert.equal(releaseBoostPointer(state, 22), true);
    assert.deepEqual(
        [state.joystickPointerId, state.joystickX, state.joystickY],
        [11, 0.6, -0.4]
    );
    assert.equal(state.boostPointers.size, 0);

    assert.equal(beginBoostPointer(state, 22), true);
    assert.equal(releaseJoystickPointer(state, 11), true);
    assert.equal(state.joystickPointerId, null);
    assert.deepEqual([state.joystickX, state.joystickY], [0, 0]);
    assert.deepEqual([...state.boostPointers], [22]);
});

test('unrelated pointer releases do not cancel either active control', () => {
    const state = createMobileFlightInputState();

    beginJoystickPointer(state, 3);
    beginBoostPointer(state, 4);
    setJoystickDirection(state, 3, -0.7, 0.2);

    assert.equal(releaseJoystickPointer(state, 4), false);
    assert.equal(releaseBoostPointer(state, 3), false);
    assert.deepEqual(
        [state.joystickPointerId, state.joystickX, state.joystickY],
        [3, -0.7, 0.2]
    );
    assert.deepEqual([...state.boostPointers], [4]);
});

test('boost remains pressed until its final independent pointer is released', () => {
    const state = createMobileFlightInputState();

    assert.equal(beginBoostPointer(state, 31), true);
    assert.equal(beginBoostPointer(state, 32), true);
    assert.equal(releaseBoostPointer(state, 31), true);
    assert.deepEqual([...state.boostPointers], [32]);
    assert.equal(releaseBoostPointer(state, 32), true);
    assert.equal(state.boostPointers.size, 0);
});

test('reset clears both controls for pause, visibility and stage transitions', () => {
    const state = createMobileFlightInputState();

    beginJoystickPointer(state, 41);
    beginBoostPointer(state, 42);
    setJoystickDirection(state, 41, 1, -1);
    resetMobileFlightInputState(state);

    assert.equal(state.joystickPointerId, null);
    assert.deepEqual([state.joystickX, state.joystickY], [0, 0]);
    assert.equal(state.boostPointers.size, 0);
});