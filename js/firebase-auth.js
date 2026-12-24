// =========================================================
// Login with Google (Firebase Authentication)
// Loaded as a module on login.html
// Normal login is also sent to Firebase (email + password),
// so the database knows who writes a review (see reviews.js).
// =========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js?v=20261225m"; // ?v= : load the newest version, not a cached one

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

  // "Continue as guest" (auth.js) also signs out of Firebase
  window.firebaseSignOut = () => signOut(auth);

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

  // ---------- Normal login: also log in to Firebase ----------
  // auth.js calls this after the localStorage check is OK.
  //   isNewUser = true  -> register: create a Firebase account
  //   isNewUser = false -> login: log in to the Firebase account
  async function createAccount(name, email, password) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
  }

  window.firebaseEmailLogin = async (name, email, password, isNewUser) => {
    try {
      if (isNewUser) {
        await createAccount(name, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      // Account registered before reviews existed has no Firebase account yet
      try {
        if (isNewUser) {
          await signInWithEmailAndPassword(auth, email, password);
        } else {
          await createAccount(name, email, password);
        }
      } catch (error2) {
        // Login still works with localStorage, only reviews are disabled
        console.warn("Firebase login failed: " + error2.code);
      }
    }
  };
}
