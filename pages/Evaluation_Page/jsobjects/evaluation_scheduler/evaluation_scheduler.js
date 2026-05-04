export default {
	intervalId: null,
	isRunning: false,
	activeRunId: null,
	jobDescriptionId: null,
	jobObj: null,
	workerBusy: {
		1: false,
		2: false,
		3: false,
		4: false,
		5: false,
		6: false
	},

	async loadRunContext(jobDescriptionId) {
		const job = await get_job_by_id.run({ jd_id: jobDescriptionId });

		if (!Array.isArray(job) || job.length === 0) {
			throw new Error("Job not found");
		}

		this.jobObj = job[0];
	},

	dispatchWorker(workerId) {
		if (this.workerBusy[workerId]) return;
		if (!this.activeRunId || !this.jobObj) return;

		this.workerBusy[workerId] = true;

		Promise.resolve(
			evaluation_worker.runWorker(
				workerId,
				this.activeRunId,
				this.jobObj
			)
		)
			.catch((err) => {
			console.error(`Worker ${workerId} trigger failed:`, err);
		})
			.finally(() => {
			this.workerBusy[workerId] = false;
		});
	},

	startScheduler(runId, jobDescriptionId) {
		if (this.intervalId) {
			console.warn("Evaluation scheduler already running");
			return;
		}

		if (!runId || !jobDescriptionId) {
			console.warn("Cannot start evaluation scheduler without runId and jobDescriptionId");
			return;
		}

		this.activeRunId = runId;
		this.jobDescriptionId = jobDescriptionId;
		this.jobObj = null;
		this.workerBusy = {
			1: false,
			2: false,
			3: false,
			4: false,
			5: false,
			6: false
		};

		storeValue("evaluationCompleted", false);

		this.intervalId = setInterval(async () => {
			if (this.isRunning) return;
			this.isRunning = true;
			console.log("Scheduler tick - Run ID:", this.activeRunId);

			try {

				if (!this.jobObj) {
					try {
						await this.loadRunContext(this.jobDescriptionId);
					} catch (contextErr) {
						console.warn("Context load failed:", contextErr);
						return;
					}
				}

				this.dispatchWorker(1);
				this.dispatchWorker(2);
				this.dispatchWorker(3);
				this.dispatchWorker(4);
				this.dispatchWorker(5);
				this.dispatchWorker(6);

				const stats = await get_run_progress.run({ run_id: this.activeRunId });
				const row = Array.isArray(stats) ? stats[0] : null;

				if (row) {
					const total = row.total_tasks || 0;
					const completed = row.completed_tasks || 0;
					const failed = row.failed_tasks || 0;
					const done = completed + failed;

					await storeValue("evaluationProgress", row);

					if (total > 0 && done >= total) {
						try {
							await storeValue("evaluationCompleted", true);
							showAlert("Ranking Updating...");
							await update_ranking_for_jd.run({
								job_description_id: this.jobDescriptionId
							});
							showAlert("Ranking Updated");

							// try {
							// await refresh_candidate_full_profile_mv.run();
							// } catch (refreshErr) {
							// console.error("refresh_candidate_full_profile_mv failed:", refreshErr);
							// }
						} catch (rankErr) {
							console.error("update_ranking_for_jd failed:", rankErr);
						}

						this.stopScheduler();
					}
				}
			} catch (err) {
				console.error("Evaluation scheduler error:", err);
			} finally {
				this.isRunning = false;
			}
		}, 10000);
	},

	stopScheduler() {
		evaluation_ui_checker.stop();
		if (this.intervalId) {
			clearInterval(this.intervalId);
			this.intervalId = null;
			this.isRunning = false;
			this.activeRunId = null;
			this.jobDescriptionId = null;
			this.jobObj = null;
			this.workerBusy = {
				1: false,
				2: false,
				3: false,
				4: false,
				5: false,
				6: false
			};
			console.log("Evaluation scheduler stopped");
		}
	}
};

// get_job_by_id
// update_ranking_for_jd
// refresh_candidate_full_profile_mv