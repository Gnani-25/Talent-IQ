export default {

	// 🔹 Fetch data (ONLY place where store is used)
	async loadJDs() {
		const userId = appsmith.store.userId;

		await get_job_descriptions_by_user.run({
			userId: userId
		});
		storeValue("SelectedJdSkills", "");
		showAlert("Loaded JD Data");
	},

	// 🔹 Raw data
	getAllJDs() {
		return get_job_descriptions_by_user.data || [];
	},

	getDefaultJD() {
		const data = this.getAllJDs();
		return Array.isArray(data) && data.length > 0
			? data[0].id   // or .code if you're using getOptions()
			: "";
	},

	// 🔹 Dropdown options
	getOptions() {
		const data = this.getAllJDs();

		if (!Array.isArray(data)) return [];

		return data.map(jd => ({
			name: jd.role_title || "",
			code: jd.id || ""
		}));
	},
	// 🔹 Selected JD
	getSelectedJD() {
		const selectedId = Select1.selectedOptionValue;
		return this.getAllJDs().find(jd => jd.id === selectedId);
	},

	// 🔹 Role (title)
	getRole() {
		return this.getSelectedJD()?.role_title || "No role selected";
	},

	// 🔹 Minimum Experience
	getMinExp() {
		const exp = this.getSelectedJD()?.min_experience_years;
		return exp !== undefined && exp !== null ? `${exp}` : "Not specified";
	},
	// 🔹 Description
	getDescription() {
		return this.getSelectedJD()?.role_description || "No description available";
	},

	// 🔹 Skills
	prepareSkillsForUI() {
		const skills = this.getSelectedJD()?.skills || [];

		const formatted = {
			mandatory: skills
				.filter(s => s.importance === "mandatory")
				.map(s => s.skill_name),

			good_to_have: skills
				.filter(s => s.importance === "good_to_have")
				.map(s => s.skill_name)
		};

		storeValue("SelectedJdSkills", formatted);
	}
}