// =========================================================
// Contact form validation (About Us page)
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-form");

  // Fill name and email automatically if the user is logged in
  const user = getCurrentUser();
  if (user) {
    document.getElementById("contact-name").value = user.name;
    document.getElementById("contact-email").value = user.email;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = document.getElementById("contact-name").value.trim();
    const email = document.getElementById("contact-email").value.trim();
    const subject = document.getElementById("contact-subject").value;
    const text = document.getElementById("contact-text").value.trim();

    // Check every field (all errors are shown at once)
    const results = [
      setFieldError("contact-name", name.length < 2 ? "Please enter your name." : ""),
      setFieldError("contact-email", !isValidEmail(email) ? "Please enter a valid email." : ""),
      setFieldError("contact-subject", subject === "" ? "Please choose a subject." : ""),
      setFieldError("contact-text", text.length < 10 ? "Message must be at least 10 characters." : ""),
    ];

    if (results.includes(false)) {
      showFormMessage("contact-message", "error", "Please fix the errors below.");
      return;
    }

    // Demo site: there is no server, so we only show a success message
    showFormMessage("contact-message", "success", `Thank you ${name}, we will reply to ${email} soon.`);
    form.reset();
  });
});
