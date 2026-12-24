// =========================================================
// Home page: greeting, last trip card, featured products
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  // ---------- "Where to next?" video cards ----------
  // With a mouse: the video plays while the mouse is on the card.
  // On a phone (no mouse): the video plays while the card is on screen.
  const reels = document.querySelectorAll(".trip-reel");
  const hasMouse = window.matchMedia("(hover: hover)").matches;
  reels.forEach((reel) => {
    const video = reel.querySelector("video");
    const play = () => video.play().catch(() => {});
    const stop = () => video.pause();
    if (hasMouse) {
      reel.addEventListener("mouseenter", play);
      reel.addEventListener("mouseleave", stop);
      reel.addEventListener("focus", play);
      reel.addEventListener("blur", stop);
    } else {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => (entry.isIntersecting ? play() : stop()));
      }, { threshold: 0.6 }).observe(reel);
    }
  });

  // 1. Personal greeting after login
  const user = getCurrentUser();
  if (user) {
    const greeting = document.getElementById("greeting");
    greeting.textContent = `Welcome back, ${user.name.split(" ")[0]}.`;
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

  // 3. Example packing list: real products with the reason they were picked
  const example = [
    { id: "rain-jacket", reason: "Rain is likely on 2 of 3 days" },
    { id: "travel-umbrella", reason: "Small enough for a day bag" },
    { id: "universal-adapter", reason: "The UK uses type G plugs" },
    { id: "packing-cubes", reason: "Fits 3 days in a cabin case" },
  ];
  document.getElementById("example-list").innerHTML = example
    .map((item) => {
      const product = PRODUCTS.find((p) => p.id === item.id);
      if (!product) return "";
      return `
        <li>
          <a href="product-detail.html?id=${product.id}">
            <img src="${product.image}" alt="" loading="lazy">
            <span class="example-text"><strong>${product.name}</strong><small>${item.reason}</small></span>
            <span class="example-price">${formatPrice(product.price)}</span>
          </a>
        </li>`;
    })
    .join("");

  // 4. Featured products
  const grid = document.getElementById("featured-grid");
  const featured = PRODUCTS.filter((product) => product.featured);
  renderProductGrid(grid, featured);
  enableGridButtons(grid);
});
