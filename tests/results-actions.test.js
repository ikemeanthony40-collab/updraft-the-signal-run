import assert from 'node:assert/strict';
import test from 'node:test';
import {
    composeResultsActions,
    createEndGameButtons,
    createPauseMenuActions
} from '../src/results-actions.js';

const navigationCallbacks = {
    cancel() {},
    home() {},
    exit() {}
};

test('practice and official end-game results contain one home action and one exit action', () => {
    for (const mode of ['practice', 'official championship']) {
        let homeActivated = false;
        const actions = composeResultsActions(
            createEndGameButtons(false, {
                home: () => {
                    homeActivated = true;
                }
            }),
            false,
            navigationCallbacks
        );
        const labels = actions.map(action => action.label);

        assert.equal(labels.filter(label => label === 'BACK TO HOME').length, 1, mode);
        assert.equal(labels.filter(label => label === 'EXIT GAME').length, 1, mode);
        actions.find(action => action.label === 'BACK TO HOME').callback();
        assert.equal(homeActivated, true, mode);
    }
});

test('save failure offers retry only and prevents navigation from discarding results', () => {
    let retryActivated = false;
    const actions = composeResultsActions(
        createEndGameButtons(true, {
            retry: () => {
                retryActivated = true;
            }
        }),
        false,
        navigationCallbacks
    );

    assert.deepEqual(actions.map(action => action.label), ['RETRY SAVE']);
    assert.equal(actions.some(action => action.label === 'EXIT GAME'), false);
    assert.equal(actions.some(action => action.label === 'BACK TO HOME'), false);
    actions[0].callback();
    assert.equal(retryActivated, true);
});

test('adds shared home and exit actions when a result has no custom navigation', () => {
    const actions = composeResultsActions([], false, navigationCallbacks);

    assert.deepEqual(actions.map(action => action.label), [
        'BACK TO HOME',
        'EXIT GAME'
    ]);
    assert.deepEqual(actions.map(action => action.navigationRole), ['home', 'exit']);
});

test('deduplicates reserved navigation labels without dropping result actions', () => {
    const showDetails = () => {};
    const actions = composeResultsActions([
        { label: 'STAGE DETAILS', callback: showDetails },
        { label: 'BACK TO HOME', callback: navigationCallbacks.home },
        { label: 'BACK TO HOME', callback: () => {} },
        { label: 'EXIT GAME', callback: navigationCallbacks.exit },
        { label: 'EXIT GAME', callback: () => {} }
    ], false, navigationCallbacks);

    assert.deepEqual(actions.map(action => action.label), [
        'STAGE DETAILS',
        'BACK TO HOME',
        'EXIT GAME'
    ]);
    assert.equal(actions[0].callback, showDetails);
});

test('save recovery removes even preconfigured home and exit actions', () => {
    const actions = composeResultsActions([
        ...createEndGameButtons(true, { retry() {} }),
        { label: 'BACK TO HOME', callback: navigationCallbacks.home },
        { label: 'EXIT GAME', callback: navigationCallbacks.exit }
    ], false, navigationCallbacks);

    assert.deepEqual(actions.map(action => action.label), ['RETRY SAVE']);
});

test('pause results retain their navigation buttons and a single continue action', () => {
    const actions = composeResultsActions(
        createPauseMenuActions({
            continueFlight() {},
            endGame() {},
            home: navigationCallbacks.home
        }),
        true,
        navigationCallbacks
    );

    assert.deepEqual(actions.map(action => action.label), [
        'CONTINUE FLIGHT',
        'END GAME',
        'BACK TO HOME'
    ]);
    assert.equal(
        actions.filter(action => action.label === 'CONTINUE FLIGHT').length,
        1
    );
});