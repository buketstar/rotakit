// =========================================================
// Trip Planner (main feature of RotaKit)
//
// APIs used (all free, no API key needed):
//  1. Open-Meteo Geocoding  -> city name to coordinates + country
//  2. Open-Meteo Forecast   -> daily weather for the trip dates
//  3. Frankfurter           -> exchange rate TRY -> local currency
//  4. Nager.Date            -> public holidays during the trip
// Flags are images from flagcdn.com.
// Plug type / currency come from country-data.js.
// =========================================================

const FORECAST_DAYS = 16; // Open-Meteo gives today + 15 days

const TRIP_TYPES = {
  city: "City break",
  beach: "Beach",
  ski: "Ski / Winter",
  business: "Business",
  nature: "Nature & Hiking",
};

// ---------- Small line icons (SVG) ----------
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  cloud: '<path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.6 1.5A3.3 3.3 0 007 18z"/>',
  rain: '<path d="M7 15h10a4 4 0 000-8 6 6 0 00-11.6 1.5A3.3 3.3 0 007 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<path d="M7 15h10a4 4 0 000-8 6 6 0 00-11.6 1.5A3.3 3.3 0 007 15z"/><path d="M8 19h.01M12 21h.01M16 19h.01"/>',
  fog: '<path d="M4 9h16M4 13h16M6 17h12"/>',
  storm: '<path d="M7 14h10a4 4 0 000-8 6 6 0 00-11.6 1.5A3.3 3.3 0 007 14z"/><path d="M12 15l-2 4h4l-2 4"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 01-12 0V8z"/><path d="M12 17v4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><path d="M16 5a3 3 0 010 6M18 20a6 6 0 00-3-5.2"/>',
  plane: '<path d="M10 14l-7-3 1.5-1.5L11 11l4-4.5a2 2 0 013 3L13.5 13.5 15 20l-1.5 1.5L10 14z"/>',
};

function svgIcon(name, extraClass = "") {
  return `<svg class="icon ${extraClass}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

// Products that every traveller needs one of (quantity = adults + children)
const PER_PERSON = [
  "rain-jacket", "down-jacket", "thermal-set", "beanie-gloves", "neck-gaiter", "hand-warmers",
  "sunglasses", "sun-hat", "beach-towel", "flip-flops", "snorkel-set",
  "ski-goggles", "ski-helmet", "ski-gloves", "ski-socks",
  "water-bottle", "headlamp", "hiking-boots", "sleeping-bag",
  "neck-pillow", "sleep-kit", "compression-socks", "travel-blanket", "passport-wallet",
];

// Products every ADULT needs one of (bags, business items)
const PER_ADULT = ["travel-backpack", "cabin-suitcase", "large-suitcase", "garment-bag", "trekking-poles"];

// Products every CHILD needs one of
const PER_CHILD = ["kids-headphones", "kids-activity-kit"];

// Flights are measured from Istanbul
const HOME_CITY = { name: "Istanbul", latitude: 41.01, longitude: 28.98 };

// Distance between two points on Earth in km (haversine formula)
function distanceKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)));
}

// Score -> priority group of the packing list
const PRIORITY_GROUPS = [
  { key: "must", title: "Must have", minScore: 3, color: "#d64545", checked: true },
  { key: "recommended", title: "Recommended", minScore: 2, color: "#f2994a", checked: true },
  { key: "optional", title: "Nice to have", minScore: 1, color: "#8a97ab", checked: false },
];

// ---------- Date helpers ----------

// Date object -> "2026-12-20" (local time)
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(isoDate, days) {
  const date = new Date(isoDate + "T00:00:00");
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

// "2026-12-20" -> "Sun, 20 Dec"
function prettyDate(isoDate) {
  return new Date(isoDate + "T00:00:00").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

// ---------- Weather code -> icon and text ----------
function describeWeather(code) {
  if (code === 0) return { icon: "sun", text: "Clear" };
  if (code <= 3) return { icon: "cloud", text: "Cloudy" };
  if (code === 45 || code === 48) return { icon: "fog", text: "Fog" };
  if (code >= 51 && code <= 57) return { icon: "rain", text: "Drizzle" };
  if (code >= 61 && code <= 67) return { icon: "rain", text: "Rain" };
  if (code >= 71 && code <= 77) return { icon: "snow", text: "Snow" };
  if (code >= 80 && code <= 82) return { icon: "rain", text: "Showers" };
  if (code === 85 || code === 86) return { icon: "snow", text: "Snow showers" };
  if (code >= 95) return { icon: "storm", text: "Thunderstorm" };
  return { icon: "cloud", text: "Unknown" };
}

// =========================================================
// API calls
// Each function returns data, or throws an error if it fails.
// =========================================================

// 1. City -> { name, country, countryCode, latitude, longitude }
async function findCity(cityName) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    cityName
  )}&count=1&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Geocoding failed");
  const data = await response.json();

  if (!data.results || data.results.length === 0) return null;
  const place = data.results[0];
  return {
    name: place.name,
    country: place.country,
    countryCode: place.country_code,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

// 2. Daily weather between two dates
async function getWeather(place, startDate, endDate) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&timezone=auto&start_date=${startDate}&end_date=${endDate}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Weather failed");
  const data = await response.json();

  // Turn the parallel arrays of the API into one object per day
  return data.daily.time.map((date, i) => ({
    date: date,
    max: Math.round(data.daily.temperature_2m_max[i]),
    min: Math.round(data.daily.temperature_2m_min[i]),
    rain: data.daily.precipitation_probability_max[i] ?? 0,
    code: data.daily.weather_code[i],
  }));
}

// 3. How much 1 TRY is in the local currency
async function getExchangeRate(currency) {
  const url = `https://api.frankfurter.dev/v1/latest?base=TRY&symbols=${currency}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Currency not supported");
  const data = await response.json();
  return { rate: data.rates[currency], date: data.date };
}

// 4. Public holidays that fall inside the trip
async function getHolidays(countryCode, startDate, endDate) {
  // The trip can cross the new year, so ask for both years if needed
  const years = [...new Set([startDate.slice(0, 4), endDate.slice(0, 4)])];
  let holidays = [];

  for (const year of years) {
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`);
    if (response.status !== 200) throw new Error("Country not supported");
    holidays = holidays.concat(await response.json());
  }

  // ISO dates can be compared as text: "2026-12-25" >= "2026-12-20"
  return holidays.filter((day) => day.date >= startDate && day.date <= endDate);
}

// =========================================================
// Recommendation engine
//
// Every rule gives POINTS to a product and adds a REASON.
// A product can get points from several rules, e.g. sunscreen:
//   hot weather (+3) + beach trip (+2) = 5 points.
// Total points decide the group:
//   3+ = Must have, 2 = Recommended, 1 = Nice to have
// =========================================================
function buildPackingList(trip, weather, countryInfo) {
  const scores = {}; // { productId: { points, reasons: [] } }

  function suggest(id, points, reason) {
    if (!scores[id]) scores[id] = { points: 0, reasons: [] };
    scores[id].points += points;
    scores[id].reasons.push(reason);
  }

  const { days, type, children, flightKm } = trip;
  const isAbroad = trip.countryCode !== "TR";
  const longFlight = flightKm >= 2500; // about 3.5+ hours
  const hasChildren = children > 0;

  // ---------- 1. Basics: bag, organisation, battery ----------
  // (business trips use the laptop backpack, so they get a suitcase instead)
  if (days <= 4 && type !== "business") suggest("travel-backpack", 3, `${days} days: a cabin backpack is enough`);
  else if (days <= 9) suggest("cabin-suitcase", 3, `${days} days: a cabin suitcase fits everything`);
  else suggest("large-suitcase", 3, `${days} days: you need a large suitcase`);
  if (days <= 3 && type !== "business") suggest("duffel-bag", 1, "Weekend trip: a soft bag is enough");

  suggest("packing-cubes", days >= 5 ? 2 : 1, `Keeps ${days} days of clothes organised`);
  suggest("power-bank", 2, "Maps and photos drain your battery");
  if (days >= 4) suggest("toiletry-bag", days >= 7 ? 2 : 1, "Keep bathroom items in one place");

  // ---------- 2. Plug type ----------
  if (!countryInfo) {
    suggest("universal-adapter", 2, "Plug type unknown, a universal adapter is the safe choice");
  } else if (needsAdapter(countryInfo.plugs)) {
    suggest("universal-adapter", 3, `Sockets in ${trip.country} are type ${countryInfo.plugs.join("/")}`);
  }

  // ---------- 3. Weather (only if the forecast was loaded) ----------
  if (weather) {
    const maxTemp = Math.max(...weather.map((d) => d.max));
    const minTemp = Math.min(...weather.map((d) => d.min));
    const rainiest = weather.reduce((a, b) => (b.rain > a.rain ? b : a));
    const rainyDays = weather.filter((d) => d.rain >= 50).length;
    const hasSnow = weather.some((d) => describeWeather(d.code).text.includes("Snow"));

    // Rain (in hot weather a jacket is too warm, an umbrella is better)
    const tropical = maxTemp >= 28;
    if (rainiest.rain >= 60) {
      suggest("rain-jacket", tropical ? 1 : 3, `${rainiest.rain}% rain chance on ${prettyDate(rainiest.date)}`);
    } else if (rainiest.rain >= 40) {
      suggest("rain-jacket", tropical ? 1 : 2, `Up to ${rainiest.rain}% rain chance`);
    }
    if (rainiest.rain >= 30) {
      const bonus = type === "city" || type === "business" || tropical ? 1 : 0;
      const reason = tropical ? `Warm rain showers (${rainyDays} rainy days)` : `${rainyDays} rainy day(s) expected`;
      suggest("travel-umbrella", (rainiest.rain >= 60 ? 2 : 1) + bonus, reason);
    }

    // Cold
    if (minTemp <= 0) {
      suggest("down-jacket", 3, `Freezing temperatures: ${minTemp}°C`);
      suggest("thermal-set", 3, `Freezing nights: ${minTemp}°C`);
    } else if (minTemp <= 5) {
      suggest("down-jacket", 2, `Cold days: down to ${minTemp}°C`);
      suggest("thermal-set", 2, `Temperatures drop to ${minTemp}°C`);
    }
    if (minTemp <= 8 && type !== "ski") suggest("beanie-gloves", 2, `Cold mornings: ${minTemp}°C`);
    if (minTemp <= 2) suggest("neck-gaiter", 2, "Cold wind on your neck and face");
    if (minTemp <= -2) suggest("hand-warmers", 2, `Very cold: ${minTemp}°C`);
    if (minTemp <= 5) suggest("compression-bags", 2, "Bulky winter clothes need space");

    // Heat and sun
    if (maxTemp >= 25) suggest("sunscreen", 3, `Strong sun: up to ${maxTemp}°C`);
    else if (maxTemp >= 20) suggest("sunscreen", 2, `Sunny days: up to ${maxTemp}°C`);
    if (maxTemp >= 22) suggest("sunglasses", 2, "Bright sunny days");
    if (hasSnow) suggest("sunglasses", 2, "Sun on snow is very bright");
    if (maxTemp >= 26) suggest("sun-hat", 2, `Protect your head at ${maxTemp}°C`);
    if (maxTemp >= 30) suggest("mini-fan", 3, `Very hot: ${maxTemp}°C`);
    else if (maxTemp >= 27) suggest("mini-fan", 1, `Warm days: ${maxTemp}°C`);
    if (maxTemp >= 18 && (type === "nature" || type === "beach")) {
      suggest("insect-repellent", 2, "Mosquitoes are active in warm weather");
    }
  }

  // ---------- 4. Trip type ----------
  if (type === "city") {
    suggest("anti-theft-bag", 3, "Crowded streets: keep phone and wallet safe");
    suggest("water-bottle", 1, "Refill while walking all day");
  }
  if (type === "beach") {
    suggest("beach-towel", 3, "Beach trip");
    suggest("flip-flops", 3, "Beach and pool");
    suggest("beach-bag", 2, "Carry towels and wet swimwear");
    suggest("phone-pouch", 2, "Take photos in the water");
    suggest("snorkel-set", 1, "Explore the sea");
    suggest("sunscreen", 2, "Sun reflects from sea and sand");
    suggest("sunglasses", 1, "Beach trip");
    suggest("sun-hat", 1, "Beach trip");
  }
  if (type === "ski") {
    suggest("ski-goggles", 3, "Protect your eyes from wind and snow");
    suggest("ski-helmet", 3, "Safety on the slopes");
    suggest("ski-gloves", 3, "Waterproof hands all day in the snow");
    suggest("ski-socks", 2, "Warm, padded feet in ski boots");
    suggest("thermal-set", 2, "Wear it under your ski clothes");
    suggest("neck-gaiter", 2, "Cold wind on the lift");
    suggest("hand-warmers", 1, "Long hours on the slopes");
    suggest("sunscreen", 2, "UV is stronger in the mountains");
    suggest("compression-bags", 1, "Ski clothes are bulky");
  }
  if (type === "business") {
    suggest("garment-bag", 3, "Carry your suit without creases");
    suggest("laptop-backpack", 3, "Laptop and documents in one bag");
    suggest("travel-steamer", 2, "Look sharp in meetings");
    suggest("cable-organiser", 2, "Chargers and cables in one pouch");
    suggest("power-bank", 1, "Keep your phone on between meetings");
  }
  if (type === "nature") {
    suggest("hiking-boots", 3, "Rocky and muddy trails");
    suggest("water-bottle", 3, "Stay hydrated on trails");
    suggest("headlamp", 3, "Early starts and evenings at camp");
    suggest("trekking-poles", 2, "Easier on your knees on steep paths");
    suggest("first-aid", 2, "Outdoor activities");
    suggest("sleeping-bag", 1, "If you plan to camp");
    suggest("power-bank", 1, "No sockets on the trail");
    suggest("rain-jacket", 1, "Mountain weather changes fast");
  }

  // ---------- 5. Travel abroad and the flight ----------
  if (isAbroad) {
    suggest("passport-wallet", 3, "Keep passport and boarding pass safe");
    suggest("bottle-set", 2, "Airport rule: liquids max 100 ml");
    suggest("neck-pillow", longFlight ? 2 : 1, "Comfort on the flight");
    suggest("sleep-kit", 1, "Sleep on the plane and in noisy hotels");
    if (days >= 5) suggest("tsa-lock", 2, "Checked bag: lock it, security can still open it");
    if (days >= 5) suggest("luggage-tracker", days >= 10 ? 2 : 1, "Know where your checked bag is");
    if (days >= 7) suggest("luggage-scale", 1, "Avoid overweight fees on the way back");
  }
  if (longFlight) {
    const hours = Math.round(flightKm / 800 + 0.5);
    suggest("compression-socks", 3, `About ${hours} hours flight: protect your legs`);
    suggest("nc-headphones", 2, `Block engine noise for ${hours} hours`);
    suggest("travel-blanket", 1, "Planes are cold on long flights");
  }

  // ---------- 6. Travelling with children ----------
  if (hasChildren) {
    suggest("kids-activity-kit", 3, "Keep children busy on the journey");
    if (isAbroad) suggest("kids-headphones", 3, "Cartoons on the plane, safe volume");
    if (type === "city" || type === "beach") suggest("travel-stroller", 2, "Long walking days with a child");
    suggest("first-aid", 1, "Travelling with children");
  }

  // ---------- 7. Long trips ----------
  if (days >= 5) suggest("first-aid", 2, "Longer trip: be ready for small problems");
  if (days >= 7) suggest("laundry-sheets", days >= 10 ? 3 : 2, "Wash clothes and pack less");

  // ---------- 8. Quantities + sorted list ----------
  const people = trip.adults + children;
  return Object.entries(scores)
    .map(([id, score]) => {
      let qty = 1;
      if (PER_PERSON.includes(id)) qty = people;
      if (PER_ADULT.includes(id)) qty = trip.adults;
      if (PER_CHILD.includes(id)) qty = children;
      return { id: id, points: score.points, reasons: score.reasons, qty: qty };
    })
    .sort((a, b) => b.points - a.points);
}

// =========================================================
// Drawing the result
// =========================================================

function weatherHTML(weather) {
  if (!weather) {
    return `<p class="form-message error">Weather forecast could not be loaded.</p>`;
  }
  return `
    <h3 class="trip-section-title">Weather forecast</h3>
    <div class="weather-strip">
      ${weather
        .map((day) => {
          const w = describeWeather(day.code);
          return `
            <div class="weather-day">
              <div class="muted">${prettyDate(day.date)}</div>
              ${svgIcon(w.icon, `w-icon w-${w.icon}`)}
              <div class="w-temp"><strong>${day.max}°</strong> <span class="muted">${day.min}°</span></div>
              <small class="muted">${w.text}</small>
              <small class="w-rain ${day.rain >= 50 ? "high" : ""}">Rain ${day.rain}%</small>
            </div>`;
        })
        .join("")}
    </div>`;
}

function currencyCardHTML(trip, countryInfo, exchange) {
  if (trip.countryCode === "TR") {
    return `<div class="info-card"><h4>${svgIcon("coins")}Currency</h4><p>Domestic trip, you pay in Turkish Lira.</p></div>`;
  }
  if (!countryInfo || !exchange) {
    const code = countryInfo ? countryInfo.currency : "local currency";
    return `<div class="info-card"><h4>${svgIcon("coins")}Currency</h4><p>Live rate for ${code} is not available.</p></div>`;
  }
  const currency = countryInfo.currency;
  const tlFor100 = (100 / exchange.rate).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  return `
    <div class="info-card">
      <h4>${svgIcon("coins")}Currency: ${currency}</h4>
      <p><strong>100 ${currency} = ${tlFor100} ₺</strong></p>
      <p class="muted">1 ₺ = ${exchange.rate} ${currency}<br>Rate date: ${exchange.date}</p>
    </div>`;
}

function plugCardHTML(trip, countryInfo) {
  if (!countryInfo) {
    return `<div class="info-card"><h4>${svgIcon("plug")}Power plugs</h4><p>No plug information for ${trip.country}.</p></div>`;
  }
  const adapter = needsAdapter(countryInfo.plugs);
  const voltageNote =
    countryInfo.voltage < 200
      ? `<p class="muted">${countryInfo.voltage} V: check that your devices support it.</p>`
      : `<p class="muted">${countryInfo.voltage} V, same as Turkey.</p>`;
  return `
    <div class="info-card">
      <h4>${svgIcon("plug")}Power plugs: type ${countryInfo.plugs.join(", ")}</h4>
      <p>${adapter ? "<strong>You need an adapter.</strong>" : "Your Turkish plugs will fit."}</p>
      ${voltageNote}
    </div>`;
}

function holidayCardHTML(holidays) {
  if (holidays === null) {
    return `<div class="info-card"><h4>${svgIcon("calendar")}Public holidays</h4><p class="muted">Holiday data is not available for this country.</p></div>`;
  }
  if (holidays.length === 0) {
    return `<div class="info-card"><h4>${svgIcon("calendar")}Public holidays</h4><p>No public holidays during your trip.</p></div>`;
  }
  return `
    <div class="info-card">
      <h4>${svgIcon("calendar")}Public holidays</h4>
      <ul>${holidays.map((h) => `<li>${prettyDate(h.date)}: ${h.name}</li>`).join("")}</ul>
      <p class="muted">Some shops and museums may be closed.</p>
    </div>`;
}

// One row of the packing list
function packItemHTML(item, checked) {
  const product = getProductById(item.id);
  const qtyText = item.qty > 1 ? `<span class="qty-tag">× ${item.qty}</span>` : "";
  return `
    <label class="pack-item">
      <input type="checkbox" ${checked ? "checked" : ""}
             data-id="${product.id}" data-price="${product.price}" data-qty="${item.qty}">
      ${productImageHTML(product)}
      <div>
        <a class="pack-name" href="product-detail.html?id=${product.id}">${product.name}</a>${qtyText}
        <div class="pack-reason">${item.reasons.join(" · ")}</div>
      </div>
      <span class="pack-price">${formatPrice(product.price * item.qty)}</span>
    </label>`;
}

// Packing list split into priority groups
function packingListHTML(packingList) {
  const groupsHTML = PRIORITY_GROUPS.map((group, index) => {
    // Items whose points fit this group (and not a higher one)
    const higher = index === 0 ? Infinity : PRIORITY_GROUPS[index - 1].minScore;
    const items = packingList.filter((item) => item.points >= group.minScore && item.points < higher);
    if (items.length === 0) return "";

    return `
      <div class="pack-group-title">
        <span><span class="priority-dot" style="background:${group.color}"></span>${group.title}</span>
        <small>${items.length} items</small>
      </div>
      ${items.map((item) => packItemHTML(item, group.checked)).join("")}`;
  }).join("");

  return `
    <h3 class="trip-section-title">Your packing list</h3>
    <p class="muted pack-intro">Each item is scored by your weather, destination and trip type.
      "Nice to have" items are not selected by default.</p>
    <div class="pack-list">
      ${groupsHTML}
      <div class="pack-footer">
        <span><span class="muted" id="pack-count"></span> <strong id="pack-total"></strong></span>
        <button class="btn btn-accent" id="add-all-btn">Add selected to cart</button>
      </div>
    </div>`;
}

// =========================================================
// Main flow
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("trip-form");
  const cityInput = document.getElementById("city");
  const startInput = document.getElementById("start-date");
  const daysInput = document.getElementById("days");
  const adultsInput = document.getElementById("adults");
  const childrenInput = document.getElementById("children");
  const result = document.getElementById("trip-result");
  const planButton = document.getElementById("plan-btn");

  const getTripType = () => document.querySelector('input[name="trip-type"]:checked').value;

  // Allowed dates: today ... today + 15
  const today = toISODate(new Date());
  const lastForecastDay = addDays(today, FORECAST_DAYS - 1);
  startInput.min = today;
  startInput.max = lastForecastDay;
  startInput.value = addDays(today, 1);

  // ---------- Form validation ----------
  function validate() {
    let ok = true;
    const setError = (id, message) => {
      document.getElementById(id).textContent = message;
      if (message) ok = false;
    };

    const city = cityInput.value.trim();
    const days = Number(daysInput.value);
    const adults = Number(adultsInput.value);
    const children = Number(childrenInput.value);
    const start = startInput.value;

    setError("city-error", city.length < 2 ? "Please enter a city name." : "");
    setError("days-error", !Number.isInteger(days) || days < 1 || days > 14 ? "1 to 14 days." : "");
    setError("adults-error", !Number.isInteger(adults) || adults < 1 || adults > 6 ? "1 to 6." : "");
    setError("children-error", !Number.isInteger(children) || children < 0 || children > 4 ? "0 to 4." : "");

    if (!start || start < today) {
      setError("date-error", "Choose today or a later date.");
    } else if (Number.isInteger(days) && days >= 1 && addDays(start, days - 1) > lastForecastDay) {
      setError("date-error", `Trip must end by ${prettyDate(lastForecastDay)} (forecast limit).`);
    } else {
      setError("date-error", "");
    }

    cityInput.classList.toggle("invalid", city.length < 2);
    return ok;
  }

  // ---------- Plan the trip ----------
  async function planTrip() {
    if (!validate()) return;

    const days = Number(daysInput.value);
    const adults = Number(adultsInput.value);
    const children = Number(childrenInput.value);
    const type = getTripType();
    const startDate = startInput.value;
    const endDate = addDays(startDate, days - 1);

    planButton.disabled = true;
    result.innerHTML = `<p class="loading"><span class="spinner"></span>Checking weather, currency and holidays...</p>`;

    try {
      // Step 1: find the city (needed for all other requests)
      const place = await findCity(cityInput.value.trim());
      if (!place) {
        result.innerHTML = `<p class="form-message error" style="margin-top:20px">City not found. Please check the spelling.</p>`;
        return;
      }

      const countryInfo = COUNTRY_INFO[place.countryCode] || null;
      const trip = {
        city: place.name,
        country: place.country,
        countryCode: place.countryCode,
        days: days,
        adults: adults,
        children: children,
        type: type,
        startDate: startDate,
        // Straight-line distance from Istanbul (0 for domestic trips)
        flightKm: place.countryCode === "TR" ? 0 : distanceKm(HOME_CITY, place),
      };

      // Step 2: run the other API calls at the same time.
      // allSettled = if one API fails, we still show the others.
      const needRate = countryInfo && countryInfo.currency !== "TRY";
      const [weatherRes, rateRes, holidayRes] = await Promise.allSettled([
        getWeather(place, startDate, endDate),
        needRate ? getExchangeRate(countryInfo.currency) : Promise.resolve(null),
        getHolidays(place.countryCode, startDate, endDate),
      ]);

      const weather = weatherRes.status === "fulfilled" ? weatherRes.value : null;
      const exchange = rateRes.status === "fulfilled" ? rateRes.value : null;
      const holidays = holidayRes.status === "fulfilled" ? holidayRes.value : null;

      // Step 3: build the packing list and draw everything
      const packingList = buildPackingList(trip, weather, countryInfo);

      result.innerHTML = `
        <div class="trip-header">
          <img src="https://flagcdn.com/w80/${place.countryCode.toLowerCase()}.png" alt="Flag of ${place.country}">
          <div>
            <h2>${place.name}, ${place.country}</h2>
            <p class="muted">${prettyDate(startDate)} – ${prettyDate(endDate)} · ${days} days</p>
            <div class="trip-tags">
              <span class="badge">${TRIP_TYPES[type]}</span>
              <span class="badge">${svgIcon("people")}${adults} adult${adults > 1 ? "s" : ""}${
                children ? `, ${children} child${children > 1 ? "ren" : ""}` : ""
              }</span>
              ${trip.flightKm ? `<span class="badge">${svgIcon("plane")}≈ ${trip.flightKm.toLocaleString("en-US")} km from ${HOME_CITY.name}</span>` : ""}
            </div>
          </div>
        </div>
        ${weatherHTML(weather)}
        <div class="info-cards">
          ${currencyCardHTML(trip, countryInfo, exchange)}
          ${plugCardHTML(trip, countryInfo)}
          ${holidayCardHTML(holidays)}
        </div>
        ${packingListHTML(packingList)}`;

      setupPackingList();

      // Remember the trip for the home page
      saveData(KEYS.lastTrip, trip);
    } catch (error) {
      result.innerHTML = `<p class="form-message error" style="margin-top:20px">Something went wrong. Check your internet connection and try again.</p>`;
    } finally {
      planButton.disabled = false;
    }
  }

  // ---------- Checkboxes + "Add selected to cart" ----------
  function setupPackingList() {
    const checkboxes = result.querySelectorAll(".pack-item input");
    const totalText = document.getElementById("pack-total");

    function updateTotal() {
      let total = 0;
      let selected = 0;
      checkboxes.forEach((box) => {
        if (box.checked) {
          total += Number(box.dataset.price) * Number(box.dataset.qty);
          selected++;
        }
      });
      document.getElementById("pack-count").textContent = `${selected} selected ·`;
      totalText.textContent = formatPrice(total);
    }

    checkboxes.forEach((box) => box.addEventListener("change", updateTotal));
    updateTotal();

    document.getElementById("add-all-btn").addEventListener("click", () => {
      const cart = getCart();
      let count = 0;

      checkboxes.forEach((box) => {
        if (!box.checked) return;
        const qty = Number(box.dataset.qty);
        const item = cart.find((entry) => entry.id === box.dataset.id);
        if (item) item.qty += qty;
        else cart.push({ id: box.dataset.id, qty: qty });
        count += qty;
      });

      if (count === 0) {
        showToast("Select at least one item.");
        return;
      }
      saveCart(cart);
      showToast(`${count} items added to cart`);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault(); // stop the page from reloading
    planTrip();
  });

  // Values from the URL (home page form): trip.html?city=London&type=beach
  const params = new URLSearchParams(window.location.search);
  const typeFromUrl = params.get("type");
  if (typeFromUrl && TRIP_TYPES[typeFromUrl]) {
    document.querySelector(`input[name="trip-type"][value="${typeFromUrl}"]`).checked = true;
  }
  if (params.get("city")) {
    cityInput.value = params.get("city");
    planTrip();
  }
});
