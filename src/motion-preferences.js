export function prefersReducedMotion(windowObject = globalThis.window) {
    try {
        return Boolean(
            windowObject?.matchMedia?.(
                '(prefers-reduced-motion: reduce)'
            ).matches
        );
    } catch {
        return false;
    }
}

export function addDecorativeTween(tweenManager, config, reducedMotion) {
    return reducedMotion ? null : tweenManager.add(config);
}