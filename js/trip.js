// =========================================================
// Trip Planner (main feature of RotaKit)
//
// APIs used (all free, no API key needed):
//  1. Open-Meteo Geocoding  -> city name to coordinates + country
//  2. Open-Meteo Forecast   -> daily weather for the trip dates
//                              (temperature, rain, UV index, wind)
//  3. ExchangeRate-API      -> exchange rate TRY -> local currency
//     (Frankfurter as backup)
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

// Icon of each trip type (icons.js)
const TRIP_ICONS = {
  city: "building-2",
  beach: "tree-palm",
  ski: "mountain-snow",
  business: "briefcase",
  nature: "footprints",
};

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
  { key: "must", title: "Must have", minScore: 3, color: "#d64545" },
  { key: "recommended", title: "Recommended", minScore: 2, color: "#f2994a" },
  { key: "optional", title: "Nice to have", minScore: 1, color: "#8a97ab" },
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

// ---------- Weather code -> icon name (icons.js) and text ----------
function describeWeather(code) {
  if (code === 0) return { icon: "sun", text: "Clear" };
  if (code <= 3) return { icon: "cloud-sun", text: "Cloudy" };
  if (code === 45 || code === 48) return { icon: "cloud-fog", text: "Fog" };
  if (code >= 51 && code <= 57) return { icon: "cloud-drizzle", text: "Drizzle" };
  if (code >= 61 && code <= 67) return { icon: "cloud-rain", text: "Rain" };
  if (code >= 71 && code <= 77) return { icon: "snowflake", text: "Snow" };
  if (code >= 80 && code <= 82) return { icon: "cloud-rain-wind", text: "Showers" };
  if (code === 85 || code === 86) return { icon: "cloud-snow", text: "Snow showers" };
  if (code >= 95) return { icon: "cloud-lightning", text: "Thunderstorm" };
  return { icon: "thermometer", text: "Unknown" };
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
    `,uv_index_max,wind_speed_10m_max` +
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
    uv: Math.round(data.daily.uv_index_max[i] ?? 0), // 0-11+, 6+ is high
    wind: Math.round(data.daily.wind_speed_10m_max[i] ?? 0), // km/h
  }));
}

// 3. How much 1 TRY is in the local currency
//    Main API: ExchangeRate-API (160+ currencies, also AED, EGP, GEL, AZN...)
//    Backup:   Frankfurter (about 30 currencies), if the main API does not answer
async function getExchangeRate(currency) {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/TRY");
    const data = await response.json();
    if (data.result === "success" && data.rates[currency]) {
      const date = toISODate(new Date(data.time_last_update_unix * 1000));
      return { rate: data.rates[currency], date: date, source: "ExchangeRate-API" };
    }
  } catch (error) {
    // main API failed: try the backup below
  }

  const url = `https://api.frankfurter.dev/v1/latest?base=TRY&symbols=${currency}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Currency not supported");
  const data = await response.json();
  return { rate: data.rates[currency], date: data.date, source: "Frankfurter" };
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

  const { days, types, children, flightKm } = trip;
  const isAbroad = trip.countryCode !== "TR";
  const longFlight = flightKm >= 2500; // about 3.5+ hours
  const hasChildren = children > 0;

  // ---------- 1. Basics: bag, organisation, battery ----------
  // (business trips use the laptop backpack, so they get a suitcase instead)
  if (days <= 4 && !types.includes("business")) suggest("travel-backpack", 3, `${days} days: a cabin backpack is enough`);
  else if (days <= 9) suggest("cabin-suitcase", 3, `${days} days: a cabin suitcase fits everything`);
  else suggest("large-suitcase", 3, `${days} days: you need a large suitcase`);
  if (days <= 3 && !types.includes("business")) suggest("duffel-bag", 1, "Weekend trip: a soft bag is enough");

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
  // Points depend on HOW MANY days have the weather, not only the worst day:
  //   half of the trip or more -> 3, a quarter or more -> 2, fewer days -> 1
  if (weather) {
    const totalDays = weather.length;
    const countDays = (test) => weather.filter(test).length;
    const dayPoints = (count) => (count >= totalDays / 2 ? 3 : count >= totalDays / 4 ? 2 : 1);
    const daysText = (count) => `${count} of ${totalDays} days`;

    const maxTemp = Math.max(...weather.map((d) => d.max));
    const minTemp = Math.min(...weather.map((d) => d.min));
    const maxRain = Math.max(...weather.map((d) => d.rain));
    const maxUv = Math.max(...weather.map((d) => d.uv));
    const maxWind = Math.max(...weather.map((d) => d.wind));

    const rainyDays = countDays((d) => d.rain >= 50);
    const coldDays = countDays((d) => d.min <= 5);
    const freezingDays = countDays((d) => d.min <= 0);
    const hotDays = countDays((d) => d.max >= 28);
    const highUvDays = countDays((d) => d.uv >= 6); // UV 6+ = high (WHO scale)
    const windyDays = countDays((d) => d.wind >= 40); // 40+ km/h = strong wind
    const hasSnow = weather.some((d) => describeWeather(d.code).text.includes("Snow"));

    // Rain (in hot weather a jacket is too warm, an umbrella is better)
    const tropical = maxTemp >= 28;
    if (rainyDays > 0) {
      const reason = `Rain likely on ${daysText(rainyDays)}`;
      suggest("rain-jacket", tropical ? 1 : dayPoints(rainyDays), reason);
      const bonus = types.includes("city") || types.includes("business") || tropical ? 1 : 0;
      suggest("travel-umbrella", Math.min(dayPoints(rainyDays) + bonus, 3), reason);
    } else if (maxRain >= 30) {
      suggest("travel-umbrella", 1, `Small chance of showers (up to ${maxRain}%)`);
    }

    // Wind: an umbrella is useless, a jacket and a neck gaiter help
    if (windyDays > 0) {
      suggest("rain-jacket", 1, `Strong wind up to ${maxWind} km/h`);
      if (minTemp <= 10) suggest("neck-gaiter", dayPoints(windyDays), `Cold wind on ${daysText(windyDays)}`);
    }

    // Cold
    if (coldDays > 0) {
      const extra = freezingDays > 0 ? 1 : 0; // below 0°C counts more
      const reason = `Cold on ${daysText(coldDays)}, down to ${minTemp}°C`;
      suggest("down-jacket", Math.min(dayPoints(coldDays) + extra, 3), reason);
      suggest("thermal-set", Math.min(dayPoints(coldDays) + extra, 3), reason);
      suggest("compression-bags", 2, "Bulky winter clothes need space");
    }
    if (minTemp <= 8 && !types.includes("ski")) suggest("beanie-gloves", 2, `Cold mornings: ${minTemp}°C`);
    if (minTemp <= 2) suggest("neck-gaiter", 2, "Cold air on your neck and face");
    if (minTemp <= -2) suggest("hand-warmers", 2, `Very cold: ${minTemp}°C`);

    // Sun: sunscreen follows the real UV index, not the temperature
    if (highUvDays > 0) {
      suggest("sunscreen", dayPoints(highUvDays), `High UV (up to ${maxUv}) on ${daysText(highUvDays)}`);
      suggest("sunglasses", 2, `Strong sun: UV up to ${maxUv}`);
    } else if (maxUv >= 3) {
      suggest("sunscreen", 1, `Moderate UV (up to ${maxUv})`);
    }
    if (hasSnow) suggest("sunglasses", 2, "Sun on snow is very bright");

    // Heat
    if (hotDays > 0) {
      suggest("sun-hat", Math.min(dayPoints(hotDays), 2), `Hot (28°C+) on ${daysText(hotDays)}`);
      suggest("mini-fan", dayPoints(hotDays), `Up to ${maxTemp}°C on ${daysText(hotDays)}`);
    }
    if (maxTemp >= 18 && (types.includes("nature") || types.includes("beach"))) {
      suggest("insect-repellent", 2, "Mosquitoes are active in warm weather");
    }
  }

  // ---------- 4. Trip types (one or more) ----------
  if (types.includes("city")) {
    suggest("anti-theft-bag", 3, "Crowded streets: keep phone and wallet safe");
    suggest("water-bottle", 1, "Refill while walking all day");
  }
  if (types.includes("beach")) {
    suggest("beach-towel", 3, "Beach trip");
    suggest("flip-flops", 3, "Beach and pool");
    suggest("beach-bag", 2, "Carry towels and wet swimwear");
    suggest("phone-pouch", 2, "Take photos in the water");
    suggest("snorkel-set", 1, "Explore the sea");
    suggest("sunscreen", 2, "Sun reflects from sea and sand");
    suggest("sunglasses", 1, "Beach trip");
    suggest("sun-hat", 1, "Beach trip");
  }
  if (types.includes("ski")) {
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
  if (types.includes("business")) {
    suggest("garment-bag", 3, "Carry your suit without creases");
    suggest("laptop-backpack", 3, "Laptop and documents in one bag");
    suggest("travel-steamer", 2, "Look sharp in meetings");
    suggest("cable-organiser", 2, "Chargers and cables in one pouch");
    suggest("power-bank", 1, "Keep your phone on between meetings");
  }
  if (types.includes("nature")) {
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
    if (types.includes("city") || types.includes("beach")) suggest("travel-stroller", 2, "Long walking days with a child");
    suggest("first-aid", 1, "Travelling with children");
  }

  // ---------- 7. Long trips ----------
  if (days >= 5) suggest("first-aid", 2, "Longer trip: be ready for small problems");
  if (days >= 7) suggest("laundry-sheets", days >= 10 ? 3 : 2, "Wash clothes and pack less");

  // ---------- 8. What other travellers found useful (Community page) ----------
  // A product that most travellers on the same trip type marked "useful" gets +1
  const votes = communityVotes(types);
  Object.keys(votes).forEach((id) => {
    const { useful, total } = votes[id];
    if (useful > 0 && useful / total >= 0.5) {
      suggest(id, 1, `${useful} traveller${useful > 1 ? "s" : ""} found it useful on similar trips`);
    }
  });

  // ---------- 9. Quantities + sorted list ----------
  const people = trip.adults + children;
  return Object.entries(scores)
    .map(([id, score]) => {
      let qty = 1;
      if (PER_PERSON.includes(id)) qty = people;
      if (PER_ADULT.includes(id)) qty = trip.adults;
      if (PER_CHILD.includes(id)) qty = children;
      return { id: id, points: score.points, reasons: score.reasons, qty: qty };
    })
    // Most points first. Same points: better customer rating first (reviews)
    .sort((a, b) => b.points - a.points || getRating(b.id).average - getRating(a.id).average);
}

// =========================================================
// Which items are selected at the start
//  - items already in the cart are not selected again
//  - no budget: "Must have" and "Recommended" items are selected
//  - budget: best items first, until the budget is full
// =========================================================
function chooseItems(packingList, budget) {
  const cart = getCart();
  let total = 0;

  packingList.forEach((item) => {
    const cost = getProductById(item.id).price * item.qty;
    item.inCart = cart.some((entry) => entry.id === item.id);

    if (item.inCart || item.points < 2) {
      item.selected = false;
    } else if (budget) {
      item.selected = total + cost <= budget;
      if (item.selected) total += cost;
    } else {
      item.selected = true;
    }
  });

  // How many recommended items did not fit into the budget
  return packingList.filter((item) => !item.inCart && item.points >= 2 && !item.selected).length;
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
              <div class="w-icon">${icon(w.icon)}</div>
              <div><strong>${day.max}°</strong> / ${day.min}°</div>
              <small class="muted">${w.text} · ${icon("droplets")} ${day.rain}%</small>
              <small class="muted">UV ${day.uv} · ${icon("wind")} ${day.wind} km/h</small>
            </div>`;
        })
        .join("")}
    </div>`;
}

function currencyCardHTML(trip, countryInfo, exchange) {
  if (trip.countryCode === "TR") {
    return `<div class="info-card"><h4>${icon("banknote")} Currency</h4><p>Domestic trip, you pay in Turkish Lira.</p></div>`;
  }
  if (!countryInfo || !exchange) {
    const code = countryInfo ? countryInfo.currency : "local currency";
    return `<div class="info-card"><h4>${icon("banknote")} Currency</h4><p>Live rate for ${code} is not available.</p></div>`;
  }
  const currency = countryInfo.currency;
  const tlFor100 = (100 / exchange.rate).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  return `
    <div class="info-card">
      <h4>${icon("banknote")} Currency: ${currency}</h4>
      <p><strong>100 ${currency} = ${tlFor100} ₺</strong></p>
      <p class="muted">1 ₺ = ${exchange.rate} ${currency}<br>Rate date: ${exchange.date}</p>
      ${exchange.source === "ExchangeRate-API"
        ? `<small class="muted"><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></small>`
        : ""}
    </div>`;
}

function plugCardHTML(trip, countryInfo) {
  if (!countryInfo) {
    return `<div class="info-card"><h4>${icon("plug")} Power plugs</h4><p>No plug information for ${trip.country}.</p></div>`;
  }
  const adapter = needsAdapter(countryInfo.plugs);
  const voltageNote =
    countryInfo.voltage < 200
      ? `<p class="muted">${icon("triangle-alert")} ${countryInfo.voltage} V: check that your devices support it.</p>`
      : `<p class="muted">${countryInfo.voltage} V, same as Turkey.</p>`;
  return `
    <div class="info-card">
      <h4>${icon("plug")} Power plugs: type ${countryInfo.plugs.join(", ")}</h4>
      <p>${adapter ? "<strong>You need an adapter.</strong>" : `Your Turkish plugs will fit. ${icon("check")}`}</p>
      ${voltageNote}
    </div>`;
}

function holidayCardHTML(holidays) {
  if (holidays === null) {
    return `<div class="info-card"><h4>${icon("calendar-days")} Public holidays</h4><p class="muted">Holiday data is not available for this country.</p></div>`;
  }
  if (holidays.length === 0) {
    return `<div class="info-card"><h4>${icon("calendar-days")} Public holidays</h4><p>No public holidays during your trip.</p></div>`;
  }
  return `
    <div class="info-card">
      <h4>${icon("calendar-days")} Public holidays</h4>
      <ul>${holidays.map((h) => `<li>${prettyDate(h.date)}: ${h.name}</li>`).join("")}</ul>
      <p class="muted">Some shops and museums may be closed.</p>
    </div>`;
}

// One row of the packing list
function packItemHTML(item) {
  const product = getProductById(item.id);
  const qtyText = item.qty > 1 ? `<span class="qty-tag">× ${item.qty}</span>` : "";
  const cartTag = item.inCart ? `<span class="in-cart-tag">${icon("check")} Already in your cart</span>` : "";
  return `
    <label class="pack-item">
      <input type="checkbox" ${item.selected ? "checked" : ""}
             data-id="${product.id}" data-price="${product.price}" data-qty="${item.qty}">
      ${productImageHTML(product)}
      <div>
        <a class="pack-name" href="product-detail.html?id=${product.id}">${product.name}</a>${qtyText}${cartTag}
        <div class="pack-rating" data-rating="${product.id}">${ratingHTML(product.id)}</div>
        <div class="pack-reason">${item.reasons.join(" · ")}</div>
      </div>
      <span class="pack-price">${formatPrice(product.price * item.qty)}</span>
    </label>`;
}

// Packing list split into priority groups
function packingListHTML(packingList, budget, notFitting) {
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
      ${items.map((item) => packItemHTML(item)).join("")}`;
  }).join("");

  // Text about the budget, e.g. "Budget: ₺3.000 · 2 recommended items did not fit"
  let budgetText = "";
  if (budget) {
    budgetText = `<p class="muted" style="margin-bottom:12px">${icon("wallet")} Budget: <strong>${formatPrice(budget)}</strong>`;
    if (notFitting > 0) budgetText += ` · ${notFitting} recommended item(s) did not fit, you can still tick them.`;
    budgetText += `</p>`;
  }

  return `
    <h3 class="trip-section-title">Your packing list</h3>
    <p class="muted" style="margin-bottom:12px">Each item is scored by your weather, destination and trip types.
      "Nice to have" items and items already in your cart are not selected.</p>
    ${budgetText}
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
  const budgetInput = document.getElementById("budget");
  const result = document.getElementById("trip-result");
  const planButton = document.getElementById("plan-btn");

  // All ticked trip types, e.g. ["city", "beach"]
  const getTripTypes = () =>
    [...document.querySelectorAll('input[name="trip-type"]:checked')].map((box) => box.value);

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
    const budget = budgetInput.value;

    setError("city-error", city.length < 2 ? "Please enter a city name." : "");
    setError("days-error", !Number.isInteger(days) || days < 1 || days > 14 ? "1 to 14 days." : "");
    setError("adults-error", !Number.isInteger(adults) || adults < 1 || adults > 6 ? "1 to 6." : "");
    setError("children-error", !Number.isInteger(children) || children < 0 || children > 4 ? "0 to 4." : "");
    setError("budget-error", budget !== "" && Number(budget) < 100 ? "At least 100 ₺, or leave it empty." : "");
    setError("types-error", getTripTypes().length === 0 ? "Choose at least one trip type." : "");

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
    const types = getTripTypes();
    const budget = Number(budgetInput.value); // 0 = no budget
    const startDate = startInput.value;
    const endDate = addDays(startDate, days - 1);

    planButton.disabled = true;
    result.innerHTML = `<p class="loading"><span class="icon-spin">${icon("loader-circle")}</span> Checking weather, currency and holidays...</p>`;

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
        types: types,
        startDate: startDate,
        latitude: place.latitude, // for the travel map on the profile page
        longitude: place.longitude,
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
      const notFitting = chooseItems(packingList, budget);

      result.innerHTML = `
        <div class="trip-header">
          <img src="https://flagcdn.com/w80/${place.countryCode.toLowerCase()}.png" alt="Flag of ${place.country}">
          <div>
            <h2>${place.name}, ${place.country}</h2>
            <p class="muted">${prettyDate(startDate)} – ${prettyDate(endDate)} · ${days} days</p>
            <div class="trip-tags">
              ${types.map((type) => `<span class="badge">${icon(TRIP_ICONS[type])} ${TRIP_TYPES[type]}</span>`).join("")}
              <span class="badge">${icon("users")} ${adults} adult${adults > 1 ? "s" : ""}${
                children ? `, ${children} child${children > 1 ? "ren" : ""}` : ""
              }</span>
              ${trip.flightKm ? `<span class="badge">${icon("plane")} ≈ ${trip.flightKm.toLocaleString("en-US")} km from ${HOME_CITY.name}</span>` : ""}
            </div>
          </div>
        </div>
        ${weatherHTML(weather)}
        <div class="info-cards">
          ${currencyCardHTML(trip, countryInfo, exchange)}
          ${plugCardHTML(trip, countryInfo)}
          ${holidayCardHTML(holidays)}
        </div>
        ${packingListHTML(packingList, budget, notFitting)}`;

      setupPackingList(budget);

      // Remember the trip for the home page and for "My trips" in the profile
      saveData(KEYS.lastTrip, trip);
      rememberTrip(trip);
    } catch (error) {
      result.innerHTML = `<p class="form-message error" style="margin-top:20px">Something went wrong. Check your internet connection and try again.</p>`;
    } finally {
      planButton.disabled = false;
    }
  }

  // ---------- Checkboxes + "Add selected to cart" ----------
  function setupPackingList(budget) {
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

      // Red text if the user ticks more than the budget
      const overBudget = budget > 0 && total > budget;
      totalText.classList.toggle("over-budget", overBudget);
      if (overBudget) totalText.textContent += " (over budget)";
    }

    checkboxes.forEach((box) => box.addEventListener("change", updateTotal));
    updateTotal();

    document.getElementById("add-all-btn").addEventListener("click", () => {
      const cart = getCart();
      let count = 0;

      // tripId: when the order is completed, the items are added to this trip (trips-data.js)
      const tripId = getCurrentUser() ? loadData(KEYS.activeTrip, null) : null;

      checkboxes.forEach((box) => {
        if (!box.checked) return;
        const qty = Number(box.dataset.qty);
        const item = cart.find((entry) => entry.id === box.dataset.id);
        if (item) {
          item.qty += qty;
          item.tripId = tripId;
        } else {
          cart.push({ id: box.dataset.id, qty: qty, tripId: tripId });
        }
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
  // Several types are separated by commas: type=city,beach
  const params = new URLSearchParams(window.location.search);
  const typesFromUrl = (params.get("type") || "").split(",").filter((type) => TRIP_TYPES[type]);
  if (typesFromUrl.length > 0) {
    document.querySelectorAll('input[name="trip-type"]').forEach((box) => {
      box.checked = typesFromUrl.includes(box.value);
    });
  }
  if (params.get("city")) {
    cityInput.value = params.get("city");
    planTrip();
  }

  // ---------- Background slideshow by trip type ----------
  // Every trip type has its own photos in images/trip (city-1.jpg, city-2.jpg ...).
  // One photo fills the header; every 5 seconds the next one fades in.
  // The photos belong to the type chosen LAST. chosenOrder keeps the order of clicks.
  const PHOTO_COUNT = { city: 6, beach: 6, ski: 6, business: 5, nature: 5 };
  const SLIDE_TIME = 5000;
  const tripBg = document.getElementById("trip-bg");
  const dotsBox = document.getElementById("trip-dots");
  let chosenOrder = getTripTypes(); // types already ticked when the page opens
  let slides = [];
  let current = 0;
  let timer = null;

  // The photo is shown twice: blurred as the background (#trip-bg) and sharp in a frame
  // (#trip-photo). Each place has two layers, so the new photo fades in on top of the old one.
  const makeLayers = (box) => [0, 1].map(() => {
    const img = document.createElement("img");
    img.alt = "";
    box.appendChild(img);
    return img;
  });
  const bgLayers = makeLayers(tripBg);
  const photoLayers = makeLayers(document.getElementById("trip-photo"));
  let front = 0; // which layer is visible now

  // The list of photo paths for one type, e.g. ["images/trip/ski-1.jpg", ...]
  const photosOf = (type) =>
    Array.from({ length: PHOTO_COUNT[type] }, (_, i) => `images/trip/${type}-${i + 1}.jpg`);

  // No type chosen: one photo from each type
  const mixedPhotos = () => Object.keys(PHOTO_COUNT).map((type) => photosOf(type)[0]);

  const showSlide = (index) => {
    current = (index + slides.length) % slides.length;
    const back = 1 - front;
    // When the new photo has loaded, show it in both places and hide the old one
    photoLayers[back].onload = () => {
      [bgLayers, photoLayers].forEach((pair) => {
        pair[back].classList.add("is-visible");
        pair[front].classList.remove("is-visible");
      });
      front = back;
    };
    bgLayers[back].src = slides[current];
    photoLayers[back].src = slides[current];
    // Light up the matching dot
    dotsBox.querySelectorAll("button").forEach((dot, i) => {
      dot.classList.toggle("active", i === current);
    });
    // Load the next photo early, so it is ready when its turn comes
    new Image().src = slides[(current + 1) % slides.length];
  };

  const startTimer = () => {
    clearInterval(timer);
    timer = setInterval(() => showSlide(current + 1), SLIDE_TIME);
  };

  // City break and Beach have a video. The other types use the photo slideshow.
  const tripHeroBox = document.getElementById("trip-hero");
  const videoBoxes = document.querySelectorAll(".trip-video");
  const hasVideo = (type) => Array.from(videoBoxes).some((box) => box.dataset.type === type);

  // Show the video of this type (or none) and pause the others
  const useVideo = (type) => {
    tripHeroBox.classList.toggle("show-video", hasVideo(type));
    videoBoxes.forEach((box) => {
      const video = box.querySelector("video");
      const on = box.dataset.type === type;
      box.classList.toggle("is-on", on);
      if (on) video.play().catch(() => {}); // the browser may block autoplay: the poster stays
      else video.pause();
    });
    if (hasVideo(type)) clearInterval(timer);
  };

  // Start the slideshow again with the photos of the newest type
  const updateBackground = () => {
    const lastType = chosenOrder[chosenOrder.length - 1];
    useVideo(lastType);
    if (hasVideo(lastType)) return;
    slides = lastType ? photosOf(lastType) : mixedPhotos();
    // One dot for each photo; clicking a dot shows that photo
    dotsBox.innerHTML = slides
      .map((_, i) => `<button type="button" aria-label="Photo ${i + 1}"></button>`)
      .join("");
    dotsBox.querySelectorAll("button").forEach((dot, i) => {
      dot.addEventListener("click", () => { showSlide(i); startTimer(); });
    });
    showSlide(0);
    startTimer();
  };

  document.querySelectorAll('input[name="trip-type"]').forEach((box) => {
    box.addEventListener("change", () => {
      chosenOrder = chosenOrder.filter((type) => type !== box.value);
      if (box.checked) chosenOrder.push(box.value); // newest goes to the end
      updateBackground();
    });
  });

  updateBackground();
});
