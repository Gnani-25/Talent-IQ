export default {

  async signup() {
    try {
      const payload = {
        name: InputName.text?.trim(),
        email: InputEmail.text?.trim(),
        password: InputPassword.text,
        company_name: InputCompany.text,
        contact_number: InputContact.text,
        role: SelectRole.selectedOptionValue
      };

      const res = await signup_user.run(payload);

      // User already exists
      if (!res || res.length === 0) {
        showAlert("User already exists. Please login.", "warning");
        return;
      }

      const user = res[0];

      await storeValue("userId", user.id);
      await storeValue("currentUser", user);

      showAlert("Signup successful!", "success");

      navigateTo("DashBoard");

      return res;

    } catch (err) {
      console.error(err);
      showAlert("Signup failed", "error");
    }
  }

};