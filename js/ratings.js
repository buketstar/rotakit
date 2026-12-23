// =========================================================
// Product ratings for the product cards (Cloud Firestore database)
// Loaded as a module on index.html, shop.html and login.html
//  - reads all reviews from the "reviews" collection
//  - calculateRatings() in common.js finds the average of each
//    product and redraws the stars on the cards
// The product page uses reviews.js, which does the same.
// =========================================================

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// On login.html firebase-auth.js already connected to Firebase:
// use that connection instead of starting a second one
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);

// ---------- Read all reviews ----------
async function loadRatings() {
  try {
    const result = await getDocs(collection(db, "reviews"));
    const reviews = result.docs.map((reviewDoc) => reviewDoc.data());
    calculateRatings(reviews);
  } catch (error) {
    // Database not reachable: cards keep showing "No reviews yet"
    console.warn("Ratings could not be loaded: " + error.code);
  }
}

loadRatings();

// ---------- Community stories (only on pages that use them) ----------
// trip.html: the recommendation engine also looks at what travellers found useful
async function loadStories() {
  try {
    const result = await getDocs(collection(db, "stories"));
    setCommunityStories(result.docs.map((storyDoc) => storyDoc.data()));
  } catch (error) {
    console.warn("Community stories could not be loaded: " + error.code);
  }
}

if (typeof setCommunityStories === "function") loadStories();
