export default {
    intervalId: null,
    isRunning: false,

    async tick() {
        if (this.isRunning) return;
        console.log("UI Checker tick");

        const runId = appsmith.store.currentRunId;
        if (!runId) return;

        this.isRunning = true;
        try {

            const progress = await get_run_progress.run({ run_id: runId });
            const statusList = await get_cjm_status_list.run({ run_id: runId });

            await storeValue("evaluationProgress", progress?.[0] || null);
            await storeValue("evaluationStatusList", statusList);
        } catch (err) {
            console.error("Evaluation ui checker tick failed:", err);
        } finally {
            this.isRunning = false;
        }
    },

    start() {
        if (this.intervalId) return;

        this.tick();
        this.intervalId = setInterval(() => {
            this.tick();
        }, 3000);
    },

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }
};

// get_run_progress
// get_cjm_status_list