// =========================================================
// Profile page (profile.html)
//  - cover photo, avatar colour, bio, traveller type (edit window)
//  - numbers: trips, countries, km, items ordered
//  - flags of visited countries and badges
//  - "My trips": mark a trip as completed and write its story
//  - wishlist
//
// Trips, orders and settings are in localStorage (trips-data.js).
// A story can be shared: then it is also saved in Firestore,
// collection "stories", so everybody sees it on community.html.
//   id = userId + "_" + tripId
// =========================================================

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

document.addEventListener("DOMContentLoaded", () => {
  const user = getCurrentUser();

  // Only logged-in users have a profile
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  let firebaseUser = null; // needed to share stories
  let tripFilter = "upcoming"; // "upcoming" or "completed"

  // ---------- Header: cover, avatar, name ----------
  function renderHeader() {
    const profile = getProfile();
    document.getElementById("profile-cover").style.backgroundImage = `url("images/trip/${profile.cover}-1.jpg")`;
    document.getElementById("profile-avatar").innerHTML = avatarHTML(user.name, profile.color, user.photo);
    document.getElementById("profile-name").textContent = user.name;
    document.getElementById("profile-type").textContent = profile.travelerType;
    document.getElementById("profile-bio").textContent = profile.bio || "Add a short bio with “Edit profile”.";
    document.getElementById("profile-bio").classList.toggle("muted", !profile.bio);
    document.getElementById("profile-meta").textContent =
      `${user.email} · ${user.provider === "google" ? "Signed in with Google" : "RotaKit account"}`;
  }

  // ---------- Numbers, flags and badges ----------
  function renderStats() {
    const stats = travelStats(getMyTrips(), getMyOrders());

    const tiles = [
      { icon: "plane", value: stats.trips, label: stats.trips === 1 ? "Trip" : "Trips" },
      { icon: "globe", value: stats.countries.length, label: stats.countries.length === 1 ? "Country" : "Countries" },
      { icon: "route", value: stats.km.toLocaleString("en-US"), label: "Km travelled" },
      { icon: "package", value: stats.items, label: "Items ordered" },
    ];
    document.getElementById("stat-grid").innerHTML = tiles
      .map((tile) => `
        <div class="stat-tile">
          <span class="stat-icon">${icon(tile.icon)}</span>
          <strong>${tile.value}</strong>
          <span>${tile.label}</span>
        </div>`)
      .join("");

    // Flags of the countries of completed trips
    const flagRow = document.getElementById("flag-row");
    const done = getMyTrips().filter((trip) => trip.completed);
    flagRow.innerHTML = stats.countries.length === 0
      ? `<p class="empty-note">${icon("map-pin")} No countries yet. Complete a trip to collect its flag.</p>`
      : stats.countries
          .map((code) => {
            const trip = done.find((t) => t.countryCode === code);
            return `<figure class="flag-item"><img src="${flagURL(code, 160)}" alt=""><figcaption>${trip.country}</figcaption></figure>`;
          })
          .join("");

    // Badges: coloured when earned, grey when not
    const earnedCount = BADGES.filter((badge) => badge.earned(stats)).length;
    document.getElementById("badge-count").textContent = `${earnedCount} of ${BADGES.length} earned`;
    document.getElementById("badge-grid").innerHTML = BADGES
      .map((badge) => `
        <div class="badge-item ${badge.earned(stats) ? "earned" : ""}" title="${badge.text}">
          <span class="badge-icon">${icon(badge.icon)}</span>
          <strong>${badge.title}</strong>
          <small>${badge.text}</small>
        </div>`)
      .join("");
  }

  // ---------- My trips ----------
  function tripTileHTML(trip) {
    const tags = trip.types
      .map((type) => `<span class="badge">${icon(TRIP_TYPE_INFO[type].icon)} ${TRIP_TYPE_INFO[type].label}</span>`)
      .join("");
    const itemCount = trip.items.reduce((sum, item) => sum + item.qty, 0);
    // The traveller's own photo if the story has one
    const myPhotos = trip.story ? storyPhotos(trip.story) : [];
    const cover = myPhotos.length > 0 ? myPhotos[0] : tripPhoto(trip.types, trip.city);
    const story = trip.story;

    // Buttons depend on the state of the trip
    let actions = "";
    if (!trip.completed) {
      actions = `
        <a class="btn btn-outline btn-small" href="trip.html?city=${encodeURIComponent(trip.city)}&type=${trip.types.join(",")}">Open plan</a>
        <button class="btn btn-primary btn-small" data-action="complete" data-id="${trip.id}">Mark as completed</button>`;
    } else if (!story) {
      actions = `<button class="btn btn-primary btn-small" data-action="story" data-id="${trip.id}">${icon("pen-line")} Write your story</button>`;
    } else {
      actions = `<button class="btn btn-outline btn-small" data-action="story" data-id="${trip.id}">${icon("pencil")} Edit story</button>`;
    }

    return `
      <article class="trip-tile">
        <div class="trip-tile-photo" style="background-image:url('${cover}')">
          <img class="trip-tile-flag" src="${flagURL(trip.countryCode)}" alt="Flag of ${trip.country}">
          ${story && story.shared ? `<span class="trip-tile-status">${icon("users")} Shared</span>` : ""}
          <button class="trip-tile-delete" data-action="delete" data-id="${trip.id}" title="Delete trip" aria-label="Delete trip">${icon("trash-2")}</button>
        </div>
        <div class="trip-tile-body">
          <h3>${trip.city}<span>, ${trip.country}</span></h3>
          <p class="muted">${tripDates(trip.startDate, trip.days)} · ${trip.days} days</p>
          <div class="trip-tags">${tags}</div>
          <p class="trip-tile-items">${icon("package")} ${itemCount === 0 ? "No items ordered for this trip" : `${itemCount} item${itemCount > 1 ? "s" : ""} from RotaKit`}</p>
          ${story ? `
            <div class="trip-tile-story">
              <span class="stars">${renderStars(story.stars)}</span>
              <p>${escapeHTML(story.text)}</p>
            </div>` : ""}
          <div class="trip-tile-actions">${actions}</div>
        </div>
      </article>`;
  }

  function renderTrips() {
    const box = document.getElementById("trip-tiles");
    const trips = getMyTrips().filter((trip) => (tripFilter === "completed" ? trip.completed : !trip.completed));

    if (trips.length === 0) {
      box.innerHTML = tripFilter === "upcoming"
        ? `<div class="empty-card">${icon("compass")}<h3>No upcoming trips</h3>
             <p class="muted">Plan a trip and it appears here automatically.</p>
             <a class="btn btn-primary" href="trip.html">Plan a trip</a></div>`
        : `<div class="empty-card">${icon("flag")}<h3>No completed trips yet</h3>
             <p class="muted">Back from a trip? Mark it as completed under “Upcoming”.</p></div>`;
      return;
    }
    box.innerHTML = trips.map(tripTileHTML).join("");
  }

  // One click handler for all trip buttons (the tiles are redrawn often)
  document.getElementById("trip-tiles").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const trip = getTrip(button.dataset.id);

    if (button.dataset.action === "complete") {
      trip.completed = true;
      saveTrip(trip);
      showToast(`Welcome back from ${trip.city}!`);
      tripFilter = "completed";
      renderAll();
      openStory(trip); // ask for the story right away
    }
    if (button.dataset.action === "story") openStory(trip);
    if (button.dataset.action === "delete" && confirm(`Delete the trip to ${trip.city}?`)) {
      if (trip.story && trip.story.shared) await unshareStory(trip);
      deleteTrip(trip.id);
      renderAll();
    }
  });

  // Upcoming / Completed buttons
  document.querySelectorAll("#trip-filter button").forEach((button) => {
    button.addEventListener("click", () => {
      tripFilter = button.dataset.filter;
      renderTrips();
      updateFilterButtons();
    });
  });

  function updateFilterButtons() {
    document.querySelectorAll("#trip-filter button").forEach((button) => {
      button.classList.toggle("active", button.dataset.filter === tripFilter);
    });
  }

  // ---------- Pop-up window (used by the story and the profile forms) ----------
  // ---------- Story window ----------
  function openStory(trip) {
    const old = trip.story || { stars: 0, text: "", useful: [], unused: [], regret: "", shared: true };
    let stars = old.stars;
    let photos = storyPhotos(old); // up to 3, as "data:image/..." text

    // For every ordered item: useful / did not use
    const itemRows = trip.items
      .map((item) => {
        const product = getProductById(item.id);
        const choice = old.useful.includes(item.id) ? "useful" : old.unused.includes(item.id) ? "unused" : "";
        return `
          <div class="gear-row" data-id="${item.id}">
            ${productImageHTML(product)}
            <span class="gear-name">${product.name}</span>
            <div class="segmented small">
              <button type="button" data-choice="useful" class="${choice === "useful" ? "active" : ""}">${icon("thumbs-up")} Useful</button>
              <button type="button" data-choice="unused" class="${choice === "unused" ? "active" : ""}">${icon("thumbs-down")} Didn't use</button>
            </div>
          </div>`;
      })
      .join("");

    const productOptions = PRODUCTS
      .map((product) => `<option value="${product.id}" ${old.regret === product.id ? "selected" : ""}>${product.name}</option>`)
      .join("");

    const { overlay, close } = openSheet(`
      <div class="sheet-cover" style="background-image:url('${tripPhoto(trip.types, trip.city)}')">
        <img src="${flagURL(trip.countryCode)}" alt="">
        <div>
          <h2>How was ${trip.city}?</h2>
          <p>${tripDates(trip.startDate, trip.days)}</p>
        </div>
      </div>
      <form class="sheet-body" id="story-form" novalidate>
        <div id="story-message"></div>

        <label>Your rating</label>
        <div class="star-picker" id="story-stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} stars">${icon("star")}</button>`).join("")}
        </div>
        <div class="error-text" id="story-stars-error"></div>

        <label for="story-text">Your story</label>
        <textarea class="form-control" id="story-text" rows="4" maxlength="500"
          placeholder="Weather, places, tips for other travellers...">${escapeHTML(old.text)}</textarea>
        <div class="field-foot"><div class="error-text" id="story-text-error"></div><small id="story-count">0 / 500</small></div>

        <label>Photos <span class="muted">(optional, up to 3)</span></label>
        <div class="photo-picker" id="story-photos"></div>
        <div class="error-text" id="story-photos-error"></div>

        <label>Your gear</label>
        ${itemRows || `<p class="empty-note">${icon("package")} Items you order from this trip's packing list appear here.</p>`}

        <label for="story-regret">I wish I had packed <span class="muted">(optional)</span></label>
        <select class="form-control" id="story-regret">
          <option value="">Nothing, I had everything</option>
          ${productOptions}
        </select>

        <label class="switch-row">
          <span><strong>Share on the Community page</strong><small class="muted">Your first name, trip, rating, story and gear are shown.</small></span>
          <input type="checkbox" id="story-shared" ${old.shared ? "checked" : ""}>
          <span class="switch" aria-hidden="true"></span>
        </label>

        <button class="btn btn-primary btn-block" type="submit" id="story-submit">Save story</button>
      </form>`);

    // Stars: colour them up to the clicked one
    const starButtons = overlay.querySelectorAll("#story-stars button");
    function drawStars() {
      starButtons.forEach((btn) => btn.classList.toggle("on", Number(btn.dataset.star) <= stars));
    }
    starButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        stars = Number(btn.dataset.star);
        drawStars();
      });
    });
    drawStars();

    // Letter counter under the text
    const textInput = overlay.querySelector("#story-text");
    const counter = overlay.querySelector("#story-count");
    const updateCounter = () => (counter.textContent = `${textInput.value.length} / 500`);
    textInput.addEventListener("input", updateCounter);
    updateCounter();

    // Photos: small previews with a remove button, and an "Add photo" tile
    const photoBox = overlay.querySelector("#story-photos");
    function drawPhotos() {
      photoBox.innerHTML = photos
        .map((src, index) => `
          <div class="photo-thumb">
            <img src="${src}" alt="Trip photo ${index + 1}">
            <button type="button" data-remove="${index}" aria-label="Remove photo">${icon("x")}</button>
          </div>`)
        .join("");
      if (photos.length < 3) {
        photoBox.insertAdjacentHTML("beforeend", `
          <label class="photo-add">
            ${icon("camera")}<span>Add photo</span>
            <input type="file" accept="image/*" multiple hidden>
          </label>`);
        photoBox.querySelector("input").addEventListener("change", addPhotos);
      }
    }
    async function addPhotos(event) {
      const files = [...event.target.files].slice(0, 3 - photos.length);
      setFieldError("story-photos", "");
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        try {
          photos.push(await resizePhoto(file));
        } catch (error) {
          setFieldError("story-photos", "This photo could not be read. Please try another one.");
        }
      }
      drawPhotos();
    }
    photoBox.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      photos.splice(Number(button.dataset.remove), 1);
      drawPhotos();
    });
    drawPhotos();

    // Useful / Didn't use: only one of the two can be active
    overlay.querySelectorAll(".gear-row button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wasActive = btn.classList.contains("active");
        btn.parentElement.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
        if (!wasActive) btn.classList.add("active");
      });
    });

    // Save
    overlay.querySelector("#story-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const text = textInput.value.trim();

      const results = [
        setFieldError("story-stars", stars === 0 ? "Please choose 1 to 5 stars." : ""),
        setFieldError("story-text", text.length < 10 ? "Please write at least 10 characters." : ""),
      ];
      if (results.includes(false)) return;

      const chosen = (choice) =>
        [...overlay.querySelectorAll(`.gear-row button.active[data-choice="${choice}"]`)].map(
          (btn) => btn.closest(".gear-row").dataset.id
        );

      trip.story = {
        stars: stars,
        text: text,
        useful: chosen("useful"),
        unused: chosen("unused"),
        regret: overlay.querySelector("#story-regret").value,
        photos: photos,
        shared: overlay.querySelector("#story-shared").checked,
      };

      // Share or stop sharing (Firestore)
      const submit = overlay.querySelector("#story-submit");
      submit.disabled = true;
      const ok = trip.story.shared ? await shareStory(trip) : await unshareStory(trip);
      submit.disabled = false;
      if (!ok) {
        showFormMessage("story-message", "error",
          firebaseUser === null
            ? `To share, please <a href="login.html?logout=1">log out</a> and log in again.`
            : "The story could not be shared. Please try again.");
        return;
      }

      // Photos take space; localStorage has about 5 MB per site
      try {
        saveTrip(trip);
      } catch (error) {
        showFormMessage("story-message", "error", "The photos are too big to save in this browser. Please remove one.");
        return;
      }
      close();
      showToast(trip.story.shared ? "Story saved and shared" : "Story saved");
      renderAll();
    });
  }

  // ---------- Share a story in Firestore ----------
  async function shareStory(trip) {
    if (firebaseUser === null) return false;
    try {
      const story = trip.story;
      await setDoc(doc(db, "stories", firebaseUser.uid + "_" + trip.id), {
        tripId: trip.id,
        uid: firebaseUser.uid,
        name: user.name.split(" ")[0], // first name only
        color: getProfile().color,
        city: trip.city,
        country: trip.country,
        countryCode: trip.countryCode,
        types: trip.types,
        days: trip.days,
        startDate: trip.startDate,
        stars: story.stars,
        text: story.text,
        items: trip.items.map((item) => ({ id: item.id, useful: story.useful.includes(item.id) })),
        regret: story.regret,
        photos: story.photos || [],
        createdAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      console.warn("Story could not be shared: " + error.code);
      return false;
    }
  }

  async function unshareStory(trip) {
    if (firebaseUser === null) return true; // nothing was shared from this browser
    try {
      await deleteDoc(doc(db, "stories", firebaseUser.uid + "_" + trip.id));
      return true;
    } catch (error) {
      console.warn("Story could not be removed: " + error.code);
      return false;
    }
  }

  // ---------- Edit profile window ----------
  function openEditProfile() {
    const profile = getProfile();

    const covers = Object.keys(TRIP_TYPE_INFO)
      .map((type) => `
        <label class="cover-option">
          <input type="radio" name="cover" value="${type}" ${profile.cover === type ? "checked" : ""}>
          <span style="background-image:url('images/trip/${type}-1.jpg')"></span>
          <small>${TRIP_TYPE_INFO[type].label}</small>
        </label>`)
      .join("");

    const colors = AVATAR_COLORS
      .map((color) => `
        <label class="color-option">
          <input type="radio" name="color" value="${color}" ${profile.color === color ? "checked" : ""}>
          <span style="background:${color}"></span>
        </label>`)
      .join("");

    const types = TRAVELER_TYPES
      .map((type) => `<option ${profile.travelerType === type ? "selected" : ""}>${type}</option>`)
      .join("");

    const { overlay, close } = openSheet(`
      <form class="sheet-body" id="profile-form" novalidate>
        <h2>Edit profile</h2>

        <label>Cover photo</label>
        <div class="cover-picker">${covers}</div>

        <label>Avatar colour ${user.photo ? `<span class="muted">(your Google photo is shown instead)</span>` : ""}</label>
        <div class="color-picker">${colors}</div>

        <label for="profile-type-input">Traveller type</label>
        <select class="form-control" id="profile-type-input">${types}</select>

        <label for="profile-bio-input">Bio</label>
        <textarea class="form-control" id="profile-bio-input" rows="3" maxlength="120"
          placeholder="e.g. Weekend city trips and good coffee">${escapeHTML(profile.bio)}</textarea>
        <div class="error-text" id="profile-bio-input-error"></div>

        <button class="btn btn-primary btn-block" type="submit">Save</button>
      </form>`);

    overlay.querySelector("#profile-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const bio = overlay.querySelector("#profile-bio-input").value.trim();
      if (!setFieldError("profile-bio-input", bio.length > 120 ? "Max 120 characters." : "")) return;

      saveProfile({
        cover: overlay.querySelector('input[name="cover"]:checked').value,
        color: overlay.querySelector('input[name="color"]:checked').value,
        travelerType: overlay.querySelector("#profile-type-input").value,
        bio: bio,
      });
      close();
      showToast("Profile saved");
      renderHeader();
    });
  }

  document.getElementById("edit-profile-btn").addEventListener("click", openEditProfile);
  document.getElementById("logout-btn").addEventListener("click", logout);

  // ---------- Wishlist ----------
  function renderWishlist() {
    const grid = document.getElementById("wishlist-grid");
    const products = getWishlist().map(getProductById).filter(Boolean);
    if (products.length === 0) {
      grid.innerHTML = `<div class="empty-card wide">${icon("heart")}<h3>Your wishlist is empty</h3>
        <p class="muted">Tap the heart on a product to save it here.</p>
        <a class="btn btn-outline" href="shop.html">Browse the shop</a></div>`;
      return;
    }
    renderProductGrid(grid, products);
    enableGridButtons(grid);
  }

  function renderAll() {
    renderHeader();
    renderStats();
    renderTrips();
    updateFilterButtons();
  }

  renderAll();
  renderWishlist();

  // Firebase remembers the login of login.html
  onAuthStateChanged(auth, (userOfFirebase) => {
    firebaseUser = userOfFirebase;
  });
});
