export default {

	// ─── CONSTANTS ────────────────────────────────────────────────
	AUTO_UNLOCK_DAYS: 30,

	// ─── JD DROPDOWN ──────────────────────────────────────────────
	getJDOptions() {
		const data = [...(qry_GetJDs.data || [])];
		return data.map(jd => ({
			label: jd.role_title,
			value: jd.id,
		}));
	},

	async onJDSelected() {
		storeValue('selectedCandidate', null);
		const jdId   = ddl_JDSelect.selectedOptionValue;
		const userId = appsmith.store.userId;
		if (!jdId || jdId === '' || !userId || userId === '') return;
		await qry_GetCandidateList.run();
	},

	// ─── SORT ─────────────────────────────────────────────────────
	async setSortBy(field) {
		storeValue('sortBy', field);
	},

	getSortLabel() {
		const map = {
			final_score: 'Total Score',
			tes:         'Experience Score',
			tps:         'Projects Score',
			tss:         'Skills Score',
		};
		return 'Sort: ' + (map[appsmith.store.sortBy] || 'Total Score');
	},

	// ─── LIST DATA ────────────────────────────────────────────────
	getFilteredAndSorted() {
		const raw    = [...(qry_GetCandidateList.data || [])];
		const search = (inp_Search.text || '').toLowerCase().trim();
		const minExp = sldr_MinExp.value || 0;
		const field  = appsmith.store.sortBy || 'final_score';

		return raw
			.filter(c => {
				const expOk    = (parseFloat(c.total_experience_years) || 0) >= minExp;
				const searchOk = search === '' ||
					(c.name  || '').toLowerCase().includes(search) ||
					(c.email || '').toLowerCase().includes(search);
				return expOk && searchOk;
			})
			.sort((a, b) => (parseFloat(b[field]) || 0) - (parseFloat(a[field]) || 0));
	},

	getRankColor(rank) {
		if (rank === 1) return '#F59E0B';
		if (rank === 2) return '#9CA3AF';
		if (rank === 3) return '#B45309';
		return '#7C3AED';
	},

	getScoreBarColor(score) {
		if (score >= 80) return '#059669';
		if (score >= 60) return '#7C3AED';
		if (score >= 40) return '#D97706';
		return '#DC2626';
	},

	// ─── CANDIDATE SELECTION ──────────────────────────────────────
	async onCandidateSelected(item) {
		if (!item || !item.match_id) return;
		storeValue('selectedCandidate', item);
		await Promise.all([
			qry_GetSkillScores.run(),
			qry_GetProjectScores.run(),
			qry_GetExperienceScores.run(),
			qry_GetLockStatus.run(),
		]);
	},

	hasSelection() {
		return appsmith.store.selectedCandidate !== null &&
			appsmith.store.selectedCandidate !== undefined;
	},

	// ─── RIGHT PANEL — HEADER ─────────────────────────────────────
	getName()  { return appsmith.store.selectedCandidate?.name           || 'N/A'; },
	getEmail() { return appsmith.store.selectedCandidate?.email          || '—'; },
	getPhone() { return appsmith.store.selectedCandidate?.contact_number || 'Not provided'; },

	getExpYearsRaw() {
		const y = appsmith.store.selectedCandidate?.total_experience_years;
		if (y == null) return 0;
		return parseFloat(y) || 0;
	},

	getTotalExpYears() {
		const y = this.getExpYearsRaw();
		return y > 0 ? y.toFixed(1) + ' yrs' : '—';
	},

	// ─── SCORES ───────────────────────────────────────────────────
	getFinalScore() {
		const s = appsmith.store.selectedCandidate?.final_score;
		if (s == null) return '—';
		return parseFloat(s).toFixed(1) + ' %';
	},
	// Raw numeric values (0-100) — use these for Progress widgets
	getTES()   { return parseFloat(appsmith.store.selectedCandidate?.tes          || 0); },
	getTPS()   { return parseFloat(appsmith.store.selectedCandidate?.tps          || 0); },
	getTSS()   { return parseFloat(appsmith.store.selectedCandidate?.tss          || 0); },
	getFinal() { return parseFloat(appsmith.store.selectedCandidate?.final_score  || 0); },

	// ─── TAB DATA — SKILLS ────────────────────────────────────────
	getSkills() { return [...(qry_GetSkillScores.data   || [])]; },
	getSkillScoreColor(score) {
		if (score >= 80) return '#059669';
		if (score >= 60) return '#7C3AED';
		if (score >= 40) return '#D97706';
		return '#DC2626';
	},

	// ─── TAB DATA — PROJECTS ─────────────────────────────────────
	getProjects() { return [...(qry_GetProjectScores.data || [])]; },
	hasGithub(item) { return item.github_url !== null && item.github_url !== ''; },

	// ─── TAB DATA — EXPERIENCES ──────────────────────────────────
	getExperiences() { return [...(qry_GetExperienceScores.data || [])]; },
	getDateRange(item) {
		const start = item.start_formatted || '?';
		const end   = item.is_current ? 'Present' : (item.end_formatted || '?');
		return `${start} – ${end}`;
	},

	// ─── LOCK STATUS ─────────────────────────────────────────────
	isLocked() {
		return [...(qry_GetLockStatus.data || [])].length > 0;
	},

	getLockRecord() {
		const d = [...(qry_GetLockStatus.data || [])];
		return d.length > 0 ? d[0] : null;
	},

	getLockButtonLabel() { return this.isLocked() ? '🔒  Locked' : '🔓  Unlocked'; },
	getLockButtonColor() { return this.isLocked() ? '#059669'   : '#6B7280'; },

	isLockedByCurrentUser() {
		const lock = this.getLockRecord();
		return lock?.user_id === appsmith.store.userId;
	},

	getLockedAtFormatted() {
		const lock = this.getLockRecord();
		if (!lock) return '—';
		return new Date(lock.locked_at).toLocaleString('en-IN', {
			weekday: 'short', day: '2-digit',
			month: 'short', year: 'numeric',
			hour: '2-digit', minute: '2-digit',
		});
	},

	getAutoUnlockDate() {
		const lock = this.getLockRecord();
		if (!lock) return null;
		const d = new Date(lock.locked_at);
		d.setDate(d.getDate() + this.AUTO_UNLOCK_DAYS);
		return d;
	},

	// Returns { days, hours, mins, secs } until auto-unlock (or zeroes if unlocked / past)
	getCountdownParts() {
		const target = this.getAutoUnlockDate();
		const zero   = { days: '00', hours: '00', mins: '00', secs: '00' };
		if (!target) return zero;
		let diff = target - Date.now();
		if (diff <= 0)   return zero;
		const pad = n => String(Math.floor(n)).padStart(2, '0');
		const days  = pad(diff / 86400000);    diff %= 86400000;
		const hours = pad(diff / 3600000);     diff %= 3600000;
		const mins  = pad(diff / 60000);       diff %= 60000;
		const secs  = pad(diff / 1000);
		return { days, hours, mins, secs };
	},

	getLockedByName()     { return this.getLockRecord()?.locked_by_name || '—'; },
	getToggleLockLabel()  { return this.isLocked() ? 'Unlock Candidate' : 'Lock Candidate'; },
	getToggleLockColor()  { return this.isLocked() ? '#DC2626'          : '#059669'; },

	// Called by Button8 (lock status badge) → opens Modal2
	onLockButtonClick() {
		if (!this.hasSelection()) return;
		showModal('Modal2');
	},

	// Called by Button10 inside Modal3 (lock) and can be reused for unlock
	async toggleLock() {
		if (this.isLocked()) {
			if (!this.isLockedByCurrentUser()) {
				showAlert('Only the user who locked this candidate can unlock them.', 'warning');
				return;
			}
			await qry_UnlockCandidate.run();
			showAlert('Candidate unlocked successfully.', 'success');
		} else {
			await qry_LockCandidate.run();
			showAlert('Candidate locked successfully.', 'success');
		}
		closeModal('Modal2');
		closeModal('Modal3');
		await qry_GetLockStatus.run();
	},

	// ─── EMPTY STATE ──────────────────────────────────────────────
	getEmptyStateMessage() {
		if (!ddl_JDSelect.selectedOptionValue) {
			return 'Select a Job Description to view candidates.';
		}
		const d = [...(qry_GetCandidateList.data || [])];
		if (d.length === 0) return 'No candidates evaluated for this JD yet.';
		return 'Select a candidate from the list to view their profile.';
	},
}