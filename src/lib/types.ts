export type VehicleType = "car" | "two-wheeler" | "ev" | "accessible";

export type SpaceType =
  | "garage"
  | "driveway"
  | "lot"
  | "street"
  | "basement"
  | "rooftop";

export type SpotSize = "compact" | "standard" | "large";

export interface Review {
  id: string;
  author: string;
  rating: number; // 1–5
  text: string;
  date: string; // ISO
}

export interface OwnerInfo {
  name: string;
  since: string; // e.g. "2023"
  rating: number;
  trips: number;
  responseTime: string;
  verified: boolean;
}

export interface ParkingSpace {
  id: string;
  title: string;
  description: string;
  type: SpaceType;
  vehicle: VehicleType[];
  pricePerHour: number;
  /** Daily cap price; null = hourly only */
  pricePerDay: number | null;
  address: string;
  area: string;
  city: string;
  /** Distance from city centre in km — drives "nearby" sorting */
  distanceKm: number;
  amenities: string[];
  rating: number;
  reviewCount: number;
  available: boolean;
  /** Index of the bay this listing occupies in the 3D city, if mapped */
  bayIndex?: number;
  /** Photo URLs (demo uses placeholder imagery) */
  photos?: string[];
  owner?: OwnerInfo;
  reviews?: Review[];
  /** 0=Sun..6=Sat; empty/undefined = every day */
  availableDays?: number[];
  /** "HH:MM" daily window; undefined = 24h */
  openTime?: string;
  closeTime?: string;
  spotSize?: SpotSize;
  /** Supabase row id once persisted — null in local/seed mode */
  ownerId?: string;
}

export interface BookingDraft {
  spaceId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export interface Booking extends BookingDraft {
  id: string;
  driverId?: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  subtotal: number;
  commission: number;
  ownerPayout: number;
  createdAt: string;
}

export const COMMISSION_RATE = 0.1;
