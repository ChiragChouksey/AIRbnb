import { describe, it, expect } from "vitest";
import { bookingHours } from "./booking-hours";
import { bookingsOverlap, quoteBooking } from "./booking";
import { buildPriceBreakdown } from "./pricing";
import type { ParkingSpace } from "./types";

const space = (over: Partial<ParkingSpace> = {}): ParkingSpace => ({
  id: "s1",
  title: "Test space",
  description: "Test description",
  type: "garage",
  vehicle: ["car"],
  pricePerHour: 60,
  pricePerDay: null,
  address: "1 Test St",
  area: "Test",
  city: "Mumbai",
  distanceKm: 1,
  amenities: [],
  rating: 4.5,
  reviewCount: 10,
  available: true,
  ...over,
});

const draft = (over = {}) => ({
  spaceId: "s1",
  date: "2026-01-10",
  startTime: "10:00",
  endTime: "12:00",
  ...over,
});

describe("bookingHours", () => {
  it("computes fractional hours", () => {
    expect(bookingHours(draft({ startTime: "10:00", endTime: "12:30" }))).toBe(2.5);
    expect(bookingHours(draft({ startTime: "10:00", endTime: "10:00" }))).toBeNull();
    expect(bookingHours(draft({ startTime: "12:00", endTime: "10:00" }))).toBeNull();
  });
});

describe("bookingsOverlap", () => {
  it("detects overlapping windows on the same date only", () => {
    const a = draft({ startTime: "10:00", endTime: "12:00" });
    expect(bookingsOverlap(a, draft({ startTime: "11:00", endTime: "13:00" }))).toBe(true);
    expect(bookingsOverlap(a, draft({ startTime: "12:00", endTime: "14:00" }))).toBe(false); // touching edge ok
    expect(bookingsOverlap(a, draft({ date: "2026-01-11", startTime: "11:00", endTime: "13:00" }))).toBe(false);
  });
});

describe("quoteBooking", () => {
  it("hourly pricing with 25% markup", () => {
    const q = quoteBooking(space(), draft(), 0)!;
    expect(q.ownerCharge).toBe(120); // 2h × ₹60
    expect(q.markup).toBe(30);
    expect(q.grossCustomerPrice).toBe(150);
    expect(q.customerPays).toBe(150);
  });

  it("applies loyalty discount then splits 80/20", () => {
    const q = quoteBooking(space(), draft(), 0.25)!;
    expect(q.customerPays).toBe(112.5);
    expect(q.ownerPayout).toBe(90);
    expect(q.platformRevenue).toBe(22.5);
    expect(q.ownerPayout + q.platformRevenue).toBe(q.customerPays);
  });

  it("uses daily rate for bookings ≥ 6h when available", () => {
    const q = quoteBooking(space({ pricePerDay: 500 }), draft({ startTime: "08:00", endTime: "20:00" }), 0)!;
    expect(q.ownerCharge).toBe(500); // ceil(12/24)=1 day
    expect(q.markup).toBe(125);
  });

  it("returns null for invalid windows", () => {
    expect(quoteBooking(space(), draft({ startTime: "12:00", endTime: "10:00" }), 0)).toBeNull();
  });
});

describe("buildPriceBreakdown rounding", () => {
  it("reconciles odd paise amounts", () => {
    const b = buildPriceBreakdown({ ownerUnitPrice: 33.33, hours: 1.5, useDaily: false, dailyPrice: null, loyaltyDiscountRate: 0.33 });
    expect(b.ownerPayout + b.platformRevenue).toBe(b.customerPays);
    expect(Number.isInteger(Math.round(b.customerPays * 100))).toBe(true);
  });
});
