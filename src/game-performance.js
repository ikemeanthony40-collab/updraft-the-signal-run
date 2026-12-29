export function getFrameLimit(isGameplayActive, isWindowFocused) {
    if (!isWindowFocused) return 15;
    return isGameplayActive ? 0 : 30;
}

export function setTextIfChanged(textObject, text) {
    if (textObject.text === text) return false;

    textObject.setText(text);
    return true;
}