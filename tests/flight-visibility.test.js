import assert from 'node:assert/strict';
import test from 'node:test';
import {
    beginBoostPointer,
    beginJoystickPointer,
    createMobileFlightInputState,
    resetMobileFlightInputState,
    setJoystickDirection
} from '../src/mobile-flight-input.js';
import { createFlightVisibilityController } from '../src/flight-visibility.js';

function createEventTarget() {
    const listeners = new Map();

    return {
        addEventListener(type, listener) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(listener);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        dispatch(type) {
            listeners.get(type)?.forEach(listener => listener());
        },
        listenerCount(type) {
            return listeners.get(type)?.size || 0;
        }
    };
}

function createVisibilityHarness({ isFlightActive = () => true, resetInput = () => {} } = {}) {
    const windowObject = createEventTarget();
    const documentObject = createEventTarget();
    const calls = [];
    let focused = true;

    documentObject.hidden = false;
    documentObject.hasFocus = () => focused;

    const controller = createFlightVisibilityController({
        documentObject,
        windowObject,
        isFlightActive,
        resetInput,
        onFocusChange: value => calls.push(['focus', value]),
        pauseFlight: () => calls.push(['pause']),
        resumeFlight: () => calls.push(['resume'])
    });

    return {
        calls,
        controller,
        documentObject,
        windowObject,
        setFocused(value) {
            focused = value;
        }
    };
}

test('pauses an active flight while hidden and resumes it after visibility and focus return', () => {
    const harness = createVisibilityHarness();

    harness.documentObject.hidden = true;
    harness.documentObject.dispatch('visibilitychange');
    assert.deepEqual(
        harness.calls.filter(([event]) => event === 'pause'),
        [['pause']]
    );

    harness.documentObject.hidden = false;
    harness.setFocused(false);
    harness.documentObject.dispatch('visibilitychange');
    assert.equal(
        harness.calls.some(([event]) => event === 'resume'),
        false
    );

    harness.setFocused(true);
    harness.windowObject.dispatch('focus');
    assert.deepEqual(
        harness.calls.filter(([event]) => event === 'resume'),
        [['resume']]
    );
    harness.controller.destroy();
});

test('pauses on window blur and resumes on focus without a visibility change', () => {
    const harness = createVisibilityHarness();

    harness.windowObject.dispatch('blur');
    harness.windowObject.dispatch('focus');

    assert.deepEqual(
        harness.calls.filter(([event]) => event === 'pause'),
        [['pause']]
    );
    assert.deepEqual(
        harness.calls.filter(([event]) => event === 'resume'),
        [['resume']]
    );
    harness.controller.destroy();
});

test('does not resume a flight that the player explicitly paused before hiding', () => {
    let explicitlyPaused = true;
    const harness = createVisibilityHarness({
        isFlightActive: () => !explicitlyPaused
    });

    harness.windowObject.dispatch('blur');
    harness.documentObject.hidden = true;
    harness.documentObject.dispatch('visibilitychange');
    harness.documentObject.hidden = false;
    harness.setFocused(true);
    harness.documentObject.dispatch('visibilitychange');
    harness.windowObject.dispatch('focus');

    assert.equal(
        harness.calls.some(([event]) => event === 'pause'),
        false
    );
    assert.equal(
        harness.calls.some(([event]) => event === 'resume'),
        false
    );
    harness.controller.destroy();
});

test('does not resume after game-over while the document was hidden', () => {
    const gameOver = true;
    const harness = createVisibilityHarness({
        isFlightActive: () => !gameOver
    });

    harness.documentObject.hidden = true;
    harness.windowObject.dispatch('blur');
    harness.documentObject.dispatch('visibilitychange');
    harness.documentObject.hidden = false;
    harness.setFocused(true);
    harness.documentObject.dispatch('visibilitychange');

    assert.equal(
        harness.calls.some(([event]) => event === 'resume'),
        false
    );
    harness.controller.destroy();
});

test('resets joystick and every held BOOST pointer on blur or hide', () => {
    const mobileInput = createMobileFlightInputState();
    beginJoystickPointer(mobileInput, 11);
    setJoystickDirection(mobileInput, 11, 0.7, -0.5);
    beginBoostPointer(mobileInput, 22);
    beginBoostPointer(mobileInput, 23);

    const harness = createVisibilityHarness({
        resetInput: () => resetMobileFlightInputState(mobileInput)
    });

    harness.documentObject.hidden = true;
    harness.documentObject.dispatch('visibilitychange');

    assert.equal(mobileInput.joystickPointerId, null);
    assert.deepEqual([mobileInput.joystickX, mobileInput.joystickY], [0, 0]);
    assert.equal(mobileInput.boostPointers.size, 0);
    harness.controller.destroy();
});

test('removes its window and document listeners when destroyed', () => {
    const harness = createVisibilityHarness();

    harness.controller.destroy();

    assert.equal(harness.windowObject.listenerCount('blur'), 0);
    assert.equal(harness.windowObject.listenerCount('focus'), 0);
    assert.equal(harness.documentObject.listenerCount('visibilitychange'), 0);
});