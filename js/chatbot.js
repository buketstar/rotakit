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

// Budget buttons
// max: the highest price of ONE product; total: the price of the whole set
const BUDGETS = [
  { label: "Under ₺500 each", max: 500 },
  { label: "Under ₺1.500 each", max: 1500 },
  { label: "Any budget", max: Infinity },
  { label: "A set for ₺1.000", total: 1000 },
  { label: "A set for ₺2.500", total: 2500 },
];

// "What did I forget?" without a planned trip: things most travellers take
const ESSENTIALS = ["power-bank", "universal-adapter", "packing-cubes", "passport-wallet", "toiletry-bag"];

// The conversation is kept while the tab is open (sessionStorage),
// so it continues on the next page
const CHAT_KEY = "rk_chat";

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
  restart: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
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
      <button class="chat-close chat-restart" type="button" aria-label="Start over" title="Start over">${chatIcon("restart")}</button>
      <button class="chat-close" id="chat-close" type="button" aria-label="Close">${chatIcon("close")}</button>
    </header>
    <div class="chat-body" id="chat-body" aria-live="polite"></div>
    <form class="chat-input" id="chat-form">
      <input type="text" id="chat-text" placeholder="e.g. I have ₺1000 for my trip" autocomplete="off" maxlength="120">
      <button type="submit" aria-label="Send">${chatIcon("send")}</button>
    </form>`;

  document.body.append(launcher, panel);

  const body = panel.querySelector("#chat-body");
  const form = panel.querySelector("#chat-form");
  const textInput = panel.querySelector("#chat-text");

  let started = false; // the greeting is written only once
  let need = null; // chosen need (key of NEEDS) or "trip"
  let budget = Infinity; // highest price of one product
  let setTotal = null; // price of the whole set, or null

  // On a product page the bot talks about that product
  const pageId = new URLSearchParams(window.location.search).get("id");
  const pageProduct = window.location.pathname.endsWith("product-detail.html") && pageId ? getProductById(pageId) : null;

  // ---------- Open / close / start over ----------
  function openChat() {
    panel.classList.add("open");
    launcher.classList.add("hidden");
    document.body.classList.add("chat-open");
    if (!started) {
      started = true;
      greet();
    }
    saveChat();
  }

  launcher.addEventListener("click", () => {
    openChat();
    textInput.focus();
  });

  panel.querySelector("#chat-close").addEventListener("click", () => {
    panel.classList.remove("open");
    launcher.classList.remove("hidden");
    document.body.classList.remove("chat-open");
    saveChat();
  });

  panel.querySelector(".chat-restart").addEventListener("click", () => {
    body.innerHTML = "";
    need = null;
    budget = Infinity;
    setTotal = null;
    greet();
  });

  // ---------- Keeping the conversation between pages ----------
  // We save the messages as HTML. Buttons lose their click events,
  // so after loading we connect them again (enableAddButtons).
  function saveChat() {
    const copy = body.cloneNode(true);
    copy.querySelectorAll(".chat-chips, .typing").forEach((element) => element.remove());
    sessionStorage.setItem(CHAT_KEY, JSON.stringify({ html: copy.innerHTML, open: panel.classList.contains("open") }));
  }

  function restoreChat() {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || "null");
    if (!saved || !saved.html) return;

    body.innerHTML = saved.html;
    body.querySelectorAll(".ready").forEach((button) => button.classList.remove("ready"));
    enableAddButtons();
    started = true;

    if (saved.open) {
      panel.classList.add("open");
      launcher.classList.add("hidden");
      document.body.classList.add("chat-open");
    }
    scrollDown();

    // New page: say something about it, or offer the buttons again
    if (pageProduct) botSay(`Now you're looking at the <strong>${pageProduct.name}</strong>. Anything about it?`, productChips);
    else askNeed();
  }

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
      saveChat();
      scrollDown();
    }, 450);
  }

  // textContent: what the user types is never run as HTML
  function userSay(text) {
    const msg = document.createElement("div");
    msg.className = "chat-msg user";
    msg.textContent = text;
    body.appendChild(msg);
    saveChat();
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

  // ---------- The planned trip (from trip.js) and the cart ----------
  function getTrip() {
    return loadData(KEYS.lastTrip, null);
  }

  function cartIds() {
    return getCart().map((item) => item.id);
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
    if (pageProduct) {
      botSay(`Hi! Looking at the <strong>${pageProduct.name}</strong>? I can show what goes with it or answer questions about it.`, productChips);
    } else if (trip) {
      botSay(`Hi! I see your <strong>${trip.days}-day trip to ${trip.city}</strong>.${weatherText()} What can I help you find?`, askNeed);
    } else {
      botSay("Hi! I'm your packing assistant. Tell me what you need, or plan a trip in the <a href=\"trip.html\">Trip Planner</a> and I'll tailor my tips to it.", askNeed);
    }
  }

  function askNeed() {
    const options = MAIN_NEEDS.map((key) => ({ label: NEEDS[key].label, onPick: () => chooseNeed(key) }));
    // With a planned trip, the first button picks gear for that trip
    if (getTrip()) options.unshift({ label: "Pick for my trip", onPick: () => chooseNeed("trip") });
    if (getCart().length > 0) options.push({ label: "What did I forget?", onPick: checkMissing });
    showChips(options);
  }

  function chooseNeed(key) {
    need = key;
    const text = key === "trip" ? "Sure, I'll check your trip." : `${NEEDS[key].label}, good choice.`;
    botSay(`${text} What is your budget?`, () => {
      showChips(BUDGETS.map((option) => ({
        label: option.label,
        onPick: () => (option.total ? chooseSet(option.total) : chooseBudget(option.max)),
      })));
    });
  }

  function chooseBudget(max) {
    budget = max;
    setTotal = null;
    showProducts();
  }

  function chooseSet(total) {
    setTotal = total;
    budget = Infinity;
    showProducts();
  }

  // ---------- Choosing the products ----------
  // The gear for the planned trip, best first: [{ id, reason }]
  function tripPicks() {
    const trip = getTrip();
    const weather = loadData(KEYS.lastWeather, null);
    // trip.html: the same scoring as the packing list (trip.js); other pages: simple rules
    if (typeof buildPackingList !== "function") return simpleTripPicks(trip, weather);
    const countryInfo = COUNTRY_INFO[trip.countryCode] || null;
    return buildPackingList(trip, weather, countryInfo).map((item) => ({ id: item.id, reason: item.reasons[0] }));
  }

  // All products for the chosen need, best first: [{ id, reason }]
  function findProducts() {
    const trip = getTrip();
    if (need === "trip" && trip) return tripPicks();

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

  // Remove products that are sold out, already in the cart or listed twice
  function cleanList(picks) {
    const inCart = cartIds();
    const seen = [];
    return picks.filter((pick) => {
      const product = getProductById(pick.id);
      if (!product || product.stock === 0 || inCart.includes(pick.id) || seen.includes(pick.id)) return false;
      seen.push(pick.id);
      return true;
    });
  }

  // A set: take the best products one by one while the total still fits
  function buildSet(picks, total) {
    const chosen = [];
    let sum = 0;
    picks.forEach((pick) => {
      const price = getProductById(pick.id).price;
      if (chosen.length < 5 && sum + price <= total) {
        chosen.push(pick);
        sum += price;
      }
    });
    return chosen;
  }

  function showProducts() {
    const list = cleanList(findProducts());
    const picks = setTotal ? buildSet(list, setTotal) : list.filter((pick) => getProductById(pick.id).price <= budget).slice(0, 3);

    if (picks.length === 0) {
      const why = list.length === 0 ? "You already have everything I'd suggest here in your cart!" : "I couldn't find anything in that budget.";
      botSay(`${why} Want to try something else?`, () => {
        showChips([
          { label: "Any budget", onPick: () => chooseBudget(Infinity) },
          { label: "Something else", onPick: askAgain },
        ]);
      });
      return;
    }

    const intro = setTotal
      ? `Here is a set within ${formatPrice(setTotal)}:`
      : `Here ${picks.length > 1 ? "are my top picks" : "is my top pick"}:`;
    showPicks(intro, picks);
  }

  // Product rows + "Add all" + the next buttons
  function showPicks(intro, picks) {
    const rows = picks.map((pick) => productRowHTML(getProductById(pick.id), pick.reason)).join("");
    const total = picks.reduce((sum, pick) => sum + getProductById(pick.id).price, 0);
    const addAll = picks.length > 1
      ? `<button class="chat-add-all" type="button">Add all ${picks.length} · ${formatPrice(total)}</button>`
      : "";

    botSay(`${intro}<div class="chat-products">${rows}</div>${addAll}`, () => {
      enableAddButtons();
      const options = [{ label: "Something else", onPick: askAgain }];
      if (!setTotal && budget > 500) options.push({ label: "Show cheaper", onPick: () => chooseBudget(budget === Infinity ? 1500 : 500) });
      options.push({ label: "What did I forget?", onPick: checkMissing });
      if (pageProduct) options.push({ label: "Key features", onPick: showFeatures });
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

  // Turn a + button into a green tick
  function markAdded(button) {
    button.classList.add("added");
    button.innerHTML = chatIcon("check");
  }

  function enableAddButtons() {
    // + button of one product
    body.querySelectorAll(".chat-add:not(.ready)").forEach((button) => {
      button.classList.add("ready"); // so the click is not added twice
      button.addEventListener("click", () => {
        if (button.classList.contains("added")) return;
        addToCart(button.dataset.id); // common.js: saves the cart and shows a toast
        updateCartBadge();
        markAdded(button);
        saveChat();
      });
    });

    // "Add all": every product of the same message that is not added yet
    body.querySelectorAll(".chat-add-all:not(.ready)").forEach((button) => {
      button.classList.add("ready");
      button.addEventListener("click", () => {
        const buttons = button.parentElement.querySelectorAll(".chat-add:not(.added)");
        if (buttons.length === 0) return;
        buttons.forEach((plus) => {
          addToCart(plus.dataset.id);
          markAdded(plus);
        });
        updateCartBadge();
        showToast(`${buttons.length} item${buttons.length > 1 ? "s" : ""} added to cart`);
        button.classList.add("added");
        button.textContent = "All added to cart";
        saveChat();
      });
    });
  }

  function askAgain() {
    botSay("What else do you need?", askNeed);
  }

  // ---------- "What did I forget?" ----------
  // Compares the cart with the trip's gear (or with the essentials)
  function checkMissing() {
    const trip = getTrip();
    const candidates = trip
      ? tripPicks()
      : ESSENTIALS.map((id) => ({ id: id, reason: "Most travellers pack it" }));
    const missing = cleanList(candidates).slice(0, 3);
    setTotal = null; // the next buttons are for single items again

    if (missing.length === 0) {
      botSay("Your cart looks complete. Have a great trip!", askNeed);
      return;
    }
    const where = trip ? ` for ${trip.city}` : "";
    const intro = getCart().length === 0
      ? `Your cart is empty. I'd start with these${where}:`
      : `You don't have these yet${where}:`;
    showPicks(intro, missing);
  }

  // ---------- Product page: what goes with it, questions ----------
  function productChips() {
    showChips([
      { label: "What goes with it?", onPick: showPairs },
      { label: "Key features", onPick: showFeatures },
      { label: "Something else", onPick: askAgain },
    ]);
  }

  // Products of the same need (or category) go well together
  function showPairs() {
    const group = Object.keys(NEEDS).find((key) => NEEDS[key].ids.includes(pageProduct.id));
    const ids = group
      ? NEEDS[group].ids
      : PRODUCTS.filter((product) => product.category === pageProduct.category).map((product) => product.id);
    const pairs = cleanList(ids.filter((id) => id !== pageProduct.id).map((id) => ({ id: id, reason: "Goes well with it" }))).slice(0, 3);
    setTotal = null;

    if (pairs.length === 0) {
      botSay("You already have the things that go with it in your cart.", productChips);
      return;
    }
    showPicks(`Travellers often take these with the ${pageProduct.name}:`, pairs);
  }

  function showFeatures() {
    const items = pageProduct.features.map((feature) => `<li>${feature}</li>`).join("");
    botSay(`<ul class="chat-list">${items}</ul>Ask me about it, e.g. <em>"how much does it weigh?"</em>`, productChips);
  }

  // Finds the features that contain a word of the question
  function answerAboutProduct(text) {
    const skip = ["does", "this", "have", "with", "what", "will", "from", "much", "need", "under", "there", "about", "it's"];
    const words = text.split(/[^a-z0-9]+/).filter((word) => word.length >= 4 && !skip.includes(word));
    // "weigh" also finds "Weight": we compare the first 5 letters
    const found = pageProduct.features.filter((feature) =>
      words.some((word) => feature.toLowerCase().includes(word.slice(0, 5)))
    );
    if (found.length === 0) return false;
    botSay(`From the product details: <strong>${found.join(" · ")}</strong>`, productChips);
    return true;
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

    // 2. "What did I forget?"
    if (["forgot", "forget", "missing", "unuttum", "eksik"].some((word) => text.includes(word))) {
      checkMissing();
      return;
    }

    // 3. On a product page: what goes with it, or a question about it
    if (pageProduct) {
      if (["goes with", "together", "pair", "with it"].some((word) => text.includes(word))) {
        showPairs();
        return;
      }
      if (answerAboutProduct(text)) return;
    }

    // 4. A number is the budget: "set / total / I have 1000" = the whole set, otherwise one item
    const number = text.match(/\d+/);
    if (number) {
      const isTotal = ["set", "total", "have", "toplam", "kit"].some((word) => text.includes(word));
      if (isTotal) {
        setTotal = Number(number[0]);
        budget = Infinity;
      } else {
        budget = Number(number[0]);
        setTotal = null;
      }
    }

    // 5. Find the need whose words appear in the message
    let key = Object.keys(NEEDS).find((name) => NEEDS[name].words.some((word) => text.includes(word)));
    // "I have 1000 for my trip": no need word, but there is a planned trip
    if (!key && number && getTrip()) key = "trip";
    if (key) {
      need = key;
      if (number) showProducts(); // budget is known: show the products now
      else chooseNeed(key);
      return;
    }

    // 6. Nothing matched: offer the buttons again
    botSay("Sorry, I didn't get that. Try <em>rain</em>, <em>charger</em>, <em>beach</em> or <em>I have 1000 for my trip</em>:", askNeed);
  }

  // Continue the conversation of the previous page (if there is one)
  restoreChat();
});
