// =========================================================
// Shop page: search, category filter, price filter, sorting
// The list is redrawn with JavaScript (no page refresh).
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("product-grid");
  const searchInput = document.getElementById("search");
  const categorySelect = document.getElementById("category");
  const minInput = document.getElementById("min-price");
  const maxInput = document.getElementById("max-price");
  const sortSelect = document.getElementById("sort");
  const resultCount = document.getElementById("result-count");

  // Fill the category dropdown from the CATEGORIES list
  CATEGORIES.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categorySelect.appendChild(option);
  });

  // A category can come from the URL, e.g. shop.html?category=Electronics
  const params = new URLSearchParams(window.location.search);
  if (params.get("category")) categorySelect.value = params.get("category");

  // Apply all filters and draw the result
  function updateList() {
    const text = searchInput.value.trim().toLowerCase();
    const category = categorySelect.value;
    const min = Number(minInput.value) || 0;
    const max = Number(maxInput.value) || Infinity;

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
    renderProductGrid(grid, list);
  }

  // Redraw on every change
  searchInput.addEventListener("input", updateList);
  categorySelect.addEventListener("change", updateList);
  minInput.addEventListener("input", updateList);
  maxInput.addEventListener("input", updateList);
  sortSelect.addEventListener("change", updateList);

  // Ratings come from the database a moment later (ratings.js):
  // sort again if the list is sorted by rating
  document.addEventListener("ratingsloaded", () => {
    if (sortSelect.value === "rating") updateList();
  });

  document.getElementById("clear-filters").addEventListener("click", () => {
    searchInput.value = "";
    categorySelect.value = "all";
    minInput.value = "";
    maxInput.value = "";
    sortSelect.value = "default";
    updateList();
  });

  enableGridButtons(grid);
  updateList();
});
