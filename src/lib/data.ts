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

const PHOTO_SEEDS = ["garage", "parking", "city", "driveway", "street", "mall", "hospital", "office", "rooftop", "station"];

function photosFor(i: number) {
  const s = PHOTO_SEEDS[i % PHOTO_SEEDS.length];
  return [
    `https://picsum.photos/seed/sparebay-${s}-1/800/500`,
    `https://picsum.photos/seed/sparebay-${s}-2/800/500`,
    `https://picsum.photos/seed/sparebay-${s}-3/800/500`,
  ];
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
    photos: photosFor(i),
    spotSize: i % 4 === 0 ? "compact" : i % 4 === 3 ? "large" : "standard",
    availableDays: i % 3 === 0 ? [1, 2, 3, 4, 5] : undefined, // some are weekday-only
    openTime: i % 5 === 0 ? "08:00" : undefined,
    closeTime: i % 5 === 0 ? "20:00" : undefined,
  };
});

/** Unavailable bays — keep the city feeling alive, as in the prototype. */
export const OCCUPIED_BAY_INDICES = new Set([1, 4, 7, 10, 13, 15]);
