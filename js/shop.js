// =========================================================
// Shop page: search, category filter, price filter, sorting
// The list is redrawn with JavaScript (no page refresh).
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("product-grid");
  const searchInput = document.getElementById("search");
  const categorySelect = document.getElementById("category");
  const priceSelect = document.getElementById("price");
  const sortSelect = document.getElementById("sort");
  const resultCount = document.getElementById("result-count");
  const tagBox = document.getElementById("active-filters");

  // Fill the category list from the CATEGORIES array
  CATEGORIES.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    categorySelect.appendChild(option);
  });

  // A category can come from the URL, e.g. shop.html?category=Electronics
  const params = new URLSearchParams(window.location.search);
  if (CATEGORIES.includes(params.get("category"))) categorySelect.value = params.get("category");

  // Price value looks like "500-1500"; an empty end means no limit
  function priceRange() {
    const [low, high] = priceSelect.value.split("-");
    return { min: Number(low), max: high === "" ? Infinity : Number(high) };
  }

  // Show each chosen filter as a small tag with an x button
  function drawTags(text) {
    const tags = [];
    if (text) tags.push({ key: "search", label: `"${text}"` });
    if (categorySelect.value !== "all") tags.push({ key: "category", label: categorySelect.value });
    if (priceSelect.value !== "0-") {
      tags.push({ key: "price", label: priceSelect.options[priceSelect.selectedIndex].text });
    }

    tagBox.innerHTML = tags
      .map((tag) => `<button class="filter-tag" data-key="${tag.key}">${tag.label} <span>${icon("x")}</span></button>`)
      .join("");
    if (tags.length > 1) tagBox.innerHTML += `<button class="link-btn" data-key="all">Clear all</button>`;

    // An orange border shows which dropdowns are in use
    categorySelect.classList.toggle("in-use", categorySelect.value !== "all");
    priceSelect.classList.toggle("in-use", priceSelect.value !== "0-");
  }

  // Apply all filters and draw the result
  function updateList() {
    const text = searchInput.value.trim().toLowerCase();
    const category = categorySelect.value;
    const { min, max } = priceRange();

    let list = PRODUCTS.filter((product) => {
      const matchText = product.name.toLowerCase().includes(text);
      const matchCategory = category === "all" || product.category === category;
      const matchPrice = product.price >= min && product.price <= max;
      return matchText && matchCategory && matchPrice;
    });

    // Sorting (copy is sorted, original array stays the same)
    if (sortSelect.value === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sortSelect.value === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sortSelect.value === "rating") {
      list = [...list].sort((a, b) => getRating(b.id).average - getRating(a.id).average);
    }

    resultCount.textContent = `${list.length} products`;
    drawTags(searchInput.value.trim());
    renderProductGrid(grid, list);
  }

  // Redraw on every change
  searchInput.addEventListener("input", updateList);
  categorySelect.addEventListener("change", updateList);
  priceSelect.addEventListener("change", updateList);
  sortSelect.addEventListener("change", updateList);

  // Ratings come from the database a moment later (ratings.js):
  // sort again if the list is sorted by rating
  document.addEventListener("ratingsloaded", () => {
    if (sortSelect.value === "rating") updateList();
  });

  // A tag's x removes that one filter; "Clear all" removes every filter
  tagBox.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const key = button.dataset.key;
    if (key === "search" || key === "all") searchInput.value = "";
    if (key === "category" || key === "all") categorySelect.value = "all";
    if (key === "price" || key === "all") priceSelect.value = "0-";
    updateList();
  });

  enableGridButtons(grid);
  updateList();
});
