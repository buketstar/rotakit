// =========================================================
// Community page (community.html)
// Shows the trip stories that users shared from their profile.
// The stories are read from Firestore, collection "stories"
// (written by profile.js). Everybody can read them.
//  - filter by trip type, search by city or country, sort
//  - "Most useful gear": products marked useful most often
// =========================================================

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("story-grid");
  const searchInput = document.getElementById("story-search");
  const sortSelect = document.getElementById("story-sort");

  let stories = [];
  let typeFilter = "all";
  let myUid = null; // to mark the user's own stories

  // ---------- Read the stories ----------
  async function loadStories() {
    try {
      const result = await getDocs(collection(db, "stories"));
      stories = result.docs.map((storyDoc) => storyDoc.data()).filter((story) => story.createdAt);
      renderStats();
      renderTopGear();
      renderStories();
    } catch (error) {
      grid.innerHTML = `<div class="empty-card wide">${icon("triangle-alert")}<h3>Stories could not be loaded</h3>
        <p class="muted">Please check your internet connection and try again.</p></div>`;
    }
  }

  // ---------- Numbers under the title ----------
  function renderStats() {
    const countries = new Set(stories.map((story) => story.countryCode)).size;
    const travellers = new Set(stories.map((story) => story.uid)).size;
    const items = stories.reduce((sum, story) => sum + story.items.length, 0);
    document.getElementById("community-stats").innerHTML = [
      [stories.length, stories.length === 1 ? "story" : "stories"],
      [travellers, travellers === 1 ? "traveller" : "travellers"],
      [countries, countries === 1 ? "country" : "countries"],
      [items, "items reviewed"],
    ]
      .map(([value, label]) => `<div><strong>${value}</strong><span>${label}</span></div>`)
      .join("");
  }

  // ---------- Most useful gear (top 4) ----------
  function renderTopGear() {
    const count = {}; // { productId: number of "useful" marks }
    stories.forEach((story) => {
      story.items.forEach((item) => {
        if (item.useful) count[item.id] = (count[item.id] || 0) + 1;
      });
    });
    const top = Object.keys(count)
      .filter((id) => getProductById(id))
      .sort((a, b) => count[b] - count[a])
      .slice(0, 4);
    if (top.length === 0) return;

    document.getElementById("top-gear-section").classList.remove("hidden");
    document.getElementById("top-gear").innerHTML = top
      .map((id, index) => {
        const product = getProductById(id);
        return `
          <a class="top-gear-item" href="product-detail.html?id=${id}">
            <span class="top-gear-rank">${index + 1}</span>
            ${productImageHTML(product)}
            <div>
              <strong>${product.name}</strong>
              <small>${icon("thumbs-up")} Useful for ${count[id]} traveller${count[id] > 1 ? "s" : ""}</small>
            </div>
          </a>`;
      })
      .join("");
  }

  // ---------- Story cards ----------
  function storyCardHTML(story) {
    const date = new Date(story.startDate).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const tags = story.types
      .map((type) => `<span class="badge">${icon(TRIP_TYPE_INFO[type].icon)} ${TRIP_TYPE_INFO[type].label}</span>`)
      .join("");

    // Small photos of the gear; a green tick = useful
    const gear = story.items
      .filter((item) => getProductById(item.id))
      .map((item) => {
        const product = getProductById(item.id);
        return `
          <a class="gear-thumb ${item.useful ? "useful" : ""}" href="product-detail.html?id=${item.id}"
             title="${product.name}${item.useful ? " · useful" : ""}">
            ${productImageHTML(product)}
            ${item.useful ? `<span>${icon("check")}</span>` : ""}
          </a>`;
      })
      .join("");

    const regret = getProductById(story.regret);

    return `
      <article class="story-card">
        <div class="story-photo" style="background-image:url('${tripPhoto(story.types, story.city)}')">
          <div class="story-place">
            <img src="${flagURL(story.countryCode)}" alt="">
            <div><h3>${escapeHTML(story.city)}</h3><span>${escapeHTML(story.country)} · ${story.days} days</span></div>
          </div>
          ${story.uid === myUid ? `<span class="trip-tile-status">Your story</span>` : ""}
        </div>
        <div class="story-body">
          <div class="story-author">
            <span class="story-avatar" style="background:${escapeHTML(story.color)}">${escapeHTML(story.name.charAt(0).toUpperCase())}</span>
            <div><strong>${escapeHTML(story.name)}</strong><small>${date}</small></div>
            <span class="stars">${renderStars(story.stars)}</span>
          </div>
          <p class="story-text">${escapeHTML(story.text)}</p>
          <div class="trip-tags">${tags}</div>
          ${gear ? `<div class="story-gear"><small>Packed</small><div>${gear}</div></div>` : ""}
          ${regret ? `<p class="story-regret">${icon("message-circle")} Wish I had packed
            <a href="product-detail.html?id=${regret.id}">${regret.name}</a></p>` : ""}
          <a class="story-link" href="trip.html?city=${encodeURIComponent(story.city)}&type=${story.types.join(",")}">
            Plan a trip like this ${icon("arrow-right")}</a>
        </div>
      </article>`;
  }

  function renderStories() {
    const text = searchInput.value.trim().toLowerCase();

    let list = stories.filter((story) => {
      const matchType = typeFilter === "all" || story.types.includes(typeFilter);
      const matchText = (story.city + " " + story.country).toLowerCase().includes(text);
      return matchType && matchText;
    });

    // Copy is sorted; newest first or best rating first
    list = [...list].sort((a, b) =>
      sortSelect.value === "stars" ? b.stars - a.stars : b.createdAt.seconds - a.createdAt.seconds
    );

    if (stories.length === 0) {
      grid.innerHTML = `<div class="empty-card wide">${icon("users")}<h3>No stories yet</h3>
        <p class="muted">Complete a trip in your profile and share its story. It will be the first one here.</p>
        <a class="btn btn-primary" href="profile.html">Go to my profile</a></div>`;
      return;
    }
    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-card wide">${icon("compass")}<h3>No stories found</h3>
        <p class="muted">Try another trip type or city.</p></div>`;
      return;
    }
    grid.innerHTML = list.map(storyCardHTML).join("");
  }

  // ---------- Filters ----------
  document.querySelectorAll("#type-filter button").forEach((button) => {
    button.addEventListener("click", () => {
      typeFilter = button.dataset.type;
      document.querySelectorAll("#type-filter button").forEach((b) => b.classList.toggle("active", b === button));
      renderStories();
    });
  });
  searchInput.addEventListener("input", renderStories);
  sortSelect.addEventListener("change", renderStories);

  // Mark "Your story" when the user is logged in to Firebase
  onAuthStateChanged(auth, (user) => {
    myUid = user ? user.uid : null;
    if (stories.length > 0) renderStories();
  });

  loadStories();
});
