import type { OwnerInfo, ParkingSpace, Review } from "./types";

/* ---------- Demo enrichment: owners, reviews, photos ---------- */

const OWNERS: OwnerInfo[] = [
  { name: "Rohan M.", since: "2023", rating: 4.8, trips: 132, responseTime: "< 1 hr", verified: true },
  { name: "Priya S.", since: "2022", rating: 4.9, trips: 214, responseTime: "< 30 min", verified: true },
  { name: "Arjun K.", since: "2024", rating: 4.5, trips: 57, responseTime: "< 2 hrs", verified: true },
  { name: "Meera D.", since: "2023", rating: 4.6, trips: 178, responseTime: "< 1 hr", verified: true },
  { name: "Vikram T.", since: "2024", rating: 4.2, trips: 41, responseTime: "< 4 hrs", verified: false },
];

const REVIEW_POOL: Omit<Review, "id">[] = [
  { author: "Sneha P.", rating: 5, text: "Spotless bay, exactly as pictured. The host replied in minutes.", date: "2025-11-02" },
  { author: "Kabir J.", rating: 4, text: "Easy in and out. Slightly tight for SUVs but fine for a hatchback.", date: "2025-10-18" },
  { author: "Ananya R.", rating: 5, text: "Booked for a hospital visit — the accessible bay was a lifesaver.", date: "2025-09-30" },
  { author: "Dev S.", rating: 4, text: "Good value for the area. Would book again on weekdays.", date: "2025-09-12" },
  { author: "Ishita N.", rating: 5, text: "EV charger worked perfectly. Clear instructions left on-site.", date: "2025-08-27" },
  { author: "Rohan V.", rating: 3, text: "Entry gate code arrived late but parking itself was fine.", date: "2025-08-11" },
];

/* Curated, listing-relevant photography (Unsplash). Each space gets three
   consistent 800×500 crops; unknown spaces fall back to GENERIC_PHOTOS. */
const U = (id: string) => `https://images.unsplash.com/${id}?w=800&h=500&fit=crop&auto=format&q=80`;

const GENERIC_PHOTOS = [
  U("photo-1506521781263-d8422e82f27a"), // aerial cars on parking lot
  U("photo-1616363088386-31c4a8414858"), // cars parked in lot
  U("photo-1636241166300-b801e6ddc0f4"), // parking lot filled with cars
];

const SPACE_PHOTOS: Record<string, string[]> = {
  // Society Bay A1 — covered residential garage
  "sp-01": [
    U("photo-1772171386004-9417a5b10392"), // underground garage with cars
    U("photo-1764722870686-610bb5816898"), // building with cars parked underneath
    U("photo-1792321995769-eb54b072a19f"), // SUV + motorcycles in lit indoor garage
  ],
  // Office Basement B4
  "sp-02": [
    U("photo-1758448721161-7b3df5ec04b3"), // modern underground garage, elevators
    U("photo-1642802434537-ace4629fcade"), // garage filled with parked cars
    U("photo-1679055324415-695962596868"), // garage with cars parked
  ],
  // Mall Deck C2 — open-air shopping mall parking
  "sp-03": [
    U("photo-1782059436480-63dfe60f36fc"), // mall exterior with cars
    U("photo-1506521781263-d8422e82f27a"), // aerial cars on lot
    U("photo-1593280405106-e438ebe93f5b"), // cars parked daytime
  ],
  // Home Driveway — Juhu
  "sp-04": [
    U("photo-1659536806369-0114c406a20d"), // car parked in front of house
    U("photo-1600727335606-1bb400010909"), // car beside white building
    U("photo-1788208291927-66b71101c717"), // house driveway with two cars
  ],
  // Shop Front S1 — two-wheeler parking
  "sp-05": [
    U("photo-1734313519842-bab001a0cf00"), // row of motorcycles in lot
    U("photo-1796645350360-6096aba15431"), // motorcycles in marked garage bays
    U("photo-1478340168842-7e6b25ed6510"), // red & white motor scooter
  ],
  // Hospital Visitor Parking
  "sp-06": [
    U("photo-1764885449332-7eb941d53b7e"), // modern hospital building exterior
    U("photo-1708925569356-57bafce078a0"), // parking lot filled with cars
    U("photo-1774824643328-5bec24e5c359"), // cars parked on street
  ],
  // Rooftop Bay — Powai (aerial deck views)
  "sp-07": [
    U("photo-1536585422010-b58dd25bb946"), // bird's-eye view of car park
    U("photo-1543465077-db45d34b88a5"), // aerial cars on parking lot
    U("photo-1694932845790-d7182c6691ff"), // parking lot with parked cars
  ],
  // Station Approach — Quick Stop
  "sp-08": [
    U("photo-1699021566681-422324b47890"), // car beside tall station building
    U("photo-1711574254532-ffb4d05976a7"), // row of cars roadside
    U("photo-1555021754-a0ad3c96051b"), // SUV parked in road
  ],
  // EV Charging Hub Bay
  "sp-09": [
    U("photo-1774135447977-219ccdf62264"), // EV charging stations in lot
    U("photo-1763543007050-4dac73ffc67f"), // white EV charging at station
    U("photo-1615829386703-e2bb66a7cb7d"), // EV charging on city street
  ],
  // Apartment Guest Slot
  "sp-10": [
    U("photo-1790362324749-41a5d5efef55"), // cars beside brick apartment building
    U("photo-1500864685331-50f6398b3c51"), // cars parked beside building
    U("photo-1789352845126-eb3c2011108b"), // apartment building with parking lot
  ],
};

export const FALLBACK_SPACE_PHOTO = GENERIC_PHOTOS[0];

function photosFor(id: string) {
  return SPACE_PHOTOS[id] ?? GENERIC_PHOTOS;
}

const RAW_SEED_SPACES: Omit<ParkingSpace, "owner" | "reviews" | "photos" | "spotSize">[] = [
  {
    id: "sp-01",
    title: "Society Bay A1 — Covered Garage",
    description:
      "Covered parking inside the society compound. 24/7 security, CCTV, and a 5-minute walk to the main gate.",
    type: "garage",
    vehicle: ["car", "ev"],
    pricePerHour: 40,
    pricePerDay: 300,
    address: "Rose Apartments, 12 Palm Grove",
    area: "Bandra West",
    city: "Mumbai",
    distanceKm: 1.2,
    amenities: ["Covered", "CCTV", "Security", "EV charging"],
    rating: 4.8,
    reviewCount: 132,
    available: true,
    bayIndex: 0,
  },
  {
    id: "sp-02",
    title: "Office Basement B4",
    description:
      "Basement level parking beneath the tech park. Ideal for weekday office visits. Attendant on duty 9–7.",
    type: "basement",
    vehicle: ["car"],
    pricePerHour: 60,
    pricePerDay: 450,
    address: "WeWork Galaxy, Andheri East",
    area: "Andheri East",
    city: "Mumbai",
    distanceKm: 4.8,
    amenities: ["Attended", "Basement", "EV charging"],
    rating: 4.5,
    reviewCount: 89,
    available: true,
    bayIndex: 2,
  },
  {
    id: "sp-03",
    title: "Mall Deck C2 — Open Air",
    description:
      "Open-air bay on the mall's upper deck with direct elevator access to food court and cinema.",
    type: "lot",
    vehicle: ["car", "two-wheeler"],
    pricePerHour: 50,
    pricePerDay: 400,
    address: "Orchid Mall, Veera Desai Rd",
    area: "Andheri West",
    city: "Mumbai",
    distanceKm: 3.1,
    amenities: ["Mall access", "Well-lit"],
    rating: 4.2,
    reviewCount: 214,
    available: true,
    bayIndex: 3,
  },
  {
    id: "sp-04",
    title: "Home Driveway — Juhu",
    description:
      "Quiet residential driveway, 2 minutes from Juhu beach road. Best for evening events and weekends.",
    type: "driveway",
    vehicle: ["car"],
    pricePerHour: 30,
    pricePerDay: 250,
    address: "14 Sea Breeze Ln, Juhu",
    area: "Juhu",
    city: "Mumbai",
    distanceKm: 6.4,
    amenities: ["Driveway", "Residential"],
    rating: 4.9,
    reviewCount: 57,
    available: true,
    bayIndex: 5,
  },
  {
    id: "sp-05",
    title: "Shop Front S1 — Two-Wheeler",
    description:
      "Dedicated two-wheeler bay right outside a kirana store. Secure, shaded, and steps from the market.",
    type: "street",
    vehicle: ["two-wheeler"],
    pricePerHour: 15,
    pricePerDay: 100,
    address: "Shop 9, Linking Rd Market",
    area: "Bandra West",
    city: "Mumbai",
    distanceKm: 1.5,
    amenities: ["Shaded", "Market access"],
    rating: 4.0,
    reviewCount: 41,
    available: true,
    bayIndex: 6,
  },
  {
    id: "sp-06",
    title: "Hospital Visitor Parking",
    description:
      "Visitor bay at the hospital's east gate with wheelchair-accessible entry and attendants on shift.",
    type: "lot",
    vehicle: ["car", "accessible", "two-wheeler"],
    pricePerHour: 35,
    pricePerDay: null,
    address: "Lilavati Hospital, Bandra West",
    area: "Bandra West",
    city: "Mumbai",
    distanceKm: 1.8,
    amenities: ["Accessible", "Attended", "Near entrance"],
    rating: 4.6,
    reviewCount: 178,
    available: true,
    bayIndex: 8,
  },
  {
    id: "sp-07",
    title: "Rooftop Bay — Powai",
    description:
      "Rooftop parking with skyline views above a cafe. Great for date nights; lift access included.",
    type: "rooftop",
    vehicle: ["car"],
    pricePerHour: 70,
    pricePerDay: 550,
    address: "Cafe Lumen, Hiranandani Gardens",
    area: "Powai",
    city: "Mumbai",
    distanceKm: 12.3,
    amenities: ["Rooftop", "Cafe on-site", "Lift access"],
    rating: 4.7,
    reviewCount: 66,
    available: true,
    bayIndex: 9,
  },
  {
    id: "sp-08",
    title: "Station Approach — Quick Stop",
    description:
      "Compact street bay 3 minutes from the station exit. Hourly-friendly for pickups and drop-offs.",
    type: "street",
    vehicle: ["car", "two-wheeler"],
    pricePerHour: 25,
    pricePerDay: null,
    address: "Station Rd, Santacruz West",
    area: "Santacruz",
    city: "Mumbai",
    distanceKm: 5.7,
    amenities: ["Near transit", "Hourly"],
    rating: 3.9,
    reviewCount: 29,
    available: true,
    bayIndex: 11,
  },
  {
    id: "sp-09",
    title: "EV Charging Hub Bay",
    description:
      "Dedicated EV bay with a 7kW charger. Charger usage billed separately by the hub operator.",
    type: "lot",
    vehicle: ["ev"],
    pricePerHour: 45,
    pricePerDay: 350,
    address: "ChargePoint Hub, Kurla West",
    area: "Kurla West",
    city: "Mumbai",
    distanceKm: 9.1,
    amenities: ["EV charging", "Covered"],
    rating: 4.4,
    reviewCount: 95,
    available: true,
    bayIndex: 12,
  },
  {
    id: "sp-10",
    title: "Apartment Guest Slot",
    description:
      "Guest parking slot in a gated apartment complex. Visitors only; owner on-site most evenings.",
    type: "garage",
    vehicle: ["car"],
    pricePerHour: 55,
    pricePerDay: 400,
    address: "Lakeview Apartments, Malad West",
    area: "Malad West",
    city: "Mumbai",
    distanceKm: 14.8,
    amenities: ["Gated", "Security"],
    rating: 4.3,
    reviewCount: 38,
    available: true,
    bayIndex: 14,
  },
];

/** Deterministically decorate the seed listings with demo owners/reviews/photos. */
export const SEED_SPACES: ParkingSpace[] = RAW_SEED_SPACES.map((s, i) => {
  const owner = OWNERS[i % OWNERS.length];
  const reviews: Review[] = [0, 1, 2].map((k) => ({
    id: `${s.id}-r${k}`,
    ...REVIEW_POOL[(i * 2 + k) % REVIEW_POOL.length],
  }));
  return {
    ...s,
    owner,
    reviews,
    photos: photosFor(s.id),
    spotSize: i % 4 === 0 ? "compact" : i % 4 === 3 ? "large" : "standard",
    availableDays: i % 3 === 0 ? [1, 2, 3, 4, 5] : undefined, // some are weekday-only
    openTime: i % 5 === 0 ? "08:00" : undefined,
    closeTime: i % 5 === 0 ? "20:00" : undefined,
  };
});

/** Unavailable bays — keep the city feeling alive, as in the prototype. */
export const OCCUPIED_BAY_INDICES = new Set([1, 4, 7, 10, 13, 15]);
