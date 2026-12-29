import { getLegacyCompetitorId } from './competitor-identity.js';

const COUNTER_FIELDS = [
    'competitions',
    'totalPoints',
    'totalBeacons',
    'totalStageWins',
    'championshipTitles',
    'secondPlaces',
    'thirdPlaces',
    'trophies',
    'highestScore'
];

const RIVAL_NAMES = ['ORBIT-7', 'VERDANT-9'];

function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeCounter(value) {
    return Number.isFinite(value) && value >= 0 ? value : 0;
}

function safeHistory(items, includeWinners, pilotName) {
    if (!Array.isArray(items)) return [];

    return items.filter(isRecord).map(item => {
        const copy = { ...item };

        if (Array.isArray(item.standings)) {
            copy.standings = item.standings.map(result => {
                if (!isRecord(result) || result.competitorId) return result;

                const competitorId = getLegacyCompetitorId(
                    result.name,
                    pilotName
                );

                return competitorId
                    ? { ...result, competitorId }
                    : result;
            });
        }

        if (includeWinners) {
            copy.winners = Array.isArray(item.winners)
                ? item.winners.filter(winner => typeof winner === 'string')
                : [];

            if (!Array.isArray(copy.winnerIds) && copy.winners.length) {
                const winnerIds = copy.winners.map(name =>
                    getLegacyCompetitorId(name, pilotName)
                );

                if (winnerIds.every(Boolean)) {
                    copy.winnerIds = winnerIds;
                }
            }
        }

        return copy;
    });
}

function normalizeProfile(profile) {
    if (!isRecord(profile) || typeof profile.name !== 'string' || !profile.name.trim()) {
        return null;
    }

    const normalized = {
        name: profile.name,
        competitorIdentityVersion: Number.isInteger(
            profile.competitorIdentityVersion
        ) ? profile.competitorIdentityVersion : 1,
        identityWarning: profile.competitorIdentityVersion !== 2 &&
            RIVAL_NAMES.includes(profile.name.trim().toUpperCase()),
        aiTotals: Object.create(null),
        history: safeHistory(profile.history, true, profile.name),
        competitionsHistory: safeHistory(
            profile.competitionsHistory,
            false,
            profile.name
        )
    };

    COUNTER_FIELDS.forEach(field => {
        normalized[field] = safeCounter(profile[field]);
    });

    RIVAL_NAMES.forEach(name => {
        const totals = isRecord(profile.aiTotals) && isRecord(profile.aiTotals[name])
            ? profile.aiTotals[name]
            : {};

        normalized.aiTotals[name] = {
            points: safeCounter(totals.points),
            beacons: safeCounter(totals.beacons),
            wins: safeCounter(totals.wins)
        };
    });

    return normalized;
}

export function createProfileCollection() {
    return Object.create(null);
}

export function loadProfileCollection(serialized) {
    const profiles = createProfileCollection();

    try {
        if (typeof serialized !== 'string' || !serialized) return profiles;

        const saved = JSON.parse(serialized);
        if (!isRecord(saved)) return profiles;

        Object.keys(saved).forEach(key => {
            const profile = normalizeProfile(saved[key]);

            if (
                profile &&
                key === profile.name.trim().toLowerCase()
            ) {
                profiles[key] = profile;
            }
        });
    } catch (error) {
        return profiles;
    }

    return profiles;
}

export function createPilotProfile(profiles, name) {
    const key = name.trim().toLowerCase();

    if (!Object.hasOwn(profiles, key)) {
        const aiTotals = Object.create(null);
        RIVAL_NAMES.forEach(rivalName => {
            aiTotals[rivalName] = { points: 0, beacons: 0, wins: 0 };
        });

        profiles[key] = {
            name,
            competitorIdentityVersion: 2,
            identityWarning: false,
            competitions: 0,
            totalPoints: 0,
            totalBeacons: 0,
            totalStageWins: 0,
            championshipTitles: 0,
            secondPlaces: 0,
            thirdPlaces: 0,
            trophies: 0,
            highestScore: 0,
            aiTotals,
            history: []
        };
    }

    profiles[key].name = name;
    return profiles[key];
}

export function getPilotProfile(profiles, name) {
    if (typeof name !== 'string') return null;

    const key = name.trim().toLowerCase();
    return Object.hasOwn(profiles, key) ? profiles[key] : null;
}