export function createMobileFlightInputState() {
    return {
        joystickPointerId: null,
        joystickX: 0,
        joystickY: 0,
        boostPointers: new Set()
    };
}

export function beginJoystickPointer(state, pointerId) {
    if (state.joystickPointerId !== null) return false;

    state.joystickPointerId = pointerId;
    return true;
}

export function setJoystickDirection(state, pointerId, x, y) {
    if (state.joystickPointerId !== pointerId) return false;

    state.joystickX = Number.isFinite(x)
        ? Math.max(-1, Math.min(1, x))
        : 0;
    state.joystickY = Number.isFinite(y)
        ? Math.max(-1, Math.min(1, y))
        : 0;

    return true;
}

export function releaseJoystickPointer(state, pointerId) {
    if (state.joystickPointerId !== pointerId) return false;

    state.joystickPointerId = null;
    state.joystickX = 0;
    state.joystickY = 0;

    return true;
}

export function beginBoostPointer(state, pointerId) {
    if (state.boostPointers.has(pointerId)) return false;

    state.boostPointers.add(pointerId);
    return true;
}

export function releaseBoostPointer(state, pointerId) {
    return state.boostPointers.delete(pointerId);
}

export function resetMobileFlightInputState(state) {
    state.joystickPointerId = null;
    state.joystickX = 0;
    state.joystickY = 0;
    state.boostPointers.clear();
}