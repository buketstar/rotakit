// =========================================================
// Common code used on every page:
//  - localStorage helpers (cart, user, wishlist)
//  - helpers to draw prices, stars and product cards
//  - navbar (cart badge, account link, mobile menu, theme)
//  - toast messages
// =========================================================

// localStorage keys in one place, so we never mistype them
const KEYS = {
  cart: "rk_cart",
  users: "rk_users",
  currentUser: "rk_currentUser",
  wishlist: "rk_wishlist",
  theme: "rk_theme",
  lastTrip: "rk_lastTrip",
  lastWeather: "rk_lastWeather", // forecast of the last trip (chatbot.js)
  trips: "rk_trips", // profile: my trips and stories (trips-data.js)
  orders: "rk_orders",
  profiles: "rk_profiles",
  activeTrip: "rk_activeTrip",
};

// ---------- localStorage helpers ----------

// Read a JSON value; return fallback if it does not exist
function loadData(key, fallback) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- Cart ----------
// The cart is stored as an array:
// [{ id: "rain-jacket", qty: 2, color: "Navy", size: "M" }, ...]
// The same product in another colour or size is a separate line.

function getCart() {
  return loadData(KEYS.cart, []);
}

function saveCart(cart) {
  saveData(KEYS.cart, cart);
  updateCartBadge();
}

// Size used when no size was chosen (e.g. items added from the trip planner)
function defaultSize(product) {
  if (product.sizes.length === 0) return "";
  return product.sizes.includes("M") ? "M" : product.sizes[Math.floor(product.sizes.length / 2)];
}

// Short text for a cart line, e.g. "Navy · M"
function variantText(item) {
  return [item.color, item.size].filter(Boolean).join(" · ");
}

function addToCart(productId, qty = 1, options = {}) {
  const product = getProductById(productId);
  const color = options.color || (product.colors[0] ? product.colors[0].name : "");
  const size = options.size || defaultSize(product);

  const cart = getCart();
  const item = cart.find((entry) => entry.id === productId && (entry.color || "") === color && (entry.size || "") === size);

  if (item) {
    item.qty += qty; // same product, colour and size: increase quantity
  } else {
    cart.push({ id: productId, qty: qty, color: color, size: size });
  }

  saveCart(cart);
  const variant = variantText({ color, size });
  showToast(`${product.name}${variant ? ` (${variant})` : ""} added to cart`);
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.qty, 0);
}

// ---------- User ----------

function getCurrentUser() {
  return loadData(KEYS.currentUser, null);
}

// The last planned trip (saved by trip.js), used by the home page and the chatbot.
// A logged-in user may have deleted it in the profile: then we forget it.
function getLastTrip() {
  const last = loadData(KEYS.lastTrip, null);
  const user = getCurrentUser();
  if (!last || !user) return last;

  const stillThere = loadData(KEYS.trips, []).some(
    (trip) => trip.owner === user.email && trip.city === last.city && trip.startDate === last.startDate
  );
  if (stillThere) return last;

  localStorage.removeItem(KEYS.lastTrip);
  localStorage.removeItem(KEYS.lastWeather);
  return null;
}

function logout() {
  localStorage.removeItem(KEYS.currentUser);
  // login.html also signs out of Firebase (Google) when it sees ?logout=1
  window.location.href = "login.html?logout=1";
}

// ---------- Wishlist (bonus feature) ----------

function getWishlist() {
  return loadData(KEYS.wishlist, []);
}

function toggleWishlist(productId) {
  let list = getWishlist();
  if (list.includes(productId)) {
    list = list.filter((id) => id !== productId);
    showToast("Removed from wishlist");
  } else {
    list.push(productId);
    showToast("Added to your wishlist");
  }
  saveData(KEYS.wishlist, list);
  return list.includes(productId);
}

// ---------- Display helpers ----------

// 2499 -> "2.499,00 ₺"
function formatPrice(amount) {
  return amount.toLocaleString("tr-TR", { style: "currency", currency: "TRY" });
}

// 4.6 -> "★★★★★" (rounded) as text
function renderStars(rating) {
  const full = Math.round(rating);
  return "★".repeat(full) + "☆".repeat(5 - full);
}

// ---------- Ratings (real averages of customer reviews) ----------

// Filled from the Firestore database by ratings.js / reviews.js:
//   { productId: { average: 4.5, count: 2 } }
let productRatings = {};

function getRating(productId) {
  return productRatings[productId] || { average: 0, count: 0 };
}

// Calculate the average stars of every product from a list of reviews
function calculateRatings(reviews) {
  productRatings = {};
  reviews.forEach((review) => {
    if (!productRatings[review.productId]) productRatings[review.productId] = { total: 0, count: 0 };
    productRatings[review.productId].total += review.stars;
    productRatings[review.productId].count++;
  });
  for (const id in productRatings) {
    productRatings[id].average = productRatings[id].total / productRatings[id].count;
  }
  updateRatings();
}

// Stars and text of a rating, e.g. "★★★★☆ 4.5 (2 reviews)"
function ratingHTML(productId, emptyText = "") {
  const rating = getRating(productId);
  // No reviews: nothing on product cards, a short text where data-empty asks for it
  if (rating.count === 0) {
    return emptyText ? `<small class="muted">${emptyText}</small>` : "";
  }
  const countText = rating.count === 1 ? "1 review" : `${rating.count} reviews`;
  return `<span class="stars">${renderStars(rating.average)}
    <small class="muted">${rating.average.toFixed(1)} (${countText})</small></span>`;
}

// Redraw every rating on the page (cards and product detail)
function updateRatings() {
  document.querySelectorAll("[data-rating]").forEach((box) => {
    box.innerHTML = ratingHTML(box.dataset.rating, box.dataset.empty);
  });
  // Tell the page that the ratings changed (shop.js sorts again)
  document.dispatchEvent(new Event("ratingsloaded"));
}

// Picture of a product: a real photo if the product has one,
// otherwise its emoji on a coloured background.
// extraClass: "" (card), "large" (detail page)
function productImageHTML(product, extraClass = "") {
  // The emoji is always there; the photo covers it.
  // If the photo file is missing, onerror removes the <img> and the emoji shows.
  const photo = product.image
    ? `<img src="${product.image}" alt="${product.name}" loading="lazy" onerror="this.remove()"
        style="object-position:${product.focus || "50% 50%"}">`
    : "";
  return `<div class="product-image ${extraClass} fit-${product.fit || "cover"}" style="background:${product.color}">
      <span>${product.icon}</span>${photo}</div>`;
}

// Price with old price and discount, e.g. "₺2.499 ₺2.999 -17%"
function priceHTML(product) {
  if (!product.oldPrice) return `<span class="product-price">${formatPrice(product.price)}</span>`;
  return `<span class="product-price">${formatPrice(product.price)}
    <del class="old-price">${formatPrice(product.oldPrice)}</del></span>`;
}

// Small stock text under the price: only when stock is low or gone
function stockHTML(product) {
  if (product.stock === 0) return `<span class="stock out">Sold out</span>`;
  if (product.stock <= 10) return `<span class="stock low">Only ${product.stock} left</span>`;
  return "";
}

// HTML of one product card (used on home, shop and detail pages)
function productCardHTML(product) {
  const inWishlist = getWishlist().includes(product.id);
  const discount = getDiscount(product);
  return `
    <article class="product-card">
      ${discount ? `<span class="sale-badge">-${discount}%</span>` : ""}
      <button class="wish-btn ${inWishlist ? "on" : ""}" data-wish="${product.id}"
        title="Wishlist" aria-label="Wishlist">${icon("heart")}</button>
      <div class="card-media">
        <a href="product-detail.html?id=${product.id}">
          ${productImageHTML(product)}
        </a>
        <button class="quick-view-btn" data-quick="${product.id}">${icon("eye")} Quick view</button>
      </div>
      <div class="product-body">
        <span class="product-category">${product.category}</span>
        <a href="product-detail.html?id=${product.id}">
          <h3 class="product-name">${product.name}</h3>
        </a>
        ${swatchDotsHTML(product)}
        <div data-rating="${product.id}">${ratingHTML(product.id)}</div>
        <div class="card-buy">
          <div>${priceHTML(product)}${stockHTML(product)}</div>
          <!-- Small bag button; clothes open Quick View to choose a size -->
          <button class="card-add" data-add="${product.id}" ${product.stock === 0 ? "disabled" : ""}
            title="${product.sizes.length > 0 ? "Choose size" : "Add to cart"}"
            aria-label="${product.sizes.length > 0 ? "Choose size" : "Add to cart"}">${icon("shopping-bag")}</button>
        </div>
      </div>
    </article>`;
}

// Hovering a colour dot on a card shows the photo of that colour
function enableSwatchHover(container) {
  container.addEventListener("mouseover", (event) => {
    const dot = event.target.closest(".swatch-dots span[data-photo]");
    if (!dot) return;
    const img = dot.closest(".product-card").querySelector(".product-image img");
    if (img) img.src = dot.dataset.photo;
  });
}

// Draw a list of products inside a container element
function renderProductGrid(container, products) {
  if (products.length === 0) {
    container.innerHTML = `<p class="empty-state">No products found. Try other filters.</p>`;
    return;
  }
  container.innerHTML = products.map(productCardHTML).join("");
}

// One click listener for all "Add to Cart" and wishlist buttons
// inside a grid (event delegation)
function enableGridButtons(container) {
  enableSwatchHover(container);
  container.addEventListener("click", (event) => {
    const addBtn = event.target.closest("[data-add]");
    const wishBtn = event.target.closest("[data-wish]");
    const quickBtn = event.target.closest("[data-quick]");

    if (addBtn) {
      const product = getProductById(addBtn.dataset.add);
      // Clothes and shoes need a size first, so open the Quick View window
      if (product.sizes.length > 0) openQuickView(product.id);
      else addToCart(product.id);
    }
    if (wishBtn) {
      const added = toggleWishlist(wishBtn.dataset.wish);
      wishBtn.classList.toggle("on", added);
    }
    if (quickBtn) {
      openQuickView(quickBtn.dataset.quick);
    }
  });
}

// ---------- Colour and size choice ----------

// Small colour dots on product cards
function swatchDotsHTML(product) {
  if (product.colors.length < 2) return "";
  // data-photo: hovering a dot shows that colour's photo on the card
  return `<div class="swatch-dots" title="${product.colors.length} colours">
    ${product.colors.map((c) => `<span style="background:${c.hex}" title="${c.name}"
      ${c.photo ? `data-photo="${c.photo}"` : ""}></span>`).join("")}
  </div>`;
}

// Colour buttons + size buttons (used on the detail page and in Quick View)
function variantPickerHTML(product) {
  let html = "";
  if (product.colors.length > 0) {
    html += `
      <div class="picker">
        <div class="picker-label">Colour: <strong class="color-name">${product.colors[0].name}</strong></div>
        <div class="color-options">
          ${product.colors.map((c, i) => `
            <button type="button" class="color-swatch ${i === 0 ? "selected" : ""}" data-color="${c.name}"
              style="background:${c.hex}" title="${c.name}" aria-label="${c.name}"></button>`).join("")}
        </div>
      </div>`;
  }
  if (product.sizes.length > 0) {
    html += `
      <div class="picker">
        <div class="picker-label">Size: <strong class="size-name">choose one</strong>
          <button type="button" class="link-btn size-guide-btn">Size guide</button></div>
        <div class="size-options">
          ${product.sizes.map((size) => `<button type="button" class="size-btn" data-size="${size}">${size}</button>`).join("")}
        </div>
        <small class="picker-error hidden">Please choose a size.</small>
      </div>`;
  }
  return html;
}

// Makes the buttons work. onColorChange(colour) is called when a colour is clicked.
// Returns { getChoice } -> { color, size } or null if a size is still missing.
function setupVariantPicker(root, product, onColorChange) {
  let color = product.colors[0] ? product.colors[0].name : "";
  let size = "";

  root.querySelectorAll(".color-swatch").forEach((button) => {
    button.addEventListener("click", () => {
      root.querySelectorAll(".color-swatch").forEach((b) => b.classList.remove("selected"));
      button.classList.add("selected");
      color = button.dataset.color;
      root.querySelector(".color-name").textContent = color;
      if (onColorChange) onColorChange(color);
    });
  });

  root.querySelectorAll(".size-btn").forEach((button) => {
    button.addEventListener("click", () => {
      root.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("selected"));
      button.classList.add("selected");
      size = button.dataset.size;
      root.querySelector(".size-name").textContent = size;
      root.querySelector(".picker-error").classList.add("hidden");
    });
  });

  const guideBtn = root.querySelector(".size-guide-btn");
  if (guideBtn) guideBtn.addEventListener("click", () => openSizeGuide(product));

  return {
    getChoice() {
      if (product.sizes.length > 0 && !size) {
        root.querySelector(".picker-error").classList.remove("hidden");
        return null;
      }
      return { color, size };
    },
  };
}

// Size guide table in a pop-up window
function openSizeGuide(product) {
  const isShoe = product.sizes.includes("40");
  const rows = isShoe
    ? [["36", "23.0"], ["37", "23.5"], ["38", "24.0"], ["39", "25.0"], ["40", "25.5"], ["41", "26.5"], ["42", "27.0"], ["43", "27.5"], ["44", "28.5"], ["45", "29.0"]]
    : [["XS", "82-86", "66-70"], ["S", "87-92", "71-76"], ["M", "93-100", "77-84"], ["L", "101-108", "85-92"], ["XL", "109-116", "93-100"], ["XXL", "117-124", "101-108"]];
  const head = isShoe ? "<th>EU size</th><th>Foot length (cm)</th>" : "<th>Size</th><th>Chest (cm)</th><th>Waist (cm)</th>";

  const box = document.createElement("div");
  box.className = "modal-overlay open";
  box.innerHTML = `
    <div class="modal small" role="dialog" aria-modal="true">
      <button class="modal-close" aria-label="Close">×</button>
      <div class="modal-info">
        <h2>Size guide</h2>
        <p class="muted">${isShoe ? "Measure your foot from heel to toe." : "Measure around the widest part. Between two sizes? Take the larger one."}</p>
        <table class="size-table">
          <tr>${head}</tr>
          ${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}
        </table>
      </div>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.addEventListener("click", (event) => {
    if (event.target === box || event.target.closest(".modal-close")) close();
  });
}

// ---------- Quick View: product preview in a pop-up window ----------

function openQuickView(productId) {
  const product = getProductById(productId);
  if (!product) return;

  const modal = document.createElement("div");
  modal.className = "modal-overlay";
  modal.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${product.name}">
      <button class="modal-close" aria-label="Close">×</button>
      ${productImageHTML(product, "modal-image")}
      <div class="modal-info">
        <span class="product-category">${product.category}</span>
        <h2>${product.name}</h2>
        <div data-rating="${product.id}">${ratingHTML(product.id)}</div>
        ${priceHTML(product)}
        ${stockHTML(product)}
        <p>${product.description}</p>
        ${variantPickerHTML(product)}
        <div class="modal-actions">
          <button class="btn btn-primary" id="modal-add" ${product.stock === 0 ? "disabled" : ""}>Add to Cart</button>
          <a class="btn btn-outline" href="product-detail.html?id=${product.id}">View details</a>
        </div>
      </div>
    </div>`;

  document.body.appendChild(modal);
  document.body.classList.add("no-scroll");
  requestAnimationFrame(() => modal.classList.add("open")); // start the fade-in

  function close() {
    modal.remove();
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", onKey);
  }
  function onKey(event) {
    if (event.key === "Escape") close();
  }

  // Close with the × button, a click outside the window, or the Esc key
  modal.querySelector(".modal-close").addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", onKey);

  // Picking a colour shows that colour's photo (if it has one)
  const picker = setupVariantPicker(modal, product, (colorName) => {
    const color = product.colors.find((c) => c.name === colorName);
    const img = modal.querySelector(".modal-image img");
    if (img) img.src = color.photo || product.image;
  });
  modal.querySelector("#modal-add").addEventListener("click", () => {
    const choice = picker.getChoice();
    if (!choice) return; // size not chosen yet
    addToCart(product.id, 1, choice);
    close();
  });
}

// ---------- Scroll animation: sections fade in when they reach the screen ----------

function enableScrollReveal() {
  const items = document.querySelectorAll(".section, .trip-card");
  if (!("IntersectionObserver" in window)) return; // old browsers: show everything

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target); // animate only once
      }
    });
  }, { threshold: 0 }); // 0 = as soon as any part is on screen (works for very tall sections too)

  items.forEach((item) => {
    item.classList.add("reveal");
    observer.observe(item);
  });
}

// ---------- Toast message ----------

function showToast(message) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

// ---------- Navbar ----------

function updateCartBadge() {
  const badge = document.getElementById("cart-count");
  if (badge) badge.textContent = getCartCount();
}

function setupNavbar() {
  // 1. Highlight the link of the current page
  const page = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach((link) => {
    if (link.getAttribute("href") === page) link.classList.add("active");
  });

  // 2. Account link: "Login" or the user's first name
  const accountLink = document.getElementById("account-link");
  const user = getCurrentUser();
  if (accountLink && user) {
    accountLink.innerHTML = icon("user");
    const firstName = document.createElement("span");
    firstName.textContent = user.name.split(" ")[0];
    accountLink.appendChild(firstName);

    // Logout button right after the name
    const logoutBtn = document.createElement("button");
    logoutBtn.className = "icon-btn nav-logout";
    logoutBtn.title = "Log out";
    logoutBtn.setAttribute("aria-label", "Log out");
    logoutBtn.innerHTML = icon("log-out");
    logoutBtn.addEventListener("click", logout);
    accountLink.after(logoutBtn);
    accountLink.href = "profile.html"; // logged in: the link opens the profile
    if (page === "profile.html") accountLink.classList.add("active");
  }
  if (accountLink && !user && page === "login.html") accountLink.classList.add("active");

  // 3. Mobile menu (hamburger button)
  const toggle = document.getElementById("menu-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => links.classList.toggle("open"));
  }

  // 4. Dark / light mode
  const themeBtn = document.getElementById("theme-toggle");
  if (loadData(KEYS.theme, "light") === "dark") {
    document.body.classList.add("dark");
  }
  if (themeBtn) {
    themeBtn.innerHTML = icon(document.body.classList.contains("dark") ? "sun" : "moon");
    themeBtn.addEventListener("click", () => {
      const isDark = document.body.classList.toggle("dark");
      saveData(KEYS.theme, isDark ? "dark" : "light");
      themeBtn.innerHTML = icon(isDark ? "sun" : "moon");
    });
  }

  updateCartBadge();

  // Footer year
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

document.addEventListener("DOMContentLoaded", () => {
  setupNavbar();
  // setTimeout 0 = run after every page script has drawn its content
  setTimeout(enableScrollReveal, 0);
});
