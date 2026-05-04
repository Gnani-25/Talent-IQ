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

    async runWorker(workerId, batchId) {

        try {
            const res = await pick_and_lock_parse_task.run({
                workerId,
                batch_id: batchId
            });

            if (!res || res.length === 0) return;

            const resume = res[0];
            if (!resume?.id) return;

            if (resume.worker_id && Number(resume.worker_id) !== Number(workerId)) {
                console.error(
                    `Worker ${workerId} received resume locked by worker ${resume.worker_id}. Skipping resume ${resume.id}`
                );
                return;
            }

            if (resume.status && resume.status !== "parsing") {
                console.error(
                    `Worker ${workerId} received resume with status ${resume.status}. Expected status "parsing". Skipping resume ${resume.id}`
                );
                return;
            }

            await this.processResume(resume, batchId);
        } catch (err) {
            console.error("Error in runWorker():", err);
        }
    },

    async processResume(resume, batchId) {
        let fileName = "unknown";
        const resumeId = resume?.id;
        const userId = resume?.user_id || appsmith.store.userId;

        try {
            if (!resume?.file_id) {
                throw new Error("Resume file reference missing");
            }

            if (!userId) {
                throw new Error("User id missing for resume");
            }

            const fileDataRes = await get_resume_file_by_id.run({
                file_id: resume.file_id
            });

            if (!fileDataRes || fileDataRes.length === 0) {
                throw new Error("File not found");
            }

            const file = fileDataRes[0];
            fileName = file.file_name || "unknown";
            const cleanBase64 = file.file_data;

            const parsingPayload = {
                file_type: file.file_type,
                file_id: file.id,
                file_data_b64: cleanBase64,
                file_name: file.file_name,
                file_size: cleanBase64 ? cleanBase64.length : 0
            };

            console.log(`${fileName} - Sending file to parsing API`);
            const parsingResponseText = await parsing_api.run(parsingPayload);
            if (typeof parsingResponseText !== "string") {
                throw new Error(`${fileName} - Invalid parsing response type`);
            }

            const parsed = JSON.parse(parsingResponseText);

            const parsedEmail = String(parsed?.email || "").trim();
            const parsedName = String(parsed?.name || "").trim();

            if (!parsedEmail || !parsedName) {
                throw new Error(`${fileName} - Invalid parsed data`);
            }

            const candidatePayload = {
                user_id: userId,
                name: parsedName,
                email: parsedEmail,
                contact_number: String(parsed?.contact_number || "").trim() || null
            };

            let candidateRes = await get_candidate_by_email.run({ user_id: userId, email: parsedEmail });
            let candidateId = null;

            if (candidateRes && candidateRes.length > 0) {
                console.log(` ${fileName} - Candidate with email ${parsedEmail} already exists. Updating candidate record with id ${candidatePayload.id}`);
                candidateId = candidateRes[0].id;
                candidatePayload.id = candidateId;
                await update_candidate.run(candidatePayload);
            } else {
                console.log(` ${fileName} - No existing candidate with email ${parsedEmail}. Creating new candidate record.`);
                candidateRes = await insert_candidate.run(candidatePayload);
                candidateId = candidateRes?.[0]?.id;
            }

            if (!candidateId) {
                throw new Error(`${fileName} - Candidate upsert failed`);
            }

            await update_resume_candidate.run({
                resume_id: resumeId,
                candidate_id: candidateId
            });

            await mark_resume_as_latest.run({
                resume_id: resumeId
            });

            await lock_other_resumes_for_cand.run({
                candidate_id: candidateId,
                resume_id: resumeId
            });

            await update_candidate_latest_resume.run({
                candidate_id: candidateId,
                resume_id: resumeId
            });

            // const cleanText = parsed.raw_text ? String(parsed.raw_text).replace(/\u0000/g, "") : null;
            // await update_raw_text.run({
            //     file_id: resume.file_id,
            //     raw_text: cleanText
            // });

            const parsedExperiences = (Array.isArray(parsed.experiences) ? parsed.experiences : [])
                .filter((exp) => exp.company_name && exp.role_title)
                .map((exp) => ({
                    company_name: exp.company_name,
                    role_title: exp.role_title,
                    start_date: exp.start_date === "null" ? null : exp.start_date || null,
                    end_date: exp.end_date === "null" ? null : exp.end_date || null,
                    is_current: exp.is_current === true,
                    description: exp.description || null
                }));

            const parsedEducationsRaw = Array.isArray(parsed.educations)
                ? parsed.educations
                : (Array.isArray(parsed.education) ? parsed.education : []);

            const parsedEducations = parsedEducationsRaw
                .filter((edu) => edu && (edu.institution_name || edu.degree))
                .map((edu) => {
                    const institutionName = String(edu.institution_name || "").trim() || null;
                    const degree = String(edu.degree || "").trim() || null;
                    const fieldOfStudy = String(edu.field_of_study || "").trim() || null;
                    const startDate = edu.start_date === "null" ? null : edu.start_date || null;
                    const endDate = edu.end_date === "null" ? null : edu.end_date || null;

                    let grade = null;
                    if (typeof edu.grade === "number" && Number.isFinite(edu.grade)) {
                        grade = edu.grade;
                    } else if (typeof edu.grade === "string") {
                        const trimmedGrade = edu.grade.trim();
                        if (trimmedGrade) {
                            const parsedGrade = Number(trimmedGrade);
                            grade = Number.isFinite(parsedGrade) ? parsedGrade : null;
                        }
                    }

                    return {
                        institution_name: institutionName,
                        degree,
                        field_of_study: fieldOfStudy,
                        start_date: startDate,
                        end_date: endDate,
                        grade
                    };
                })
                .filter((edu) => edu.institution_name || edu.degree);

            const parsedCertificationsRaw = Array.isArray(parsed.certifications)
                ? parsed.certifications
                : (Array.isArray(parsed.certification) ? parsed.certification : []);

            const parsedCertifications = parsedCertificationsRaw
                .filter((cert) => cert && (cert.name || cert.issuer))
                .map((cert) => ({
                    name: String(cert.name || "").trim() || null,
                    issuer: String(cert.issuer || "").trim() || null
                }))
                .filter((cert) => cert.name || cert.issuer);

            const parsedAchievementsRaw = Array.isArray(parsed.achievements)
                ? parsed.achievements
                : (Array.isArray(parsed.achievement) ? parsed.achievement : []);

            const parsedAchievements = parsedAchievementsRaw
                .filter((achievement) => achievement && (achievement.title || achievement.description))
                .map((achievement) => ({
                    title: String(achievement.title || "").trim() || null,
                    description: String(achievement.description || "").trim() || null
                }))
                .filter((achievement) => achievement.title || achievement.description);

            console.log(`${fileName} - Inserting parsed data into database for resume ${resumeId}`);
            await Promise.all([
                insert_experiences.run({
                    resume_id: resumeId,
                    data: JSON.stringify(parsedExperiences)
                }),
                insert_educations.run({
                    resume_id: resumeId,
                    data: JSON.stringify(parsedEducations)
                }),
                insert_certifications.run({
                    resume_id: resumeId,
                    data: JSON.stringify(parsedCertifications)
                }),
                insert_achievements.run({
                    resume_id: resumeId,
                    data: JSON.stringify(parsedAchievements)
                }),
                insert_projects.run({
                    resume_id: resumeId,
                    data: JSON.stringify(Array.isArray(parsed.projects) ? parsed.projects : [])
                }),
                insert_skills.run({
                    resume_id: resumeId,
                    data: JSON.stringify(
                        (Array.isArray(parsed.skills) ? parsed.skills : [])
                            .map((skill) => String(skill || "").trim())
                            .filter(Boolean)
                    )
                })
            ]);

            console.log(`${fileName} - Mapping parsed skills to master skill list for resume ${resumeId}`);
            await map_skills_to_master.run({
                resume_id: resumeId
            });

            // worker released
            await mark_parse_completed.run({
                resume_id: resumeId
            });

            await increment_parsed_files.run({
                batch_id: batchId
            });
            console.log(`${fileName} - Parsing completed successfully for resume ${resumeId}`);

        } catch (err) {
            console.error(`${fileName} - Parsing error:`, err);
            try {
                const errorMsg = this.getErrorMessage(err);
                const retryCountRaw = resume?.retry_count;
                const retryCount = isNaN(Number(retryCountRaw)) ? 0 : Number(retryCountRaw);

                if (retryCount < this.maxRetries) {
                    console.log(`${fileName} - Retrying parsing for resume ${resumeId}. Retry count: ${retryCount + 1}`);
                    await retry_parse_resume.run({
                        resume_id: resumeId,
                        error: errorMsg
                    });
                } else {
                    await mark_parse_failed.run({
                        resume_id: resumeId,
                        error: errorMsg
                    });

                    await increment_failed_files.run({
                        batch_id: batchId
                    });
                    console.log(`${fileName} - Marked parsing as failed for resume ${resumeId} after ${retryCount} retries`);
                }
            } catch (innerErr) {
                console.error(`${fileName} - Parsing error handler failed`, innerErr);
            }
        }
    }
};

// pick_and_lock_parse_task
// get_resume_file_by_id
// get_candidate_by_email
// update_candidate
// insert_candidate
// update_resume_candidate
// mark_resume_as_latest
// lock_other_resumes_for_cand
// update_candidate_latest_resume
// update_raw_text
// insert_experiences
// insert_educations
// insert_certifications
// insert_achievements
// insert_projects
// insert_skills
// map_skills_to_master
// mark_parse_completed
// increment_parsed_files
// retry_parse_resume
// mark_parse_failed
// increment_failed_files