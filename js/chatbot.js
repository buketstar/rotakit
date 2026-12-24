// =========================================================
// Packing assistant (chatbot) on the Trip Planner page
//
// It is a rule-based chatbot, not an AI: every answer comes
// from the tables below, so we can explain each step.
//   1. The user picks a need with a button (or types a sentence)
//   2. The bot asks for a budget
//   3. The bot shows up to 3 products with "Add to cart" buttons
// If the user planned a trip, the bot knows the city, the days
// and the weather (saved by trip.js in localStorage).
// =========================================================

// ---------- What the user can ask for ----------
// ids: products in order of importance
// words: if a typed message contains one of them, we choose this need
const NEEDS = {
  rain: {
    label: "Rain & cold",
    reason: "Keeps you dry and warm",
    ids: ["travel-umbrella", "rain-jacket", "beanie-gloves", "thermal-set", "neck-gaiter", "down-jacket", "hand-warmers"],
    words: ["rain", "umbrella", "cold", "winter", "jacket", "wet", "warm", "yağmur", "soğuk"],
  },
  sun: {
    label: "Sun & beach",
    reason: "For hot days and the beach",
    ids: ["sunscreen", "sun-hat", "sunglasses", "phone-pouch", "beach-towel", "flip-flops", "mini-fan", "beach-bag", "snorkel-set"],
    words: ["sun", "beach", "hot", "swim", "summer", "sea", "pool", "plaj", "güneş", "deniz"],
  },
  power: {
    label: "Charging & plugs",
    reason: "Power for your phone and devices",
    ids: ["power-bank", "universal-adapter", "cable-organiser", "nc-headphones"],
    words: ["charge", "charger", "battery", "plug", "adapter", "socket", "phone", "cable", "şarj", "priz"],
  },
  flight: {
    label: "Flight comfort",
    reason: "Makes a long flight easier",
    ids: ["neck-pillow", "sleep-kit", "compression-socks", "travel-blanket", "nc-headphones"],
    words: ["flight", "plane", "fly", "sleep", "pillow", "airport", "uçak", "uyku"],
  },
  bags: {
    label: "Bags & packing",
    reason: "Fits more in your bag",
    ids: ["packing-cubes", "compression-bags", "travel-backpack", "cabin-suitcase", "luggage-scale", "duffel-bag", "large-suitcase"],
    words: ["bag", "suitcase", "luggage", "pack", "backpack", "cabin", "valiz", "çanta"],
  },
  safety: {
    label: "Safety & documents",
    reason: "Keeps your things safe",
    ids: ["passport-wallet", "anti-theft-bag", "tsa-lock", "luggage-tracker", "first-aid"],
    words: ["safe", "theft", "thief", "passport", "lock", "lost", "document", "wallet", "pasaport", "güvenlik"],
  },
  ski: {
    label: "Ski & snow",
    reason: "For the slopes",
    ids: ["ski-gloves", "ski-socks", "ski-goggles", "hand-warmers", "ski-helmet"],
    words: ["ski", "snow", "slope", "snowboard", "kayak", "kar"],
  },
  hiking: {
    label: "Hiking & nature",
    reason: "For trails and camping",
    ids: ["water-bottle", "headlamp", "insect-repellent", "trekking-poles", "hiking-boots", "sleeping-bag"],
    words: ["hike", "hiking", "camp", "nature", "trek", "trail", "mountain", "doğa", "kamp"],
  },
  business: {
    label: "Business",
    reason: "For meetings and work",
    ids: ["laptop-backpack", "garment-bag", "travel-steamer", "cable-organiser"],
    words: ["business", "meeting", "work", "suit", "laptop", "office", "iş", "toplantı"],
  },
  kids: {
    label: "Kids",
    reason: "Keeps the little ones happy",
    ids: ["kids-activity-kit", "kids-headphones", "travel-stroller"],
    words: ["kid", "kids", "child", "children", "baby", "family", "çocuk", "bebek"],
  },
};

// Buttons shown at the start (the other needs can be typed)
const MAIN_NEEDS = ["rain", "sun", "power", "flight", "bags", "safety"];

// Budget buttons: the highest price of ONE product
const BUDGETS = [
  { label: "Under ₺500", max: 500 },
  { label: "₺500 – ₺1.500", max: 1500 },
  { label: "Any budget", max: Infinity },
];

// ---------- Icons of the chat (Lucide line icons) ----------
// The chat keeps its own icons, so it works on every page
// (product-detail.js has its own icon() function)
const CHAT_ICONS = {
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  luggage: '<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2"/><path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14"/><path d="M10 20h4"/><circle cx="16" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  send: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};

function chatIcon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CHAT_ICONS[name]}</svg>`;
}

// ---------- "Pick for my trip" on pages without the Trip Planner ----------
// On trip.html we use buildPackingList (trip.js). The other pages do not
// load trip.js, so these simple rules pick gear from the saved trip.
function simpleTripPicks(trip, weather) {
  const picks = [];
  const add = (id, reason) => picks.push({ id: id, reason: reason });

  // Plug type
  const info = COUNTRY_INFO[trip.countryCode];
  if (info && needsAdapter(info.plugs)) add("universal-adapter", `Sockets in ${trip.country} are type ${info.plugs.join("/")}`);

  // Weather
  if (weather && weather.length > 0) {
    const rainyDays = weather.filter((day) => day.rain >= 50).length;
    const maxTemp = Math.round(Math.max(...weather.map((day) => day.max)));
    const minTemp = Math.round(Math.min(...weather.map((day) => day.min)));
    if (rainyDays > 0) add("travel-umbrella", `Rain likely on ${rainyDays} of ${weather.length} days`);
    if (maxTemp >= 28) add("sunscreen", `Up to ${maxTemp}°C`);
    if (minTemp <= 5) add("beanie-gloves", `Down to ${minTemp}°C`);
  }

  // Trip type
  const types = trip.types || [trip.type || "city"];
  const typeGear = {
    city: ["anti-theft-bag", "A city break means crowds"],
    beach: ["sun-hat", "Beach days"],
    ski: ["ski-gloves", "Ski trip"],
    business: ["laptop-backpack", "Business trip"],
    nature: ["water-bottle", "Long walks in nature"],
  };
  types.forEach((type) => {
    if (typeGear[type]) add(typeGear[type][0], typeGear[type][1]);
  });

  // Flight and basics
  if (trip.flightKm >= 2500) add("neck-pillow", "Long flight");
  add("power-bank", "Maps and photos drain your battery");
  add("packing-cubes", `Keeps ${trip.days} days of clothes organised`);
  return picks;
}

document.addEventListener("DOMContentLoaded", () => {
  // ---------- Build the chat window ----------
  const launcher = document.createElement("button");
  launcher.className = "chat-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open the packing assistant");
  launcher.innerHTML = `${chatIcon("message")}<span>Ask the assistant</span>`;

  const panel = document.createElement("section");
  panel.className = "chat-panel";
  panel.setAttribute("aria-label", "Packing assistant");
  panel.innerHTML = `
    <header class="chat-head">
      <span class="chat-avatar">${chatIcon("luggage")}</span>
      <div>
        <strong>Packing assistant</strong>
        <small>Helps you choose the right gear</small>
      </div>
      <button class="chat-close" type="button" aria-label="Close">${chatIcon("close")}</button>
    </header>
    <div class="chat-body" id="chat-body" aria-live="polite"></div>
    <form class="chat-input" id="chat-form">
      <input type="text" id="chat-text" placeholder="e.g. I need a charger" autocomplete="off" maxlength="120">
      <button type="submit" aria-label="Send">${chatIcon("send")}</button>
    </form>`;

  document.body.append(launcher, panel);

  const body = panel.querySelector("#chat-body");
  const form = panel.querySelector("#chat-form");
  const textInput = panel.querySelector("#chat-text");

  let started = false; // the greeting is written only once
  let need = null; // chosen need (key of NEEDS) or "trip"
  let budget = Infinity; // chosen budget

  // ---------- Open / close ----------
  launcher.addEventListener("click", () => {
    panel.classList.add("open");
    launcher.classList.add("hidden");
    document.body.classList.add("chat-open");
    if (!started) {
      started = true;
      greet();
    }
    textInput.focus();
  });

  panel.querySelector(".chat-close").addEventListener("click", () => {
    panel.classList.remove("open");
    launcher.classList.remove("hidden");
    document.body.classList.remove("chat-open");
  });

  // ---------- Writing messages ----------
  function scrollDown() {
    body.scrollTop = body.scrollHeight;
  }

  // The bot "types" for a moment, then the message appears
  function botSay(html, then) {
    const typing = document.createElement("div");
    typing.className = "chat-msg bot typing";
    typing.innerHTML = "<span></span><span></span><span></span>";
    body.appendChild(typing);
    scrollDown();

    setTimeout(() => {
      typing.remove();
      const msg = document.createElement("div");
      msg.className = "chat-msg bot";
      msg.innerHTML = html;
      body.appendChild(msg);
      if (then) then();
      scrollDown();
    }, 450);
  }

  // textContent: what the user types is never run as HTML
  function userSay(text) {
    const msg = document.createElement("div");
    msg.className = "chat-msg user";
    msg.textContent = text;
    body.appendChild(msg);
    scrollDown();
  }

  // A row of answer buttons. options: [{ label, onPick }]
  function showChips(options) {
    body.querySelectorAll(".chat-chips").forEach((row) => row.remove()); // only the newest row stays
    const row = document.createElement("div");
    row.className = "chat-chips";
    options.forEach((option) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = option.label;
      chip.addEventListener("click", () => {
        row.remove();
        userSay(option.label);
        option.onPick();
      });
      row.appendChild(chip);
    });
    body.appendChild(row);
    scrollDown();
  }

  // ---------- The planned trip (from trip.js) ----------
  function getTrip() {
    return loadData(KEYS.lastTrip, null);
  }

  // One short sentence about the forecast, e.g. "rain is likely on 2 days"
  function weatherText() {
    const weather = loadData(KEYS.lastWeather, null);
    if (!weather || weather.length === 0) return "";

    const rainyDays = weather.filter((day) => day.rain >= 50).length;
    const maxTemp = Math.round(Math.max(...weather.map((day) => day.max)));
    const minTemp = Math.round(Math.min(...weather.map((day) => day.min)));

    if (rainyDays > 0) return ` Rain is likely on ${rainyDays} day${rainyDays > 1 ? "s" : ""}, temperatures ${minTemp}–${maxTemp}°C.`;
    if (maxTemp >= 28) return ` It will be hot, up to ${maxTemp}°C.`;
    if (minTemp <= 5) return ` It will be cold, down to ${minTemp}°C.`;
    return ` The weather looks mild, ${minTemp}–${maxTemp}°C.`;
  }

  // ---------- Conversation steps ----------
  function greet() {
    const trip = getTrip();
    if (trip) {
      botSay(`Hi! I see your <strong>${trip.days}-day trip to ${trip.city}</strong>.${weatherText()} What can I help you find?`, askNeed);
    } else {
      botSay("Hi! I'm your packing assistant. Tell me what you need, or plan a trip in the <a href=\"trip.html\">Trip Planner</a> and I'll tailor my tips to it.", askNeed);
    }
  }

  function askNeed() {
    const options = MAIN_NEEDS.map((key) => ({ label: NEEDS[key].label, onPick: () => chooseNeed(key) }));
    // With a planned trip, the first button picks gear for that trip
    if (getTrip()) options.unshift({ label: "Pick for my trip", onPick: () => chooseNeed("trip") });
    showChips(options);
  }

  function chooseNeed(key) {
    need = key;
    const text = key === "trip" ? "Sure, I'll check your trip." : `${NEEDS[key].label}, good choice.`;
    botSay(`${text} What is your budget for one item?`, () => {
      showChips(BUDGETS.map((option) => ({ label: option.label, onPick: () => chooseBudget(option.max) })));
    });
  }

  function chooseBudget(max) {
    budget = max;
    showProducts();
  }

  // ---------- Choosing the products ----------
  // Returns [{ id, reason }], best first
  function findProducts() {
    const trip = getTrip();

    // "Pick for my trip": on trip.html the same scoring as the packing list (trip.js),
    // on the other pages the simple rules above
    if (need === "trip" && trip) {
      const weather = loadData(KEYS.lastWeather, null);
      if (typeof buildPackingList !== "function") return simpleTripPicks(trip, weather);
      const countryInfo = COUNTRY_INFO[trip.countryCode] || null;
      return buildPackingList(trip, weather, countryInfo).map((item) => ({ id: item.id, reason: item.reasons[0] }));
    }

    let ids = NEEDS[need].ids.slice();

    // Adapter first if the trip's country has other sockets
    if (need === "power" && trip) {
      const info = COUNTRY_INFO[trip.countryCode];
      if (info && needsAdapter(info.plugs)) {
        ids = ["universal-adapter"].concat(ids.filter((id) => id !== "universal-adapter"));
        return ids.map((id) => ({
          id: id,
          reason: id === "universal-adapter" ? `Sockets in ${trip.country} are type ${info.plugs.join("/")}` : NEEDS[need].reason,
        }));
      }
    }

    return ids.map((id) => ({ id: id, reason: NEEDS[need].reason }));
  }

  function showProducts() {
    const picks = findProducts()
      .filter((pick) => {
        const product = getProductById(pick.id);
        return product && product.stock > 0 && product.price <= budget;
      })
      .slice(0, 3);

    if (picks.length === 0) {
      botSay("I couldn't find anything in that budget. Want to try a bigger one?", () => {
        showChips([
          { label: "Any budget", onPick: () => chooseBudget(Infinity) },
          { label: "Something else", onPick: askAgain },
        ]);
      });
      return;
    }

    const cards = picks.map((pick) => productRowHTML(getProductById(pick.id), pick.reason)).join("");
    botSay(`Here ${picks.length > 1 ? "are my top picks" : "is my top pick"}:<div class="chat-products">${cards}</div>`, () => {
      enableAddButtons();
      const options = [{ label: "Something else", onPick: askAgain }];
      if (budget > 500) options.push({ label: "Show cheaper", onPick: () => chooseBudget(budget === Infinity ? 1500 : 500) });
      options.push({ label: "Go to cart", onPick: () => (window.location.href = "cart.html") });
      showChips(options);
    });
  }

  // One product in the chat: photo, name, price, why, + button
  function productRowHTML(product, reason) {
    return `
      <div class="chat-product">
        <a href="product-detail.html?id=${product.id}">${productImageHTML(product, "chat-thumb")}</a>
        <div class="chat-product-info">
          <a href="product-detail.html?id=${product.id}"><strong>${product.name}</strong></a>
          <small>${reason}</small>
          <span>${formatPrice(product.price)}</span>
        </div>
        <button class="chat-add" type="button" data-id="${product.id}" aria-label="Add ${product.name} to cart">${chatIcon("plus")}</button>
      </div>`;
  }

  function enableAddButtons() {
    body.querySelectorAll(".chat-add:not(.ready)").forEach((button) => {
      button.classList.add("ready"); // so the click is not added twice
      button.addEventListener("click", () => {
        if (button.classList.contains("added")) return;
        addToCart(button.dataset.id); // common.js: saves the cart and shows a toast
        updateCartBadge();
        button.classList.add("added");
        button.innerHTML = chatIcon("check");
      });
    });
  }

  function askAgain() {
    botSay("What else do you need?", askNeed);
  }

  // ---------- Typed messages ----------
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = textInput.value.trim();
    if (text === "") return;
    textInput.value = "";
    userSay(text);
    answer(text.toLowerCase());
  });

  function answer(text) {
    // 1. Greetings and thanks
    if (/^(hi|hello|hey|merhaba|selam)\b/.test(text)) {
      botSay("Hello! What are you looking for?", askNeed);
      return;
    }
    if (text.includes("thank") || text.includes("teşekkür")) {
      botSay("You're welcome, have a great trip!");
      return;
    }

    // 2. A number in the message is the budget, e.g. "under 500"
    const number = text.match(/\d+/);
    if (number) budget = Number(number[0]);

    // 3. Find the need whose words appear in the message
    const key = Object.keys(NEEDS).find((name) => NEEDS[name].words.some((word) => text.includes(word)));
    if (key) {
      need = key;
      if (number) showProducts(); // budget is known: show the products now
      else chooseNeed(key);
      return;
    }

    // 4. Nothing matched: offer the buttons again
    botSay("Sorry, I didn't get that. Try words like <em>rain</em>, <em>charger</em> or <em>beach</em>, or pick one:", askNeed);
  }
});
