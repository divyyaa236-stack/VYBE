-- ==============================================================================
-- VYBE — Repeatable Seed Data (Categories, Collections, 14 Products, Variants,
-- Inventory, Images, 4 Shop the Look Outfits, Coupons, Approved Reviews)
-- Currency: INR
-- ==============================================================================

-- 1. Categories
INSERT INTO public.categories (id, name, slug, description, image_url, display_order)
VALUES
  ('11111111-1111-4111-8111-000000000001', 'Dresses', 'dresses', 'Bias-cut silk columns, draped satin midis, and sculpted eveningwear.', '/assets/images/products/silk-gown-front.webp', 1),
  ('11111111-1111-4111-8111-000000000002', 'Tops', 'tops', 'Architectural silk blouses, fine merino knits, and sheer organza shirting.', '/assets/images/products/silk-blouse-front.webp', 2),
  ('11111111-1111-4111-8111-000000000003', 'Bottoms', 'bottoms', 'Pleated virgin wool trousers, fluid satin skirts, and tailored crepe silhouettes.', '/assets/images/products/wool-trouser-front.webp', 3),
  ('11111111-1111-4111-8111-000000000004', 'Outerwear', 'outerwear', 'Double-faced cashmere coats, bouclé atelier jackets, and peak-lapel blazers.', '/assets/images/products/cashmere-coat-front.webp', 4),
  ('11111111-1111-4111-8111-000000000005', 'Accessories', 'accessories', 'Sculptural calfskin leather goods and hand-rolled Como silk twill scarves.', '/assets/images/products/calfskin-clutch-front.webp', 5)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  display_order = EXCLUDED.display_order;

-- 2. Collections
INSERT INTO public.collections (id, name, slug, subtitle, description, banner_image_url, is_featured, display_order)
VALUES
  ('22222222-2222-4222-8222-000000000001', 'Evening Atelier', 'evening-atelier', 'After-dark silhouettes in heavy mulberry silk and plush velvet', 'Designed for candlelit entrances and architectural poise, Evening Atelier pairs fluid bias cuts with disciplined tailoring.', '/assets/images/looks/look-01-midnight.webp', TRUE, 1),
  ('22222222-2222-4222-8222-000000000002', 'Monochrome Tailoring', 'monochrome-tailoring', 'Sharp proportion in Onyx and Ivory wool', 'Precision-cut suiting and outerwear engineered to drape effortlessly from studio mornings to evening galas.', '/assets/images/looks/look-02-tailoring.webp', TRUE, 2),
  ('22222222-2222-4222-8222-000000000003', 'Ivory Studio', 'ivory-studio', 'Luminous tonal neutrals in satin and fine merino', 'Quiet opulence rendered in warm stone, pearl ivory, and champagne textures.', '/assets/images/looks/look-04-ivory-studio.webp', TRUE, 3),
  ('22222222-2222-4222-8222-000000000004', 'Modern Heritage', 'modern-heritage', 'Rich Oxblood and Muted Gold accents', 'Statement separates infused with deep burgundy velvet, textured bouclé, and heirloom leather craftsmanship.', '/assets/images/looks/look-03-velvet-dusk.webp', TRUE, 4)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  description = EXCLUDED.description,
  banner_image_url = EXCLUDED.banner_image_url,
  is_featured = EXCLUDED.is_featured;

-- 3. Products (14 Demo Products)
INSERT INTO public.products (id, name, slug, subtitle, description, category_id, collection_id, base_price, compare_at_price, status, is_new_arrival, is_featured, material_info, fit_info, care_info)
VALUES
  ('33333333-3333-4333-8333-000000000001', 'Noir Silk Column Gown', 'noir-silk-column-gown', 'Bias-cut 22-momme mulberry silk', 'Cut on the true bias for fluid movement, the Noir Silk Column Gown skims the silhouette with a clean halter neckline and discreet side-seam drape.', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001', 28500.00, NULL, 'published', TRUE, TRUE, '100% 22-momme Mulberry Silk Satin. Silk habotai lining through bodice.', 'Slim bias-cut drape. True to size.', 'Specialist dry clean only.'),
  ('33333333-3333-4333-8333-000000000002', 'Ivory Draped Satin Midi', 'ivory-draped-satin-midi', 'Architectural waist ruching in luminous crepe-back satin', 'Balanced between structure and fluidity, featuring hand-pinned waist draping, elongated French cuffs, and an asymmetric midi hem.', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000003', 19800.00, NULL, 'published', TRUE, TRUE, '78% Triacetate, 22% Mulberry Silk Crepe-Back Satin.', 'Fitted waist with fluid A-line skirt.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000003', 'Oxblood Velvet Bias Slip', 'oxblood-velvet-bias-slip', 'Silk-viscose velvet evening slip dress', 'Deep oxblood silk-pile velvet tailored on the bias with delicate rouleau straps and a clean midi-to-ankle drape.', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000004', 16400.00, 19200.00, 'published', FALSE, TRUE, '82% Viscose, 18% Silk Pile Velvet.', 'Relaxed bias skim. Adjustable straps.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000004', 'Architectural Silk Blouse', 'architectural-silk-blouse', 'Concealed-placket heavy silk twill blouse', 'Sculpted raglan shoulders and a crisp concealed placket elevate our signature Ivory Studio silk twill blouse for day-to-evening tailoring.', '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000002', 11200.00, NULL, 'published', TRUE, TRUE, '100% 18-momme Organic Silk Twill.', 'Relaxed architectural drape.', 'Dry clean or gentle cold hand wash.'),
  ('33333333-3333-4333-8333-000000000005', 'Sculpted Merino Knit Top', 'sculpted-merino-knit-top', 'Fine-gauge Australian merino mock-neck', 'Second-skin rib-knit in extra-fine merino wool, engineered for sleek layering beneath structured coats and high-waist trousers.', '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000002', 8900.00, NULL, 'published', FALSE, FALSE, '94% Extra-Fine Merino Wool, 6% Mulberry Silk.', 'Close contoured fit.', 'Hand wash cold. Dry flat.'),
  ('33333333-3333-4333-8333-000000000006', 'Sheer Organza Tie-Neck Shirt', 'sheer-organza-tie-neck-shirt', 'Crisp silk organza with removable atelier ribbon', 'Translucent silk organza tailored with French seams and a fluid neck tie that converts from sharp collar to dramatic bow.', '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000003', 12600.00, 14500.00, 'published', TRUE, FALSE, '100% Silk Organza with tonal camisole underlay.', 'Relaxed tailoring with sheer volume sleeves.', 'Specialist dry clean only.'),
  ('33333333-3333-4333-8333-000000000007', 'Pleated Wool Wide-Leg Trouser', 'pleated-wool-wide-leg-trouser', 'High-rise double-pleat virgin wool trouser', 'Cut from crisp Italian virgin wool with deep front pleats, horn button closure, and an elongated full-length drape.', '11111111-1111-4111-8111-000000000003', '22222222-2222-4222-8222-000000000002', 14500.00, NULL, 'published', TRUE, TRUE, '100% Super 120s Virgin Wool; Bemberg cupro knee lining.', 'High waist, relaxed wide leg.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000008', 'Bias-Cut Satin Maxi Skirt', 'bias-cut-satin-maxi-skirt', 'Liquid-drape silk satin evening skirt', 'Minimalist clean waistband meets a fluid bias-cut ankle hem crafted to pair effortlessly with crisp shirting or knitwear.', '11111111-1111-4111-8111-000000000003', '22222222-2222-4222-8222-000000000001', 13200.00, NULL, 'published', FALSE, FALSE, '100% Heavyweight Mulberry Silk Satin.', 'Mid-to-high rise with concealed side zipper.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000009', 'High-Waist Crepe Tailored Pant', 'high-waist-crepe-tailored-pant', 'Elongated straight-leg ivory crepe trouser', 'Pressed front creases and a sculpted high waistband create an unbroken vertical line in warm ivory wool-silk crepe.', '11111111-1111-4111-8111-000000000003', '22222222-2222-4222-8222-000000000003', 11800.00, NULL, 'published', FALSE, FALSE, '65% Virgin Wool, 35% Silk Crepe.', 'Straight tailored leg, ankle grazing.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000010', 'Double-Breasted Cashmere Coat', 'double-breasted-cashmere-coat', 'Hand-finished double-faced cashmere overcoat', 'Our signature outerwear icon. Tailored from 100% double-faced Mongolian cashmere with hand-picked lapels and horn buttons.', '11111111-1111-4111-8111-000000000004', '22222222-2222-4222-8222-000000000002', 42000.00, NULL, 'published', TRUE, TRUE, '100% Double-Faced Cashmere; silk twill sleeve lining.', 'Generous tailored cut designed to layer over blazers.', 'Specialist dry clean only.'),
  ('33333333-3333-4333-8333-000000000011', 'Atelier Bouclé Cropped Jacket', 'atelier-boucle-cropped-jacket', 'Textured cotton-silk bouclé with contrast trim', 'Boxy cropped silhouette woven in French-milled ivory bouclé, finished with subtle onyx braid edging and brushed brass buttons.', '11111111-1111-4111-8111-000000000004', '22222222-2222-4222-8222-000000000001', 24500.00, NULL, 'published', TRUE, TRUE, '58% Cotton, 26% Silk, 16% Polyamide Bouclé.', 'Cropped boxy shoulder fit.', 'Specialist dry clean only.'),
  ('33333333-3333-4333-8333-000000000012', 'Structured Peak-Lapel Blazer', 'structured-peak-lapel-blazer', 'Single-button tailored wool-barathea blazer', 'Defined shoulders and an elongated waist nipped with a single horn button in rich Oxblood wool barathea.', '11111111-1111-4111-8111-000000000004', '22222222-2222-4222-8222-000000000004', 26800.00, 29500.00, 'published', FALSE, TRUE, '100% Virgin Wool Barathea.', 'Tailored hourglass fit. True to size.', 'Dry clean only.'),
  ('33333333-3333-4333-8333-000000000013', 'Sculptural Calfskin Clutch', 'sculptural-calfskin-clutch', 'Full-grain Italian calfskin with brushed gold clasp', 'Clean architectural lines meet supple box calfskin leather, lined in stone suede with an interior card pocket and concealed magnetic clasp.', '11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000001', 15500.00, NULL, 'published', TRUE, TRUE, '100% Full-Grain Box Calfskin Leather; Suede interior.', '28 cm x 15 cm x 5 cm.', 'Wipe with soft dry cloth.'),
  ('33333333-3333-4333-8333-000000000014', 'Printed Silk Twill Scarf', 'printed-silk-twill-scarf', 'Hand-rolled 90cm square silk twill', 'Art-directed geometric motif in Ivory, Stone, and Muted Gold printed on pure silk twill with artisan hand-rolled edges.', '11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000003', 6800.00, NULL, 'published', FALSE, FALSE, '100% 16-momme Silk Twill. Hand-rolled edges.', '90 cm x 90 cm square.', 'Dry clean only.')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  base_price = EXCLUDED.base_price,
  compare_at_price = EXCLUDED.compare_at_price,
  status = EXCLUDED.status;

-- 4. Product Images
INSERT INTO public.product_images (id, product_id, colour_tag, url, alt_text, display_order, is_primary)
VALUES
  ('44444444-4444-4444-8444-000000000001', '33333333-3333-4333-8333-000000000001', 'Onyx', '/assets/images/products/silk-gown-front.webp', 'Model wearing Noir Silk Column Gown front view', 1, TRUE),
  ('44444444-4444-4444-8444-000000000002', '33333333-3333-4333-8333-000000000001', 'Onyx', '/assets/images/products/silk-gown-alt.webp', 'Noir Silk Column Gown alternate editorial angle', 2, FALSE),
  ('44444444-4444-4444-8444-000000000003', '33333333-3333-4333-8333-000000000001', 'Oxblood', '/assets/images/products/oxblood-slip-alt.webp', 'Silk Column Gown in deep Oxblood tone', 3, FALSE),
  ('44444444-4444-4444-8444-000000000004', '33333333-3333-4333-8333-000000000002', 'Ivory', '/assets/images/products/ivory-midi-front.webp', 'Model wearing Ivory Draped Satin Midi front view', 1, TRUE),
  ('44444444-4444-4444-8444-000000000005', '33333333-3333-4333-8333-000000000002', 'Ivory', '/assets/images/products/ivory-midi-alt.webp', 'Ivory Draped Satin Midi seated silhouette view', 2, FALSE),
  ('44444444-4444-4444-8444-000000000006', '33333333-3333-4333-8333-000000000003', 'Oxblood', '/assets/images/products/oxblood-slip-front.webp', 'Model in Oxblood Velvet Bias Slip', 1, TRUE),
  ('44444444-4444-4444-8444-000000000007', '33333333-3333-4333-8333-000000000003', 'Oxblood', '/assets/images/products/oxblood-slip-alt.webp', 'Oxblood Velvet Bias Slip movement shot', 2, FALSE),
  ('44444444-4444-4444-8444-000000000008', '33333333-3333-4333-8333-000000000004', 'Ivory', '/assets/images/products/silk-blouse-front.webp', 'Architectural Silk Blouse in Ivory', 1, TRUE),
  ('44444444-4444-4444-8444-000000000009', '33333333-3333-4333-8333-000000000004', 'Ivory', '/assets/images/products/silk-blouse-alt.webp', 'Architectural Silk Blouse detail', 2, FALSE),
  ('44444444-4444-4444-8444-000000000010', '33333333-3333-4333-8333-000000000005', 'Onyx', '/assets/images/products/merino-top-front.webp', 'Sculpted Merino Knit Top in Onyx', 1, TRUE),
  ('44444444-4444-4444-8444-000000000011', '33333333-3333-4333-8333-000000000005', 'Onyx', '/assets/images/products/merino-top-alt.webp', 'Sculpted Merino Knit Top alternate view', 2, FALSE),
  ('44444444-4444-4444-8444-000000000012', '33333333-3333-4333-8333-000000000006', 'Stone', '/assets/images/products/organza-shirt-front.webp', 'Sheer Organza Tie-Neck Shirt', 1, TRUE),
  ('44444444-4444-4444-8444-000000000013', '33333333-3333-4333-8333-000000000006', 'Stone', '/assets/images/products/organza-shirt-alt.webp', 'Sheer Organza Tie-Neck Shirt detail', 2, FALSE),
  ('44444444-4444-4444-8444-000000000014', '33333333-3333-4333-8333-000000000007', 'Onyx', '/assets/images/products/wool-trouser-front.webp', 'Pleated Wool Wide-Leg Trouser in Onyx', 1, TRUE),
  ('44444444-4444-4444-8444-000000000015', '33333333-3333-4333-8333-000000000007', 'Onyx', '/assets/images/products/wool-trouser-alt.webp', 'Pleated Wool Wide-Leg Trouser silhouette', 2, FALSE),
  ('44444444-4444-4444-8444-000000000016', '33333333-3333-4333-8333-000000000008', 'Onyx', '/assets/images/products/satin-skirt-front.webp', 'Bias-Cut Satin Maxi Skirt', 1, TRUE),
  ('44444444-4444-4444-8444-000000000017', '33333333-3333-4333-8333-000000000008', 'Champagne', '/assets/images/products/satin-skirt-alt.webp', 'Bias-Cut Satin Maxi Skirt movement', 2, FALSE),
  ('44444444-4444-4444-8444-000000000018', '33333333-3333-4333-8333-000000000009', 'Ivory', '/assets/images/products/crepe-pant-front.webp', 'High-Waist Crepe Tailored Pant in Ivory', 1, TRUE),
  ('44444444-4444-4444-8444-000000000019', '33333333-3333-4333-8333-000000000009', 'Ivory', '/assets/images/products/crepe-pant-alt.webp', 'High-Waist Crepe Tailored Pant detail', 2, FALSE),
  ('44444444-4444-4444-8444-000000000020', '33333333-3333-4333-8333-000000000010', 'Onyx', '/assets/images/products/cashmere-coat-front.webp', 'Double-Breasted Cashmere Coat', 1, TRUE),
  ('44444444-4444-4444-8444-000000000021', '33333333-3333-4333-8333-000000000010', 'Onyx', '/assets/images/products/cashmere-coat-alt.webp', 'Double-Breasted Cashmere Coat alternate', 2, FALSE),
  ('44444444-4444-4444-8444-000000000022', '33333333-3333-4333-8333-000000000011', 'Ivory', '/assets/images/products/boucle-jacket-front.webp', 'Atelier Bouclé Cropped Jacket', 1, TRUE),
  ('44444444-4444-4444-8444-000000000023', '33333333-3333-4333-8333-000000000011', 'Ivory', '/assets/images/products/boucle-jacket-alt.webp', 'Atelier Bouclé Cropped Jacket detail', 2, FALSE),
  ('44444444-4444-4444-8444-000000000024', '33333333-3333-4333-8333-000000000012', 'Oxblood', '/assets/images/products/peak-blazer-front.webp', 'Structured Peak-Lapel Blazer in Oxblood', 1, TRUE),
  ('44444444-4444-4444-8444-000000000025', '33333333-3333-4333-8333-000000000012', 'Onyx', '/assets/images/products/peak-blazer-alt.webp', 'Structured Peak-Lapel Blazer in Onyx', 2, FALSE),
  ('44444444-4444-4444-8444-000000000026', '33333333-3333-4333-8333-000000000013', 'Onyx', '/assets/images/products/calfskin-clutch-front.webp', 'Sculptural Calfskin Clutch', 1, TRUE),
  ('44444444-4444-4444-8444-000000000027', '33333333-3333-4333-8333-000000000013', 'Onyx', '/assets/images/products/calfskin-clutch-alt.webp', 'Sculptural Calfskin Clutch side profile', 2, FALSE),
  ('44444444-4444-4444-8444-000000000028', '33333333-3333-4333-8333-000000000014', 'Ivory-Gold', '/assets/images/products/silk-scarf-front.webp', 'Printed Silk Twill Scarf', 1, TRUE),
  ('44444444-4444-4444-8444-000000000029', '33333333-3333-4333-8333-000000000014', 'Ivory-Gold', '/assets/images/products/silk-scarf-alt.webp', 'Printed Silk Twill Scarf detail', 2, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 5. Product Variants & Inventory
INSERT INTO public.product_variants (id, product_id, sku, size, colour, colour_hex)
VALUES
  ('55555555-5555-4555-8555-000000000101', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-ONX-XS', 'XS', 'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000102', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000103', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-ONX-M',  'M',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000104', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-ONX-L',  'L',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000105', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-OXB-S',  'S',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000106', '33333333-3333-4333-8333-000000000001', 'VYB-DRS-001-OXB-M',  'M',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000201', '33333333-3333-4333-8333-000000000002', 'VYB-DRS-002-IVR-XS', 'XS', 'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000202', '33333333-3333-4333-8333-000000000002', 'VYB-DRS-002-IVR-S',  'S',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000203', '33333333-3333-4333-8333-000000000002', 'VYB-DRS-002-IVR-M',  'M',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000204', '33333333-3333-4333-8333-000000000002', 'VYB-DRS-002-IVR-L',  'L',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000301', '33333333-3333-4333-8333-000000000003', 'VYB-DRS-003-OXB-XS', 'XS', 'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000302', '33333333-3333-4333-8333-000000000003', 'VYB-DRS-003-OXB-S',  'S',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000303', '33333333-3333-4333-8333-000000000003', 'VYB-DRS-003-OXB-M',  'M',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000304', '33333333-3333-4333-8333-000000000003', 'VYB-DRS-003-OXB-L',  'L',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000000401', '33333333-3333-4333-8333-000000000004', 'VYB-TOP-004-IVR-XS', 'XS', 'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000402', '33333333-3333-4333-8333-000000000004', 'VYB-TOP-004-IVR-S',  'S',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000403', '33333333-3333-4333-8333-000000000004', 'VYB-TOP-004-IVR-M',  'M',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000404', '33333333-3333-4333-8333-000000000004', 'VYB-TOP-004-IVR-L',  'L',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000501', '33333333-3333-4333-8333-000000000005', 'VYB-TOP-005-ONX-XS', 'XS', 'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000502', '33333333-3333-4333-8333-000000000005', 'VYB-TOP-005-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000503', '33333333-3333-4333-8333-000000000005', 'VYB-TOP-005-ONX-M',  'M',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000504', '33333333-3333-4333-8333-000000000005', 'VYB-TOP-005-STN-S',  'S',  'Stone', '#D8D2C8'),
  ('55555555-5555-4555-8555-000000000601', '33333333-3333-4333-8333-000000000006', 'VYB-TOP-006-STN-XS', 'XS', 'Stone', '#D8D2C8'),
  ('55555555-5555-4555-8555-000000000602', '33333333-3333-4333-8333-000000000006', 'VYB-TOP-006-STN-S',  'S',  'Stone', '#D8D2C8'),
  ('55555555-5555-4555-8555-000000000603', '33333333-3333-4333-8333-000000000006', 'VYB-TOP-006-STN-M',  'M',  'Stone', '#D8D2C8'),
  ('55555555-5555-4555-8555-000000000701', '33333333-3333-4333-8333-000000000007', 'VYB-BTM-007-ONX-XS', 'XS', 'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000702', '33333333-3333-4333-8333-000000000007', 'VYB-BTM-007-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000703', '33333333-3333-4333-8333-000000000007', 'VYB-BTM-007-ONX-M',  'M',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000704', '33333333-3333-4333-8333-000000000007', 'VYB-BTM-007-ONX-L',  'L',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000801', '33333333-3333-4333-8333-000000000008', 'VYB-BTM-008-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000802', '33333333-3333-4333-8333-000000000008', 'VYB-BTM-008-ONX-M',  'M',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000000803', '33333333-3333-4333-8333-000000000008', 'VYB-BTM-008-CHP-S',  'S',  'Champagne', '#D8D2C8'),
  ('55555555-5555-4555-8555-000000000901', '33333333-3333-4333-8333-000000000009', 'VYB-BTM-009-IVR-XS', 'XS', 'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000902', '33333333-3333-4333-8333-000000000009', 'VYB-BTM-009-IVR-S',  'S',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000000903', '33333333-3333-4333-8333-000000000009', 'VYB-BTM-009-IVR-M',  'M',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000001001', '33333333-3333-4333-8333-000000000010', 'VYB-OUT-010-ONX-XS', 'XS', 'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001002', '33333333-3333-4333-8333-000000000010', 'VYB-OUT-010-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001003', '33333333-3333-4333-8333-000000000010', 'VYB-OUT-010-ONX-M',  'M',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001004', '33333333-3333-4333-8333-000000000010', 'VYB-OUT-010-ONX-L',  'L',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001101', '33333333-3333-4333-8333-000000000011', 'VYB-OUT-011-IVR-XS', 'XS', 'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000001102', '33333333-3333-4333-8333-000000000011', 'VYB-OUT-011-IVR-S',  'S',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000001103', '33333333-3333-4333-8333-000000000011', 'VYB-OUT-011-IVR-M',  'M',  'Ivory', '#F6F3ED'),
  ('55555555-5555-4555-8555-000000001201', '33333333-3333-4333-8333-000000000012', 'VYB-OUT-012-OXB-XS', 'XS', 'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000001202', '33333333-3333-4333-8333-000000000012', 'VYB-OUT-012-OXB-S',  'S',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000001203', '33333333-3333-4333-8333-000000000012', 'VYB-OUT-012-OXB-M',  'M',  'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000001204', '33333333-3333-4333-8333-000000000012', 'VYB-OUT-012-ONX-S',  'S',  'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001301', '33333333-3333-4333-8333-000000000013', 'VYB-ACC-013-ONX-OS', 'One Size', 'Onyx', '#171615'),
  ('55555555-5555-4555-8555-000000001302', '33333333-3333-4333-8333-000000000013', 'VYB-ACC-013-OXB-OS', 'One Size', 'Oxblood', '#54252D'),
  ('55555555-5555-4555-8555-000000001401', '33333333-3333-4333-8333-000000000014', 'VYB-ACC-014-IVG-OS', 'One Size', 'Ivory-Gold', '#B49A70')
ON CONFLICT (sku) DO NOTHING;

INSERT INTO public.inventory (variant_id, quantity)
VALUES
  ('55555555-5555-4555-8555-000000000101', 4),
  ('55555555-5555-4555-8555-000000000102', 7),
  ('55555555-5555-4555-8555-000000000103', 5),
  ('55555555-5555-4555-8555-000000000104', 0),
  ('55555555-5555-4555-8555-000000000105', 3),
  ('55555555-5555-4555-8555-000000000106', 4),
  ('55555555-5555-4555-8555-000000000201', 5),
  ('55555555-5555-4555-8555-000000000202', 8),
  ('55555555-5555-4555-8555-000000000203', 6),
  ('55555555-5555-4555-8555-000000000204', 2),
  ('55555555-5555-4555-8555-000000000301', 3),
  ('55555555-5555-4555-8555-000000000302', 6),
  ('55555555-5555-4555-8555-000000000303', 4),
  ('55555555-5555-4555-8555-000000000304', 3),
  ('55555555-5555-4555-8555-000000000401', 6),
  ('55555555-5555-4555-8555-000000000402', 9),
  ('55555555-5555-4555-8555-000000000403', 7),
  ('55555555-5555-4555-8555-000000000404', 4),
  ('55555555-5555-4555-8555-000000000501', 8),
  ('55555555-5555-4555-8555-000000000502', 10),
  ('55555555-5555-4555-8555-000000000503', 6),
  ('55555555-5555-4555-8555-000000000504', 4),
  ('55555555-5555-4555-8555-000000000601', 3),
  ('55555555-5555-4555-8555-000000000602', 5),
  ('55555555-5555-4555-8555-000000000603', 4),
  ('55555555-5555-4555-8555-000000000701', 4),
  ('55555555-5555-4555-8555-000000000702', 9),
  ('55555555-5555-4555-8555-000000000703', 7),
  ('55555555-5555-4555-8555-000000000704', 3),
  ('55555555-5555-4555-8555-000000000801', 6),
  ('55555555-5555-4555-8555-000000000802', 5),
  ('55555555-5555-4555-8555-000000000803', 4),
  ('55555555-5555-4555-8555-000000000901', 5),
  ('55555555-5555-4555-8555-000000000902', 6),
  ('55555555-5555-4555-8555-000000000903', 0),
  ('55555555-5555-4555-8555-000000001001', 2),
  ('55555555-5555-4555-8555-000000001002', 5),
  ('55555555-5555-4555-8555-000000001003', 4),
  ('55555555-5555-4555-8555-000000001004', 2),
  ('55555555-5555-4555-8555-000000001101', 3),
  ('55555555-5555-4555-8555-000000001102', 6),
  ('55555555-5555-4555-8555-000000001103', 4),
  ('55555555-5555-4555-8555-000000001201', 3),
  ('55555555-5555-4555-8555-000000001202', 5),
  ('55555555-5555-4555-8555-000000001203', 4),
  ('55555555-5555-4555-8555-000000001204', 5),
  ('55555555-5555-4555-8555-000000001301', 12),
  ('55555555-5555-4555-8555-000000001302', 6),
  ('55555555-5555-4555-8555-000000001401', 15)
ON CONFLICT (variant_id) DO NOTHING;

-- 6. Shop the Look (4 Curated Outfits)
INSERT INTO public.looks (id, name, slug, subtitle, description, model_name, hero_image_url, display_order, is_published)
VALUES
  ('66666666-6666-4666-8666-000000000001', 'Look 01 — The Midnight Opening', 'the-midnight-opening', 'Evening Atelier Edit', 'Fluid bias-cut onyx silk balanced by textured ivory bouclé and a sculptural calfskin clutch.', 'Ananya', '/assets/images/looks/look-01-midnight.webp', 1, TRUE),
  ('66666666-6666-4666-8666-000000000002', 'Look 02 — Architectural Poise', 'architectural-poise', 'Monochrome Tailoring Edit', 'High-contrast silk shirting anchored by double-pleat virgin wool trousers and our double-faced cashmere coat.', 'Elena', '/assets/images/looks/look-02-tailoring.webp', 2, TRUE),
  ('66666666-6666-4666-8666-000000000003', 'Look 03 — Velvet Dusk', 'velvet-dusk', 'Modern Heritage Edit', 'Monochromatic oxblood velvet layered beneath a peak-lapel wool-barathea blazer for decisive evening presence.', 'Maya', '/assets/images/looks/look-03-velvet-dusk.webp', 3, TRUE),
  ('66666666-6666-4666-8666-000000000004', 'Look 04 — Luminous Minimalist', 'luminous-minimalist', 'Ivory Studio Edit', 'Tonal ivory satin illuminated by hand-rolled muted gold silk twill at the neckline.', 'Clara', '/assets/images/looks/look-04-ivory-studio.webp', 4, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  hero_image_url = EXCLUDED.hero_image_url;

INSERT INTO public.look_items (look_id, product_id, default_variant_id, styling_note, display_order)
VALUES
  ('66666666-6666-4666-8666-000000000001', '33333333-3333-4333-8333-000000000001', '55555555-5555-4555-8555-000000000102', 'Worn in size S for an elongated ankle drape', 1),
  ('66666666-6666-4666-8666-000000000001', '33333333-3333-4333-8333-000000000011', '55555555-5555-4555-8555-000000001102', 'Draped effortlessly over the shoulders', 2),
  ('66666666-6666-4666-8666-000000000001', '33333333-3333-4333-8333-000000000013', '55555555-5555-4555-8555-000000001301', 'Finished with the Onyx box calfskin clutch', 3),
  ('66666666-6666-4666-8666-000000000002', '33333333-3333-4333-8333-000000000004', '55555555-5555-4555-8555-000000000402', 'Tucked cleanly into the high-rise waist', 1),
  ('66666666-6666-4666-8666-000000000002', '33333333-3333-4333-8333-000000000007', '55555555-5555-4555-8555-000000000702', 'Full-length pleated drape in Onyx', 2),
  ('66666666-6666-4666-8666-000000000002', '33333333-3333-4333-8333-000000000010', '55555555-5555-4555-8555-000000001002', 'Carried over the arm for gallery transitions', 3),
  ('66666666-6666-4666-8666-000000000003', '33333333-3333-4333-8333-000000000003', '55555555-5555-4555-8555-000000000302', 'Bias-cut silk velvet foundation', 1),
  ('66666666-6666-4666-8666-000000000003', '33333333-3333-4333-8333-000000000012', '55555555-5555-4555-8555-000000001202', 'Tailored single-button blazer in matching Oxblood', 2),
  ('66666666-6666-4666-8666-000000000003', '33333333-3333-4333-8333-000000000013', '55555555-5555-4555-8555-000000001301', 'Contrasted with Onyx calfskin leather', 3),
  ('66666666-6666-4666-8666-000000000004', '33333333-3333-4333-8333-000000000002', '55555555-5555-4555-8555-000000000202', 'Draped waist satin midi silhouette', 1),
  ('66666666-6666-4666-8666-000000000004', '33333333-3333-4333-8333-000000000014', '55555555-5555-4555-8555-000000001401', 'Knotted at the collar in Ivory-Gold', 2)
ON CONFLICT (look_id, product_id) DO NOTHING;

-- 7. Coupons
INSERT INTO public.coupons (id, code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, used_count, is_active)
VALUES
  ('77777777-7777-4777-8777-000000000001', 'MOMENT15', '15% privilege on orders above ₹12,000 (up to ₹6,000 off)', 'percentage', 15.00, 12000.00, 6000.00, 500, 12, TRUE),
  ('77777777-7777-4777-8777-000000000002', 'ATELIER2500', '₹2,500 atelier welcome privilege on orders above ₹18,000', 'fixed', 2500.00, 18000.00, 2500.00, 200, 4, TRUE)
ON CONFLICT (code) DO NOTHING;
