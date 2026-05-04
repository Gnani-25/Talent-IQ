export default {

  // 🔹 Password strength validator
  validatePassword(password) {
    const strongRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

    return strongRegex.test(password);
  },

  // 🔹 Load user once (Page Load)
  async loadUser() {
    try {
      const userId = appsmith.store.userId;
      if (!userId) return;

      await storeValue("isUserLoading", true);

      const res = await get_user.run({ userId });

      if (res?.length) {
        await storeValue("user_profile", res[0]);
      }

    } catch (e) {
      console.error("Load failed", e);
    } finally {
      await storeValue("isUserLoading", false);
    }
  },

  // 🔹 Update profile (clean version — no trigger flag needed)
  async updateProfile() {
    try {
      const user = appsmith.store.user_profile;
      if (!user) return; // prevent before load

      const name = InputName.text?.trim();
      const company = InputCompany.text?.trim();
      const contact = InputContact.text?.trim();
      const role = RolesConfig.selectedOptionValue;

      //  Validate required fields
      if (!name || !company || !contact || !role) {
        showAlert("All fields are required", "error");
        return;
      }

      //  Validate role exists in RolesConfig
      const validRole = RoleConfig.roles.some(r => r.code === role);
      if (!validRole) {
        showAlert("Invalid role selected", "error");
        return;
      }

      //  No changes check
      if (
        name === user.name &&
        company === user.company_name &&
        contact === user.contact_number &&
        role === user.role
      ) {
        showAlert("No changes to update", "info");
        return;
      }

      await storeValue("isUpdatingProfile", true);

      const res = await update_user_profile.run({
        userId: appsmith.store.userId,
        name,
        company,
        contact,
        role
      });

      if (res?.length) {
        await storeValue("user_profile", res[0]);
        showAlert("Profile updated successfully", "success");
      }

    } catch (e) {
      console.error(e);
      showAlert("Update failed", "error");
    } finally {
      await storeValue("isUpdatingProfile", false);
    }
  },

  // 🔹 Change password
  async changePassword() {
    try {
      const current = InputCurrentPassword.text;
      const newPass = InputNewPassword.text;
      const confirmPass = InputConfirmPassword.text;

      //  Required fields
      if (!current || !newPass || !confirmPass) {
        showAlert("All fields are required", "error");
        return;
      }

      //  Match check
      if (newPass !== confirmPass) {
        showAlert("Passwords do not match", "error");
        return;
      }

      await storeValue("isUpdatingPassword", true);

      //  Verify current password FIRST
      const verify = await verify_password.run({
        userId: appsmith.store.userId,
        currentPassword: current
      });

      if (!verify?.length) {
        showAlert("Incorrect current password", "error");
        return;
      }

      //  Strength check
      if (!this.validatePassword(newPass)) {
        showAlert(
          "Password must contain uppercase, lowercase, number, special character and be at least 8 characters long",
          "error"
        );
        return;
      }

      //  Prevent reuse
      if (current === newPass) {
        showAlert("New password must be different", "error");
        return;
      }

      //  Update password
      await update_password.run({
        userId: appsmith.store.userId,
        newPassword: newPass
      });

      showAlert("Password updated successfully", "success");

      //  Clear inputs
      InputCurrentPassword.setValue("");
      InputNewPassword.setValue("");
      InputConfirmPassword.setValue("");

    } catch (e) {
      console.error("Password error", e);
      showAlert("Something went wrong", "error");
    } finally {
      await storeValue("isUpdatingPassword", false);
    }
  }

};