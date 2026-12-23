// =========================================================
// Product photo gallery (used on the detail page)
//  - slider with arrows, thumbnails, keyboard and swipe
//  - "views": every photo of the product + 2 close-up views
//  - hover zoom that follows the mouse, click = full screen (lightbox)
//  - 360° view: drag the product left / right to turn it
// =========================================================

function createGallery(box, product) {
  // Safe defaults, in case an older products.js is still in the browser cache
  const focus = product.focus || "50% 50%";
  const photos = product.photos || [product.image];
  // ---------- 1. Build the list of views ----------
  // A view = photo + zoom level + which part of the photo to show.
  const views = photos.map((src, i) => ({
    src, zoom: 1, pos: i === 0 ? focus : "50% 50%", label: i === 0 ? "Main photo" : `Photo ${i + 1}`,
  }));
  // Close-ups look around the focus point of the photo (centre for most products)
  const focusY = parseFloat(focus.split(" ")[1]);
  views.push({ src: product.image, zoom: 1.9, pos: `50% ${focusY === 50 ? 38 : focusY - 25}%`, label: "Close-up: top" });
  views.push({ src: product.image, zoom: 1.9, pos: `50% ${focusY === 50 ? 68 : focusY - 5}%`, label: "Close-up: detail" });

  let current = 0;
  let spinning = false; // true while the 360° view is open

  // ---------- 2. HTML ----------
  box.innerHTML = `
    <div class="gallery-stage fit-${product.fit || "cover"}" style="background:${product.color}">
      <div class="gallery-track">
        ${views.map((view, i) => `
          <div class="gallery-slide">
            <img src="${view.src}" alt="${product.name} - ${view.label}" ${i > 0 ? 'loading="lazy"' : ""}
              style="object-position:${view.pos}; transform-origin:${view.pos}; transform:scale(${view.zoom})" data-zoom="${view.zoom}" data-pos="${view.pos}">
          </div>`).join("")}
      </div>

      <!-- 360° view (hidden until the button is pressed) -->
      <div class="spin-view hidden">
        <div class="spin-card">
          <img class="spin-front" src="${product.image}" alt="${product.name} - 360° view" style="object-position:${focus}">
          <img class="spin-back ${photos[1] ? "" : "mirror"}" src="${photos[1] || product.image}" alt="">
        </div>
        <div class="spin-shadow"></div>
        <span class="spin-hint">⟵ Drag to rotate ⟶</span>
      </div>

      <button class="gallery-arrow prev" aria-label="Previous photo">‹</button>
      <button class="gallery-arrow next" aria-label="Next photo">›</button>
      <span class="gallery-counter"></span>
      <span class="zoom-hint">Hover to zoom · click for full screen</span>
    </div>

    <div class="gallery-thumbs">
      ${views.map((view, i) => `
        <button class="thumb" data-index="${i}" title="${view.label}">
          <img src="${view.src}" alt="" style="object-position:${view.pos}; transform-origin:${view.pos}; transform:scale(${view.zoom})">
        </button>`).join("")}
      <button class="thumb thumb-360" title="360° view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 01-14.9 4"/><path d="M4 12a8 8 0 0114.9-4"/><path d="M19 3v5h-5"/><path d="M5 21v-5h5"/></svg><span>360°</span></button>
    </div>`;

  const stage = box.querySelector(".gallery-stage");
  const track = box.querySelector(".gallery-track");
  const slides = box.querySelectorAll(".gallery-slide img");
  const thumbs = box.querySelectorAll(".thumb[data-index]");
  const counter = box.querySelector(".gallery-counter");
  const spinView = box.querySelector(".spin-view");
  const spinButton = box.querySelector(".thumb-360");

  // ---------- 3. Slider ----------
  function show(index) {
    closeSpin();
    current = (index + views.length) % views.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    thumbs.forEach((thumb, i) => thumb.classList.toggle("active", i === current));
    counter.textContent = `${current + 1} / ${views.length}`;
  }

  box.querySelector(".gallery-arrow.prev").addEventListener("click", () => show(current - 1));
  box.querySelector(".gallery-arrow.next").addEventListener("click", () => show(current + 1));
  thumbs.forEach((thumb) => thumb.addEventListener("click", () => show(Number(thumb.dataset.index))));

  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, select, textarea") || document.querySelector(".lightbox")) return;
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });

  // Swipe on phones
  let touchX = 0;
  stage.addEventListener("touchstart", (event) => { touchX = event.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    if (spinning) return;
    const distance = event.changedTouches[0].clientX - touchX;
    if (Math.abs(distance) > 50) show(distance < 0 ? current + 1 : current - 1);
  });

  // ---------- 4. Hover zoom (the zoomed part follows the mouse) ----------
  stage.addEventListener("mousemove", (event) => {
    if (spinning || event.target.closest("button")) return;
    const img = slides[current];
    const rect = stage.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    img.style.transformOrigin = `${x}% ${y}%`;
    img.style.transform = `scale(${Number(img.dataset.zoom) * 2})`;
  });

  stage.addEventListener("mouseleave", () => {
    const img = slides[current];
    img.style.transformOrigin = img.dataset.pos; // back to the normal view
    img.style.transform = `scale(${img.dataset.zoom})`;
  });

  // Click on the photo = full screen
  stage.addEventListener("click", (event) => {
    if (spinning || event.target.closest("button")) return;
    openLightbox(views[current].src, `${product.name} - ${views[current].label}`);
  });

  // ---------- 5. 360° view ----------
  // The photo sits on a 3D card. Dragging changes the angle (rotateY).
  // The back side shows the second photo (or the mirrored main photo).
  const card = box.querySelector(".spin-card");
  const shadow = box.querySelector(".spin-shadow");
  let angle = 0;
  let dragging = false;
  let lastX = 0;
  let autoTurn = true;

  function drawSpin() {
    card.style.transform = `rotateY(${angle}deg)`;
    // The shadow gets thinner when the product is seen from the side
    shadow.style.transform = `scaleX(${0.45 + 0.55 * Math.abs(Math.cos((angle * Math.PI) / 180))})`;
  }

  function spinLoop() {
    if (!spinning) return;
    if (autoTurn && !dragging) {
      angle += 0.6; // slow automatic turn until the user drags
      drawSpin();
    }
    requestAnimationFrame(spinLoop);
  }

  function openSpin() {
    spinning = true;
    autoTurn = true;
    spinView.classList.remove("hidden");
    stage.classList.add("spin-mode");
    spinButton.classList.add("active");
    thumbs.forEach((thumb) => thumb.classList.remove("active"));
    counter.textContent = "360° view";
    requestAnimationFrame(spinLoop);
  }

  function closeSpin() {
    spinning = false;
    spinView.classList.add("hidden");
    stage.classList.remove("spin-mode");
    spinButton.classList.remove("active");
  }

  spinButton.addEventListener("click", () => (spinning ? show(current) : openSpin()));

  spinView.addEventListener("pointerdown", (event) => {
    dragging = true;
    autoTurn = false;
    lastX = event.clientX;
    spinView.setPointerCapture(event.pointerId);
  });
  spinView.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    angle += (event.clientX - lastX) * 0.8; // 1 px of mouse movement = 0.8 degrees
    lastX = event.clientX;
    drawSpin();
  });
  spinView.addEventListener("pointerup", () => { dragging = false; });
  spinView.addEventListener("pointercancel", () => { dragging = false; });

  // ---------- 6. Colour photos ----------
  // Called when the user picks a colour. If that colour has its own photo
  // (see COLOR_PHOTOS in products.js) it replaces the main photo.
  function changeColor(colorName) {
    const color = product.colors.find((c) => c.name === colorName);
    stage.classList.add("flash"); // short fade as feedback
    setTimeout(() => stage.classList.remove("flash"), 350);
    setMainPhoto(color && color.photo ? color.photo : product.image);
  }

  // The main photo and the two close-ups (the last two views) show the chosen colour
  function setMainPhoto(src) {
    [0, views.length - 2, views.length - 1].forEach((i) => {
      views[i].src = src;
      slides[i].src = src;
      thumbs[i].querySelector("img").src = src;
    });
    box.querySelector(".spin-front").src = src;
    show(0);
  }

  show(0);
  return { changeColor };
}

// ---------- Lightbox: a photo in full screen ----------
function openLightbox(src, caption) {
  const box = document.createElement("div");
  box.className = "lightbox";
  box.innerHTML = `
    <button class="modal-close" aria-label="Close">×</button>
    <img src="${src}" alt="${caption}">
    <p>${caption}</p>`;
  document.body.appendChild(box);
  document.body.classList.add("no-scroll");
  requestAnimationFrame(() => box.classList.add("open"));

  function close() {
    box.remove();
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", onKey);
  }
  function onKey(event) {
    if (event.key === "Escape") close();
  }
  // Click anywhere (or Esc) to close
  box.addEventListener("click", close);
  document.addEventListener("keydown", onKey);
}
