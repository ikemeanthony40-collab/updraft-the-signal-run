export const COMPETITOR_IDS = Object.freeze({
    PLAYER: 'player',
    ORBIT_7: 'ai-orbit-7',
    VERDANT_9: 'ai-verdant-9'
});

export const AI_NAMES_BY_COMPETITOR_ID = Object.freeze({
    [COMPETITOR_IDS.ORBIT_7]: 'ORBIT-7',
    [COMPETITOR_IDS.VERDANT_9]: 'VERDANT-9'
});

const AI_IDS_BY_NAME = Object.freeze({
    'ORBIT-7': COMPETITOR_IDS.ORBIT_7,
    'VERDANT-9': COMPETITOR_IDS.VERDANT_9
});

export function getLegacyCompetitorId(displayName, pilotName) {
    if (typeof displayName !== 'string' || typeof pilotName !== 'string') {
        return null;
    }

    const normalizedDisplayName = displayName.trim().toUpperCase();
    const normalizedPilotName = pilotName.trim().toUpperCase();
    const aiId = Object.hasOwn(AI_IDS_BY_NAME, normalizedDisplayName)
        ? AI_IDS_BY_NAME[normalizedDisplayName]
        : null;

    if (normalizedDisplayName === normalizedPilotName) {
        return aiId ? null : COMPETITOR_IDS.PLAYER;
    }

    return aiId || null;
}