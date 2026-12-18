// =========================================================
// Form validation helpers (used by login, register, contact)
// =========================================================

// Simple email check: something@something.something
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Show or clear the error under an input.
// Error element id = input id + "-error"
function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorBox = document.getElementById(inputId + "-error");
  errorBox.textContent = message;
  input.classList.toggle("invalid", message !== "");
  return message === ""; // true = field is valid
}

// Show a message box above a form ("error" or "success")
function showFormMessage(boxId, type, text) {
  document.getElementById(boxId).innerHTML = text
    ? `<div class="form-message ${type}">${text}</div>`
    : "";
}
