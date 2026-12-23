// =========================================================
// Community page (community.html)
// Shows the trip stories that users shared from their profile.
// The stories are read from Firestore, collection "stories"
// (written by profile.js). Everybody can read them.
//  - filter by trip type, search by city or country, sort
//  - top of the page: numbers, flags and the best stories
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
      renderFeatured();
      renderTopGear();
      renderStories();
    } catch (error) {
      grid.innerHTML = `<div class="empty-card wide">${icon("triangle-alert")}<h3>Stories could not be loaded</h3>
        <p class="muted">Please check your internet connection and try again.</p></div>`;
    }
  }

  // First sentence of a story, for short quotes
  function firstSentence(text) {
    const end = text.search(/[.!?](\s|$)/);
    return end > 0 ? text.slice(0, end + 1) : text;
  }

  // Find a sentence about the product in the stories of people who found it useful.
  // Longer words of the product name are tried first ("packable" before "rain").
  function quoteFor(product, fans) {
    const words = product.name.toLowerCase().split(" ").filter((word) => word.length > 3);
    words.sort((a, b) => b.length - a.length);

    for (const word of words) {
      for (const story of fans) {
        const sentences = story.text.match(/[^.!?]+[.!?]?/g) || [story.text];
        const found = sentences.find((sentence) => sentence.toLowerCase().includes(word));
        if (found) return { story: story, text: found.trim() };
      }
    }
    return { story: fans[0], text: firstSentence(fans[0].text) }; // no sentence names it
  }

  // ---------- Numbers and flags under the title ----------
  function renderStats() {
    const countries = [...new Set(stories.map((story) => story.countryCode))];
    const travellers = new Set(stories.map((story) => story.uid)).size;
    const items = stories.reduce((sum, story) => sum + story.items.length, 0);

    document.getElementById("community-stats").innerHTML = [
      [stories.length, stories.length === 1 ? "story" : "stories"],
      [travellers, travellers === 1 ? "traveller" : "travellers"],
      [items, "items reviewed"],
    ]
      .map(([value, label]) => `<span class="stat-pill"><strong>${value}</strong> ${label}</span>`)
      .join("");

    // Round flags that overlap a little, like avatars in a group
    if (countries.length > 0) {
      document.getElementById("community-flags").innerHTML = `
        <div class="flag-circles">
          ${countries.map((code) => `<img src="${flagURL(code)}" alt="">`).join("")}
        </div>
        <span>Trips to ${countries.length} ${countries.length === 1 ? "country" : "countries"}</span>`;
    }
  }

  // ---------- Featured stories (best rating, then newest) ----------
  function renderFeatured() {
    const best = [...stories]
      .sort((a, b) => b.stars - a.stars || b.createdAt.seconds - a.createdAt.seconds)
      .slice(0, 3);
    if (best.length === 0) return;

    const [main, ...others] = best;

    // Two photo cards behind the main card, turned a little
    const backCards = others
      .map((story, index) => `
        <div class="featured-back back-${index + 1}" style="background-image:url('${tripPhoto(story.types, story.city)}')">
          <span><img src="${flagURL(story.countryCode)}" alt=""> ${escapeHTML(story.city)}</span>
        </div>`)
      .join("");

    document.getElementById("featured-stories").innerHTML = `
      ${backCards}
      <article class="featured-main">
        <div class="featured-photo" style="background-image:url('${tripPhoto(main.types, main.city)}')">
          <div class="story-place">
            <img src="${flagURL(main.countryCode)}" alt="">
            <div><h3>${escapeHTML(main.city)}</h3><span>${escapeHTML(main.country)} · ${main.days} days</span></div>
          </div>
        </div>
        <div class="featured-body">
          <span class="stars">${renderStars(main.stars)}</span>
          <blockquote>“${escapeHTML(firstSentence(main.text))}”</blockquote>
          <div class="story-author">
            <span class="story-avatar" style="background:${escapeHTML(main.color)}">${escapeHTML(main.name.charAt(0).toUpperCase())}</span>
            <div><strong>${escapeHTML(main.name)}</strong><small>Featured story</small></div>
          </div>
        </div>
      </article>`;
  }

  // ---------- Most useful gear (top 4) ----------
  // Bar under each product: how many of the travellers who packed it found it useful
  function usefulBarHTML(useful, total) {
    return `
      <div class="use-bar"><span style="width:${Math.round((useful / total) * 100)}%"></span></div>
      <small class="use-text">${icon("thumbs-up")} ${useful} of ${total} traveller${total > 1 ? "s" : ""} found it useful</small>`;
  }

  function renderTopGear() {
    const votes = {}; // { productId: { useful, total } }
    stories.forEach((story) => {
      story.items.forEach((item) => {
        if (!votes[item.id]) votes[item.id] = { useful: 0, total: 0 };
        votes[item.id].total++;
        if (item.useful) votes[item.id].useful++;
      });
    });
    const top = Object.keys(votes)
      .filter((id) => getProductById(id) && votes[id].useful > 0)
      .sort((a, b) => votes[b].useful - votes[a].useful || votes[b].useful / votes[b].total - votes[a].useful / votes[a].total)
      .slice(0, 4);
    if (top.length === 0) return;

    document.getElementById("top-gear-section").classList.remove("hidden");
    document.getElementById("top-gear").innerHTML = top
      .map((id, index) => {
        const product = getProductById(id);
        const { useful, total } = votes[id];

        // Small cards: photo, name, bar
        if (index > 0) {
          return `
            <a class="gear-card small rise" href="product-detail.html?id=${id}">
              ${productImageHTML(product)}
              <div>
                <span class="gear-rank">#${index + 1}</span>
                <strong>${product.name}</strong>
                ${usefulBarHTML(useful, total)}
              </div>
            </a>`;
        }

        // Big card for number 1, with a quote from a story that marked it useful
        const fans = stories.filter((story) => story.items.some((item) => item.id === id && item.useful));
        const quote = quoteFor(product, fans);
        return `
          <div class="gear-card big rise">
            <a class="gear-big-photo" href="product-detail.html?id=${id}">
              ${productImageHTML(product)}
              <span class="gear-rank">#1 most useful</span>
            </a>
            <div class="gear-big-info">
              <a href="product-detail.html?id=${id}"><strong>${product.name}</strong></a>
              <span class="gear-price">${formatPrice(product.price)}</span>
            </div>
            ${usefulBarHTML(useful, total)}
            <blockquote class="gear-quote">“${escapeHTML(quote.text)}”
              <cite>${escapeHTML(quote.story.name)}, ${escapeHTML(quote.story.city)}</cite></blockquote>
            <button class="btn btn-primary" id="top-gear-add">Add to Cart</button>
          </div>`;
      })
      .join("");

    document.getElementById("top-gear-add").addEventListener("click", () => addToCart(top[0]));
    revealOnScroll();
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
      <article class="story-card rise">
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
    revealOnScroll();
  }

  // ---------- Cards slide up when they come on screen ----------
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        observer.unobserve(entry.target); // only once
      }
    });
  });

  function revealOnScroll() {
    document.querySelectorAll(".rise:not(.in)").forEach((card) => observer.observe(card));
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

  revealOnScroll(); // the "Back from a trip?" band
  loadStories();
});
