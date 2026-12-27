-- Register the selected native catalogue tours. Do not overwrite existing prices, agency assignments, or deactivations.
-- Prices and departure schedules remain unknown until operations confirms them.
insert into public.tours (slug, pueblo_slug, title, title_en, description, description_en, category, currency, cover_image, min_guests, max_guests, price, price_min, price_max, is_active, is_featured, meeting_point)
values
  ('altitude-diver','san-pedro','Altitude Diver','Altitude Diver','Tres inmersiones de altura y alojamiento privado. Requiere certificación.','Three altitude dives and private accommodation. Certification required.','diving','GTQ','/images/partners/guateraw/diving-atitlan.webp',1,10,null,null,null,true,false,'Muelle de San Pedro La Laguna'),
  ('learn-to-dive','san-pedro','Aprende a bucear en Atitlán','Learn to scuba dive in Atitlán','Dos días y una noche con instructor certificado. Recogida y alojamiento por confirmar.','Two days and one night with a certified instructor. Pickup and accommodation to be confirmed.','diving','GTQ','/images/partners/guateraw/hero-lake-atitlan.webp',1,10,null,null,null,true,false,'Recogida y alojamiento por confirmar'),
  ('santiago-adventure','santiago','Santiago Adventure · Rilaj Mam','Santiago Adventure · Rilaj Mam','Visita cultural privada para dos personas en Santiago Atitlán.','Private cultural visit for two in Santiago Atitlán.','culture','GTQ','/images/partners/guateraw/santiago-market.webp',2,2,null,null,null,true,false,'Muelle de San Pedro, salida hacia Santiago')
on conflict (slug) do nothing;
