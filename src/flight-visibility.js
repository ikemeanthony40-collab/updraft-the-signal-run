export function createFlightVisibilityController({
    documentObject = globalThis.document,
    windowObject = globalThis.window,
    isFlightActive,
    resetInput,
    pauseFlight,
    resumeFlight,
    onFocusChange = () => {}
}) {
    let documentHidden = Boolean(documentObject?.hidden);
    let windowFocused = !documentHidden && (
        typeof documentObject?.hasFocus !== 'function' ||
        documentObject.hasFocus()
    );
    let automaticallyPaused = false;
    let destroyed = false;

    const updateFocus = focused => {
        windowFocused = Boolean(focused) && !documentHidden;
        onFocusChange(windowFocused);
    };

    const pauseForInterruption = () => {
        resetInput();

        if (automaticallyPaused || !isFlightActive()) return;

        automaticallyPaused = true;
        pauseFlight();
    };

    const resumeAfterInterruption = () => {
        if (!automaticallyPaused || documentHidden || !windowFocused) return;

        const shouldResume = isFlightActive();
        automaticallyPaused = false;

        if (shouldResume) resumeFlight();
    };

    const handleBlur = () => {
        if (destroyed) return;

        updateFocus(false);
        pauseForInterruption();
    };

    const handleFocus = () => {
        if (destroyed) return;

        updateFocus(!documentHidden);
        resumeAfterInterruption();
    };

    const handleVisibilityChange = () => {
        if (destroyed) return;

        documentHidden = Boolean(documentObject.hidden);

        if (documentHidden) {
            updateFocus(false);
            pauseForInterruption();
            return;
        }

        updateFocus(
            typeof documentObject.hasFocus !== 'function' ||
            documentObject.hasFocus()
        );
        resumeAfterInterruption();
    };

    windowObject.addEventListener('blur', handleBlur);
    windowObject.addEventListener('focus', handleFocus);
    documentObject.addEventListener('visibilitychange', handleVisibilityChange);
    onFocusChange(windowFocused);

    return {
        destroy() {
            if (destroyed) return;

            destroyed = true;
            windowObject.removeEventListener('blur', handleBlur);
            windowObject.removeEventListener('focus', handleFocus);
            documentObject.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            );
        }
    };
}