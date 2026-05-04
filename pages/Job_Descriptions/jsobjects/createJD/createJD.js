export default {

  async createJD() {
    let jd_id = null;

    try {

      // 🔹 Step 1: Inputs
      const userId = appsmith.store.userId;
      const role_title = InputRoleTitle.text?.trim();
      const role_description = InputRoleDescription.text?.trim();
      const exp = InputExperience.text;
			
			// console.log(userId, role_title, role_description, exp);

      const rawSkills = appsmith.store.jdSkills || [];

      if (!userId) {
        showAlert("Login Please!");
        return;
      }

      if (!role_title || !role_description) {
        showAlert("Fill all required fields", "warning");
        return;
      }

      if (!rawSkills.length) {
        showAlert("Add at least one skill", "warning");
        return;
      }

      // 🔹 Step 2: Insert JD
      const jdRes = await insert_jd.run({
        user_id: userId,
        role_title,
        role_description,
        min_experience_years: exp ? Number(exp) : null
      });

      jd_id = jdRes[0].id;

      // 🔹 Step 3: Prepare Skills
      const skills = rawSkills.map(s => ({
        skill_name: s.skill_name,
        master_skill_id: s.master_skill_id,
        importance: s.importance
      }));
			
			// let x = 1;
			// for (let s of skills) {
				// console.log(`${x++} : ${s.skill_name}`);
			// }

      // 🔹 Step 4: Insert Skills
      await insert_jd_skills.run({
        jd_id,
        skills: JSON.stringify(skills)
      });

      // 🔹 Step 5: Store JD ID
      await storeValue("jobDescriptionId", jd_id);

      // 🔹 Step 6: Reset UI
      resetWidget("InputRoleTitle");
      resetWidget("InputRoleDescription");
      resetWidget("InputExperience");
      storeValue("jdSkills", []);

      showAlert("JD Created Successfully", "success");

      return jd_id;

    } catch (e) {
      console.error(e);

      if (jd_id) {
        try {
          await delete_jd.run({ jd_id });
          console.warn("Rollback successful: JD deleted");
        } catch (rollbackErr) {
          console.error("Rollback failed!", rollbackErr);
        }
      }

      showAlert("Error creating JD (rolled back)", "error");
    }
  }

};