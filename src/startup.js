export async function initializeApplication({
    loadApplication,
    onReady,
    onFailure
}) {
    try {
        const application = await loadApplication();
        application.startGame(onReady);
        return true;
    } catch (error) {
        onFailure(error);
        return false;
    }
}