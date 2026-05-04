export default {

  async login() {
    try {
      const payload = {
        email: InputEmail.text?.trim(),
        password: InputPassword.text
      };

      if (!payload.email || !payload.password) {
        showAlert("Email and password are required", "warning");
        return;
      }

      const res = await login_user.run(payload);

      if (res && res.length > 0) {
        const user = res[0];

        await storeValue("userId", user.id);
        await storeValue("currentUser", user);
				showAlert("Login Successful");
        navigateTo("DashBoard");

      } else {
        resetWidget("InputEmail");
        resetWidget("InputPassword");
        showAlert("Invalid email or password", "error");
      }

    } catch (err) {
      console.error(err);
      showAlert("Login failed", "error");
    }
  }

};