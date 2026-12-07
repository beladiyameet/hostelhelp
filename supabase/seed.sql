-- Reference catalog seed data for HostelHelp (cities, colleges, amenities).
-- Idempotent: safe to re-run without altering existing records or schema.

INSERT INTO public.cities (name, slug, state, tagline, is_launch_city, is_active, display_order)
VALUES
  ('Surat', 'surat', 'Gujarat', 'Student hubs around SVNIT, Vesu, Piplod & Adajan', true, true, 1),
  ('Ahmedabad', 'ahmedabad', 'Gujarat', 'Campus corridors near Navrangpura, Vastrapur & SG Highway', false, true, 2),
  ('Vadodara', 'vadodara', 'Gujarat', 'Walkable stays near MSU, Fatehgunj & Alkapuri', false, true, 3),
  ('Rajkot', 'rajkot', 'Gujarat', 'Hostels & PGs along Kalawad Road & University Road', false, true, 4),
  ('Gandhinagar', 'gandhinagar', 'Gujarat', 'Quiet residential sectors near Infocity & Kudasan', false, true, 5),
  ('Anand', 'anand', 'Gujarat', 'Student neighborhoods around Vallabh Vidyanagar', false, true, 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.colleges (city_id, name, short_name, slug, locality, is_active)
SELECT c.id, v.name, v.short_name, v.slug, v.locality, true
FROM (
  VALUES
    ('surat', 'Sardar Vallabhbhai National Institute of Technology', 'SVNIT Surat', 'svnit-surat', 'Ichchhanath / Piplod'),
    ('surat', 'SDJ International College', 'SDJIC Vesu', 'sdjic-surat', 'Vesu'),
    ('surat', 'Veer Narmad South Gujarat University', 'VNSGU', 'vnsgu-surat', 'Udhna Magdalla Road'),
    ('ahmedabad', 'Gujarat University', 'GU Ahmedabad', 'gujarat-university-ahmedabad', 'Navrangpura'),
    ('ahmedabad', 'L.D. College of Engineering', 'LDCE', 'ldce-ahmedabad', 'Navrangpura'),
    ('ahmedabad', 'Nirma University', 'Nirma Univ', 'nirma-university-ahmedabad', 'SG Highway'),
    ('vadodara', 'The Maharaja Sayajirao University of Baroda', 'MSU Baroda', 'msu-vadodara', 'Fatehgunj / Sayajigunj'),
    ('rajkot', 'Saurashtra University', 'SU Rajkot', 'saurashtra-university-rajkot', 'University Road'),
    ('gandhinagar', 'Pandit Deendayal Energy University', 'PDEU', 'pdeu-gandhinagar', 'Raisan'),
    ('gandhinagar', 'Dhirubhai Ambani Institute of ICT', 'DAIICT', 'daiict-gandhinagar', 'Indroda Circle'),
    ('anand', 'Sardar Patel University', 'SPU Anand', 'spu-anand', 'Vallabh Vidyanagar')
) AS v(city_slug, name, short_name, slug, locality)
JOIN public.cities c ON c.slug = v.city_slug
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.amenities (name, slug, category, icon_name, is_active)
VALUES
  ('Air Conditioning', 'air-conditioning', 'room', 'snowflake', true),
  ('Attached Bathroom', 'attached-bathroom', 'room', 'bath', true),
  ('Individual Wardrobe & Locker', 'wardrobe-locker', 'room', 'lock', true),
  ('Balcony / Natural Ventilation', 'balcony-ventilation', 'room', 'wind', true),
  ('Home-Style Mess Meals', 'mess-meals', 'food', 'utensils', true),
  ('RO Drinking Water', 'ro-water', 'food', 'droplets', true),
  ('Common Kitchenette', 'common-kitchenette', 'food', 'flame', true),
  ('Dedicated Study Desk & Chair', 'study-desk', 'study', 'book-open', true),
  ('Quiet Study Lounge', 'study-lounge', 'study', 'lamp-desk', true),
  ('24x7 CCTV Surveillance', 'cctv-surveillance', 'safety', 'shield-check', true),
  ('Biometric / Keycard Entry', 'biometric-entry', 'safety', 'key-round', true),
  ('On-Site Warden / Caretaker', 'onsite-warden', 'safety', 'user-check', true),
  ('Fire Safety Equipment', 'fire-safety', 'safety', 'flame-kindling', true),
  ('High-Speed Wi-Fi', 'high-speed-wifi', 'utility', 'wifi', true),
  ('Power Backup / Inverter', 'power-backup', 'utility', 'zap', true),
  ('Laundry & Washing Machine', 'laundry-service', 'utility', 'shirt', true),
  ('Regular Housekeeping', 'housekeeping', 'utility', 'sparkles', true),
  ('Two-Wheeler Parking', 'two-wheeler-parking', 'utility', 'bike', true),
  ('Common Recreation Lounge', 'common-lounge', 'general', 'sofa', true),
  ('Visitor Waiting Area', 'visitor-area', 'general', 'users', true)
ON CONFLICT (slug) DO NOTHING;
