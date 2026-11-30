INSERT INTO jobs (title, category, area, salary_monthly, employer, is_sample, active) VALUES
  ('Security Guard', 'security', 'Gachibowli', 16000, 'Sample Employer A', true, true),
  ('Security Guard', 'security', 'Madhapur', 15000, 'Sample Employer B', true, true),
  ('Driver', 'driver', 'Kukatpally', 18000, 'Sample Employer C', true, true),
  ('Driver', 'driver', 'Secunderabad', 20000, 'Sample Employer D', true, true),
  ('Cook', 'cook', 'Ameerpet', 14000, 'Sample Employer E', true, true),
  ('Cook', 'cook', 'Hitech City', 16000, 'Sample Employer F', true, true),
  ('Helper', 'helper', 'Uppal', 12000, 'Sample Employer G', true, true),
  ('Helper', 'helper', 'LB Nagar', 12500, 'Sample Employer H', true, true),
  ('Delivery Rider', 'delivery', 'Madhapur', 17000, 'Sample Employer I', true, true),
  ('Delivery Rider', 'delivery', 'Kukatpally', 16500, 'Sample Employer J', true, true)
ON CONFLICT DO NOTHING;
