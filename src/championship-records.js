import {
    createPilotProfile,
    loadProfileCollection
} from './pilot-profiles.js';
import {
    AI_NAMES_BY_COMPETITOR_ID,
    COMPETITOR_IDS,
    getLegacyCompetitorId
} from './competitor-identity.js';

export function commitChampionshipResult(scene, finalStandings, playerPosition) {
    if (scene.isPracticeMode || scene.isPracticeReplay) {
        return false;
    }

    const previousProfiles = loadProfileCollection(
        JSON.stringify(scene.profiles)
    );

    const profile = createPilotProfile(scene.profiles, scene.playerName);

    profile.competitions = profile.competitions || 0;
    profile.totalPoints = profile.totalPoints || 0;
    profile.totalBeacons = profile.totalBeacons || 0;
    profile.totalStageWins = profile.totalStageWins || 0;
    profile.trophies = profile.trophies || 0;
    profile.highestScore = profile.highestScore || 0;
    profile.championshipTitles = profile.championshipTitles || 0;
    profile.secondPlaces = profile.secondPlaces || 0;
    profile.thirdPlaces = profile.thirdPlaces || 0;

    profile.history = profile.history || [];
    profile.competitionsHistory = profile.competitionsHistory || [];
    profile.aiTotals = profile.aiTotals || Object.create(null);

    Object.values(AI_NAMES_BY_COMPETITOR_ID).forEach(name => {
        if (!Object.hasOwn(profile.aiTotals, name)) {
            profile.aiTotals[name] = {
                points: 0,
                beacons: 0,
                wins: 0
            };
        }
    });

    scene.competition.stageHistory.forEach(stageResult => {
        stageResult.standings.forEach(result => {
            const competitorId = result.competitorId ||
                getLegacyCompetitorId(result.name, scene.playerName);

            if (competitorId === COMPETITOR_IDS.PLAYER) {
                profile.totalPoints += result.points;
                profile.totalBeacons += result.beacons;
            }

            const aiName = Object.hasOwn(
                AI_NAMES_BY_COMPETITOR_ID,
                competitorId
            ) ? AI_NAMES_BY_COMPETITOR_ID[competitorId] : null;
            if (aiName) {
                profile.aiTotals[aiName].points += result.points;
                profile.aiTotals[aiName].beacons += result.beacons;
            }
        });

        const winnerIds = stageResult.winnerIds ||
            stageResult.winners.map(name =>
                getLegacyCompetitorId(name, scene.playerName)
            );

        winnerIds.forEach(competitorId => {
            if (competitorId === COMPETITOR_IDS.PLAYER) {
                profile.totalStageWins++;
                profile.trophies++;
            }

            const aiName = Object.hasOwn(
                AI_NAMES_BY_COMPETITOR_ID,
                competitorId
            ) ? AI_NAMES_BY_COMPETITOR_ID[competitorId] : null;
            if (aiName) {
                profile.aiTotals[aiName].wins++;
            }
        });
    });

    profile.highestScore = Math.max(
        profile.highestScore,
        scene.player.score
    );

    profile.competitions++;

    if (playerPosition === 0) {
        profile.championshipTitles++;
    } else if (playerPosition === 1) {
        profile.secondPlaces++;
    } else if (playerPosition === 2) {
        profile.thirdPlaces++;
    }

    profile.history.push(...scene.competition.stageHistory);

    profile.competitionsHistory.push({
        pilotName: scene.playerName,
        mode: scene.competition.mode,
        points: scene.player.score,
        beacons: scene.player.collected,
        stageWins: scene.player.stageWins,
        completedStages: scene.competition.completedStages.length,
        finalPosition: playerPosition + 1,
        date: new Date().toISOString(),
        standings: finalStandings.map(competitor => ({
            competitorId: competitor.competitorId,
            name: competitor.competitorName,
            points: competitor.score,
            beacons: competitor.collected,
            stageWins: competitor.stageWins
        }))
    });

    if (!scene.saveProfiles()) {
        scene.profiles = previousProfiles;
        scene.competitionSaveFailed = true;
        scene.competitionSaved = false;
        return false;
    }

    scene.competitionSaveFailed = false;
    scene.competitionSaved = true;
    scene.competition.ended = true;
    return true;
}