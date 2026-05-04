export default {
    // params: userId, jobDescriptionId, selectedResumeIds, runName
    async start(options = {}) {
        try {

            const userId = options.userId || appsmith.store.userId;
            const jobDescriptionId =
                options.jobDescriptionId || appsmith.store.jobDescriptionId;
            const selectedResumeIds = options.selectedResumeIds || appsmith.store.selectedResumeIds || [];
            const runName = options.runName || appsmith.store.runName || `Run - ${new Date().toLocaleString()}`;

            if (!userId) {
                showAlert("Please select a user", "warning");
                console.error("No user id found -- evaluation entry flow");
                return;
            }

            if (!jobDescriptionId) {
                showAlert("Please select a job description", "warning");
                console.error("No job description found -- evaluation entry flow");
                return;
            }

            const completedResumeIds = [];
            for (const resumeId of selectedResumeIds) {
                const resumeRes = await get_resume_by_id.run({ resume_id: resumeId });
                const resume = resumeRes?.[0];

                if (resume?.dedup_locked) {
                    console.warn(`Skipping dedup-locked resume ${resumeId}`);
                    continue;
                }

                if (resume?.status === 'completed') {
                    completedResumeIds.push(resumeId);
                }
            }

            if (!completedResumeIds.length) {
                showAlert("No eligible completed resumes found in the selection", "warning");
                console.warn("No completed resumes found in selectedResumeIds");
                return;
            }

            console.log("Completed resume IDs to be included in the run:", completedResumeIds);

            const runRes = await create_evaluation_run.run({
                user_id: userId,
                job_description_id: jobDescriptionId,
                run_name: runName
            });

            const runId = runRes?.[0]?.id;
            if (!runId) {
                throw new Error("Evaluation run creation failed");
            }

            for (const resumeId of completedResumeIds) {
                let cjmRes = await get_cjm_by_resume_and_JD.run({
                    resume_id: resumeId,
                    jd_id: jobDescriptionId
                });
                let cjm = null;
                let found = false;
                if (cjmRes && cjmRes.length > 0) {
                    console.log(`Found CJM for resume ${resumeId} and JD ${jobDescriptionId}:`, cjmRes[0].id);
                    found = true;
                } else {
                    console.log(`Creating new cjm`)
                    cjmRes = await insert_cjm.run({
                        resume_id: resumeId,
                        jd_id: jobDescriptionId
                    });

                }
                cjm = cjmRes[0];
                await insert_run_item.run({
                    run_id: runId,
                    cjm_id: cjm.id
                });
                if (found) {
                    if (cjm.status === 'completed') {
                        await increment_run_completed.run({
                            run_id: runId
                        });
                    } else if (cjm.status === 'failed') {
                        await increment_run_failed.run({
                            run_id: runId
                        });
                    } else {
                        throw new Error(`CJM ${cjm.id} has unexpected status ${cjm.status}`);
                    }
                }
            }

            await storeValue("currentRunId", runId);
            await storeValue("currentJobDescriptionId", jobDescriptionId);

            evaluation_scheduler.startScheduler(runId, jobDescriptionId);
            evaluation_ui_checker.start(runId);
        } catch (err) {
            console.error("Error in evaluation entry flow:", err);
            throw err;
        }
    },

    stop() {
        evaluation_scheduler.stopScheduler();
        evaluation_ui_checker.stop();
    }
};

// create_evaluation_run
// get_cjm_by_resume_and_JD
// get_resume_by_id
// get_locked_candidates
// insert_cjm
// insert_run_item