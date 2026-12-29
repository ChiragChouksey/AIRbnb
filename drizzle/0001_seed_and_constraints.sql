-- Booking overlap protection + loyalty seed data

create extension if not exists btree_gist;

-- One active booking per space per time range (pending/confirmed only;
-- completed/cancelled rows don't block new bookings).
alter table "bookings"
  add constraint "bookings_no_overlap"
  exclude using gist (
    space_id with =,
    tstzrange(start_time, end_time, '[)') with &&
  ) where (status in ('pending', 'confirmed'));

-- Loyalty config singleton (mirrors DEFAULT_LOYALTY_CONFIG)
insert into "loyalty_configs" (id, cycle_length, discount_schedule, markup_rate, enabled, vouchers_enabled)
values (1, 10, '{"4":0.25,"5":0.25,"9":0.5,"10":0.5}'::jsonb, 0.25, true, true)
on conflict (id) do nothing;

-- Milestone voucher rules (demo brands until partner APIs are configured)
insert into "milestone_configs" (key, cycle_position, voucher_brand, voucher_value, expiry_days, demo, active, sort_order) values
  ('25',  3,  'Demo Brew Co.',        100, 30, true, true, 1),
  ('50',  5,  'DemoFuel Stations',    150, 30, true, true, 2),
  ('75',  8,  'DemoRide Cabs',        200, 30, true, true, 3),
  ('100', 10, 'DemoStay Hotels',      300, 30, true, true, 4)
on conflict (key) do nothing;
