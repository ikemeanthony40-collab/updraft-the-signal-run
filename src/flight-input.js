function clampAxis(value) {
    if (!Number.isFinite(value)) return 0;

    return Math.max(-1, Math.min(1, value));
}

export function combineFlightInput(input = {}, result = {}) {
    const {
        left = false,
        right = false,
        up = false,
        down = false,
        joystickX = 0,
        joystickY = 0,
        keyboardBoost = false,
        touchBoost = false
    } = input;

    let horizontal = (right ? 1 : left ? -1 : 0) + clampAxis(joystickX);
    let vertical = (down ? 1 : up ? -1 : 0) + clampAxis(joystickY);

    horizontal = clampAxis(horizontal);
    vertical = clampAxis(vertical);

    const inputLength = Math.hypot(horizontal, vertical);

    if (inputLength > 1) {
        horizontal /= inputLength;
        vertical /= inputLength;
    }

    result.horizontal = horizontal;
    result.vertical = vertical;
    result.boostRequested = Boolean(keyboardBoost || touchBoost);

    return result;
}