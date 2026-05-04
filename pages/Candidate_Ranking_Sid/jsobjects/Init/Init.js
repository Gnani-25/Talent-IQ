export default {
	async onPageLoad() {
		await qry_GetCurrentUser.run();

		const user = qry_GetCurrentUser.data?.[0];
		if (!user) {
			showAlert('User not found in database. Contact admin.', 'error');
			return;
		}

		// Store the actual UUID, not the email
		storeValue('userId',   user.id);
		storeValue('userName', user.name);
		storeValue('userRole', user.role);
		storeValue('sortBy',   'final_score');
		storeValue('selectedCandidate', null);

		await qry_GetJDs.run();
	}
}