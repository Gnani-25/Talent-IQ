export default {
  getProfile() {
    const data = get_user.data?.[0];

    if (!data) return {};

    return {
      id: data.id,
      name: data.name,
		}
	}
}