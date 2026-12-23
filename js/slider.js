// =========================================================
// Home page hero slider
// - changes slide every 6 seconds (autoplay)
// - arrows, dots, keyboard arrows and finger swipe on phones
// - stops while the mouse is over the slider
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const slider = document.getElementById("hero-slider");
  if (!slider) return;

  const slides = slider.querySelectorAll(".slide");
  const dotsBox = slider.querySelector(".slider-dots");
  const DELAY = 6000; // milliseconds between slides
  let current = 0;
  let timer = null;

  // Create one dot for every slide
  slides.forEach((slide, index) => {
    const dot = document.createElement("button");
    dot.setAttribute("aria-label", `Go to slide ${index + 1}`);
    dot.addEventListener("click", () => {
      showSlide(index);
      restart();
    });
    dotsBox.appendChild(dot);
  });
  const dots = dotsBox.querySelectorAll("button");

  // Show the slide with the given number (wraps around at both ends)
  function showSlide(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle("active", i === current));
    dots.forEach((dot, i) => dot.classList.toggle("active", i === current));
  }

  // Autoplay helpers
  function start() {
    stop();
    timer = setInterval(() => showSlide(current + 1), DELAY);
  }
  function stop() {
    clearInterval(timer);
  }
  function restart() {
    start();
  }

  // Arrow buttons
  slider.querySelector(".prev").addEventListener("click", () => {
    showSlide(current - 1);
    restart();
  });
  slider.querySelector(".next").addEventListener("click", () => {
    showSlide(current + 1);
    restart();
  });

  // Keyboard: left / right arrow keys
  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, select, textarea")) return;
    if (event.key === "ArrowLeft") { showSlide(current - 1); restart(); }
    if (event.key === "ArrowRight") { showSlide(current + 1); restart(); }
  });

  // Pause while the mouse is over the slider
  slider.addEventListener("mouseenter", stop);
  slider.addEventListener("mouseleave", start);

  // Swipe on touch screens: compare where the finger started and ended
  let touchStartX = 0;
  slider.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0].clientX;
  }, { passive: true });
  slider.addEventListener("touchend", (event) => {
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > 50) {
      showSlide(distance < 0 ? current + 1 : current - 1);
      restart();
    }
  });

  showSlide(0);
  start();
});
