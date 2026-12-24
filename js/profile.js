// =========================================================
// Profile page (profile.html)
//  - travel globe: home (Istanbul), every trip as a dot, flight arcs
//  - trip memories: best completed trips as a slide show
//  - avatar colour, bio, traveller type (edit window)
//  - numbers on the globe: km, trips, countries
//  - "My trips": mark a trip as completed and write its story
//  - wishlist
//
// Trips, orders and settings are in localStorage (trips-data.js).
// A story can be shared: then it is also saved in Firestore,
// collection "stories", so everybody sees it on community.html.
//   id = userId + "_" + tripId
// Trips are also copied to Firestore, collection "trips" (only the owner
// can read them), so the profile is the same on every computer.
// =========================================================

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  where,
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

  // ---------- Header: avatar, name ----------
  function renderHeader() {
    const profile = getProfile();
    document.getElementById("profile-avatar").innerHTML = avatarHTML(user.name, profile.color, user.photo);
    document.getElementById("profile-name").textContent = user.name;
    document.getElementById("profile-type").textContent = profile.travelerType;
    document.getElementById("profile-bio").textContent = profile.bio || "Add a short bio with “Edit profile”.";
    document.getElementById("profile-bio").classList.toggle("muted", !profile.bio);
    document.getElementById("profile-meta").textContent =
      user.provider === "guest"
        ? "Guest · your trips are saved in this browser only"
        : `${user.email} · ${user.provider === "google" ? "Signed in with Google" : "Valiz account"}`;
  }

  // ---------- Travel globe ----------
  // globe.gl (https://globe.gl) draws a 3D globe that turns by itself
  // and can be turned with the mouse or a finger.
  //  - countries are made of small dots; visited countries are blue
  //  - flight arcs from home (Istanbul) to every trip
  //  - a click on a city turns the globe to it and shows a small card
  const HOME = { name: "Istanbul", latitude: 41.01, longitude: 28.98 };
  const coverBox = document.querySelector(".profile-cover");
  const globeBox = document.getElementById("profile-globe");
  const tripCard = document.getElementById("globe-card");

  let countries = []; // shapes from data/countries.geojson
  let globeTrips = [];

  function isDark() {
    return document.body.classList.contains("dark");
  }

  const globe = Globe()(globeBox)
    .backgroundColor("rgba(0, 0, 0, 0)")
    .showAtmosphere(true)
    .atmosphereAltitude(0.18)
    // Countries as dots
    .hexPolygonResolution(3)
    .hexPolygonMargin(0.35)
    .hexPolygonUseDots(true)
    // Flight arcs with moving light
    .arcStartLat(() => HOME.latitude)
    .arcStartLng(() => HOME.longitude)
    .arcEndLat((trip) => trip.latitude)
    .arcEndLng((trip) => trip.longitude)
    .arcColor((trip) => (trip.completed ? ["#5e5ce6", "#0071e3"] : ["rgba(0,113,227,0.25)", "rgba(0,113,227,0.6)"]))
    .arcStroke(0.6)
    .arcDashLength(0.5)
    .arcDashGap(0.15)
    .arcDashAnimateTime(2500)
    .arcAltitudeAutoScale(0.3)
    // A click on a visited country also opens its trip (bigger target than a city)
    .onHexPolygonClick((country) => {
      const trip = globeTrips.find((item) => item.countryCode === country.properties.code);
      if (trip) showTripCard(trip);
    })
    .onHexPolygonHover((country) => {
      const hasTrip = country && globeTrips.some((item) => item.countryCode === country.properties.code);
      globeBox.style.cursor = hasTrip ? "pointer" : "";
    })
    // Soft rings around the cities
    .ringLat((trip) => trip.latitude)
    .ringLng((trip) => trip.longitude)
    .ringColor(() => (t) => `rgba(0, 113, 227, ${1 - t})`)
    .ringMaxRadius(3)
    .ringPropagationSpeed(1.5)
    .ringRepeatPeriod(1600)
    // HTML labels that follow the globe: "Home" on Istanbul and a
    // clickable name pill for every city (easy to click)
    .htmlLat((place) => place.latitude)
    .htmlLng((place) => place.longitude)
    .htmlElement((place) => {
      if (place === HOME) {
        const label = document.createElement("span");
        label.className = "globe-home";
        label.textContent = "Home";
        return label;
      }
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "globe-city" + (place.completed ? "" : " upcoming");
      pill.innerHTML = `<span></span>${escapeHTML(place.city)}`;
      pill.addEventListener("click", () => showTripCard(place));
      return pill;
    })
    // Labels on the back of the globe are hidden and cannot be clicked
    .htmlElementVisibilityModifier((element, isVisible) => {
      element.style.opacity = isVisible ? 1 : 0;
      element.style.pointerEvents = isVisible ? "auto" : "none";
    });

  // Turns slowly by itself until the user touches it; no zoom with the
  // mouse wheel (the page scrolls)
  let touched = false;
  globe.controls().autoRotate = true;
  globe.controls().autoRotateSpeed = 0.5;
  globe.controls().enableZoom = false;
  globeBox.addEventListener("pointerdown", () => {
    touched = true;
    globe.controls().autoRotate = false;
  });

  // Colours for light and dark mode
  function paintGlobe() {
    const dark = isDark();
    const visited = new Set(globeTrips.filter((trip) => trip.completed).map((trip) => trip.countryCode));
    const planned = new Set(globeTrips.map((trip) => trip.countryCode));
    globe.globeMaterial().color.set(dark ? "#1c2a44" : "#eef3fb");
    globe.atmosphereColor(dark ? "#3a6df0" : "#9ec5ff");
    globe.hexPolygonColor((country) => {
      if (visited.has(country.properties.code)) return "#0071e3";
      if (planned.has(country.properties.code)) return "#7fb6f5";
      return dark ? "rgba(255, 255, 255, 0.28)" : "#b8c2d1";
    });
  }
  new MutationObserver(paintGlobe).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // The globe is a square canvas on the right of the cover; its bottom is cut off
  function sizeGlobe() {
    const width = coverBox.clientWidth;
    const size = width < 600 ? width * 0.85 : Math.min(width, 620); // smaller on phones
    globe.width(size).height(size);
  }
  new ResizeObserver(sizeGlobe).observe(coverBox);

  fetch("data/countries.geojson")
    .then((response) => response.json())
    .then((data) => {
      countries = data.features;
      globe.hexPolygonsData(countries);
      paintGlobe();
    });

  function renderMap(trips, stats) {
    globeTrips = trips.filter((trip) => typeof trip.latitude === "number");
    globe.arcsData(globeTrips).ringsData(globeTrips).htmlElementsData([HOME, ...globeTrips]);
    paintGlobe();

    // Start above the last trip (or home)
    const first = globeTrips[0] || HOME;
    globe.pointOfView({ lat: first.latitude - 10, lng: first.longitude, altitude: 2.1 }, 0);

    document.getElementById("map-stat").innerHTML = trips.length === 0
      ? `<strong>Your travel globe</strong>
         <span>Every trip you plan appears here.</span>
         <a href="trip.html">Plan your first trip ${icon("arrow-right")}</a>`
      : `<strong>${stats.km.toLocaleString("en-US")} km</strong>
         <span>${stats.trips} ${stats.trips === 1 ? "trip" : "trips"} · ${stats.countries.length}
           ${stats.countries.length === 1 ? "country" : "countries"}${trips.length > stats.trips ? ` · ${trips.length - stats.trips} upcoming` : ""}</span>
         <small class="globe-hint">${icon("globe")} Drag to spin · tap a city or country</small>`;
  }

  // Click on a city: turn to it, stop turning, show a small card
  function showTripCard(trip) {
    globe.controls().autoRotate = false;
    globe.pointOfView({ lat: trip.latitude - 10, lng: trip.longitude, altitude: 1.8 }, 900);
    const story = trip.story;
    tripCard.innerHTML = `
      <button class="globe-card-close" type="button" aria-label="Close">${icon("x")}</button>
      <div class="map-pop">
        <img src="${flagURL(trip.countryCode)}" alt="">
        <div>
          <strong>${escapeHTML(trip.city)}</strong>
          <small>${tripDates(trip.startDate, trip.days)}</small>
          ${story ? `<span class="stars">${renderStars(story.stars)}</span>` : `<small>${trip.completed ? "Completed" : "Upcoming"}</small>`}
        </div>
      </div>
      <button class="map-pop-btn" type="button" data-show-trip="${trip.id}">Show trip</button>`;
    tripCard.classList.add("open");
    tripCard.parentElement.classList.add("card-open"); // the card takes the place of the km label
  }

  function hideTripCard() {
    tripCard.classList.remove("open");
    tripCard.parentElement.classList.remove("card-open");
    globe.controls().autoRotate = !touched; // stays still after the user touched it
  }

  tripCard.addEventListener("click", (event) => {
    if (event.target.closest(".globe-card-close")) hideTripCard();
    const button = event.target.closest("[data-show-trip]");
    if (!button) return;
    hideTripCard();
    showTripTile(button.dataset.showTrip);
  });

  // "Show trip": open the right tab, scroll to the trip and let it shine
  function showTripTile(id) {
    const trip = getTrip(id);
    tripFilter = trip.completed ? "completed" : "upcoming";
    updateFilterButtons();
    renderTrips();
    const tile = document.querySelector(`.trip-tile[data-trip="${trip.id}"]`);
    tile.scrollIntoView({ behavior: "smooth", block: "center" });
    tile.classList.add("flash");
    setTimeout(() => tile.classList.remove("flash"), 1600);
  }

  // Trips saved before the map existed have no coordinates:
  // find them once with the Open-Meteo geocoding API and save them.
  async function addMissingCoordinates() {
    const missing = getMyTrips().filter((trip) => typeof trip.latitude !== "number");
    for (const trip of missing) {
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trip.city)}&count=5&language=en&format=json`;
        const data = await (await fetch(url)).json();
        const results = data.results || [];
        const place = results.find((result) => result.country_code === trip.countryCode) || results[0];
        if (!place) continue;
        trip.latitude = place.latitude;
        trip.longitude = place.longitude;
        storeTrip(trip);
      } catch (error) {
        console.warn("No coordinates for " + trip.city);
      }
    }
    if (missing.length > 0) renderStats();
  }

  // ---------- Globe, numbers and memories ----------
  function renderStats() {
    const trips = getMyTrips();
    const stats = travelStats(trips, getMyOrders());
    renderMap(trips, stats);

    document.getElementById("items-packed").textContent =
      stats.items > 0 ? `${stats.items} item${stats.items > 1 ? "s" : ""} ordered for your trips so far.` : "";

    renderMemories(trips);

  }

  // ---------- Trip memories ----------
  // Completed trips (best rated and newest first, up to 5) as big photos
  // that change every 6 seconds. The photo zooms in slowly.
  let memoryIndex = 0;
  let memoryTimer = null;
  const memoriesBox = document.getElementById("memories");

  function renderMemories(trips) {
    const best = trips
      .filter((trip) => trip.completed)
      .sort((a, b) => (b.story ? b.story.stars : 0) - (a.story ? a.story.stars : 0) || b.startDate.localeCompare(a.startDate))
      .slice(0, 5);
    document.getElementById("memories-section").classList.toggle("hidden", best.length === 0);
    if (best.length === 0) return;
    if (memoryIndex >= best.length) memoryIndex = 0;

    const slides = best
      .map((trip) => {
        const story = trip.story;
        const photos = story ? storyPhotos(story) : [];
        const photo = photos.length > 0 ? photos[0] : tripPhoto(trip.types, trip.city);
        const quote = story ? story.text.split(/(?<=[.!?])\s/)[0] : "";
        return `
          <article class="memory">
            <div class="memory-photo" style="background-image:url('${photo}')"></div>
            <div class="memory-text">
              <span class="memory-place"><img src="${flagURL(trip.countryCode)}" alt=""> ${escapeHTML(trip.country)} · ${tripDates(trip.startDate, trip.days)}</span>
              <h3>${escapeHTML(trip.city)}</h3>
              ${story ? `<span class="stars">${renderStars(story.stars)}</span>
                <blockquote>“${escapeHTML(quote)}”</blockquote>` : `<p>No story yet. How was it?</p>`}
              <div class="memory-actions">
                ${story
                  ? `<button class="btn memory-btn" type="button" data-memory-show="${trip.id}">Show trip</button>`
                  : `<button class="btn memory-btn" type="button" data-memory-story="${trip.id}">${icon("pen-line")} Write your story</button>`}
                ${photos.length > 1 ? `<span class="photo-count">${icon("camera")} ${photos.length}</span>` : ""}
              </div>
            </div>
          </article>`;
      })
      .join("");

    const dots = best.length > 1
      ? `<div class="memory-dots">${best.map((trip, index) => `<button data-memory-go="${index}" aria-label="${escapeHTML(trip.city)}"></button>`).join("")}</div>`
      : "";
    memoriesBox.innerHTML = slides + dots;
    showMemory(memoryIndex);
    startMemories();
  }

  function showMemory(index) {
    const slides = memoriesBox.querySelectorAll(".memory");
    memoryIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle("active", i === memoryIndex));
    memoriesBox.querySelectorAll(".memory-dots button").forEach((dot, i) => dot.classList.toggle("active", i === memoryIndex));
  }

  function startMemories() {
    clearInterval(memoryTimer);
    const count = memoriesBox.querySelectorAll(".memory").length;
    if (count > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      memoryTimer = setInterval(() => showMemory(memoryIndex + 1), 6000);
    }
  }

  memoriesBox.addEventListener("mouseenter", () => clearInterval(memoryTimer));
  memoriesBox.addEventListener("mouseleave", startMemories);
  memoriesBox.addEventListener("click", (event) => {
    const go = event.target.closest("[data-memory-go]");
    const show = event.target.closest("[data-memory-show]");
    const write = event.target.closest("[data-memory-story]");
    if (go) showMemory(Number(go.dataset.memoryGo));
    if (show) showTripTile(show.dataset.memoryShow);
    if (write) openStory(getTrip(write.dataset.memoryStory));
  });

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
      <article class="trip-tile" data-trip="${trip.id}">
        <div class="trip-tile-photo" style="background-image:url('${cover}')">
          <img class="trip-tile-flag" src="${flagURL(trip.countryCode)}" alt="Flag of ${trip.country}">
          ${story && story.shared ? `<span class="trip-tile-status">${icon("users")} Shared</span>` : ""}
          <button class="trip-tile-delete" data-action="delete" data-id="${trip.id}" title="Delete trip" aria-label="Delete trip">${icon("trash-2")}</button>
        </div>
        <div class="trip-tile-body">
          <h3>${trip.city}<span>, ${trip.country}</span></h3>
          <p class="muted">${tripDates(trip.startDate, trip.days)} · ${trip.days} days</p>
          <div class="trip-tags">${tags}</div>
          <p class="trip-tile-items">${icon("package")} ${itemCount === 0 ? "No items ordered for this trip" : `${itemCount} item${itemCount > 1 ? "s" : ""} from Valiz`}</p>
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
      storeTrip(trip);
      showToast(`Welcome back from ${trip.city}!`);
      tripFilter = "completed";
      renderAll();
      openStory(trip); // ask for the story right away
    }
    if (button.dataset.action === "story") openStory(trip);
    if (button.dataset.action === "delete" && confirm(`Delete the trip to ${trip.city}?`)) {
      if (trip.story && trip.story.shared) await unshareStory(trip);
      deleteTrip(trip.id);
      deleteTripOnline(trip);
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
          user.provider === "guest"
            ? `Guests cannot share stories. <a href="login.html">Create an account</a> to share.`
            : firebaseUser === null
            ? `To share, please <a href="login.html?logout=1">log out</a> and log in again.`
            : "The story could not be shared. Please try again.");
        return;
      }

      // Photos take space; localStorage has about 5 MB per site
      try {
        storeTrip(trip);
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

  // ---------- Trips in Firestore (the same profile on every computer) ----------
  // localStorage is still the main place of the trips. Firestore keeps a copy:
  //   trips/{userId}_{tripId}  (only the owner can read or write it)

  // Ids of trips deleted before Firebase was ready (one list per user)
  const DELETED_KEY = "rk_deletedTrips_" + user.email;

  // Save in localStorage, and in Firestore when logged in to Firebase
  function storeTrip(trip) {
    saveTrip(trip);
    if (firebaseUser !== null) {
      saveTripOnline(trip).catch((error) => console.warn("Trip not saved online: " + error.code));
    }
  }

  function saveTripOnline(trip) {
    const { owner, ...data } = trip; // the e-mail is not needed in Firestore
    return setDoc(doc(db, "trips", firebaseUser.uid + "_" + trip.id), { ...data, uid: firebaseUser.uid });
  }

  function deleteTripOnline(trip) {
    if (firebaseUser === null) {
      // Not signed in to Firebase yet: remember it, syncTrips deletes it later
      // (otherwise the online copy would come back at the next sync)
      const waiting = loadData(DELETED_KEY, []);
      waiting.push(trip.id);
      saveData(DELETED_KEY, waiting);
      return;
    }
    deleteDoc(doc(db, "trips", firebaseUser.uid + "_" + trip.id))
      .catch((error) => console.warn("Trip not deleted online: " + error.code));
  }

  // After login: take the trips from Firestore that this browser does not have
  // (or has an older copy of), then send the trips that are newer here.
  async function syncTrips() {
    if (firebaseUser === null) return;
    try {
      const result = await getDocs(query(collection(db, "trips"), where("uid", "==", firebaseUser.uid)));
      let online = result.docs.map((tripDoc) => tripDoc.data());

      // Trips deleted while Firebase was not ready: delete them online now, do not load them back
      const waiting = loadData(DELETED_KEY, []);
      for (const id of waiting) {
        if (online.some((item) => item.id === id)) await deleteDoc(doc(db, "trips", firebaseUser.uid + "_" + id));
      }
      online = online.filter((item) => !waiting.includes(item.id));
      localStorage.removeItem(DELETED_KEY);

      const all = loadData(KEYS.trips, []);
      let added = 0;
      online.forEach((saved) => {
        const { uid, ...trip } = saved;
        trip.owner = user.email;
        const index = all.findIndex((t) => t.id === trip.id && t.owner === user.email);
        if (index < 0) {
          all.push(trip);
          added++;
        } else if ((trip.updatedAt || 0) > (all[index].updatedAt || 0)) {
          all[index] = trip;
        }
      });
      saveData(KEYS.trips, all); // saveData, not saveTrip: keep their updatedAt

      for (const trip of getMyTrips()) {
        const saved = online.find((item) => item.id === trip.id);
        if (!saved || (trip.updatedAt || 0) > (saved.updatedAt || 0)) await saveTripOnline(trip);
      }

      if (added > 0) {
        renderAll();
        showToast(`${added} trip${added > 1 ? "s" : ""} loaded from your account`);
      }
    } catch (error) {
      console.warn("Trips could not be synced: " + error.code);
    }
  }

  // ---------- Edit profile window ----------
  function openEditProfile() {
    const profile = getProfile();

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
  addMissingCoordinates();

  // Firebase remembers the login of login.html
  onAuthStateChanged(auth, (userOfFirebase) => {
    firebaseUser = user.provider === "guest" ? null : userOfFirebase; // a guest has no online copy
    syncTrips();
  });
});
