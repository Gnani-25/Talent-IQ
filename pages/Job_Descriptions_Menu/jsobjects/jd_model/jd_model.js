export default {

	// 🔹 Fetch data (ONLY place where store is used)
	async loadJDs() {
		const userId = appsmith.store.userId;
		await get_job_descriptions_by_user.run();
		storeValue("SelectedJdSkills", "");
		showAlert("Loaded JD Data");
	},

	// 🔹 Raw data
	getAllJDs() {
		return get_job_descriptions_by_user.data || [];
	},

	getDefaultJD() {
		const data = this.getAllJDs();
		return Array.isArray(data) && data.length > 0 ? data[0].id : "";
	},

	// 🔹 Dropdown options (unfiltered, used internally)
	getOptions() {
		const data = this.getAllJDs();
		if (!Array.isArray(data)) return [];
		return data.map(jd => ({
			name: jd.role_title || "",
			code: jd.id || ""
		}));
	},

	// 🔹 All unique skills across every JD — powers MultiSelect1.sourceData
	getAllSkillOptions() {
		const allJDs = this.getAllJDs();
		const seen = new Map();
		allJDs.forEach(jd => {
			(jd.skills || []).forEach(s => {
				if (s.skill_name && !seen.has(s.skill_name)) {
					seen.set(s.skill_name, true);
				}
			});
		});
		return Array.from(seen.keys()).map(skill => ({
			name: skill,
			code: skill
		}));
	},

	// 🔹 Filtered options — powers List1.listData
	getFilteredOptions() {
		const searchText = (Cand_search.text || "").toLowerCase().trim();
		const minExp = NumberSlider1.value ?? 0;
		const selectedSkills = MultiSelect1.selectedOptionValues || [];

		return this.getAllJDs()
			.filter(jd => {
				// 1. Title search
				if (searchText && !(jd.role_title || "").toLowerCase().includes(searchText)) {
					return false;
				}
				// 2. Min experience (slider)
				const jdExp = jd.min_experience_years ?? 0;
				if (jdExp < minExp) return false;
				// 3. Skills — ALL selected skills must exist in the JD
				if (selectedSkills.length > 0) {
					const jdSkillNames = (jd.skills || []).map(s => s.skill_name);
					if (!selectedSkills.every(sk => jdSkillNames.includes(sk))) return false;
				}
				return true;
			})
			.map(jd => ({
				name: jd.role_title || "",
				code: jd.id || ""
			}));
	},

	// 🔹 Selected JD
	getSelectedJD() {
		const selectedId = appsmith.store.selectedJD;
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