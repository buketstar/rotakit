// =========================================================
// About Us header: fast photo slideshow
// The same photo is shown twice: sharp in a frame and blurred behind it.
// Every 2.2 seconds the next photo fades in.
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
  const PHOTO_COUNT = { city: 6, beach: 6, ski: 6, business: 5, nature: 5 };
  const SLIDE_TIME = 2200;

  // Mix the types: city-1, beach-1, ski-1, business-1, nature-1, city-2 ...
  const photos = [];
  for (let i = 1; i <= 6; i++) {
    Object.keys(PHOTO_COUNT).forEach((type) => {
      if (i <= PHOTO_COUNT[type]) photos.push(`images/about/${type}-${i}.jpg`);
    });
  }

  // Two layers in each place, so the new photo fades in on top of the old one
  const makeLayers = (box) => [0, 1].map(() => {
    const img = document.createElement("img");
    img.alt = "";
    box.appendChild(img);
    return img;
  });
  const bgLayers = makeLayers(document.getElementById("about-bg"));
  const photoLayers = makeLayers(document.getElementById("about-photo"));
  let front = 0;
  let current = 0;

  const showPhoto = (index) => {
    current = index % photos.length;
    const back = 1 - front;
    photoLayers[back].onload = () => {
      [bgLayers, photoLayers].forEach((pair) => {
        pair[back].classList.add("is-visible");
        pair[front].classList.remove("is-visible");
      });
      front = back;
    };
    bgLayers[back].src = photos[current];
    photoLayers[back].src = photos[current];
    // Load the next photo early, so it is ready when its turn comes
    new Image().src = photos[(current + 1) % photos.length];
  };

  showPhoto(0);
  setInterval(() => showPhoto(current + 1), SLIDE_TIME);
});
