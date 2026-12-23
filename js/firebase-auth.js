// =========================================================
// Login with Google (Firebase Authentication)
// Loaded as a module on login.html
// =========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js?v=20261223d"; // ?v= : load the newest version, not a cached one

const googleButton = document.getElementById("google-btn");

// Stop here if the config file still has the placeholder values
if (firebaseConfig.apiKey.startsWith("YOUR_")) {
  googleButton.addEventListener("click", () => {
    showFormMessage("auth-message", "error", "Google login is not configured yet (js/firebase-config.js).");
  });
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();

  // Logout button sends the user to login.html?logout=1
  if (new URLSearchParams(window.location.search).get("logout") === "1") {
    signOut(auth);
  }

  googleButton.addEventListener("click", async () => {
    googleButton.disabled = true;
    try {
      // Opens the Google account window
      const result = await signInWithPopup(auth, provider);
      const googleUser = result.user;

      // Same user format as normal login (see auth.js)
      loginUser({
        name: googleUser.displayName || googleUser.email,
        email: googleUser.email,
        photo: googleUser.photoURL,
        provider: "google",
      });
    } catch (error) {
      // e.g. popup closed by the user or domain not authorized
      const text =
        error.code === "auth/popup-closed-by-user"
          ? "Google login was cancelled."
          : "Google login failed: " + error.code;
      showFormMessage("auth-message", "error", text);
    } finally {
      googleButton.disabled = false;
    }
  });
}
