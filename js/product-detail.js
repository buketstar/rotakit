// =========================================================
// Product detail page
// Reads the product id from the URL: product-detail.html?id=power-bank
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const product = getProductById(params.get("id"));
  const detail = document.getElementById("detail");

  // Unknown id: show a message instead of an empty page
  if (!product) {
    detail.innerHTML = `<p class="empty-state">Product not found. <a href="shop.html">Back to shop</a></p>`;
    return;
  }

  document.title = `${product.name} | RotaKit`;
  document.getElementById("crumb").textContent = product.name;

  let quantity = 1;
  const userRating = loadData(KEYS.ratings, {})[product.id] || 0;

  // ---------- Draw product information ----------
  detail.innerHTML = `
    <div class="gallery" id="gallery"></div>
    <div class="detail-info">
      <span class="product-category">${product.category}</span>
      <h1>${product.name}</h1>
      <div class="detail-meta">
        <span class="stars">${renderStars(product.rating)}</span>
        <span class="muted">${product.rating} / 5</span>
        <span class="muted">· Brand: <strong>RotaKit</strong> · SKU: ${product.sku}</span>
      </div>
      <div class="detail-price">${priceHTML(product)}
        ${getDiscount(product) ? `<span class="sale-badge" style="position:static">-${getDiscount(product)}%</span>` : ""}
        ${stockHTML(product)}
      </div>

      <!-- Colour and size buttons (from common.js) -->
      <div id="variant-picker">${variantPickerHTML(product)}</div>

      <div class="detail-actions">
        <div class="qty-control">
          <button id="qty-minus">−</button>
          <span id="qty">1</span>
          <button id="qty-plus">+</button>
        </div>
        <button class="btn btn-primary" id="add-btn" ${product.stock === 0 ? "disabled" : ""}>Add to Cart</button>
        <button class="wish-icon-btn" id="wish-btn">${icon("heart")}<span class="sr-only"></span></button>
      </div>

      <ul class="perks">
        <li>${icon("truck")}<span>Order today, delivered by <strong>${deliveryDate()}</strong></span></li>
        <li>${icon("box")}<span>${product.price >= 1500 ? "Free shipping for this product" : "Free shipping over ₺1.500"}</span></li>
        <li>${icon("return")}<span>14-day free returns</span></li>
        <li>${icon("shield")}<span>2-year warranty</span></li>
      </ul>

      <!-- Tabs: description / specifications / shipping -->
      <div class="tabs detail-tabs">
        <button class="tab active" data-panel="panel-desc">Description</button>
        <button class="tab" data-panel="panel-specs">Specifications</button>
        <button class="tab" data-panel="panel-ship">Delivery</button>
      </div>
      <div class="tab-panel" id="panel-desc">
        <p>${product.description}</p>
        <ul class="feature-list">
          ${product.features.map((feature) => `<li>${feature}</li>`).join("")}
        </ul>
      </div>
      <div class="tab-panel hidden" id="panel-specs">${specsTableHTML(product)}</div>
      <div class="tab-panel hidden" id="panel-ship">
        <p>Orders placed before 16:00 leave our warehouse the same day.</p>
        <p>Delivery in 1-3 business days anywhere in Türkiye. Shipping is ₺79,90, free over ₺1.500.</p>
        <p>Not happy? Send it back within 14 days in its original box, the return is free.</p>
      </div>

      <!-- Bonus: user rating saved in localStorage -->
      <div class="rate-box">
        <strong>Rate this product</strong>
        <div class="rate-stars" id="rate-stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}">★</button>`).join("")}
        </div>
        <small class="muted" id="rate-text"></small>
      </div>
    </div>`;

  // ---------- Photo gallery + 360° view (gallery.js) ----------
  const gallery = createGallery(document.getElementById("gallery"), product);

  // ---------- Colour / size choice ----------
  const picker = setupVariantPicker(document.getElementById("variant-picker"), product, (color) => {
    gallery.changeColor(color);
  });

  // ---------- Tabs ----------
  document.querySelectorAll(".detail-tabs .tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".detail-tabs .tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((panel) => panel.classList.add("hidden"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.panel).classList.remove("hidden");
    });
  });

  // ---------- Quantity buttons ----------
  const qtyText = document.getElementById("qty");
  document.getElementById("qty-minus").addEventListener("click", () => {
    if (quantity > 1) quantity--;
    qtyText.textContent = quantity;
  });
  document.getElementById("qty-plus").addEventListener("click", () => {
    if (quantity < 10) quantity++;
    qtyText.textContent = quantity;
  });

  document.getElementById("add-btn").addEventListener("click", () => {
    const choice = picker.getChoice();
    if (!choice) return; // a size must be chosen first
    addToCart(product.id, quantity, choice);
  });

  // ---------- Wishlist button ----------
  const wishBtn = document.getElementById("wish-btn");
  const drawWish = () => {
    const saved = getWishlist().includes(product.id);
    wishBtn.classList.toggle("saved", saved);
    wishBtn.title = saved ? "Remove from wishlist" : "Add to wishlist";
    wishBtn.querySelector(".sr-only").textContent = saved ? "In wishlist" : "Wishlist";
  };
  drawWish();
  wishBtn.addEventListener("click", () => {
    toggleWishlist(product.id);
    drawWish();
  });

  // ---------- Star rating ----------
  const starButtons = document.querySelectorAll("#rate-stars button");
  const rateText = document.getElementById("rate-text");

  function drawRating(value) {
    starButtons.forEach((btn) => {
      btn.classList.toggle("on", Number(btn.dataset.star) <= value);
    });
    rateText.textContent = value ? `Your rating: ${value} / 5` : "You have not rated yet.";
  }

  starButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = Number(btn.dataset.star);
      const ratings = loadData(KEYS.ratings, {});
      ratings[product.id] = value;
      saveData(KEYS.ratings, ratings);
      drawRating(value);
      showToast("Thanks for your rating!");
    });
  });
  drawRating(userRating);

  // ---------- Related products (same category, max 4) ----------
  const related = PRODUCTS.filter(
    (item) => item.category === product.category && item.id !== product.id
  ).slice(0, 4);

  // If the category has few items, fill with featured products
  if (related.length < 4) {
    PRODUCTS.filter((item) => item.featured && item.id !== product.id && !related.includes(item))
      .slice(0, 4 - related.length)
      .forEach((item) => related.push(item));
  }

  const relatedGrid = document.getElementById("related-grid");
  renderProductGrid(relatedGrid, related);
  enableGridButtons(relatedGrid);
});

// Small line icons (SVG) for the detail page
function icon(name) {
  const paths = {
    truck: '<path d="M3 6h11v9H3z"/><path d="M14 9h4l3 3v3h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    box: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    return: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
  };
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

// Delivery date = today + 2 business days (Saturday and Sunday are skipped)
function deliveryDate() {
  const date = new Date();
  let added = 0;
  while (added < 2) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) added++;
  }
  return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

// Specifications table. Features like "Weight: 2.4 kg" become a row "Weight | 2.4 kg".
function specsTableHTML(product) {
  const rows = [
    ["Product code", product.sku],
    ["Brand", "RotaKit"],
    ["Category", product.category],
  ];
  if (product.colors.length) rows.push(["Colours", product.colors.map((c) => c.name).join(", ")]);
  if (product.sizes.length) rows.push(["Sizes", product.sizes.join(", ")]);

  product.features.forEach((feature) => {
    const parts = feature.split(":");
    if (parts.length === 2) rows.push([parts[0].trim(), parts[1].trim()]);
    else rows.push(["Feature", feature]);
  });
  rows.push(["Warranty", "2 years"]);

  return `<table class="spec-table">
    ${rows.map(([key, value]) => `<tr><th>${key}</th><td>${value}</td></tr>`).join("")}
  </table>`;
}
