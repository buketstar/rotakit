// =========================================================
// Normal login & registration (data kept in localStorage)
// Google login is in firebase-auth.js
// Normal login also logs in to Firebase, so the user can write reviews
//
// Users list in localStorage:
//   rk_users       -> [{ name, email, password }]
//   rk_currentUser -> { name, email, provider, photo }
// NOTE: a real shop would keep passwords on a server, hashed.
// This is a front-end only project, so localStorage is used.
// =========================================================

// Also log in to Firebase (needed for writing reviews), see firebase-auth.js
async function loginToFirebase(name, email, password, isNewUser) {
  if (window.firebaseEmailLogin) {
    await window.firebaseEmailLogin(name, email, password, isNewUser);
  }
}

// Save the logged-in user and go to the home page
function loginUser(user) {
  saveData(KEYS.currentUser, user);
  window.location.href = "index.html";
}

document.addEventListener("DOMContentLoaded", () => {
  const authSection = document.getElementById("auth-section");
  const accountSection = document.getElementById("account-section");
  const params = new URLSearchParams(window.location.search);

  // Coming from the "Logout" button
  if (params.get("logout") === "1") {
    localStorage.removeItem(KEYS.currentUser);
    showFormMessage("auth-message", "success", "You have logged out.");
  }

  const user = getCurrentUser();

  // ---------- Logged IN: show account panel ----------
  if (user) {
    accountSection.classList.remove("hidden");
    document.getElementById("account-name").textContent = user.name;
    document.getElementById("account-email").textContent = user.email;
    document.getElementById("account-provider").textContent =
      user.provider === "google" ? "Signed in with Google" : "RotaKit account";

    // Avatar: Google photo, or first letter of the name
    const avatar = document.getElementById("avatar");
    if (user.photo) {
      avatar.innerHTML = `<img src="${user.photo}" alt="${user.name}" referrerpolicy="no-referrer">`;
    } else {
      avatar.textContent = user.name.charAt(0).toUpperCase();
    }

    document.getElementById("logout-btn").addEventListener("click", logout);

    // Wishlist products
    const wishGrid = document.getElementById("wishlist-grid");
    const wishProducts = getWishlist().map(getProductById).filter(Boolean);
    if (wishProducts.length === 0) {
      wishGrid.innerHTML = `<p class="empty-state">Your wishlist is empty. Tap 🤍 on a product to add it.</p>`;
    } else {
      renderProductGrid(wishGrid, wishProducts);
      enableGridButtons(wishGrid);
    }
    return;
  }

  // ---------- Logged OUT: show forms ----------
  authSection.classList.remove("hidden");

  // Tabs: switch between login and register forms
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("login-form").classList.toggle("hidden", tab.dataset.tab !== "login-form");
      document.getElementById("register-form").classList.toggle("hidden", tab.dataset.tab !== "register-form");
      showFormMessage("auth-message", "", "");
    });
  });

  // ---------- Register ----------
  document.getElementById("register-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-password").value;
    const password2 = document.getElementById("reg-password2").value;
    const users = loadData(KEYS.users, []);

    const results = [
      setFieldError("reg-name", name.length < 2 ? "Please enter your full name." : ""),
      setFieldError(
        "reg-email",
        !isValidEmail(email)
          ? "Please enter a valid email."
          : users.some((u) => u.email === email)
          ? "This email is already registered."
          : ""
      ),
      setFieldError("reg-password", password.length < 6 ? "Password must be at least 6 characters." : ""),
      setFieldError("reg-password2", password !== password2 ? "Passwords do not match." : ""),
    ];

    if (results.includes(false)) return;

    users.push({ name, email, password });
    saveData(KEYS.users, users);
    await loginToFirebase(name, email, password, true);
    loginUser({ name, email, provider: "local" });
  });

  // ---------- Login ----------
  document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;

    const results = [
      setFieldError("login-email", !isValidEmail(email) ? "Please enter a valid email." : ""),
      setFieldError("login-password", password === "" ? "Please enter your password." : ""),
    ];
    if (results.includes(false)) return;

    const users = loadData(KEYS.users, []);
    const found = users.find((u) => u.email === email && u.password === password);

    if (!found) {
      showFormMessage("auth-message", "error", "Wrong email or password.");
      return;
    }
    await loginToFirebase(found.name, found.email, password, false);
    loginUser({ name: found.name, email: found.email, provider: "local" });
  });
});
