export default {
    // params: files, userId, batchName, batchDescription
    async start(options = {}) {
        try {
            const files =
                options.files ||
                (typeof FilePicker !== "undefined" ? FilePicker.files : []) ||
                [];

            if (!files || files.length === 0) {
                showAlert("Please upload files first", "warning");
                console.error("No files uploaded -- parsing entry flow");
                return;
            }

            const userId = options.userId || appsmith.store.userId;
            if (!userId) {
                showAlert("Please select a user", "warning");
                console.error("No user id found -- parsing entry flow");
                return;
            }

            console.log(`Starting parsing entry flow for user ${userId} with ${files.length} files`);
            const batchRes = await insert_batch.run({
                user_id: userId,
                batch_name: options.batchName || appsmith.store.batchName || null,
                batch_description: options.batchDescription || appsmith.store.batchDescription || null,
                total_files: files.length
            });

            const batchId = batchRes?.[0]?.id;
            if (!batchId) {
                throw new Error("Batch insert failed");
            }

            console.log(`Parsing entry flow - Batch created with ID: ${batchId}`);
            await storeValue("currentBatchId", batchId);

            await Promise.all(
                files.map(async (file) => {
                    const rawData = file?.data || "";
                    const cleanBase64 = rawData.includes(",") ? rawData.split(",")[1] : rawData;

                    const fileRes = await insert_resume_file.run({
                        file_name: file?.name || null,
                        file_type: file?.type || null,
                        file_data: cleanBase64
                    });

                    const fileId = fileRes?.[0]?.id;
                    if (!fileId) {
                        throw new Error("Resume file insert failed");
                    }
                    console.log(`${file?.name || "Unknown file"} - Resume file inserted with ID: ${fileId}`);

                    await insert_resume.run({
                        user_id: userId,
                        file_id: fileId,
                        batch_id: batchId,
                        resume_name: file?.name || null,
                        status: "pending"
                    });
                    console.log(`${file?.name || "Unknown file"} - Resume record created and linked to batch ${batchId}`);
                })
            );

            showAlert("Files stored", "success");

            parsing_scheduler.startScheduler(batchId);
            parsing_ui_checker.start(batchId);
        } catch (err) {
            console.error("Error in parsing entry flow:", err);
            throw err;
        }
    },

    stop() {
        parsing_scheduler.stopScheduler();
        parsing_ui_checker.stop();
    }
};

// insert_batch
// insert_resume_file
// insert_resume