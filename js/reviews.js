// =========================================================
// Product reviews (Cloud Firestore database)
// Loaded as a module on product-detail.html
//  - shows the reviews of the product and the average rating
//  - logged-in users can write, edit and delete their review
//  - also gives the ratings of the "You may also like" cards
//
// Reviews are saved in Firestore, so every visitor sees them.
// Collection "reviews", one document per user and product:
//   id = productId + "_" + userId
//   { productId, uid, name, stars, text, createdAt }
// =========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// The module loads "async" (it does not hold up the rest of the page),
// so the page may already be ready when this file runs.
const onPageReady = (start) => {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
};

onPageReady(() => {
  const params = new URLSearchParams(window.location.search);
  const product = getProductById(params.get("id"));
  const reviewSection = document.getElementById("reviews");
  const summary = document.getElementById("review-summary");
  const formBox = document.getElementById("review-form-box");
  const listBox = document.getElementById("review-list");

  // Unknown product: product-detail.js already shows a message
  if (!product) {
    reviewSection.classList.add("hidden");
    return;
  }

  let reviews = []; // reviews of this product
  let firebaseUser = null; // user logged in to Firebase, or null

  // Text written by users: escape it so it cannot add HTML to the page
  function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  // ---------- Read reviews from Firestore ----------
  async function loadReviews() {
    try {
      // All reviews: the cards under "You may also like" need ratings too
      const result = await getDocs(collection(db, "reviews"));
      const allReviews = result.docs.map((reviewDoc) => reviewDoc.data());
      calculateRatings(allReviews); // common.js: averages + redraw stars

      // Only the reviews of this product, newest first
      reviews = allReviews.filter((review) => review.productId === product.id);
      reviews.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);

      renderReviews();
      renderForm();
    } catch (error) {
      summary.textContent = "Reviews could not be loaded. Please try again later.";
    }
  }

  // ---------- Draw average and review list ----------
  function renderReviews() {
    if (reviews.length === 0) {
      summary.textContent = "No reviews yet. Be the first to review this product!";
      listBox.innerHTML = "";
      return;
    }

    // Average was calculated by calculateRatings() in common.js
    summary.innerHTML = ratingHTML(product.id, "No reviews yet");

    listBox.innerHTML = reviews
      .map((review) => {
        const date = review.createdAt.toDate().toLocaleDateString("en-GB");
        const isMine = firebaseUser !== null && review.uid === firebaseUser.uid;
        return `
          <article class="review-card">
            <div class="review-head">
              <strong>${escapeHTML(review.name)}</strong>
              <small class="muted">${date}</small>
            </div>
            <span class="stars">${renderStars(review.stars)}</span>
            <p>${escapeHTML(review.text)}</p>
            ${isMine ? `<button class="btn btn-outline btn-small" id="delete-review">Delete my review</button>` : ""}
          </article>`;
      })
      .join("");

    const deleteButton = document.getElementById("delete-review");
    if (deleteButton) deleteButton.addEventListener("click", deleteReview);
  }

  // ---------- Draw the review form ----------
  function renderForm() {
    // Not logged in to Firebase: no form
    if (firebaseUser === null) {
      const user = getCurrentUser();
      formBox.innerHTML = user && user.provider === "guest"
        ? `<p class="muted">Guests cannot write reviews. <a href="login.html">Log in or create an account</a>.</p>`
        : user
        ? `<p class="muted">To write a review, please <a href="login.html?logout=1">log out</a> and log in again.</p>`
        : `<p class="muted"><a href="login.html">Log in</a> to write a review.</p>`;
      return;
    }

    // If the user already reviewed this product, the form edits that review
    const myReview = reviews.find((review) => review.uid === firebaseUser.uid);
    let stars = myReview ? myReview.stars : 0;

    formBox.innerHTML = `
      <form id="review-form" novalidate>
        <div id="review-message"></div>
        <strong>${myReview ? "Edit your review" : "Write a review"}</strong>
        <div class="rate-stars" id="review-stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}">★</button>`).join("")}
        </div>
        <div class="error-text" id="review-stars-error"></div>
        <textarea class="form-control" id="review-text" rows="4" maxlength="500"
          placeholder="What did you like or dislike?">${myReview ? escapeHTML(myReview.text) : ""}</textarea>
        <div class="error-text" id="review-text-error"></div>
        <button class="btn btn-primary" type="submit" id="review-submit">Submit review</button>
      </form>`;

    // Star buttons: colour the stars up to the clicked one
    const starButtons = document.querySelectorAll("#review-stars button");
    function drawStars() {
      starButtons.forEach((btn) => {
        btn.classList.toggle("on", Number(btn.dataset.star) <= stars);
      });
    }
    starButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        stars = Number(btn.dataset.star);
        drawStars();
      });
    });
    drawStars();

    document.getElementById("review-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const text = document.getElementById("review-text").value.trim();

      // Check every field (all errors are shown at once)
      const results = [
        setFieldError("review-stars", stars === 0 ? "Please choose 1 to 5 stars." : ""),
        setFieldError("review-text", text.length < 3 ? "Please write at least 3 characters." : ""),
      ];
      if (results.includes(false)) return;

      saveReview(stars, text);
    });
  }

  // ---------- Save a review (new or edited) ----------
  async function saveReview(stars, text) {
    // Name on the review: the Valiz account name, or the Firebase name
    const user = getCurrentUser();
    const name = user ? user.name : firebaseUser.displayName || "Valiz customer";

    document.getElementById("review-submit").disabled = true;
    try {
      // Same id for the same user and product,
      // so saving again replaces the old review
      await setDoc(doc(db, "reviews", product.id + "_" + firebaseUser.uid), {
        productId: product.id,
        uid: firebaseUser.uid,
        name: name,
        stars: stars,
        text: text,
        createdAt: serverTimestamp(),
      });
      showToast("Thanks for your review!");
      loadReviews();
    } catch (error) {
      showFormMessage("review-message", "error", "Your review could not be saved. Please try again.");
      document.getElementById("review-submit").disabled = false;
    }
  }

  // ---------- Delete own review ----------
  async function deleteReview() {
    if (!confirm("Delete your review?")) return;
    try {
      await deleteDoc(doc(db, "reviews", product.id + "_" + firebaseUser.uid));
      showToast("Your review was deleted.");
      loadReviews();
    } catch (error) {
      showToast("Your review could not be deleted.");
    }
  }

  // ---------- Start ----------
  // Runs when the page opens and every time the login state changes
  onAuthStateChanged(auth, (user) => {
    firebaseUser = user;
    loadReviews();
  });
});
