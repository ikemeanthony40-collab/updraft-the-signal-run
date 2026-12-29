import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createHomeModeSelection,
    getCompetitionStartStageIndex,
    launchHomeSelection
} from '../src/home-mode-selection.js';

test('activity selection toggles between championship and practice visibility', () => {
    const selection = createHomeModeSelection();

    assert.deepEqual(selection.getState(), {
        activity: 'competition',
        flightMode: 'automated',
        showFormatSelector: true,
        showStageSelector: false,
        activitySelected: {
            competition: true,
            practice: false
        },
        formatSelected: {
            automated: true,
            manual: false
        }
    });

    const practiceState = selection.selectActivity('practice');
    assert.equal(practiceState.showFormatSelector, false);
    assert.equal(practiceState.showStageSelector, true);
    assert.equal(practiceState.activitySelected.practice, true);

    const championshipState = selection.selectActivity('competition');
    assert.equal(championshipState.showFormatSelector, true);
    assert.equal(championshipState.showStageSelector, false);
    assert.equal(championshipState.activitySelected.competition, true);
});

test('format selection keeps automated and manual choices mutually exclusive', () => {
    const selection = createHomeModeSelection();

    const manualState = selection.selectFormat('manual');
    assert.equal(manualState.flightMode, 'manual');
    assert.equal(manualState.showFormatSelector, true);
    assert.equal(manualState.showStageSelector, true);
    assert.deepEqual(manualState.formatSelected, {
        automated: false,
        manual: true
    });

    const automatedState = selection.selectFormat('automated');
    assert.equal(automatedState.flightMode, 'automated');
    assert.equal(automatedState.showStageSelector, false);
    assert.deepEqual(automatedState.formatSelected, {
        automated: true,
        manual: false
    });
});

test('practice launch ignores the hidden championship format and keeps its selected stage', () => {
    const selection = createHomeModeSelection('competition', 'manual');
    selection.selectActivity('practice');

    const launch = selection.getLaunchSelection('4');
    const calls = [];

    assert.deepEqual(launch, {
        activity: 'practice',
        flightMode: null,
        selectedStageIndex: 4
    });

    launchHomeSelection(launch, {
        startChampionship: (...args) => calls.push(['championship', ...args]),
        startPractice: (...args) => calls.push(['practice', ...args])
    });

    assert.deepEqual(calls, [['practice', 4]]);
});

test('championship launch uses the selected format and preserves the stage choice', () => {
    for (const flightMode of ['automated', 'manual']) {
        const selection = createHomeModeSelection('competition', flightMode);
        const launch = selection.getLaunchSelection('6');
        const calls = [];

        launchHomeSelection(launch, {
            startChampionship: (...args) => calls.push(args),
            startPractice: () => assert.fail('Championship launched practice')
        });

        assert.deepEqual(calls, [[flightMode, 6]]);
    }
});

test('automated progression starts at Stage 1 and manual starts at the selected stage', () => {
    assert.equal(getCompetitionStartStageIndex('automated', 6), 0);
    assert.equal(getCompetitionStartStageIndex('manual', 6), 6);
});