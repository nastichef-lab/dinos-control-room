insert into public.venues (
  id,
  name,
  timezone,
  labour_target_pct,
  food_cost_target_pct,
  weekly_revenue_target,
  warning_threshold_pct,
  block_threshold_pct
) values (
  '00000000-0000-0000-0000-000000000001',
  'Dino''s Greek Fast Casual',
  'Australia/Adelaide',
  28,
  31,
  39000,
  5,
  10
) on conflict do nothing;

insert into public.budgets (venue_id, week_start, weekly_revenue_target, labour_target_pct, food_cost_target_pct, rent, utilities, insurance, marketing, other_overheads)
values ('00000000-0000-0000-0000-000000000001', current_date - extract(isodow from current_date)::int + 1, 39000, 28, 31, 3850, 780, 420, 550, 900)
on conflict (venue_id, week_start) do nothing;

insert into public.recipes (id, venue_id, dish_name, selling_price) values
('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Mix Grill for 2', 58),
('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Lamb yiros', 18.5),
('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Chicken yiros', 17.5),
('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'Falafel plate', 21),
('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'Saganaki', 16),
('10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', 'Halloumi', 15),
('10000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', 'Zucchini fritters', 14),
('10000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000001', 'Greek salad', 16.5),
('10000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', 'Chips', 8),
('10000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', 'Tzatziki dip', 9),
('10000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001', 'Skordalia dip', 9),
('10000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000001', 'Hummus dip', 9)
on conflict do nothing;

insert into public.recipe_ingredients (recipe_id, ingredient_name, quantity, unit, ingredient_cost) values
('10000000-0000-0000-0000-000000000001', 'Lamb', 250, 'g', 8.2),
('10000000-0000-0000-0000-000000000001', 'Chicken', 250, 'g', 5.6),
('10000000-0000-0000-0000-000000000001', 'Pita', 2, 'unit', 1.2),
('10000000-0000-0000-0000-000000000002', 'Lamb', 140, 'g', 4.6),
('10000000-0000-0000-0000-000000000002', 'Pita', 1, 'unit', 0.6),
('10000000-0000-0000-0000-000000000003', 'Chicken', 150, 'g', 3.4),
('10000000-0000-0000-0000-000000000003', 'Pita', 1, 'unit', 0.6),
('10000000-0000-0000-0000-000000000004', 'Falafel', 6, 'unit', 3.1),
('10000000-0000-0000-0000-000000000005', 'Kefalograviera', 120, 'g', 4.2),
('10000000-0000-0000-0000-000000000006', 'Halloumi', 120, 'g', 3.7)
on conflict do nothing;

insert into public.suppliers (id, venue_id, supplier_name, contact_name, phone, email, abn, payment_terms, delivery_days, account_number, notes)
values
('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Aegean Meats', 'Dimitri', '0400 000 111', 'orders@aegeanmeats.test', '12 345 678 901', '7 days', 'Mon, Thu', 'DINOS-001', 'Sample supplier for MVP testing'),
('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Pita Bros', 'Alex', '0400 000 222', 'orders@pitabros.test', '98 765 432 109', '14 days', 'Tue, Fri', 'DINOS-002', 'Sample bakery supplier')
on conflict do nothing;

insert into public.supplier_products (id, supplier_id, product_name, category, unit_type, pack_size, estimated_price, last_invoice_price, price_updated_at, active, notes)
values
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Lamb shoulder', 'meat', 'kg', '10kg carton', 18.50, 19.20, now(), true, 'Sample product'),
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Chicken thigh', 'meat', 'kg', '10kg carton', 11.80, 11.50, now(), true, 'Sample product'),
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Greek pita box', 'pita', 'box', '100 each', 42.00, 42.00, now(), true, 'Sample product')
on conflict do nothing;

insert into public.labour_shifts (
  venue_id, date, staff_name, role, shift_start, shift_end, hourly_rate,
  unpaid_break_minutes, break_1_start, break_1_end, gross_shift_minutes, net_paid_minutes,
  total_cost, status
) values (
  '00000000-0000-0000-0000-000000000001', current_date, 'Maria', 'manager', '09:00', '21:00', 34,
  60, '14:00', '15:00', 720, 660,
  374, 'active'
);
