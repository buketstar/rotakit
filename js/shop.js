// =========================================================
// Shop page: search, category filter, price filter, sorting
// The list is redrawn with JavaScript (no page refresh).
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("product-grid");
  const searchInput = document.getElementById("search");
  const categoryBox = document.getElementById("category-chips");
  const priceSelect = document.getElementById("price");
  const sortSelect = document.getElementById("sort");
  const resultCount = document.getElementById("result-count");
  const clearButton = document.getElementById("clear-filters");

  // The current filter choices
  let category = "all";
  let min = 0;
  let max = Infinity;

  // A category can come from the URL, e.g. shop.html?category=Electronics
  const params = new URLSearchParams(window.location.search);
  if (CATEGORIES.includes(params.get("category"))) category = params.get("category");

  // One button per category
  function categoryButton(value, label) {
    const active = value === category ? " active" : "";
    return `<button class="chip${active}" data-category="${value}">${label}</button>`;
  }

  categoryBox.innerHTML =
    categoryButton("all", "All") + CATEGORIES.map((name) => categoryButton(name, name)).join("");

  // On phones the buttons scroll sideways: bring the chosen one into view
  const activeChip = categoryBox.querySelector(".chip.active");
  categoryBox.scrollLeft = activeChip.offsetLeft - categoryBox.offsetLeft - 8;

  // Make only the clicked button look selected
  function selectChip(chip) {
    categoryBox.querySelectorAll(".chip").forEach((button) => button.classList.remove("active"));
    chip.classList.add("active");
  }

  // Apply all filters and draw the result
  function updateList() {
    const text = searchInput.value.trim().toLowerCase();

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
    // Show "Clear filters" only when a filter is in use
    clearButton.hidden = text === "" && category === "all" && min === 0 && max === Infinity;
    renderProductGrid(grid, list);
  }

  // Category button clicked
  categoryBox.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    category = chip.dataset.category;
    selectChip(chip);
    updateList();
  });

  // Price range chosen, e.g. "500-1500" (an empty end means no limit)
  priceSelect.addEventListener("change", () => {
    const [low, high] = priceSelect.value.split("-");
    min = Number(low);
    max = high === "" ? Infinity : Number(high);
    updateList();
  });

  searchInput.addEventListener("input", updateList);
  sortSelect.addEventListener("change", updateList);

  // Ratings come from the database a moment later (ratings.js):
  // sort again if the list is sorted by rating
  document.addEventListener("ratingsloaded", () => {
    if (sortSelect.value === "rating") updateList();
  });

  clearButton.addEventListener("click", () => {
    searchInput.value = "";
    category = "all";
    min = 0;
    max = Infinity;
    priceSelect.value = "0-";
    selectChip(categoryBox.querySelector(".chip"));
    updateList();
  });

  enableGridButtons(grid);
  updateList();
});
