export default {

	// 🔹 Load data using stored userId
	async loadData() {
		const userId = appsmith.store.userId;

		await get_batches_with_resumes.run({
			userId: userId,
		});

	},

	// 🔹 Raw data
	getRaw() {
		return get_batches_with_resumes.data || [];
	},

	// 🔹 Transform → Tree structure (for MultiSelect)
	getTreeOptions() {
		const data = this.getRaw();

		const grouped = {};

		data.forEach(row => {
			if (!grouped[row.batch_id]) {
				grouped[row.batch_id] = {
					label: row.batch_name,
					value: row.batch_id,
					
				
					children: [],
					// store extra batch info
					meta: {
						description: row.batch_description,
						total: row.total_files,
						parsed: row.parsed_files,
						failed: row.failed_files
					}
				};
			}

			if (row.resume_id) {
				// Locked if a candidate_locks row exists for this candidate
				const isLocked = row.is_locked === true ;
				const lockMeta = isLocked ? " (locked)" : "";

				grouped[row.batch_id].children.push({
					label: `${row.resume_name}${isLocked ? " 🔒" : ""}` + lockMeta,
					value: row.resume_id,
					disabled: !!isLocked,
				});
			}
		});


		return Object.values(grouped);
	},


	getSelectionSummary() {
		const tree = this.getTreeOptions();
		const selected = MultiTreeSelect1.selectedOptionValues || [];

		if (!selected.length) return [];

		const result = [];

		tree.forEach(batch => {
			const selectedChildren = batch.children.filter(child =>
				selected.includes(child.value)
			);

			if (selectedChildren.length > 0) {
				result.push({
					batch_id: batch.value,
					batch_name: batch.label,
					description: batch.meta.description,
					selected_count: selectedChildren.length,
					resumes: selectedChildren.map(c => ({
						id: c.value,
						name: c.label
					}))
				});
			}
		});

		return result;
	},

	getTotalSelected() {
  const selected = MultiTreeSelect1.selectedOptionValues || [];
  const tree = this.getTreeOptions();

  // collect all child IDs
  const childIds = tree.flatMap(batch =>
    batch.children.map(child => child.value)
  );

  // count only children
  return selected.filter(id => childIds.includes(id)).length;
},
	
getSelectedResumeIds() {
  const selected = MultiTreeSelect1.selectedOptionValues || [];
  const tree = this.getTreeOptions();

  const childIds = tree.flatMap(batch =>
    batch.children.map(child => child.value)
  );

  return selected.filter(id => childIds.includes(id));
}
	
	
	

}