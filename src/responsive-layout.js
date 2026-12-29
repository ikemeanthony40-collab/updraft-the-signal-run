function firstPositiveDimension(...values) {
    return values.find(value => Number.isFinite(value) && value > 0) || 0;
}

export function getHomeControlInstructions(isTouchDevice) {
    return isTouchDevice
        ? [
            'LANDSCAPE FLIGHT',
            'LEFT STICK: STEER',
            'BOOST: HOLD',
            'PAUSE: MENU'
        ]
        : [
            'STEER: W A S D',
            'STEER: ARROW KEYS',
            'BOOST: SHIFT',
            'PAUSE: MENU BUTTON'
        ];
}

export function getViewportState(
    windowRef,
    documentRef,
    orientationMediaQuery = null
) {
    const visualViewport = windowRef && windowRef.visualViewport;
    const documentElement = documentRef && documentRef.documentElement;
    const width = firstPositiveDimension(
        visualViewport && visualViewport.width,
        documentElement && documentElement.clientWidth,
        windowRef && windowRef.innerWidth
    );
    const height = firstPositiveDimension(
        visualViewport && visualViewport.height,
        documentElement && documentElement.clientHeight,
        windowRef && windowRef.innerHeight
    );
    const mediaQuery = orientationMediaQuery || (
        windowRef && typeof windowRef.matchMedia === 'function'
            ? windowRef.matchMedia('(orientation: portrait)')
            : null
    );
    const orientationType = windowRef && windowRef.screen &&
        windowRef.screen.orientation && windowRef.screen.orientation.type;

    let orientation;

    if (mediaQuery && typeof mediaQuery.matches === 'boolean') {
        orientation = mediaQuery.matches ? 'portrait' : 'landscape';
    } else if (typeof orientationType === 'string' &&
        orientationType.startsWith('portrait')) {
        orientation = 'portrait';
    } else if (typeof orientationType === 'string' &&
        orientationType.startsWith('landscape')) {
        orientation = 'landscape';
    } else {
        orientation = height > width ? 'portrait' : 'landscape';
    }

    return { width, height, orientation };
}

export function shouldShowRotateOverlay({
    isTouchDevice,
    isFlightActive,
    orientation
}) {
    return Boolean(
        isTouchDevice && isFlightActive && orientation === 'portrait'
    );
}