// =========================================================
// Community page (community.html)
// Shows the trip stories that users shared from their profile.
// The stories are read from Firestore, collection "stories"
// (written by profile.js). Everybody can read them.
//  - filter by trip type, search by city or country, sort
//  - top of the page: numbers, flags and the best stories
//  - "Community kit": per trip type, the products marked useful most often
//  - featured stories can be turned like cards (arrows, dots, swipe)
//  - a click on a story opens the whole story with its photos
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

    // [number, label, icon, colour class]
    const cells = [
      [stories.length, stories.length === 1 ? "Story" : "Stories", "book-open", "blue"],
      [travellers, travellers === 1 ? "Traveller" : "Travellers", "users", "purple"],
      [items, "Items reviewed", "package", "green"],
    ];

    const panel = document.getElementById("community-stats");
    panel.innerHTML = `
      <div class="stat-cells">
        ${cells
          .map(([value, label, iconName, colour]) => `
            <div class="stat-cell">
              <span class="stat-icon ${colour}">${icon(iconName)}</span>
              <strong data-count="${value}">0</strong>
              <small>${label}</small>
            </div>`)
          .join("")}
      </div>
      <div class="stat-flags">
        <div class="flag-circles">
          ${countries.map((code) => `<img src="${flagURL(code)}" alt="" title="${code}">`).join("")}
        </div>
        <span>Trips to <strong>${countries.length}</strong> ${countries.length === 1 ? "country" : "countries"}</span>
      </div>`;
    panel.classList.remove("hidden");

    // Numbers count up from 0 in about 0.8 seconds
    panel.querySelectorAll("[data-count]").forEach((number) => {
      const target = Number(number.dataset.count);
      const start = performance.now();
      function step(now) {
        const progress = Math.min(1, (now - start) / 800);
        number.textContent = Math.round(target * progress);
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // ---------- Photo of a story: the traveller's own photo, or one of ours ----------
  function coverOf(story) {
    const photos = storyPhotos(story);
    return photos.length > 0 ? photos[0] : tripPhoto(story.types, story.city);
  }

  function storyKey(story) {
    return story.uid + "_" + story.tripId;
  }

  // ---------- Featured stories (best rating, then newest) ----------
  // Up to 5 cards: one in front, one turned on each side, the rest hidden.
  // A click on a side card brings it to the front; a click on the front card opens it.
  let featured = [];
  let current = 0;
  let autoTimer = null;
  const stack = document.getElementById("featured-stories");

  function renderFeatured() {
    featured = [...stories]
      .sort((a, b) => b.stars - a.stars || b.createdAt.seconds - a.createdAt.seconds)
      .slice(0, 5);
    if (featured.length === 0) return;

    stack.innerHTML = featured
      .map((story) => `
        <article class="featured-card" data-story="${storyKey(story)}" tabindex="0">
          <div class="featured-photo" style="background-image:url('${coverOf(story)}')">
            <div class="story-place">
              <img src="${flagURL(story.countryCode)}" alt="">
              <div><h3>${escapeHTML(story.city)}</h3><span>${escapeHTML(story.country)} · ${story.days} days</span></div>
            </div>
            ${storyPhotos(story).length > 0 ? `<span class="photo-count">${icon("camera")} ${storyPhotos(story).length}</span>` : ""}
          </div>
          <div class="featured-body">
            <span class="stars">${renderStars(story.stars)}</span>
            <blockquote>“${escapeHTML(firstSentence(story.text))}”</blockquote>
            <div class="story-author">
              <span class="story-avatar" style="background:${escapeHTML(story.color)}">${escapeHTML(story.name.charAt(0).toUpperCase())}</span>
              <div><strong>${escapeHTML(story.name)}</strong><small>Read the story</small></div>
              <span class="featured-open">${icon("arrow-right")}</span>
            </div>
          </div>
        </article>`)
      .join("");

    // Arrows and dots under the cards (only when there is more than one)
    const controls = document.getElementById("featured-controls");
    if (featured.length > 1) {
      controls.innerHTML = `
        <button class="round-btn" data-move="-1" aria-label="Previous story">${icon("chevron-left")}</button>
        <div class="featured-dots">
          ${featured.map((story, index) => `<button data-go="${index}" aria-label="Story ${index + 1}"></button>`).join("")}
        </div>
        <button class="round-btn" data-move="1" aria-label="Next story">${icon("chevron-right")}</button>`;
      controls.classList.remove("hidden");
    }
    placeCards();
    startAutoPlay();
  }

  // Give every card its place: front, left, right or hidden
  function placeCards() {
    const count = featured.length;
    stack.querySelectorAll(".featured-card").forEach((card, index) => {
      const offset = (index - current + count) % count;
      card.classList.remove("front", "left", "right", "away");
      if (offset === 0) card.classList.add("front");
      else if (offset === 1) card.classList.add("right");
      else if (offset === count - 1) card.classList.add("left");
      else card.classList.add("away");
      card.setAttribute("aria-hidden", offset === 0 ? "false" : "true");
    });
    document.querySelectorAll(".featured-dots button").forEach((dot, index) => {
      dot.classList.toggle("active", index === current);
    });
  }

  function showFeatured(index) {
    current = (index + featured.length) % featured.length;
    placeCards();
  }

  // Turn to the next card every 6 seconds; stop while the mouse is on the cards
  function startAutoPlay() {
    clearInterval(autoTimer);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (featured.length > 1 && !reduceMotion) {
      autoTimer = setInterval(() => showFeatured(current + 1), 6000);
    }
  }

  stack.addEventListener("click", (event) => {
    const card = event.target.closest(".featured-card");
    if (!card) return;
    if (card.classList.contains("front")) {
      openStoryDetail(card.dataset.story);
    } else {
      showFeatured([...stack.children].indexOf(card));
    }
  });
  stack.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.classList.contains("front")) openStoryDetail(event.target.dataset.story);
    if (event.key === "ArrowLeft") showFeatured(current - 1);
    if (event.key === "ArrowRight") showFeatured(current + 1);
  });
  stack.addEventListener("mouseenter", () => clearInterval(autoTimer));
  stack.addEventListener("mouseleave", startAutoPlay);

  document.getElementById("featured-controls").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.move) showFeatured(current + Number(button.dataset.move));
    if (button.dataset.go) showFeatured(Number(button.dataset.go));
    startAutoPlay(); // wait 6 seconds again after a click
  });

  // Swipe with a finger on phones (or drag with the mouse)
  let swipeStartX = null;
  stack.addEventListener("pointerdown", (event) => (swipeStartX = event.clientX));
  stack.addEventListener("pointerup", (event) => {
    if (swipeStartX === null) return;
    const distance = event.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(distance) > 50) {
      showFeatured(current + (distance < 0 ? 1 : -1));
      stack.dataset.swiped = "yes"; // so this is not also a click
      setTimeout(() => delete stack.dataset.swiped, 0);
    }
  });
  stack.addEventListener("click", (event) => {
    if (stack.dataset.swiped) event.stopImmediatePropagation();
  }, true);

  // ---------- Community kit ----------
  // For one trip type: the products that travellers on such trips marked
  // useful most often (up to 5). The whole kit can be added to the cart at once.
  let kitType = null;

  function kitFor(type) {
    const typeStories = stories.filter((story) => story.types.includes(type));
    const votes = {}; // { productId: { useful, total, fans: [stories] } }
    typeStories.forEach((story) => {
      story.items.forEach((item) => {
        if (!getProductById(item.id)) return;
        if (!votes[item.id]) votes[item.id] = { useful: 0, total: 0, fans: [] };
        votes[item.id].total++;
        if (item.useful) {
          votes[item.id].useful++;
          votes[item.id].fans.push(story);
        }
      });
    });
    const ids = Object.keys(votes)
      .filter((id) => votes[id].useful > 0)
      .sort((a, b) => votes[b].useful - votes[a].useful || votes[b].useful / votes[b].total - votes[a].useful / votes[a].total)
      .slice(0, 5);
    return { stories: typeStories, ids: ids, votes: votes };
  }

  // "Elif found it useful", "Elif and Can ...", "Elif, Can +2 ..."
  function fansText(fans) {
    const names = [...new Set(fans.map((story) => story.name))];
    if (names.length === 1) return `${escapeHTML(names[0])} found it useful`;
    if (names.length === 2) return `${escapeHTML(names[0])} and ${escapeHTML(names[1])} found it useful`;
    return `${escapeHTML(names[0])}, ${escapeHTML(names[1])} +${names.length - 2} found it useful`;
  }

  function fanAvatars(fans) {
    const unique = fans.filter((story, index) => fans.findIndex((other) => other.uid === story.uid) === index);
    return unique
      .slice(0, 3)
      .map((story) => `<span class="story-avatar" style="background:${escapeHTML(story.color)}">${escapeHTML(story.name.charAt(0).toUpperCase())}</span>`)
      .join("");
  }

  function renderTopGear() {
    // Tabs only for trip types that have a kit; the first tab is the type with most stories
    const types = Object.keys(TRIP_TYPE_INFO)
      .filter((type) => kitFor(type).ids.length > 0)
      .sort((a, b) => kitFor(b).stories.length - kitFor(a).stories.length);
    if (types.length === 0) return;
    if (!types.includes(kitType)) kitType = types[0];

    document.getElementById("top-gear-section").classList.remove("hidden");
    document.getElementById("kit-tabs").innerHTML = types
      .map((type) => `<button data-type="${type}" class="${type === kitType ? "active" : ""}">
        ${icon(TRIP_TYPE_INFO[type].icon)} ${TRIP_TYPE_INFO[type].label}</button>`)
      .join("");
    renderKit();
  }

  function renderKit() {
    const kit = kitFor(kitType);
    const info = TRIP_TYPE_INFO[kitType];
    const total = kit.ids.reduce((sum, id) => sum + getProductById(id).price, 0);

    // Quote about the first product, from a story that found it useful
    const first = getProductById(kit.ids[0]);
    const quote = quoteFor(first, kit.votes[kit.ids[0]].fans);

    const rows = kit.ids
      .map((id, index) => {
        const product = getProductById(id);
        const fans = kit.votes[id].fans;
        return `
          <li class="kit-row">
            <span class="kit-rank">${index + 1}</span>
            <a class="kit-photo" href="product-detail.html?id=${id}">${productImageHTML(product)}</a>
            <div class="kit-info">
              <a href="product-detail.html?id=${id}"><strong>${product.name}</strong></a>
              <span class="kit-fans">
                <span class="avatar-stack">${fanAvatars(fans)}</span>
                <small>${fansText(fans)}</small>
              </span>
            </div>
            <span class="kit-price">${formatPrice(product.price)}</span>
            <button class="kit-add" type="button" data-add="${id}" aria-label="Add ${product.name} to cart">${icon("plus")}</button>
          </li>`;
      })
      .join("");

    document.getElementById("top-gear").innerHTML = `
      <div class="kit-cover" style="background-image:url('images/trip/${kitType}-1.jpg')">
        <div class="kit-cover-top">
          <span class="kit-type">${icon(info.icon)} ${info.label}</span>
          <h3>The ${info.label.toLowerCase()} kit</h3>
          <p>Picked from ${kit.stories.length} ${kit.stories.length === 1 ? "story" : "stories"} of travellers like you.</p>
        </div>
        <blockquote>“${escapeHTML(quote.text)}”
          <cite>${escapeHTML(quote.story.name)}, ${escapeHTML(quote.story.city)} · about ${first.name}</cite></blockquote>
        <div class="kit-total">
          <span><small>${kit.ids.length} items</small><strong>${formatPrice(total)}</strong></span>
          <button class="btn kit-add-all" type="button" id="kit-add-all">${icon("shopping-bag")} Add the whole kit</button>
        </div>
      </div>
      <ol class="kit-list">${rows}</ol>`;

    document.getElementById("kit-add-all").addEventListener("click", () => {
      kit.ids.forEach((id) => addToCart(id));
      showToast(`${kit.ids.length} items of the ${info.label.toLowerCase()} kit added to cart`);
    });
  }

  // Tabs and the (+) buttons
  document.getElementById("kit-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    kitType = button.dataset.type;
    document.querySelectorAll("#kit-tabs button").forEach((b) => b.classList.toggle("active", b === button));
    renderKit();
  });
  document.getElementById("top-gear").addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    addToCart(button.dataset.add);
    button.classList.add("added"); // the + turns into a tick for a moment
    button.innerHTML = icon("check");
    setTimeout(() => {
      button.classList.remove("added");
      button.innerHTML = icon("plus");
    }, 1400);
  });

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
      <article class="story-card rise" data-story="${storyKey(story)}">
        <div class="story-photo" style="background-image:url('${coverOf(story)}')">
          <div class="story-place">
            <img src="${flagURL(story.countryCode)}" alt="">
            <div><h3>${escapeHTML(story.city)}</h3><span>${escapeHTML(story.country)} · ${story.days} days</span></div>
          </div>
          ${story.uid === myUid ? `<span class="trip-tile-status">Your story</span>` : ""}
          ${storyPhotos(story).length > 0 ? `<span class="photo-count">${icon("camera")} ${storyPhotos(story).length}</span>` : ""}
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
          <div class="story-actions">
            <button class="story-read" type="button">Read story</button>
            <a class="story-link" href="trip.html?city=${encodeURIComponent(story.city)}&type=${story.types.join(",")}">
              Plan a trip like this ${icon("arrow-right")}</a>
          </div>
        </div>
      </article>`;
  }

  // ---------- Whole story in a window ----------
  function openStoryDetail(key) {
    const story = stories.find((item) => storyKey(item) === key);
    if (!story) return;

    const photos = storyPhotos(story);
    const gallery = photos.length > 0 ? photos : [tripPhoto(story.types, story.city)];
    const date = new Date(story.startDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const tags = story.types
      .map((type) => `<span class="badge">${icon(TRIP_TYPE_INFO[type].icon)} ${TRIP_TYPE_INFO[type].label}</span>`)
      .join("");

    // One row per product: photo, name, price and "Useful" / "Didn't use"
    const packed = story.items.filter((item) => getProductById(item.id));
    const gearRows = packed
      .map((item) => {
        const product = getProductById(item.id);
        return `
          <a class="detail-gear" href="product-detail.html?id=${item.id}">
            ${productImageHTML(product)}
            <span><strong>${product.name}</strong><small>${formatPrice(product.price)}</small></span>
            <span class="detail-verdict ${item.useful ? "useful" : ""}">
              ${item.useful ? icon("thumbs-up") + " Useful" : "Didn't use"}</span>
          </a>`;
      })
      .join("");
    const usefulIds = packed.filter((item) => item.useful).map((item) => item.id);
    const regret = getProductById(story.regret);

    const { overlay, close } = openSheet(`
      <div class="detail-gallery">
        <div class="detail-photo" style="background-image:url('${gallery[0]}')"></div>
        ${gallery.length > 1 ? `
          <div class="detail-thumbs">
            ${gallery.map((src, index) => `
              <button type="button" class="${index === 0 ? "active" : ""}" data-photo="${index}"
                style="background-image:url('${src}')" aria-label="Photo ${index + 1}"></button>`).join("")}
          </div>` : ""}
      </div>
      <div class="sheet-body detail-body">
        <div class="detail-head">
          <img src="${flagURL(story.countryCode)}" alt="">
          <div>
            <h2>${escapeHTML(story.city)}</h2>
            <span class="muted">${escapeHTML(story.country)} · ${story.days} days · ${date}</span>
          </div>
          <span class="stars">${renderStars(story.stars)}</span>
        </div>

        <div class="story-author">
          <span class="story-avatar" style="background:${escapeHTML(story.color)}">${escapeHTML(story.name.charAt(0).toUpperCase())}</span>
          <div><strong>${escapeHTML(story.name)}</strong><small>${story.uid === myUid ? "Your story" : "Traveller"}</small></div>
        </div>

        <p class="detail-text">${escapeHTML(story.text)}</p>
        <div class="trip-tags">${tags}</div>

        ${gearRows ? `<h3 class="detail-title">What ${escapeHTML(story.name)} packed</h3><div class="detail-gear-list">${gearRows}</div>` : ""}

        ${regret ? `
          <a class="story-regret detail-regret" href="product-detail.html?id=${regret.id}">
            ${icon("message-circle")} <span>Wish I had packed <strong>${regret.name}</strong></span></a>` : ""}

        <div class="detail-actions">
          ${usefulIds.length > 0 ? `<button class="btn btn-outline" type="button" id="detail-add">
            ${icon("shopping-bag")} Add the useful items (${usefulIds.length})</button>` : ""}
          <a class="btn btn-primary" href="trip.html?city=${encodeURIComponent(story.city)}&type=${story.types.join(",")}">
            Plan a trip like this</a>
        </div>
      </div>`, "story-sheet");

    // Thumbnails change the big photo
    overlay.querySelectorAll("[data-photo]").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        overlay.querySelector(".detail-photo").style.backgroundImage = `url('${gallery[Number(thumb.dataset.photo)]}')`;
        overlay.querySelectorAll("[data-photo]").forEach((other) => other.classList.toggle("active", other === thumb));
      });
    });

    const addButton = overlay.querySelector("#detail-add");
    if (addButton) {
      addButton.addEventListener("click", () => {
        usefulIds.forEach((id) => addToCart(id));
        close();
      });
    }
  }

  // A click on a story card opens it (links inside the card still work)
  grid.addEventListener("click", (event) => {
    if (event.target.closest("a")) return;
    const card = event.target.closest(".story-card");
    if (card) openStoryDetail(card.dataset.story);
  });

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
