import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createPilotProfile,
    getPilotProfile,
    loadProfileCollection
} from '../src/pilot-profiles.js';

test('prototype-like pilot names are stored and retrieved as ordinary profiles', () => {
    const profiles = loadProfileCollection(null);
    const originalPrototype = Object.getPrototypeOf(profiles);
    const hadOwnName = Object.hasOwn(Object.prototype, 'name');
    const originalName = Object.prototype.name;

    try {
        for (const name of ['__proto__', 'constructor', 'prototype']) {
            const profile = createPilotProfile(profiles, name);

            assert.equal(profile.name, name);
            assert.equal(getPilotProfile(profiles, name), profile);
            assert.equal(Object.hasOwn(profiles, name), true);
            assert.equal(Object.getPrototypeOf(profiles), originalPrototype);
        }

        const restoredProfiles = loadProfileCollection(JSON.stringify(profiles));
        for (const name of ['__proto__', 'constructor', 'prototype']) {
            assert.equal(getPilotProfile(restoredProfiles, name).name, name);
        }
    } finally {
        if (hadOwnName) Object.prototype.name = originalName;
        else delete Object.prototype.name;
    }
});

test('malformed but valid JSON storage values load as a safe empty collection', () => {
    for (const value of [
        'null',
        '[]',
        '"pilot"',
        '42',
        'false',
        '{}',
        '{"profiles":null}',
        '{"pilot":null}',
        '{"pilot":[]}'
    ]) {
        const profiles = loadProfileCollection(value);

        assert.equal(Object.getPrototypeOf(profiles), null, value);
        assert.deepEqual(Object.keys(profiles), [], value);
        assert.equal(getPilotProfile(profiles, 'pilot'), null, value);
    }
});

test('legitimate legacy profiles survive load and case-insensitive lookup', () => {
    const legacyProfiles = {
        'ace pilot': {
            name: 'Ace Pilot',
            competitions: 3,
            totalPoints: 2450,
            totalBeacons: 34,
            totalStageWins: 7,
            championshipTitles: 1,
            secondPlaces: 1,
            thirdPlaces: 1,
            trophies: 7,
            highestScore: 980,
            aiTotals: {
                'ORBIT-7': { points: 1200, beacons: 15, wins: 8 },
                'VERDANT-9': { points: 1000, beacons: 13, wins: 5 }
            },
            history: [{ stage: 1, stageName: 'First Contact', winners: ['Ace Pilot'] }],
            competitionsHistory: [{ mode: 'automated', finalPosition: 1, date: '2026-01-01' }]
        }
    };
    const profiles = loadProfileCollection(JSON.stringify(legacyProfiles));
    const profile = getPilotProfile(profiles, 'ACE PILOT');

    assert.equal(profile.name, 'Ace Pilot');
    assert.equal(profile.totalPoints, 2450);
    assert.equal(profile.aiTotals['ORBIT-7'].wins, 8);
    assert.equal(profile.history[0].stageName, 'First Contact');
    assert.equal(profile.competitionsHistory[0].finalPosition, 1);
});

test('malformed profile records and nested histories are normalized safely', () => {
    const profiles = loadProfileCollection(JSON.stringify({
        'bad record': { name: 7, history: [null] },
        'valid pilot': {
            name: 'Valid Pilot',
            competitions: 'many',
            aiTotals: null,
            history: [null, { stage: 2, winners: 'not-an-array' }],
            competitionsHistory: [null]
        }
    }));

    assert.equal(getPilotProfile(profiles, 'bad record'), null);
    const profile = getPilotProfile(profiles, 'valid pilot');
    assert.equal(profile.competitions, 0);
    assert.equal(profile.history.length, 1);
    assert.deepEqual(profile.history[0].winners, []);
    assert.equal(profile.competitionsHistory.length, 0);
});