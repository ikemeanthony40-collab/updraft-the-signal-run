const HOME_LABEL = 'BACK TO HOME';
const EXIT_LABEL = 'EXIT GAME';
const CANCEL_LABEL = 'CANCEL — CONTINUE FLIGHT';

export function createPauseMenuActions(callbacks) {
    return [
        { label: 'CONTINUE FLIGHT', callback: callbacks.continueFlight },
        { label: 'END GAME', callback: callbacks.endGame },
        { label: 'BACK TO HOME', callback: callbacks.home }
    ];
}

export function createEndGameButtons(saveFailed, callbacks) {
    if (saveFailed) {
        return [{
            label: 'RETRY SAVE',
            callback: callbacks.retry
        }];
    }

    return [{
        label: HOME_LABEL,
        callback: callbacks.home
    }];
}

export function composeResultsActions(buttons, includeCancel, callbacks) {
    const actions = [...buttons];
    const saveRetryPending = actions.some(action => action.label === 'RETRY SAVE');

    if (saveRetryPending) {
        return actions.filter(
            action => action.label !== HOME_LABEL && action.label !== EXIT_LABEL
        );
    }

    if (includeCancel) {
        if (
            !actions.some(action =>
                action.label === CANCEL_LABEL || action.label === 'CONTINUE FLIGHT'
            )
        ) {
            actions.push({
                label: CANCEL_LABEL,
                callback: callbacks.cancel,
                navigationRole: 'cancel'
            });
        }

        return actions;
    }

    const seenNavigationLabels = new Set();
    const uniqueActions = actions.filter(action => {
        if (action.label !== HOME_LABEL && action.label !== EXIT_LABEL) {
            return true;
        }

        if (seenNavigationLabels.has(action.label)) return false;

        seenNavigationLabels.add(action.label);
        return true;
    });

    if (!seenNavigationLabels.has(HOME_LABEL)) {
        uniqueActions.push({
            label: HOME_LABEL,
            callback: callbacks.home,
            navigationRole: 'home'
        });
    }

    if (!seenNavigationLabels.has(EXIT_LABEL)) {
        uniqueActions.push({
            label: EXIT_LABEL,
            callback: callbacks.exit,
            navigationRole: 'exit'
        });
    }

    return uniqueActions;
}