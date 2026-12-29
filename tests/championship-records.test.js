import assert from 'node:assert/strict';
import test from 'node:test';
import { commitChampionshipResult } from '../src/championship-records.js';
import { COMPETITOR_IDS } from '../src/competitor-identity.js';
import {
    composeResultsActions,
    createEndGameButtons
} from '../src/results-actions.js';
import {
    createProfileCollection,
    getPilotProfile,
    loadProfileCollection
} from '../src/pilot-profiles.js';

test('championship save retries persist one result after the first write fails', () => {
    let writeAttempts = 0;
    let persistedProfiles = null;

    const stageHistory = Array.from({ length: 10 }, (_, index) => ({
        stage: index + 1,
        standings: [
            { name: 'Ace Pilot', points: 100 + index, beacons: 1 },
            { name: 'ORBIT-7', points: 90 + index, beacons: 1 },
            { name: 'VERDANT-9', points: 80 + index, beacons: 1 }
        ],
        winners: ['Ace Pilot']
    }));

    const scene = {
        profiles: createProfileCollection(),
        playerName: 'Ace Pilot',
        player: {
            competitorName: 'Ace Pilot',
            score: 1045,
            collected: 10,
            stageWins: 10
        },
        competition: {
            mode: 'automated',
            completedStages: Array.from({ length: 10 }, (_, index) => index),
            stageHistory,
            ended: false
        },
        competitionSaved: false,
        competitionSaveFailed: false,
        saveProfiles() {
            writeAttempts++;

            if (writeAttempts === 1) return false;

            persistedProfiles = JSON.stringify(this.profiles);
            return true;
        }
    };
    const finalStandings = [
        { competitorName: 'Ace Pilot', score: 1045, collected: 10, stageWins: 10 },
        { competitorName: 'ORBIT-7', score: 945, collected: 10, stageWins: 0 },
        { competitorName: 'VERDANT-9', score: 845, collected: 10, stageWins: 0 }
    ];

    const firstSave = commitChampionshipResult(scene, finalStandings, 0);

    assert.equal(firstSave, false);
    assert.equal(scene.competitionSaved, false);
    assert.equal(scene.competitionSaveFailed, true);
    assert.equal(scene.competition.ended, false);
    assert.equal(scene.competition.stageHistory.length, 10);
    assert.equal(getPilotProfile(scene.profiles, 'Ace Pilot'), null);
    assert.equal(persistedProfiles, null);

    const retryActions = composeResultsActions(
        createEndGameButtons(scene.competitionSaveFailed, {
            retry: () => commitChampionshipResult(scene, finalStandings, 0)
        }),
        false,
        { home() {}, exit() {} }
    );

    assert.deepEqual(retryActions.map(action => action.label), ['RETRY SAVE']);
    const retrySave = retryActions[0].callback();

    assert.equal(retrySave, true);
    assert.equal(scene.competitionSaved, true);
    assert.equal(scene.competitionSaveFailed, false);
    assert.equal(scene.competition.ended, true);
    assert.equal(writeAttempts, 2);

    const savedProfile = getPilotProfile(
        loadProfileCollection(persistedProfiles),
        'Ace Pilot'
    );

    assert.equal(savedProfile.competitions, 1);
    assert.equal(savedProfile.totalPoints, 1045);
    assert.equal(savedProfile.totalBeacons, 10);
    assert.equal(savedProfile.totalStageWins, 10);
    assert.equal(savedProfile.trophies, 10);
    assert.equal(savedProfile.championshipTitles, 1);
    assert.equal(savedProfile.history.length, 10);
    assert.equal(savedProfile.competitionsHistory.length, 1);
    assert.equal(savedProfile.competitionsHistory[0].points, 1045);
});

test('practice sessions cannot commit permanent championship records', () => {
    let saveAttempts = 0;
    const scene = {
        isPracticeMode: true,
        isPracticeReplay: false,
        profiles: createProfileCollection(),
        playerName: 'Practice Pilot',
        saveProfiles() {
            saveAttempts++;
            return true;
        }
    };
    const profilesBefore = JSON.stringify(scene.profiles);

    assert.equal(commitChampionshipResult(scene, [], 0), false);
    assert.equal(JSON.stringify(scene.profiles), profilesBefore);
    assert.equal(saveAttempts, 0);
});

for (const pilotName of ['ORBIT-7', 'VERDANT-9']) {
    test(`pilot ${pilotName} remains distinct from the same-named AI rival`, () => {
        const oldHistory = [{
            stage: 1,
            stageName: 'Legacy Stage',
            winners: [pilotName],
            standings: [
                { name: pilotName, points: 110, beacons: 1 },
                { name: 'ORBIT-7', points: 220, beacons: 2 },
                { name: 'VERDANT-9', points: 330, beacons: 3 }
            ]
        }];
        const legacyProfiles = loadProfileCollection(JSON.stringify({
            [pilotName.toLowerCase()]: {
                name: pilotName,
                competitions: 1,
                totalPoints: 500,
                totalBeacons: 4,
                totalStageWins: 2,
                trophies: 2,
                aiTotals: {
                    'ORBIT-7': { points: 700, beacons: 20, wins: 3 },
                    'VERDANT-9': { points: 800, beacons: 30, wins: 4 }
                },
                history: oldHistory,
                competitionsHistory: [{
                    mode: 'automated',
                    standings: oldHistory[0].standings
                }]
            }
        }));
        const profileBefore = getPilotProfile(legacyProfiles, pilotName);
        const ambiguousHistoryBefore = JSON.stringify(profileBefore.history[0]);
        const stageHistory = Array.from({ length: 10 }, (_, index) => ({
            stage: index + 1,
            stageName: `Stage ${index + 1}`,
            winners: [pilotName, 'ORBIT-7', 'VERDANT-9'],
            winnerIds: [
                COMPETITOR_IDS.PLAYER,
                COMPETITOR_IDS.ORBIT_7,
                COMPETITOR_IDS.VERDANT_9
            ],
            standings: [
                {
                    competitorId: COMPETITOR_IDS.PLAYER,
                    name: pilotName,
                    points: 100,
                    beacons: 1
                },
                {
                    competitorId: COMPETITOR_IDS.ORBIT_7,
                    name: 'ORBIT-7',
                    points: 90,
                    beacons: 2
                },
                {
                    competitorId: COMPETITOR_IDS.VERDANT_9,
                    name: 'VERDANT-9',
                    points: 80,
                    beacons: 3
                }
            ]
        }));
        let persistedProfiles;
        const scene = {
            profiles: legacyProfiles,
            playerName: pilotName,
            player: {
                competitorId: COMPETITOR_IDS.PLAYER,
                competitorName: pilotName,
                score: 1000,
                collected: 10,
                stageWins: 10
            },
            competition: {
                mode: 'automated',
                completedStages: Array.from({ length: 10 }, (_, index) => index),
                stageHistory,
                ended: false
            },
            saveProfiles() {
                persistedProfiles = JSON.stringify(this.profiles);
                return true;
            }
        };
        const finalStandings = [
            {
                competitorId: COMPETITOR_IDS.PLAYER,
                competitorName: pilotName,
                score: 1000,
                collected: 10,
                stageWins: 10
            },
            {
                competitorId: COMPETITOR_IDS.ORBIT_7,
                competitorName: 'ORBIT-7',
                score: 900,
                collected: 20,
                stageWins: 10
            },
            {
                competitorId: COMPETITOR_IDS.VERDANT_9,
                competitorName: 'VERDANT-9',
                score: 800,
                collected: 30,
                stageWins: 10
            }
        ];

        assert.equal(commitChampionshipResult(scene, finalStandings, 0), true);

        const savedProfile = getPilotProfile(
            loadProfileCollection(persistedProfiles),
            pilotName
        );

        assert.equal(savedProfile.totalPoints, 1500);
        assert.equal(savedProfile.totalBeacons, 14);
        assert.equal(savedProfile.totalStageWins, 12);
        assert.equal(savedProfile.aiTotals['ORBIT-7'].points, 1600);
        assert.equal(savedProfile.aiTotals['ORBIT-7'].beacons, 40);
        assert.equal(savedProfile.aiTotals['ORBIT-7'].wins, 13);
        assert.equal(savedProfile.aiTotals['VERDANT-9'].points, 1600);
        assert.equal(savedProfile.aiTotals['VERDANT-9'].beacons, 60);
        assert.equal(savedProfile.aiTotals['VERDANT-9'].wins, 14);
        assert.equal(savedProfile.competitionsHistory.length, 2);
        assert.equal(savedProfile.competitionsHistory[0].mode, 'automated');
        assert.deepEqual(
            savedProfile.competitionsHistory.at(-1).standings.map(result =>
                result.competitorId
            ),
            [
                COMPETITOR_IDS.PLAYER,
                COMPETITOR_IDS.ORBIT_7,
                COMPETITOR_IDS.VERDANT_9
            ]
        );
        assert.equal(savedProfile.identityWarning, true);
        assert.equal(
            JSON.stringify(savedProfile.history[0]),
            ambiguousHistoryBefore
        );
        savedProfile.history[0].standings
            .filter(result => result.name === pilotName)
            .forEach(result => {
                assert.equal(Object.hasOwn(result, 'competitorId'), false);
            });
        assert.equal(
            savedProfile.history.at(-1).standings[0].competitorId,
            COMPETITOR_IDS.PLAYER
        );
        assert.equal(
            savedProfile.history.at(-1).standings[1].competitorId,
            COMPETITOR_IDS.ORBIT_7
        );
    });
}