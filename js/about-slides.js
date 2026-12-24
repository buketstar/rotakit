// =========================================================
// About Us: photo strip. All travel photos sit in one long row that
// slides slowly to the left (the sliding itself is a CSS animation).
// The row is added twice, so when the first copy has moved out of
// view the second copy is in exactly the same place and the loop
// has no visible jump.
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  // Ten photos with the same warm travel feeling, in the order they appear
  const photos = [
    "city-6", "beach-3", "beach-5", "city-5", "nature-2",
    "beach-6", "city-4", "nature-4", "ski-2", "ski-6",
  ].map((name) => `images/about/${name}.jpg`);

  const track = document.getElementById("about-strip");
  [...photos, ...photos].forEach((src) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    track.appendChild(img);
  });
});
