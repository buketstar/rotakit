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
    ${productImageHTML(product, "large")}
    <div class="detail-info">
      <span class="product-category">${product.category}</span>
      <h1>${product.name}</h1>
      <span class="stars">${renderStars(product.rating)}</span>
      <span class="muted">${product.rating} / 5</span>
      <div class="detail-price">${priceHTML(product)}
        ${getDiscount(product) ? `<span class="sale-badge" style="position:static">-${getDiscount(product)}%</span>` : ""}
      </div>
      ${stockHTML(product)}
      <p>${product.description}</p>
      <ul class="feature-list">
        ${product.features.map((feature) => `<li>${feature}</li>`).join("")}
      </ul>

      <div class="detail-actions">
        <div class="qty-control">
          <button id="qty-minus">−</button>
          <span id="qty">1</span>
          <button id="qty-plus">+</button>
        </div>
        <button class="btn btn-primary" id="add-btn">Add to Cart</button>
        <button class="btn btn-outline" id="wish-btn"></button>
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
    addToCart(product.id, quantity);
  });

  // ---------- Wishlist button ----------
  const wishBtn = document.getElementById("wish-btn");
  const drawWish = () => {
    wishBtn.textContent = getWishlist().includes(product.id) ? "❤️ In wishlist" : "🤍 Wishlist";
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
