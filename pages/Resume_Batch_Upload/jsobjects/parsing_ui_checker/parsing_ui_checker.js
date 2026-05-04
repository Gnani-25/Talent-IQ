export default {
    intervalId: null,
    isRunning: false,

    async tick() {
        if (this.isRunning) return;

        const batchId = appsmith.store.currentBatchId;
        if (!batchId) return;

        this.isRunning = true;
        try {
            
            const progress = await get_parsing_progress.run({ batch_id: batchId });
            const statusList = await get_parsing_status_list.run({ batch_id: batchId });

            await storeValue("parsingProgress", progress?.[0] || null);
            await storeValue("parsingStatusList", statusList || []);
        } catch (err) {
            console.error("Parsing ui checker tick failed:", err);
        } finally {
            this.isRunning = false;
        }
    },

    start() {
        if (this.intervalId) return;

        this.tick();
        this.intervalId = setInterval(() => {
            console.log("UI Checker Tick");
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

// get_parsing_progress
// get_parsing_status_list
