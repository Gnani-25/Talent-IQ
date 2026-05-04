export default {
    maxRetries: 1,

    getErrorMessage(err) {
        if (!err) return "Unknown error";
        if (typeof err === "string") return err;
        if (err.message) return err.message;

        try {
            return JSON.stringify(err);
        } catch (_stringifyErr) {
            return String(err);
        }
    },

    async runWorker(workerId, runId, job) {

        try {
            const res = await pick_and_lock_match_task.run({
                workerId,
                run_id: runId
            });

            if (!res || res.length === 0) return;

            const match = res[0];
            if (!match?.id) return;

            if (match.worker_id && Number(match.worker_id) !== Number(workerId)) {
                console.error(
                    `Worker ${workerId} received match locked by worker ${match.worker_id}. Skipping match ${match.id}`
                );
                return;
            }

            if (match.status && match.status != 'evaluating') {
                console.error(`Worker ${workerId} received match with status ${match.status}. Expected status "evaluating". Skipping match ${match.id}`);
                return;
            }

            await this.processMatch(match, runId, job);
        } catch (err) {
            console.error("Error in runWorker():", err);
        }
    },

    async processMatch(match, runId, job) {
        let resumeId = match?.resume_id;
        let matchId = match?.id;
        let fileName = "unknown";

        try {
            if (!resumeId) {
                throw new Error("Resume id missing for match");
            }

            if (!job) {
                throw new Error("Job missing");
            }

            const resumeRes = await get_resume_by_id.run({
                resume_id: resumeId
            });

            if (!resumeRes || resumeRes.length === 0) {
                throw new Error(`No resume found for id ${resumeId}`);
            }

            fileName = resumeRes[0]?.resume_name || "unknown";
            const candidateId =
                resumeRes[0]?.candidate_id || resumeRes[0]?.id || null;

            if (!candidateId) {
                throw new Error(`${fileName} - Candidate id not found for resume`);
            }

            const experiencesRaw = await get_experiences_by_resume.run({
                resume_id: resumeId
            });

            const experiences = (experiencesRaw || []).map((exp) => ({
                experience_id: exp.id,
                company_name: exp.company_name,
                role_title: exp.role_title,
                start_date: exp.start_date,
                end_date: exp.end_date,
                description: exp.description
            }));

            const projectsRaw = await get_projects_by_resume.run({
                resume_id: resumeId
            });

            const projects = (projectsRaw || []).map((p) => ({
                project_id: p.id,
                project_name: p.title,
                description: p.description,
                technologies_used: Array.isArray(p.technologies) ? p.technologies : [],
                github_link: p.github_url?.trim() || "no link"
            }));

            const intersectedSkillsRaw = await get_intersect_skills.run({
                resume_id: resumeId,
                job_description_id: match.job_description_id || job.id
            });

            const intersectedSkills = (intersectedSkillsRaw || []).map((s) => ({
                skill_id: s.skill_id,
                skill_name: s.skill_name,
                importance: s.importance || null
            }));

            const evaluationPayload = {
                candidate_id: candidateId,
                resume_id: resumeId,
                job_id: match.job_description_id || job.id,
                job_role_title: job.role_title,
                job_role_description: job.role_description,
                experiences,
                projects,
                skills: intersectedSkills
            };

            console.log(`${fileName} - Starting evaluation for match ${matchId}`);
            const evalResponseText = await evaluation_api.run(evaluationPayload);
            if (typeof evalResponseText !== "string") {
                throw new Error("Invalid evaluation response type");
            }
            const evalData = JSON.parse(evalResponseText);

            await update_cjm.run({
                match_id: matchId,
                final_score: evalData.final.score,
                tes: evalData.experience?.tes ?? null,
                tps: evalData.project?.tps ?? null,
                tss: evalData.skill?.tss ?? null,
                status: "completed"
            });

            console.log(`${fileName} - Evaluation completed. Inserting score records...`);

            const records = [];

            const experienceRecords = Array.isArray(evalData?.experience?.records)
                ? evalData.experience.records
                : [];
            for (const record of experienceRecords) {
                if (!record?.experience_id) continue;
                records.push({
                    match_id: matchId,
                    type: "experience",
                    type_id: record.experience_id,
                    score: record.eqs,
                    comments: record.comments || null
                });
            }

            const projectRecords = Array.isArray(evalData?.project?.records)
                ? evalData.project.records
                : [];
            for (const record of projectRecords) {
                if (!record?.project_id) continue;
                records.push({
                    match_id: matchId,
                    type: "project",
                    type_id: record.project_id,
                    score: record.pqs,
                    comments: record.comments || null
                });
            }

            const skillRecords = Array.isArray(evalData?.skill?.records)
                ? evalData.skill.records
                : [];
            for (const record of skillRecords) {
                if (!record?.skill_id) continue;
                records.push({
                    match_id: matchId,
                    type: "skill",
                    type_id: record.skill_id,
                    score: record.score,
                    comments: record.comments || null
                });
            }

            if (records.length > 0) {
                await insert_score_records.run({
                    data: JSON.stringify(records)
                });
            }

            await mark_match_completed.run({
                match_id: matchId
            });

            await increment_run_completed.run({
                run_id: runId
            });
            console.log(`${fileName} - Marked as completed`);
        } catch (err) {
            console.error(`${fileName} - Error processing match ${matchId}:`, err);
            try {
                const errorMsg = this.getErrorMessage(err);
                const retryCountRaw = match?.retry_count;
                const retryCount = isNaN(Number(retryCountRaw)) ? 0 : Number(retryCountRaw);

                if (retryCount < this.maxRetries) {
                    try {
                        console.log(`${fileName} - Retrying match ${matchId}. Current retry count: ${retryCount}`);
                        await retry_match_task.run({
                            match_id: matchId,
                            error: errorMsg
                        });
                    } catch (retryErr) {
                        console.error(`${fileName} - Error in retrying match ${matchId}:`, retryErr);
                        await mark_match_failed.run({
                            match_id: matchId,
                            error: errorMsg
                        });

                        await increment_run_failed.run({
                            run_id: runId
                        });
                        console.log(`${fileName} - Marked as failed after ${retryCount} retries`);
                        throw retryErr; // re-throw to be caught by outer catch if needed
                    }
                } else {
                    await mark_match_failed.run({
                        match_id: matchId,
                        error: errorMsg
                    });

                    await increment_run_failed.run({
                        run_id: runId
                    });
                    console.log(`${fileName} - Marked as failed after ${retryCount} retries`);
                }
            } catch (innerErr) {
                console.error(`${fileName} - Error in evaluation error handler:`, innerErr);
            }
        }
    }
};

// pick_and_lock_match_task
// get_resume_by_id
// get_experiences_by_resume
// get_projects_by_resume
// get_intersect_skills
// update_cjm
// insert_score_records
// mark_match_completed
// increment_run_completed
// retry_match_task
// mark_match_failed
// increment_run_failed