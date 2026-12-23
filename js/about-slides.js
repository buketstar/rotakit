// =========================================================
// About Us: fast photo slideshow in a frame next to the contact form.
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

  // Two photo layers, so the new photo fades in on top of the old one
  const frame = document.getElementById("about-photo");
  const layers = [0, 1].map(() => {
    const img = document.createElement("img");
    img.alt = "";
    frame.appendChild(img);
    return img;
  });
  let front = 0;
  let current = 0;

  const showPhoto = (index) => {
    current = index % photos.length;
    const back = 1 - front;
    layers[back].onload = () => {
      layers[back].classList.add("is-visible");
      layers[front].classList.remove("is-visible");
      front = back;
    };
    layers[back].src = photos[current];
    // Load the next photo early, so it is ready when its turn comes
    new Image().src = photos[(current + 1) % photos.length];
  };

  showPhoto(0);
  setInterval(() => showPhoto(current + 1), SLIDE_TIME);
});
