// =========================================================
// Home page: greeting, last trip card, featured products
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  // 1. Personal greeting after login
  const user = getCurrentUser();
  if (user) {
    const greeting = document.getElementById("greeting");
    greeting.textContent = `👋 Welcome, ${user.name.split(" ")[0]}!`;
    greeting.classList.remove("hidden");
  }

  // 2. Card of the last planned trip (saved by trip.js)
  const lastTrip = loadData(KEYS.lastTrip, null);
  if (lastTrip) {
    const box = document.getElementById("last-trip");
    // Older saved trips have one "type", new ones a list of "types"
    const tripTypes = lastTrip.types ? lastTrip.types.join(",") : lastTrip.type || "city";
    box.innerHTML = `
      <div>
        <strong>Your last plan: ${lastTrip.city}, ${lastTrip.country}</strong>
        <p class="muted">${lastTrip.days} days from ${lastTrip.startDate}</p>
      </div>
      <a class="btn btn-outline"
         href="trip.html?city=${encodeURIComponent(lastTrip.city)}&type=${tripTypes}">Open plan</a>`;
    box.classList.remove("hidden");
  }

  // 3. Featured products
  const grid = document.getElementById("featured-grid");
  const featured = PRODUCTS.filter((product) => product.featured);
  renderProductGrid(grid, featured);
  enableGridButtons(grid);
});
