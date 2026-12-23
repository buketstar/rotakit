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
// The cart is stored as an array: [{ id: "power-bank", qty: 2 }, ...]

function getCart() {
  return loadData(KEYS.cart, []);
}

function saveCart(cart) {
  saveData(KEYS.cart, cart);
  updateCartBadge();
}

function addToCart(productId, qty = 1) {
  const cart = getCart();
  const item = cart.find((entry) => entry.id === productId);

  if (item) {
    item.qty += qty; // already in cart: increase quantity
  } else {
    cart.push({ id: productId, qty: qty });
  }

  saveCart(cart);
  const product = getProductById(productId);
  showToast(`${product.name} added to cart`);
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.qty, 0);
}

// ---------- User ----------

function getCurrentUser() {
  return loadData(KEYS.currentUser, null);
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
    showToast("Added to wishlist ❤️");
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
function ratingHTML(productId) {
  const rating = getRating(productId);
  if (rating.count === 0) {
    return `<span class="stars">${renderStars(0)} <small class="muted">No reviews yet</small></span>`;
  }
  const countText = rating.count === 1 ? "1 review" : `${rating.count} reviews`;
  return `<span class="stars">${renderStars(rating.average)}
    <small class="muted">${rating.average.toFixed(1)} (${countText})</small></span>`;
}

// Redraw every rating on the page (cards and product detail)
function updateRatings() {
  document.querySelectorAll("[data-rating]").forEach((box) => {
    box.innerHTML = ratingHTML(box.dataset.rating);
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
    ? `<img src="${product.image}" alt="${product.name}" loading="lazy" onerror="this.remove()">`
    : "";
  return `<div class="product-image ${extraClass}" style="background:${product.color}">
      <span>${product.icon}</span>${photo}</div>`;
}

// Price with old price and discount, e.g. "₺2.499 ₺2.999 -17%"
function priceHTML(product) {
  if (!product.oldPrice) return `<span class="product-price">${formatPrice(product.price)}</span>`;
  return `<span class="product-price">${formatPrice(product.price)}
    <del class="old-price">${formatPrice(product.oldPrice)}</del></span>`;
}

// Small stock text under the price
function stockHTML(product) {
  if (product.stock === 0) return `<span class="stock out">Sold out</span>`;
  if (product.stock <= 10) return `<span class="stock low">Only ${product.stock} left</span>`;
  return `<span class="stock">In stock</span>`;
}

// HTML of one product card (used on home, shop and detail pages)
function productCardHTML(product) {
  const inWishlist = getWishlist().includes(product.id);
  const discount = getDiscount(product);
  return `
    <article class="product-card">
      ${discount ? `<span class="sale-badge">-${discount}%</span>` : ""}
      <button class="wish-btn" data-wish="${product.id}" title="Wishlist">
        ${inWishlist ? "❤️" : "🤍"}
      </button>
      <a href="product-detail.html?id=${product.id}">
        ${productImageHTML(product)}
      </a>
      <div class="product-body">
        <span class="product-category">${product.category}</span>
        <a href="product-detail.html?id=${product.id}">
          <h3 class="product-name">${product.name}</h3>
        </a>
        <div data-rating="${product.id}">${ratingHTML(product.id)}</div>
        ${priceHTML(product)}
        ${stockHTML(product)}
        <button class="btn btn-primary" data-add="${product.id}" ${product.stock === 0 ? "disabled" : ""}>
          Add to Cart</button>
      </div>
    </article>`;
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
  container.addEventListener("click", (event) => {
    const addBtn = event.target.closest("[data-add]");
    const wishBtn = event.target.closest("[data-wish]");

    if (addBtn) {
      addToCart(addBtn.dataset.add);
    }
    if (wishBtn) {
      const added = toggleWishlist(wishBtn.dataset.wish);
      wishBtn.textContent = added ? "❤️" : "🤍";
    }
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
    accountLink.textContent = "👤 " + user.name.split(" ")[0];
  }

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
    themeBtn.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
    themeBtn.addEventListener("click", () => {
      const isDark = document.body.classList.toggle("dark");
      saveData(KEYS.theme, isDark ? "dark" : "light");
      themeBtn.textContent = isDark ? "☀️" : "🌙";
    });
  }

  updateCartBadge();

  // Footer year
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

document.addEventListener("DOMContentLoaded", setupNavbar);
