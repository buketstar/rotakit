// =========================================================
// Cart page
//  - shows items from localStorage
//  - change quantity / remove item
//  - calculates totals with JavaScript
//  - converts the total to another currency (Frankfurter API)
// =========================================================

const FREE_SHIPPING_LIMIT = 1500; // ₺
const SHIPPING_PRICE = 79.9; // ₺

document.addEventListener("DOMContentLoaded", () => {
  const itemsBox = document.getElementById("cart-items");
  const currencySelect = document.getElementById("currency");
  const convertedBox = document.getElementById("converted");
  const layout = document.getElementById("cart-layout");
  let justOrdered = false; // true right after "Complete Order"

  // Small line icons (SVG)
  const bagIcon = `<svg class="icon empty-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 016 0"/></svg>`;
  const trashIcon = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>`;

  // ---------- Draw the cart ----------
  function renderCart() {
    const cart = getCart();

    // Item count under the title, e.g. "3 items"
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    document.getElementById("cart-subtitle").textContent =
      count === 0 ? "Check your items before checkout." : `${count} item${count > 1 ? "s" : ""} in your cart`;

    // Empty cart: no summary box, one clear message in the middle
    layout.classList.toggle("is-empty", cart.length === 0 && !justOrdered);

    if (cart.length === 0) {
      itemsBox.innerHTML = `
        <div class="cart-empty">
          ${bagIcon}
          <h2>${justOrdered ? "Thank you for your order" : "Your cart is empty"}</h2>
          <p class="muted">${justOrdered ? "We will send it on its way soon." : "Find gear in the shop, or let us build a packing list for your trip."}</p>
          <div class="cart-empty-actions">
            <a class="btn btn-primary" href="shop.html">Go to shop</a>
            <a class="btn btn-outline" href="trip.html">Plan a trip</a>
          </div>
        </div>`;
    } else {
      itemsBox.innerHTML = cart
        .map((item, index) => {
          const product = getProductById(item.id);
          if (!product) return ""; // product was removed from catalogue
          return `
            <div class="cart-item">
              <a href="product-detail.html?id=${product.id}">${productImageHTML(product)}</a>
              <div class="cart-item-info">
                <a class="cart-item-name" href="product-detail.html?id=${product.id}">${product.name}</a>
                <div class="muted cart-item-unit">${formatPrice(product.price)} each</div>
                ${variantSelectsHTML(product, item, index)}
              </div>
              <div class="qty-control">
                <button data-action="minus" data-index="${index}" aria-label="One less">−</button>
                <span>${item.qty}</span>
                <button data-action="plus" data-index="${index}" aria-label="One more">+</button>
              </div>
              <div class="cart-item-total">${formatPrice(product.price * item.qty)}</div>
              <button class="remove-btn" data-action="remove" data-index="${index}" title="Remove" aria-label="Remove ${product.name}">${trashIcon}</button>
            </div>`;
        })
        .join("");
    }

    updateSummary();
  }

  // ---------- Totals ----------
  function calculateTotals() {
    const subtotal = getCart().reduce((sum, item) => {
      const product = getProductById(item.id);
      return product ? sum + product.price * item.qty : sum;
    }, 0);

    let shipping = 0;
    if (subtotal > 0 && subtotal < FREE_SHIPPING_LIMIT) shipping = SHIPPING_PRICE;

    return { subtotal, shipping, total: subtotal + shipping };
  }

  function updateSummary() {
    const { subtotal, shipping, total } = calculateTotals();

    document.getElementById("subtotal").textContent = formatPrice(subtotal);
    document.getElementById("shipping").textContent = shipping === 0 ? "Free" : formatPrice(shipping);
    document.getElementById("total").textContent = formatPrice(total);

    // Free shipping bar: full at ₺1.500
    const note = document.getElementById("shipping-note");
    const percent = Math.min(100, (subtotal / FREE_SHIPPING_LIMIT) * 100);
    document.getElementById("ship-bar-fill").style.width = `${percent}%`;
    document.getElementById("ship-progress").classList.toggle("done", percent === 100);
    if (subtotal < FREE_SHIPPING_LIMIT) {
      note.innerHTML = `Add <strong>${formatPrice(FREE_SHIPPING_LIMIT - subtotal)}</strong> more for free shipping`;
    } else {
      note.textContent = "Your order ships free";
    }

    document.getElementById("checkout-btn").disabled = total === 0;
    convertTotal();
  }

  // ---------- Colour / size drop-downs inside a cart line ----------
  function variantSelectsHTML(product, item, index) {
    let html = "";
    if (product.colors.length > 0) {
      html += `<select class="mini-select" data-change="color" data-index="${index}" aria-label="Colour">
        ${product.colors.map((c) => `<option ${c.name === item.color ? "selected" : ""}>${c.name}</option>`).join("")}
      </select>`;
    }
    if (product.sizes.length > 0) {
      html += `<select class="mini-select" data-change="size" data-index="${index}" aria-label="Size">
        ${product.sizes.map((size) => `<option ${size === item.size ? "selected" : ""}>${size}</option>`).join("")}
      </select>`;
    }
    return html ? `<div class="cart-variants">${html}</div>` : "";
  }

  // ---------- Quantity / remove buttons (event delegation) ----------
  // Every button knows the line number (data-index) of its cart line.
  itemsBox.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    let cart = getCart();
    const index = Number(button.dataset.index);
    const item = cart[index];

    if (button.dataset.action === "plus") item.qty++;
    if (button.dataset.action === "minus") item.qty--;

    // Remove when quantity is 0 or "Remove" is clicked
    if (button.dataset.action === "remove" || item.qty <= 0) {
      cart.splice(index, 1);
    }

    saveCart(cart);
    renderCart();
  });

  // Changing colour or size of a line
  itemsBox.addEventListener("change", (event) => {
    const select = event.target.closest("[data-change]");
    if (!select) return;

    const cart = getCart();
    const index = Number(select.dataset.index);
    cart[index][select.dataset.change] = select.value;

    // If the same product + colour + size is already in another line, join them
    const item = cart[index];
    const twin = cart.findIndex((other, i) =>
      i !== index && other.id === item.id && other.color === item.color && other.size === item.size);
    if (twin !== -1) {
      cart[twin].qty += item.qty;
      cart.splice(index, 1);
    }

    saveCart(cart);
    renderCart();
  });

  // ---------- Currency conversion (Frankfurter API) ----------
  async function convertTotal() {
    const currency = currencySelect.value;
    const { total } = calculateTotals();

    if (currency === "TRY" || total === 0) {
      convertedBox.classList.add("hidden");
      return;
    }

    convertedBox.classList.remove("hidden");
    convertedBox.textContent = "Loading exchange rate...";

    try {
      const response = await fetch(
        `https://api.frankfurter.dev/v1/latest?base=TRY&symbols=${currency}`
      );
      if (!response.ok) throw new Error("API error");
      const data = await response.json();

      const rate = data.rates[currency];
      const converted = (total * rate).toLocaleString("en-US", { style: "currency", currency });
      convertedBox.innerHTML = `≈ <strong>${converted}</strong><br>
        <small class="muted">1 ₺ = ${rate} ${currency} (rate date: ${data.date})</small>`;
    } catch (error) {
      convertedBox.textContent = "Exchange rate could not be loaded. Please try again later.";
    }
  }

  currencySelect.addEventListener("change", convertTotal);

  // ---------- Checkout (demo: no real payment) ----------
  document.getElementById("checkout-btn").addEventListener("click", () => {
    const message = document.getElementById("order-message");

    if (!getCurrentUser()) {
      message.innerHTML = `<div class="form-message error">Please <a href="login.html">log in</a> to complete your order.</div>`;
      return;
    }

    saveOrder(getCart()); // trips-data.js: order history + items of each trip
    saveCart([]);
    justOrdered = true;
    renderCart();
    message.innerHTML = `<div class="form-message success">Thank you! Your order has been received.</div>`;
  });

  renderCart();
});
