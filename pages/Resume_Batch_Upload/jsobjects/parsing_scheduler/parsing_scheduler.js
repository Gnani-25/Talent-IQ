export default {
    intervalId: null,
    isRunning: false,
    activeBatchId: null,
    lastResetAt: 0,
    workerBusy: {
        1: false,
        2: false,
        3: false,
        4: false,
        5: false,
        6: false
    },

    dispatchWorker(workerId) {
        if (this.workerBusy[workerId]) return;
        if (!this.activeBatchId) return;

        this.workerBusy[workerId] = true;

        Promise.resolve(parsing_worker.runWorker(workerId, this.activeBatchId))
            .catch((err) => {
                console.error(`Worker ${workerId} trigger failed:`, err);
            })
            .finally(() => {
                this.workerBusy[workerId] = false;
            });
    },

    startScheduler(batchId) {
        if (this.intervalId) {
            console.warn("Parsing scheduler already running");
            return;
        }

        if (!batchId) {
            console.warn("Cannot start parsing scheduler without batchId");
            return;
        }

        this.activeBatchId = batchId;
        this.lastResetAt = 0;
        this.workerBusy = {
            1: false,
            2: false,
            3: false,
            4: false,
            5: false,
            6: false
        };

        storeValue("parsingCompleted", false);

        this.intervalId = setInterval(async () => {
            console.log("Parsing scheduler tick - Batch ID:", this.activeBatchId);
            if (this.isRunning) return;
            this.isRunning = true;

            try {

                // if ( Date.now() - this.lastResetAt > 5 * 60 * 1000 ) {
                //     this.lastResetAt = Date.now();
                //     await reset_stuck_parsing_tasks.run({ batch_id: this.activeBatchId });
                // }

                this.dispatchWorker(1);
                this.dispatchWorker(2);
                this.dispatchWorker(3);
                this.dispatchWorker(4);
                this.dispatchWorker(5);
                this.dispatchWorker(6);

                const stats = await get_parsing_progress.run({
                    batch_id: this.activeBatchId
                });

                const row = Array.isArray(stats) ? stats[0] : null;

                if (row) {
                    const total = row.total_files || 0;
                    const parsed = row.parsed_files || 0;
                    const failed = row.parse_failed || 0;
                    const done = parsed + failed;

                    console.log(`Parsing progress - Total: ${total}, Parsed: ${parsed}, Failed: ${failed}, Done: ${done}`);

                    await storeValue("parsingProgress", row);

                    if (total > 0 && done >= total) {
                        await storeValue("parsingCompleted", total > 0 && done >= total);
                        this.stopScheduler();
                    }
                }
            } catch (err) {
                console.error("Parsing scheduler error:", err);
            } finally {
                this.isRunning = false;
            }
        }, 10000);
    },

    stopScheduler() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
					  parsing_ui_checker.stop();
            this.intervalId = null;
            this.isRunning = false;
            this.activeBatchId = null;
            this.lastResetAt = 0;
            this.workerBusy = {
                1: false,
                2: false,
                3: false,
                4: false,
                5: false,
                6: false
            };
            console.log("Parsing scheduler stopped");
        }
    }
};


// get_parsing_progress
// reset_stuck_parsing_tasks