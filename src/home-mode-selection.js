const ACTIVITIES = new Set(['competition', 'practice']);
const FLIGHT_MODES = new Set(['automated', 'manual']);

export function createHomeModeSelection(
    initialActivity = 'competition',
    initialFlightMode = 'automated'
) {
    let activity = ACTIVITIES.has(initialActivity)
        ? initialActivity
        : 'competition';
    let flightMode = FLIGHT_MODES.has(initialFlightMode)
        ? initialFlightMode
        : 'automated';

    const getState = () => {
        const isPractice = activity === 'practice';

        return {
            activity,
            flightMode,
            showFormatSelector: !isPractice,
            showStageSelector: isPractice || flightMode === 'manual',
            activitySelected: {
                competition: activity === 'competition',
                practice: isPractice
            },
            formatSelected: {
                automated: flightMode === 'automated',
                manual: flightMode === 'manual'
            }
        };
    };

    return {
        getState,
        selectActivity(nextActivity) {
            if (ACTIVITIES.has(nextActivity)) {
                activity = nextActivity;
            }

            return getState();
        },
        selectFormat(nextFlightMode) {
            if (FLIGHT_MODES.has(nextFlightMode)) {
                flightMode = nextFlightMode;
            }

            return getState();
        },
        getLaunchSelection(stageIndex) {
            const selectedStageIndex = Number(stageIndex);

            return {
                activity,
                flightMode: activity === 'competition' ? flightMode : null,
                selectedStageIndex: Number.isInteger(selectedStageIndex) &&
                    selectedStageIndex >= 0
                    ? selectedStageIndex
                    : 0
            };
        }
    };
}

export function launchHomeSelection(selection, callbacks) {
    if (selection.activity === 'practice') {
        return callbacks.startPractice(selection.selectedStageIndex);
    }

    return callbacks.startChampionship(
        selection.flightMode,
        selection.selectedStageIndex
    );
}

export function getCompetitionStartStageIndex(flightMode, selectedStageIndex) {
    return flightMode === 'automated' ? 0 : selectedStageIndex;
}