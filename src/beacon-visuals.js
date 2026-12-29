export function stopBeaconTweens(tweens, beacon) {
    if (beacon.visual) {
        tweens.killTweensOf(beacon.visual);
    }

    if (beacon.outerGlow) {
        tweens.killTweensOf(beacon.outerGlow);
    }
}

export function destroyBeaconVisual(tweens, beacon) {
    stopBeaconTweens(tweens, beacon);

    if (beacon.visual && beacon.visual.active) {
        beacon.visual.destroy();
    }
}