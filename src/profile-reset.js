const RESET_FAILURE_MESSAGE =
    'Saved records could not be removed from this browser. ' +
    'Your records have not been reset.';

export function resetProfileRecords(removeSavedRecords, onFailure, onSuccess) {
    try {
        removeSavedRecords();
    } catch (error) {
        onFailure(RESET_FAILURE_MESSAGE, error);
        return false;
    }

    onSuccess('All saved records have been reset.');
    return true;
}