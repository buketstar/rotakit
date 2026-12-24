// =========================================================
// About Us: photo strip. All travel photos sit in one long row that
// slides slowly to the left (the sliding itself is a CSS animation).
// The row is added twice, so when the first copy has moved out of
// view the second copy is in exactly the same place and the loop
// has no visible jump.
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const PHOTO_COUNT = { city: 6, beach: 6, ski: 6, business: 5, nature: 5 };

  // Mix the types: city-1, beach-1, ski-1, business-1, nature-1, city-2 ...
  const photos = [];
  for (let i = 1; i <= 6; i++) {
    Object.keys(PHOTO_COUNT).forEach((type) => {
      if (i <= PHOTO_COUNT[type]) photos.push(`images/about/${type}-${i}.jpg`);
    });
  }

  const track = document.getElementById("about-strip");
  [...photos, ...photos].forEach((src) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    track.appendChild(img);
  });
});
