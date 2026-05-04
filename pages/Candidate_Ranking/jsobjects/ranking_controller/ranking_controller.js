export default {

  async loadRanking() {
		// const jobDescriptionId = appsmith.store.jobDescriptionId || 'b52440d7-6347-43bc-a04e-515afcce20fe';
		const jobDescriptionId=Select1.selectedOptionValue;
    const data = await get_cand_ranking.run({
			jd_id: jobDescriptionId
		});

    storeValue("candidateList", data || []);

		console.log(data);
    if (data.length > 0) {
      this.selectCandidate(data[0]);
    }
  },

  async selectCandidate(row) {
    storeValue("selectedMatch", row.match_id);
    storeValue("selectedResume", row.resume_id);
     
    storeValue("selectedCandidateData", row); // already rich data

    await Promise.all([
      this.loadDetails(),
      this.loadSkills(),
      this.loadExperience(),
      this.loadProjects(),
    ]);
  },

  async loadDetails() {
    const data = await get_candidate.run();
		console.log("candidate data",data);
    storeValue("candidateDetails", data?.[0] || {});
		
  },

  async loadSkills() {
    try {
      const data = await get_skills_indetail.run();
			console.log("skills data",data);
      storeValue("skills", data || []);
    } catch {
      storeValue("skills", []);
    }
  },

  async loadExperience() {
    try {
      const data = await get_experiences_indetail.run();
			console.log("experiences data",data);
      storeValue("experience", data || []);
    } catch {
      storeValue("experience", []);
    }
  },

  async loadProjects() {
    try {
      const data = await get_projects_indetail.run();
			console.log("projects",data);
      storeValue("projects", data || []);
    } catch {
      storeValue("projects", []);
    }
  }

  // async loadScores() {
    // try {
      // const data = await getScores.run();
// 
      // let scoreMap = {
        // experience: 0,
        // project: 0,
        // skill: 0
      // };
// 
      // data.forEach(s => {
        // scoreMap[s.type] = s.score;
      // });
// 
      // storeValue("scores", scoreMap);
// 
    // } catch {
      // storeValue("scores", {});
    // }
  // }

};