// =========================================================
// Product catalogue (RotaKit's own product database)
//
// Fields of a product:
//   id          unique text id, also used in URLs and the cart
//   name        product name
//   category    one of CATEGORIES
//   price       price in TL
//   oldPrice    (optional) price before discount
//   stock       pieces in stock (0 = sold out)
//   rating      average stars (1-5)
//   featured    true = shown on the home page
//   image       photo path (images/products/<id>.jpg)
//   icon, color emoji + background, used if there is no photo
//   description, features  shown on the detail page
//   (added below) sku, colors, sizes, photos
// =========================================================

const CATEGORIES = [
  "Luggage & Bags",
  "Packing & Organisation",
  "Electronics",
  "Rain & Cold",
  "Sun & Beach",
  "Ski & Snow",
  "Hiking & Camping",
  "Flight Comfort",
  "Care & Health",
  "Business",
  "Kids & Family",
  "Documents & Security",
];

const PRODUCTS = [
  // ---------------- Luggage & Bags ----------------
  {
    id: "cabin-suitcase", name: "AirLite Cabin Spinner 55 cm", category: "Luggage & Bags",
    price: 2499, oldPrice: 2999, stock: 24, rating: 4.6, featured: true, icon: "🧳", color: "#d8ecf3",
    description: "Lightweight polycarbonate suitcase that fits the cabin rules of most airlines. Ideal for trips up to a week.",
    features: ["55 x 40 x 20 cm (cabin size)", "Weight: 2.4 kg", "4 double spinner wheels", "Built-in TSA lock"],
  },
  {
    id: "large-suitcase", name: "AirLite Check-in Spinner 75 cm", category: "Luggage & Bags",
    price: 3499, stock: 12, rating: 4.4, featured: false, icon: "🧳", color: "#e4e0f5",
    description: "Spacious suitcase for long holidays. The expandable zip gives you 15% more room for the way back.",
    features: ["95 L (+15% expandable)", "Weight: 4.1 kg", "Built-in TSA lock", "10 year warranty"],
  },
  {
    id: "travel-backpack", name: "Nomad 30 L Travel Backpack", category: "Luggage & Bags",
    price: 1599, stock: 31, rating: 4.7, featured: true, icon: "🎒", color: "#e2f2e5",
    description: "Cabin-size backpack that opens like a suitcase. Perfect for weekend trips without checked luggage.",
    features: ["30 L, cabin size", "Padded 15.6\" laptop pocket", "Water-resistant fabric", "Hidden back pocket"],
  },
  {
    id: "duffel-bag", name: "Weekender Duffel Bag 40 L", category: "Luggage & Bags",
    price: 1299, oldPrice: 1499, stock: 18, rating: 4.5, featured: false, icon: "👝", color: "#efe6da",
    description: "Soft duffel with a separate shoe compartment. Slides onto your suitcase handle.",
    features: ["40 L", "Shoe compartment", "Trolley sleeve", "Detachable shoulder strap"],
  },
  {
    id: "anti-theft-bag", name: "SafeCity Anti-Theft Crossbody", category: "Luggage & Bags",
    price: 899, stock: 27, rating: 4.5, featured: false, icon: "👜", color: "#ece6dd",
    description: "Small bag with hidden zips and a cut-proof strap. Keeps your phone and wallet safe in crowded streets.",
    features: ["Lockable hidden zips", "Cut-proof steel strap", "RFID-blocking pocket", "Fits a 7\" phone"],
  },

  // ---------------- Packing & Organisation ----------------
  {
    id: "packing-cubes", name: "Packing Cubes Set (6 pcs)", category: "Packing & Organisation",
    price: 449, stock: 60, rating: 4.8, featured: false, icon: "📦", color: "#fbe9d7",
    description: "Keep clothes organised and save space in any suitcase. Three sizes plus shoe and laundry bags.",
    features: ["6 pieces in 3 sizes", "Breathable mesh tops", "Shoe + laundry bag", "Machine washable"],
  },
  {
    id: "compression-bags", name: "Roll-Up Compression Bags (8 pcs)", category: "Packing & Organisation",
    price: 299, stock: 44, rating: 4.3, featured: false, icon: "🗜️", color: "#e7ecf2",
    description: "Roll the air out by hand, no vacuum needed. Bulky winter clothes take half the space.",
    features: ["8 bags, 2 sizes", "Saves up to 60% space", "No pump needed", "Reusable"],
  },
  {
    id: "cable-organiser", name: "Tech Cable Organiser Pouch", category: "Packing & Organisation",
    price: 349, stock: 38, rating: 4.6, featured: false, icon: "🧩", color: "#e3e8ef",
    description: "Elastic loops and pockets for chargers, cables and adapters. No more tangled cables.",
    features: ["12 elastic loops", "Fits a power bank", "Water-resistant", "Slim design"],
  },
  {
    id: "luggage-scale", name: "Digital Luggage Scale", category: "Packing & Organisation",
    price: 249, stock: 50, rating: 4.4, featured: false, icon: "⚖️", color: "#eef0e4",
    description: "Weigh your bag before you leave and avoid overweight fees at the airport.",
    features: ["Up to 50 kg", "Accurate to 10 g", "Backlit display", "Battery included"],
  },

  // ---------------- Electronics ----------------
  {
    id: "universal-adapter", name: "WorldPlug Universal Adapter", category: "Electronics",
    price: 399, oldPrice: 499, stock: 73, rating: 4.5, featured: true, icon: "🔌", color: "#e0e9f7",
    description: "One adapter for 150+ countries (types A, C, G, I). Includes 2 USB-A and 1 USB-C port.",
    features: ["Plug types A / C / G / I", "2x USB-A + 1x USB-C", "Built-in safety fuse", "100-250 V"],
  },
  {
    id: "power-bank", name: "PowerGo 20,000 mAh Power Bank", category: "Electronics",
    price: 899, stock: 41, rating: 4.6, featured: false, icon: "🔋", color: "#e5f4ec",
    description: "Charges a phone 4-5 times. Allowed in cabin baggage. Fast charging over USB-C.",
    features: ["20,000 mAh (74 Wh)", "22.5 W fast charge", "Cabin approved", "Charges 2 devices at once"],
  },
  {
    id: "mini-fan", name: "Breeze Portable Mini Fan", category: "Electronics",
    price: 349, stock: 22, rating: 4.2, featured: false, icon: "🌀", color: "#dff3f6",
    description: "Rechargeable handheld fan with 3 speeds. A life saver on hot summer days.",
    features: ["3 speeds", "Up to 8 hours", "Foldable desk stand", "USB-C charging"],
  },
  {
    id: "nc-headphones", name: "QuietFly Noise-Cancelling Headphones", category: "Electronics",
    price: 2999, oldPrice: 3499, stock: 9, rating: 4.7, featured: true, icon: "🎧", color: "#e6e3ef",
    description: "Active noise cancelling blocks engine noise on long flights. Comes with an airplane adapter.",
    features: ["Active noise cancelling", "40 hours battery", "Airplane adapter included", "Foldable"],
  },

  // ---------------- Rain & Cold ----------------
  {
    id: "rain-jacket", name: "StormShell Packable Rain Jacket", category: "Rain & Cold",
    price: 1199, stock: 26, rating: 4.5, featured: false, icon: "🧥", color: "#e3e8f2",
    description: "Waterproof and windproof jacket that folds into its own pocket. Weighs only 280 g.",
    features: ["10,000 mm waterproof", "Packs into its pocket", "Weight: 280 g", "Unisex XS-XXL"],
  },
  {
    id: "travel-umbrella", name: "Compact Auto Umbrella", category: "Rain & Cold",
    price: 299, stock: 47, rating: 4.3, featured: false, icon: "☂️", color: "#ece3f3",
    description: "Automatic open-close umbrella that fits in a backpack side pocket.",
    features: ["Auto open / close", "Wind-resistant frame", "22 cm folded", "Weight: 330 g"],
  },
  {
    id: "down-jacket", name: "ThermoLite Packable Down Jacket", category: "Rain & Cold",
    price: 2799, oldPrice: 3299, stock: 14, rating: 4.7, featured: false, icon: "🧥", color: "#dfe7f0",
    description: "Warm down jacket that packs into a small bag. Great for cold cities and mountain evenings.",
    features: ["90/10 down filling", "Comfort down to -5°C", "Packs into a pouch", "Water-repellent"],
  },
  {
    id: "thermal-set", name: "Thermal Base Layer Set", category: "Rain & Cold",
    price: 899, stock: 33, rating: 4.6, featured: false, icon: "👕", color: "#f3e1e1",
    description: "Warm top and leggings to wear under your clothes on cold days.",
    features: ["Top + leggings", "Warm down to -10°C", "Quick dry", "Anti-odour fabric"],
  },
  {
    id: "beanie-gloves", name: "Beanie & Touch Gloves Set", category: "Rain & Cold",
    price: 499, stock: 40, rating: 4.4, featured: false, icon: "🧤", color: "#f1e6dc",
    description: "Soft knitted beanie with gloves that work on touch screens.",
    features: ["Touch-screen fingertips", "Fleece lining", "One size", "Gift box"],
  },
  {
    id: "neck-gaiter", name: "Fleece Neck Gaiter", category: "Rain & Cold",
    price: 249, stock: 52, rating: 4.3, featured: false, icon: "🧣", color: "#e9e1ee",
    description: "Warm neck warmer that can also be worn as a face mask against cold wind.",
    features: ["Soft fleece", "Can cover face and ears", "One size", "Machine washable"],
  },
  {
    id: "hand-warmers", name: "Hand Warmers (10 pairs)", category: "Rain & Cold",
    price: 249, stock: 80, rating: 4.4, featured: false, icon: "🔥", color: "#f7e2d6",
    description: "Air-activated heat packs that stay warm for up to 10 hours.",
    features: ["10 pairs", "Up to 10 hours heat", "No batteries", "Fits in gloves"],
  },

  // ---------------- Sun & Beach ----------------
  {
    id: "sunscreen", name: "Sunscreen SPF 50+ (100 ml)", category: "Sun & Beach",
    price: 329, stock: 66, rating: 4.7, featured: false, icon: "🧴", color: "#fdf1d6",
    description: "High protection sunscreen in a cabin-friendly 100 ml bottle.",
    features: ["SPF 50+ UVA/UVB", "Water resistant", "100 ml (cabin OK)", "Reef friendly"],
  },
  {
    id: "sun-hat", name: "Foldable Sun Hat", category: "Sun & Beach",
    price: 379, stock: 29, rating: 4.2, featured: false, icon: "👒", color: "#fbf0dc",
    description: "Wide-brim hat with UV protection that can be folded without losing its shape.",
    features: ["UPF 50+", "Foldable", "Adjustable chin strap", "Breathable"],
  },
  {
    id: "sunglasses", name: "Polarized Sunglasses", category: "Sun & Beach",
    price: 749, stock: 35, rating: 4.5, featured: false, icon: "🕶️", color: "#e2e6ea",
    description: "Polarized lenses that reduce glare from water, snow and roads.",
    features: ["UV400", "Polarized lenses", "Hard case included", "Unisex frame"],
  },
  {
    id: "beach-towel", name: "Quick-Dry Beach Towel", category: "Sun & Beach",
    price: 449, stock: 39, rating: 4.6, featured: false, icon: "🏖️", color: "#d9eef6",
    description: "Large microfibre towel that dries 3x faster than cotton and folds very small.",
    features: ["180 x 90 cm", "Sand-free microfibre", "Dries 3x faster", "Carry pouch"],
  },
  {
    id: "flip-flops", name: "Comfort Flip-Flops", category: "Sun & Beach",
    price: 299, stock: 58, rating: 4.2, featured: false, icon: "🩴", color: "#f6e7d8",
    description: "Soft, light flip-flops for the beach, pool and hotel shower.",
    features: ["Anti-slip sole", "Quick dry", "Sizes 36-46", "Weight: 180 g"],
  },
  {
    id: "phone-pouch", name: "Waterproof Phone Pouch", category: "Sun & Beach",
    price: 199, stock: 70, rating: 4.4, featured: false, icon: "📱", color: "#dcebf7",
    description: "Take photos in the sea without risk. The touch screen works through the pouch.",
    features: ["IPX8 waterproof", "Phones up to 7\"", "Neck strap", "Floats on water"],
  },
  {
    id: "snorkel-set", name: "Full-Face Snorkel Mask", category: "Sun & Beach",
    price: 1099, oldPrice: 1299, stock: 15, rating: 4.4, featured: false, icon: "🤿", color: "#d6eef3",
    description: "Breathe naturally through nose and mouth while you explore the sea.",
    features: ["180° view", "Anti-fog lens", "Dry-top valve", "S/M and L/XL sizes"],
  },
  {
    id: "beach-bag", name: "Large Beach Tote Bag", category: "Sun & Beach",
    price: 549, stock: 21, rating: 4.3, featured: false, icon: "👜", color: "#f5ead9",
    description: "Big tote with a waterproof inner pocket for wet swimwear.",
    features: ["35 L", "Waterproof inner pocket", "Zip closure", "Shoulder straps"],
  },

  // ---------------- Ski & Snow ----------------
  {
    id: "ski-goggles", name: "Anti-Fog Ski Goggles", category: "Ski & Snow",
    price: 1299, stock: 17, rating: 4.6, featured: false, icon: "🥽", color: "#e1e7f4",
    description: "Double-layer anti-fog lens with full UV protection for snowy slopes.",
    features: ["Anti-fog double lens", "UV400", "Helmet compatible", "Wide field of view"],
  },
  {
    id: "ski-helmet", name: "Ski & Snowboard Helmet", category: "Ski & Snow",
    price: 2199, stock: 8, rating: 4.7, featured: false, icon: "⛑️", color: "#e8e9f0",
    description: "Light, certified helmet with adjustable vents and a goggle clip.",
    features: ["EN 1077 certified", "Adjustable vents", "Goggle clip", "Sizes S / M / L"],
  },
  {
    id: "ski-gloves", name: "Waterproof Ski Gloves", category: "Ski & Snow",
    price: 899, stock: 23, rating: 4.5, featured: false, icon: "🧤", color: "#e4e2ef",
    description: "Insulated gloves with a waterproof membrane and long cuffs that keep snow out.",
    features: ["Waterproof membrane", "Warm to -20°C", "Touch-screen thumb", "Sizes S-XL"],
  },
  {
    id: "ski-socks", name: "Merino Ski Socks (2 pairs)", category: "Ski & Snow",
    price: 449, stock: 36, rating: 4.6, featured: false, icon: "🧦", color: "#efe5e5",
    description: "Warm merino wool socks with extra padding on the shin.",
    features: ["2 pairs", "Merino wool", "Shin padding", "Sizes 36-46"],
  },

  // ---------------- Hiking & Camping ----------------
  {
    id: "water-bottle", name: "Insulated Water Bottle 750 ml", category: "Hiking & Camping",
    price: 549, stock: 45, rating: 4.7, featured: false, icon: "🥤", color: "#e0f0e8",
    description: "Keeps drinks cold for 24 hours or hot for 12 hours. Refill and save money on trips.",
    features: ["750 ml", "Stainless steel", "24 h cold / 12 h hot", "Leak-proof lid"],
  },
  {
    id: "headlamp", name: "Rechargeable Headlamp", category: "Hiking & Camping",
    price: 399, stock: 30, rating: 4.5, featured: false, icon: "🔦", color: "#ecebe0",
    description: "Hands-free light for camping, early hikes and power cuts.",
    features: ["300 lumens", "USB-C charging", "Red night mode", "IPX4 splash proof"],
  },
  {
    id: "hiking-boots", name: "TrailPro Waterproof Hiking Boots", category: "Hiking & Camping",
    price: 3299, oldPrice: 3799, stock: 11, rating: 4.6, featured: false, icon: "🥾", color: "#ede4d8",
    description: "Waterproof mid-cut boots with a grippy sole for rocky and muddy trails.",
    features: ["Waterproof membrane", "Vibram-style grip sole", "Ankle support", "Sizes 36-46"],
  },
  {
    id: "trekking-poles", name: "Foldable Trekking Poles (pair)", category: "Hiking & Camping",
    price: 899, stock: 16, rating: 4.4, featured: false, icon: "🦯", color: "#e5ebe1",
    description: "Aluminium poles that fold to 38 cm. Reduce knee pain on steep trails.",
    features: ["Folds to 38 cm", "Adjustable 110-130 cm", "Cork grips", "Weight: 480 g (pair)"],
  },
  {
    id: "sleeping-bag", name: "3-Season Sleeping Bag", category: "Hiking & Camping",
    price: 1899, stock: 10, rating: 4.5, featured: false, icon: "🛌", color: "#e3eadf",
    description: "Light mummy sleeping bag for camping from spring to autumn.",
    features: ["Comfort 5°C", "Weight: 1.2 kg", "Compression sack", "Left or right zip"],
  },

  // ---------------- Flight Comfort ----------------
  {
    id: "neck-pillow", name: "Memory Foam Neck Pillow", category: "Flight Comfort",
    price: 399, stock: 48, rating: 4.4, featured: false, icon: "💤", color: "#e6e2f6",
    description: "Supports your neck on flights and long bus rides. Clips onto your bag.",
    features: ["Memory foam", "Washable cover", "Bag clip", "Carry pouch"],
  },
  {
    id: "sleep-kit", name: "Sleep Mask & Earplugs Kit", category: "Flight Comfort",
    price: 199, stock: 75, rating: 4.3, featured: false, icon: "😴", color: "#dfe4f3",
    description: "Block out light and noise in planes, hostels and hotel rooms.",
    features: ["3D contoured eye mask", "2 pairs of earplugs", "Travel pouch"],
  },
  {
    id: "compression-socks", name: "Flight Compression Socks", category: "Flight Comfort",
    price: 349, stock: 42, rating: 4.5, featured: false, icon: "🧦", color: "#e2e9f1",
    description: "Improve blood flow and reduce swollen legs on flights longer than 4 hours.",
    features: ["15-20 mmHg", "Breathable cotton", "Sizes S-XL", "Unisex"],
  },
  {
    id: "travel-blanket", name: "Packable Travel Blanket", category: "Flight Comfort",
    price: 499, stock: 25, rating: 4.4, featured: false, icon: "🧶", color: "#ece4f0",
    description: "Soft fleece blanket that packs into its own case. Planes are often cold at night.",
    features: ["150 x 110 cm", "Packs into case", "Luggage strap", "Machine washable"],
  },

  // ---------------- Care & Health ----------------
  {
    id: "toiletry-bag", name: "Hanging Toiletry Bag", category: "Care & Health",
    price: 449, stock: 34, rating: 4.6, featured: false, icon: "👝", color: "#e3eef0",
    description: "Hang it in the hotel bathroom and see everything at once.",
    features: ["Hanging hook", "4 compartments", "Water-resistant", "Clear airport pouch"],
  },
  {
    id: "bottle-set", name: "Travel Bottles Set (100 ml)", category: "Care & Health",
    price: 249, stock: 63, rating: 4.5, featured: false, icon: "🧪", color: "#dcf1ee",
    description: "Leak-proof silicone bottles that follow airport liquid rules.",
    features: ["4 bottles x 100 ml", "Leak-proof", "BPA free", "Clear zip bag"],
  },
  {
    id: "first-aid", name: "Mini First Aid Kit", category: "Care & Health",
    price: 299, stock: 46, rating: 4.6, featured: false, icon: "🩹", color: "#f6dede",
    description: "Plasters, bandages, antiseptic wipes and more in a small pouch.",
    features: ["32 pieces", "Compact pouch", "Water resistant", "Emergency guide"],
  },
  {
    id: "insect-repellent", name: "Insect Repellent Spray", category: "Care & Health",
    price: 229, stock: 55, rating: 4.3, featured: false, icon: "🦟", color: "#e6f1dc",
    description: "Protects against mosquitoes and ticks for up to 8 hours.",
    features: ["8 hours protection", "100 ml (cabin OK)", "Skin friendly", "DEET free"],
  },
  {
    id: "laundry-sheets", name: "Travel Laundry Sheets", category: "Care & Health",
    price: 149, stock: 90, rating: 4.1, featured: false, icon: "🧼", color: "#e4f1f8",
    description: "Wash clothes in the hotel sink. Great for trips longer than a week.",
    features: ["50 sheets", "No liquids", "Fresh scent", "Hand or machine wash"],
  },

  // ---------------- Business ----------------
  {
    id: "garment-bag", name: "Suit Garment Bag", category: "Business",
    price: 749, stock: 19, rating: 4.5, featured: false, icon: "👔", color: "#e3e3ea",
    description: "Carry a suit or dress without creases. Folds in half and fits the cabin.",
    features: ["Crease-free", "Shoe pocket", "Cabin size when folded", "Hanger hook"],
  },
  {
    id: "travel-steamer", name: "Mini Travel Steamer", category: "Business",
    price: 999, stock: 13, rating: 4.3, featured: false, icon: "♨️", color: "#e9e4f1",
    description: "Remove creases from shirts in minutes before an important meeting.",
    features: ["Ready in 25 seconds", "Dual voltage 110/230 V", "Foldable handle", "100 ml tank"],
  },
  {
    id: "laptop-backpack", name: "Executive Laptop Backpack", category: "Business",
    price: 1799, stock: 20, rating: 4.6, featured: false, icon: "💼", color: "#e1e4ea",
    description: "Slim backpack with a padded laptop section, USB port and luggage strap.",
    features: ["Fits 16\" laptop", "USB charging port", "Trolley strap", "Water-resistant"],
  },

  // ---------------- Kids & Family ----------------
  {
    id: "kids-headphones", name: "Kids Volume-Limited Headphones", category: "Kids & Family",
    price: 599, stock: 22, rating: 4.5, featured: false, icon: "🎧", color: "#fde6ee",
    description: "Headphones limited to 85 dB to protect little ears. Cartoons on the plane, quiet parents.",
    features: ["Max 85 dB", "Soft headband", "Foldable", "Ages 3+"],
  },
  {
    id: "travel-stroller", name: "Compact Cabin Stroller", category: "Kids & Family",
    price: 6499, oldPrice: 7299, stock: 6, rating: 4.7, featured: false, icon: "👶", color: "#f3e7f5",
    description: "Folds in one hand and fits in the overhead cabin locker.",
    features: ["Folded: 54 x 44 x 20 cm", "Weight: 6.2 kg", "From 6 months to 22 kg", "Sun canopy"],
  },
  {
    id: "kids-activity-kit", name: "Kids Travel Activity Kit", category: "Kids & Family",
    price: 399, stock: 28, rating: 4.4, featured: false, icon: "🖍️", color: "#fff0d9",
    description: "Colouring book, reusable stickers and magnetic games for long journeys.",
    features: ["No small parts", "Magnetic travel games", "Reusable stickers", "Ages 3-8"],
  },

  // ---------------- Documents & Security ----------------
  {
    id: "passport-wallet", name: "RFID Passport Wallet", category: "Documents & Security",
    price: 349, stock: 57, rating: 4.4, featured: false, icon: "🛂", color: "#e0ecf2",
    description: "Holds passport, boarding pass, cards and cash. RFID blocking protects your cards.",
    features: ["RFID blocking", "Pen holder", "SIM card slot", "Holds 2 passports"],
  },
  {
    id: "tsa-lock", name: "TSA Combination Locks (2 pcs)", category: "Documents & Security",
    price: 249, stock: 64, rating: 4.3, featured: false, icon: "🔒", color: "#e7e9ec",
    description: "Lock your bags; airport security can open them without breaking the lock.",
    features: ["TSA approved", "3-digit code", "2 locks", "Steel cable"],
  },
  {
    id: "luggage-tracker", name: "Bluetooth Luggage Tracker", category: "Documents & Security",
    price: 799, stock: 32, rating: 4.5, featured: false, icon: "📍", color: "#e3eef5",
    description: "Put it in your suitcase and see where your bag is on your phone.",
    features: ["Works with iOS & Android", "1 year battery", "Loud finder sound", "Key ring holder"],
  },
];

// Every product has a photo with the same name in images/products/
// ---------------- Colour and size options ----------------
// Colours: [name, hex code]. The first colour is the one in the main photo.
// Colours listed in COLOR_PHOTOS also have their own photo:
// images/products/<id>-<colour>.jpg  (e.g. travel-umbrella-red.jpg)

const BLACK = ["Black", "#222222"];
const NAVY = ["Navy", "#1f3a5f"];
const GREY = ["Grey", "#8a8f98"];
const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"];

const VARIANTS = {
  "cabin-suitcase": { colors: [BLACK, NAVY, ["Sage", "#8a9a7b"], ["Silver", "#c0c4c8"]] },
  "large-suitcase": { colors: [["Forest Green", "#2f5d50"], BLACK, NAVY] },
  "travel-backpack": { colors: [["Olive Brown", "#5b5236"], BLACK, GREY] },
  "duffel-bag": { colors: [["Olive", "#4b5a3a"], BLACK, NAVY] },
  "anti-theft-bag": { colors: [NAVY, BLACK, GREY] },
  "laptop-backpack": { colors: [BLACK, GREY] },
  "toiletry-bag": { colors: [BLACK, NAVY] },
  "passport-wallet": { colors: [GREY, BLACK, NAVY] },
  "tsa-lock": { colors: [["Blue", "#2563eb"], BLACK, ["White", "#f2f2f2"], ["Pink", "#e8579a"]] },
  "luggage-tracker": { colors: [BLACK, ["Pink", "#f08fb3"], ["Teal", "#3fb8a8"]] },
  "phone-pouch": { colors: [BLACK, ["Blue", "#3b82f6"]] },
  "cable-organiser": { colors: [BLACK, GREY] },
  "mini-fan": { colors: [["Mint", "#a8d8c0"], ["White", "#f2f2f2"], ["Pink", "#f2b8c6"]] },
  "water-bottle": { colors: [["Silver", "#c0c4c8"], BLACK, ["Forest Green", "#3f6b4f"]] },
  "travel-umbrella": { colors: [["Steel Blue", "#4a6fa5"], BLACK, ["Red", "#c0392b"]] },
  "travel-blanket": { colors: [["Sky Blue", "#a9c6d3"], GREY] },
  "sleeping-bag": { colors: [["Blue", "#1e4b8f"], ["Green", "#3f6b4f"]] },
  "kids-headphones": { colors: [["Pink", "#f2b8c6"], ["Blue", "#8ecae6"], ["Mint", "#a8d8c0"]] },
  "travel-stroller": { colors: [["Olive", "#7d8c5a"], BLACK] },
  "beach-towel": { colors: [["Pink", "#e8579a"], ["Turquoise", "#3fb8c4"], ["Sun Yellow", "#f2c94c"]] },
  "beach-bag": { colors: [BLACK, NAVY] },
  "sunglasses": { colors: [BLACK, ["Tortoise", "#7a4a2a"]] },
  "ski-goggles": { colors: [["Pink Mirror", "#e85d9a"], ["Blue Mirror", "#3b82f6"], ["Gold Mirror", "#d4a017"]] },

  // Clothing, shoes and helmets also have sizes
  "rain-jacket": { colors: [["Mint", "#7fbfb0"], NAVY, ["Yellow", "#f2c94c"], BLACK], sizes: CLOTHING_SIZES },
  "down-jacket": { colors: [["Midnight", "#1e2a3a"], ["Olive", "#4b5a3a"], ["Beige", "#d9c7a7"]], sizes: CLOTHING_SIZES },
  "thermal-set": { colors: [["Light Grey", "#b9bcc0"], BLACK], sizes: CLOTHING_SIZES },
  "beanie-gloves": { colors: [["Forest Green", "#3d5a3a"], BLACK, ["Cream", "#ede4d3"]], sizes: ["S", "M", "L"] },
  "neck-gaiter": { colors: [BLACK, GREY] },
  "ski-gloves": { colors: [BLACK], sizes: ["S", "M", "L", "XL"] },
  "ski-socks": { colors: [["Ice Blue", "#7aa6c2"], GREY], sizes: ["35-38", "39-42", "43-46"] },
  "compression-socks": { colors: [BLACK, GREY], sizes: ["S/M", "L/XL"] },
  "ski-helmet": { colors: [["White", "#f2f2f2"], BLACK], sizes: ["S (52-55 cm)", "M (55-58 cm)", "L (58-61 cm)"] },
  "hiking-boots": { colors: [["Slate Grey", "#4a5568"], ["Brown", "#7a5230"]], sizes: SHOE_SIZES },
  "flip-flops": { colors: [["Lilac", "#e6b8d0"], BLACK, ["Blue", "#3b82f6"]], sizes: SHOE_SIZES },
  "sun-hat": { colors: [["Olive", "#4b4e3a"]], sizes: ["S/M", "L/XL"] },
};

// Colours that have their own photo (made from the main photo by changing its colour)
const COLOR_PHOTOS = {
  "cabin-suitcase": ["Navy", "Sage", "Silver"],
  "large-suitcase": ["Black", "Navy"],
  "travel-backpack": ["Black", "Grey"],
  "duffel-bag": ["Black", "Navy"],
  "anti-theft-bag": ["Black", "Grey"],
  "laptop-backpack": ["Grey"],
  "toiletry-bag": ["Navy"],
  "passport-wallet": ["Black", "Navy"],
  "tsa-lock": ["Black", "White", "Pink"],
  "luggage-tracker": ["Pink", "Teal"],
  "phone-pouch": ["Blue"],
  "cable-organiser": ["Grey"],
  "mini-fan": ["White", "Pink"],
  "water-bottle": ["Black", "Forest Green"],
  "travel-umbrella": ["Black", "Red"],
  "travel-blanket": ["Grey"],
  "sleeping-bag": ["Green"],
  "kids-headphones": ["Blue", "Mint"],
  "travel-stroller": ["Black"],
  "beach-towel": ["Turquoise", "Sun Yellow"],
  "beach-bag": ["Navy"],
  "sunglasses": ["Tortoise"],
  "ski-goggles": ["Blue Mirror", "Gold Mirror"],
  "rain-jacket": ["Navy", "Yellow", "Black"],
  "down-jacket": ["Olive", "Beige"],
  "thermal-set": ["Black"],
  "beanie-gloves": ["Black", "Cream"],
  "neck-gaiter": ["Grey"],
  "ski-socks": ["Grey"],
  "compression-socks": ["Grey"],
  "ski-helmet": ["Black"],
  "hiking-boots": ["Brown"],
  "flip-flops": ["Black", "Blue"],
};

// Extra photos shown in the gallery of the detail page
const EXTRA_PHOTOS = {
  "phone-pouch": ["images/products/phone-pouch-2.jpg"],
  "beach-bag": ["images/products/beach-bag-2.jpg"],
  "tsa-lock": ["images/products/tsa-lock-2.jpg"],
};

// Tall, thin products on a white background: show the whole photo
// instead of cutting it to fill the square ("contain" instead of "cover")
const SHOW_WHOLE_PHOTO = ["trekking-poles", "water-bottle", "ski-socks"];

// Which part of the photo to keep when it is cut to a square
// (CSS object-position). Default is the centre: "50% 50%".
const PHOTO_FOCUS = {
  "large-suitcase": "50% 100%", // the suitcase stands at the bottom of a tall photo
};

// Fill in the fields every product needs
PRODUCTS.forEach((product, index) => {
  if (!product.image) product.image = `images/products/${product.id}.jpg`;
  product.sku = `RK-${String(index + 1).padStart(4, "0")}`; // product code, e.g. RK-0001
  const variant = VARIANTS[product.id] || {};
  const colorPhotos = COLOR_PHOTOS[product.id] || [];
  product.colors = (variant.colors || []).map(([name, hex], i) => ({
    name,
    hex,
    // photo for this colour: main photo for the first colour, its own photo if there is one
    photo: i === 0 ? product.image
      : colorPhotos.includes(name) ? `images/products/${product.id}-${slugify(name)}.jpg` : null,
  }));
  product.sizes = variant.sizes || [];
  product.photos = [product.image, ...(EXTRA_PHOTOS[product.id] || [])];
  product.fit = SHOW_WHOLE_PHOTO.includes(product.id) ? "contain" : "cover";
  product.focus = PHOTO_FOCUS[product.id] || "50% 50%";
});

// Turn a colour name into a file-name part: "Forest Green" -> "forest-green"
function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// Find one product by its id (returns undefined if not found)
function getProductById(id) {
  return PRODUCTS.find((product) => product.id === id);
}

// Discount percent, e.g. 2999 -> 2499 = 17
function getDiscount(product) {
  if (!product.oldPrice) return 0;
  return Math.round((1 - product.price / product.oldPrice) * 100);
}
