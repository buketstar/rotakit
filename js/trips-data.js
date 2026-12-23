// =========================================================
// My trips, orders and profile settings (localStorage)
// Used by trip.js, cart.js, profile.js and community.js
//
//   rk_trips    -> [{ id, owner, city, country, countryCode, days, startDate,
//                     types, flightKm, items: [{ id, qty }], completed, story }]
//   rk_orders   -> [{ owner, date, items: [{ id, qty }], total }]
//   rk_profiles -> { "user@mail.com": { cover, color, bio, travelerType } }
//   rk_activeTrip -> id of the trip whose packing list is open
//
// story = { stars, text, useful: [productIds], unused: [productIds], regret, shared }
// Shared stories are also saved in Firestore (see profile.js).
// =========================================================

// Name and icon of every trip type (icons come from icons.js)
const TRIP_TYPE_INFO = {
  city: { label: "City break", icon: "building-2" },
  beach: { label: "Beach", icon: "tree-palm" },
  ski: { label: "Ski / Winter", icon: "mountain-snow" },
  business: { label: "Business", icon: "briefcase" },
  nature: { label: "Nature & Hiking", icon: "footprints" },
};

// Avatar colours the user can choose (Apple system colours)
const AVATAR_COLORS = ["#0071e3", "#af52de", "#ff2d55", "#ff9f0a", "#34c759", "#30b0c7", "#636366"];

const TRAVELER_TYPES = ["Explorer", "City hopper", "Beach lover", "Snow chaser", "Business traveller", "Nature lover"];

// ---------- Small helpers ----------

// Text written by users: escape it so it cannot add HTML to the page
function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function flagURL(countryCode, width = 80) {
  return `https://flagcdn.com/w${width}/${countryCode.toLowerCase()}.png`;
}

// How many photos each trip type has in images/trip (city-1.jpg ... city-6.jpg)
const PHOTOS_PER_TYPE = { city: 6, beach: 6, ski: 6, business: 5, nature: 5 };

// Photo of the trip's first type. The city name picks the number,
// so different cities get different photos (and a city always the same one).
function tripPhoto(types, city) {
  const type = types[0] || "city";
  const letters = [...city].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return `images/trip/${type}-${(letters % PHOTOS_PER_TYPE[type]) + 1}.jpg`;
}

// "2026-12-25" + 3 days -> "25 Dec – 27 Dec 2026"
function tripDates(startDate, days) {
  const start = new Date(startDate);
  const end = new Date(startDate);
  end.setDate(end.getDate() + days - 1);
  const short = { day: "numeric", month: "short" };
  return `${start.toLocaleDateString("en-GB", short)} – ${end.toLocaleDateString("en-GB", { ...short, year: "numeric" })}`;
}

// Round avatar: Google photo, or the first letter on the chosen colour
function avatarHTML(name, color, photo) {
  if (photo) return `<img src="${photo}" alt="" referrerpolicy="no-referrer">`;
  return `<span style="background:${color}">${escapeHTML(name.charAt(0).toUpperCase())}</span>`;
}

// ---------- Story photos ----------

// Photos a traveller added to a story. Only pictures made by resizePhoto
// ("data:image/...") or our own images are shown, never links to other sites.
function storyPhotos(story) {
  const photos = story.photos || [];
  return photos.filter((src) => typeof src === "string" && (src.startsWith("data:image/") || src.startsWith("images/")));
}

// Make a chosen photo smaller (max 900 px, JPEG) so it fits in
// localStorage and in a Firestore document. Gives back the picture as text.
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 900 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ---------- Pop-up window (profile and community pages) ----------
// Uses the .modal-overlay / .modal classes of the site. Closes with the
// × button, a click outside the window or the Escape key.
function openSheet(innerHTML, extraClass = "") {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal sheet ${extraClass}" role="dialog" aria-modal="true">
      <button class="modal-close" aria-label="Close">×</button>
      ${innerHTML}
    </div>`;
  document.body.appendChild(overlay);
  document.body.classList.add("no-scroll");
  requestAnimationFrame(() => overlay.classList.add("open"));

  function onKey(event) {
    if (event.key === "Escape") close();
  }
  function close() {
    overlay.remove();
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", onKey);
  }
  overlay.querySelector(".modal-close").addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  document.addEventListener("keydown", onKey);
  return { overlay, close };
}

// ---------- Trips ----------

// Trips of the logged-in user, newest first
function getMyTrips() {
  const user = getCurrentUser();
  if (!user) return [];
  return loadData(KEYS.trips, [])
    .filter((trip) => trip.owner === user.email)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

function getTrip(id) {
  return getMyTrips().find((trip) => trip.id === id) || null;
}

// Add a new trip or replace the old version of it
function saveTrip(trip) {
  const all = loadData(KEYS.trips, []);
  const index = all.findIndex((t) => t.id === trip.id && t.owner === trip.owner);
  if (index >= 0) all[index] = trip;
  else all.push(trip);
  saveData(KEYS.trips, all);
}

function deleteTrip(id) {
  const user = getCurrentUser();
  saveData(KEYS.trips, loadData(KEYS.trips, []).filter((t) => !(t.id === id && t.owner === user.email)));
}

// Called by trip.js after a plan is made: keep it in "My trips".
// The same city on the same date is the same trip (planning again updates it).
function rememberTrip(plan) {
  const user = getCurrentUser();
  if (!user) return null; // only logged-in users have a profile

  const id = `${plan.countryCode}-${plan.city}-${plan.startDate}`.toLowerCase().replace(/[^a-z0-9-]/g, "");
  const old = getTrip(id);
  const trip = {
    ...plan,
    id: id,
    owner: user.email,
    items: old ? old.items : [], // keep what was already bought
    completed: old ? old.completed : false,
    story: old ? old.story : null,
  };
  saveTrip(trip);
  saveData(KEYS.activeTrip, id);
  return trip;
}

// ---------- Orders ----------

// Called by cart.js on "Complete order".
// Cart lines added from a packing list have a tripId: they are added to that trip.
function saveOrder(cart) {
  const user = getCurrentUser();
  const items = cart.map((item) => ({ id: item.id, qty: item.qty }));
  const total = cart.reduce((sum, item) => sum + getProductById(item.id).price * item.qty, 0);

  const orders = loadData(KEYS.orders, []);
  orders.push({ owner: user.email, date: new Date().toISOString(), items: items, total: total });
  saveData(KEYS.orders, orders);

  getMyTrips().forEach((trip) => {
    const lines = cart.filter((item) => item.tripId === trip.id);
    if (lines.length === 0) return;
    lines.forEach((line) => {
      const bought = trip.items.find((item) => item.id === line.id);
      if (bought) bought.qty += line.qty;
      else trip.items.push({ id: line.id, qty: line.qty });
    });
    saveTrip(trip);
  });
}

function getMyOrders() {
  const user = getCurrentUser();
  return user ? loadData(KEYS.orders, []).filter((order) => order.owner === user.email) : [];
}

// ---------- Profile settings ----------

function getProfile() {
  const user = getCurrentUser();
  const all = loadData(KEYS.profiles, {});
  const defaults = { cover: "city", color: AVATAR_COLORS[0], bio: "", travelerType: "Explorer" };
  return { ...defaults, ...(all[user.email] || {}) };
}

function saveProfile(profile) {
  const user = getCurrentUser();
  const all = loadData(KEYS.profiles, {});
  all[user.email] = profile;
  saveData(KEYS.profiles, all);
}

// ---------- Statistics and badges ----------

// Only completed trips count as "travelled"
function travelStats(trips, orders) {
  const done = trips.filter((trip) => trip.completed);
  const countries = [...new Set(done.map((trip) => trip.countryCode))];
  return {
    trips: done.length,
    countries: countries,
    km: done.reduce((sum, trip) => sum + trip.flightKm * 2, 0), // there and back
    items: orders.reduce((sum, order) => sum + order.items.reduce((s, item) => s + item.qty, 0), 0),
    stories: done.filter((trip) => trip.story).length,
    shared: done.filter((trip) => trip.story && trip.story.shared).length,
    types: done.flatMap((trip) => trip.types),
  };
}

// Each badge has a test: true = the user has earned it
const BADGES = [
  { icon: "flag", title: "First trip", text: "Complete your first trip", earned: (s) => s.trips >= 1 },
  { icon: "globe", title: "Globetrotter", text: "Visit 3 countries", earned: (s) => s.countries.length >= 3 },
  { icon: "route", title: "Long haul", text: "Travel 5,000 km", earned: (s) => s.km >= 5000 },
  { icon: "package", title: "Well packed", text: "Order 5 items", earned: (s) => s.items >= 5 },
  { icon: "tree-palm", title: "Sun seeker", text: "Complete a beach trip", earned: (s) => s.types.includes("beach") },
  { icon: "mountain-snow", title: "Snow chaser", text: "Complete a ski trip", earned: (s) => s.types.includes("ski") },
  { icon: "pen-line", title: "Storyteller", text: "Write a trip story", earned: (s) => s.stories >= 1 },
  { icon: "users", title: "Community voice", text: "Share a story", earned: (s) => s.shared >= 1 },
];

// ---------- Community data for the Trip Planner ----------
// ratings.js reads the shared stories from Firestore and gives them here.
let communityStories = [];

function setCommunityStories(stories) {
  communityStories = stories;
}

// How many travellers on these trip types marked each product useful
// -> { "rain-jacket": { useful: 3, total: 4 }, ... }
function communityVotes(types) {
  const votes = {};
  communityStories
    .filter((story) => story.types.some((type) => types.includes(type)))
    .forEach((story) => {
      story.items.forEach((item) => {
        if (!votes[item.id]) votes[item.id] = { useful: 0, total: 0 };
        votes[item.id].total++;
        if (item.useful) votes[item.id].useful++;
      });
    });
  return votes;
}
