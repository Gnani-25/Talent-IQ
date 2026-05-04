export default {
  getProfile() {
    const data = appsmith.store.user_profile;

    if (!data) return null;

    return {
      id: data.id,

      name: data.name || "Loading...",
      email: data.email || "Loading...",
      role: data.role || "Loading...",

      company: data.company_name || "Not provided",
      contact: data.contact_number || "Not provided",

      joined: data.updated_at
        ? new Date(data.updated_at).toLocaleDateString()
        : ""
    };
  }
};