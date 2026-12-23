// =========================================================
// Shop page: search, category filter, price filter, sorting
// The list is redrawn with JavaScript (no page refresh).
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("product-grid");
  const searchInput = document.getElementById("search");
  const categoryBox = document.getElementById("category-chips");
  const priceBox = document.getElementById("price-chips");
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

  // One button per category, with the number of products in it
  function categoryButton(value, label, count) {
    const active = value === category ? " active" : "";
    return `<button class="chip${active}" data-category="${value}">${label} <span>${count}</span></button>`;
  }

  categoryBox.innerHTML =
    categoryButton("all", "All", PRODUCTS.length) +
    CATEGORIES.map((name) => {
      const count = PRODUCTS.filter((product) => product.category === name).length;
      return categoryButton(name, name, count);
    }).join("");

  // On phones the buttons scroll sideways: bring the chosen one into view
  const activeChip = categoryBox.querySelector(".chip.active");
  categoryBox.scrollLeft = activeChip.offsetLeft - categoryBox.offsetLeft - 8;

  // Make only the clicked button look selected
  function selectChip(box, chip) {
    box.querySelectorAll(".chip").forEach((button) => button.classList.remove("active"));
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
    if (sortSelect.value === "rating") list = [...list].sort((a, b) => b.rating - a.rating);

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
    selectChip(categoryBox, chip);
    updateList();
  });

  // Price button clicked
  priceBox.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    min = Number(chip.dataset.min);
    max = chip.dataset.max === "" ? Infinity : Number(chip.dataset.max);
    selectChip(priceBox, chip);
    updateList();
  });

  searchInput.addEventListener("input", updateList);
  sortSelect.addEventListener("change", updateList);

  clearButton.addEventListener("click", () => {
    searchInput.value = "";
    category = "all";
    min = 0;
    max = Infinity;
    selectChip(categoryBox, categoryBox.querySelector(".chip"));
    selectChip(priceBox, priceBox.querySelector(".chip"));
    updateList();
  });

  enableGridButtons(grid);
  updateList();
});
