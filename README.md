# RotaKit – Smart Travel Gear Shop

MIS326 Web Programming final project (İzmir Bakırçay University).

RotaKit is an e-commerce site for travel gear. Its **Trip Planner** takes a destination, dates, travellers and trip type,
then checks live data and builds a packing list where every product comes with a reason.

## Pages
- `index.html` – home page (banner, featured products, quick trip form)
- `shop.html` – product grid with search, category / price filters and sorting
- `product-detail.html` – product details, rating, wishlist, related products
- `cart.html` – cart with quantities, totals and currency conversion
- `trip.html` – Trip Planner
- `about.html` – about us and contact form
- `login.html` – login, register, Google login, account page

## APIs (no API keys)
- Open-Meteo Geocoding + Forecast – city coordinates and weather
- ExchangeRate-API (open.er-api.com) – exchange rates for the Trip Planner (Frankfurter as backup)
- Frankfurter – exchange rates in the cart
- Nager.Date – public holidays
- Firebase Authentication – Google login

## Run locally
```
python -m http.server 8000
```
Then open http://localhost:8000

Banner photos: [Pixabay](https://pixabay.com) (Pixabay Content License). Product photos were chosen by the team.
