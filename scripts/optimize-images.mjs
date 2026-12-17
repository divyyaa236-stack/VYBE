import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rawDir = path.join(rootDir, 'frontend/assets/images/raw');
const editorialDir = path.join(rootDir, 'frontend/assets/images/editorial');
const looksDir = path.join(rootDir, 'frontend/assets/images/looks');
const productsDir = path.join(rootDir, 'frontend/assets/images/products');

await fs.mkdir(editorialDir, { recursive: true });
await fs.mkdir(looksDir, { recursive: true });
await fs.mkdir(productsDir, { recursive: true });

// 1. Optimize AI-generated editorial & Shop the Look images
const generatedMapping = [
  { prefix: 'hero_campaign_vybe', outDir: editorialDir, outName: 'hero-campaign', width: 1600, height: 900 },
  { prefix: 'campaign_atelier_banner', outDir: editorialDir, outName: 'atelier-campaign', width: 1440, height: 900 },
  { prefix: 'look_01_midnight', outDir: looksDir, outName: 'look-01-midnight', width: 900, height: 1200 },
  { prefix: 'look_02_tailoring', outDir: looksDir, outName: 'look-02-tailoring', width: 900, height: 1200 },
  { prefix: 'look_03_velvet_dusk', outDir: looksDir, outName: 'look-03-velvet-dusk', width: 900, height: 1200 },
  { prefix: 'look_04_ivory_studio', outDir: looksDir, outName: 'look-04-ivory-studio', width: 900, height: 1200 },
];

const rawFiles = await fs.readdir(rawDir);

for (const item of generatedMapping) {
  const match = rawFiles.find((f) => f.startsWith(item.prefix));
  if (!match) {
    console.warn(`[WARN] Missing generated raw image for ${item.prefix}`);
    continue;
  }
  const inputPath = path.join(rawDir, match);
  const baseOut = path.join(item.outDir, item.outName);

  await sharp(inputPath)
    .resize(item.width, item.height, { fit: 'cover', position: 'top' })
    .webp({ quality: 84 })
    .toFile(`${baseOut}.webp`);

  await sharp(inputPath)
    .resize(item.width, item.height, { fit: 'cover', position: 'top' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(`${baseOut}.jpg`);

  console.log(`[OK] Generated & optimized ${item.outName}.{webp,jpg}`);
}

// 2. Download & optimize curated Unsplash free-license product lookbook imagery
// Distinct imagery per product to avoid reusing identical photos across unrelated products.
const productSources = [
  // Dresses
  { file: 'silk-gown-front', url: 'https://images.unsplash.com/photo-1779400204302-d2c3ed9d003d?auto=format&fit=crop&w=1080&q=85', credit: 'ola szkolda (Unsplash)' },
  { file: 'silk-gown-alt', url: 'https://images.unsplash.com/photo-1779398968962-b3ad149b57b6?auto=format&fit=crop&w=1080&q=85', credit: 'ola szkolda (Unsplash)' },
  { file: 'ivory-midi-front', url: 'https://images.unsplash.com/photo-1659522761084-79196b64abe4?auto=format&fit=crop&w=1080&q=85', credit: 'Alina Bordunova (Unsplash)' },
  { file: 'ivory-midi-alt', url: 'https://images.unsplash.com/photo-1621036382228-d728f0d09e33?auto=format&fit=crop&w=1080&q=85', credit: 'Elise Wilcox (Unsplash)' },
  { file: 'oxblood-slip-front', url: 'https://images.unsplash.com/photo-1773574488220-569921a63d39?auto=format&fit=crop&w=1080&q=85', credit: 'Nkululeko Mayiyane (Unsplash)' },
  { file: 'oxblood-slip-alt', url: 'https://images.unsplash.com/photo-1773005695434-69abf20398cc?auto=format&fit=crop&w=1080&q=85', credit: 'Jennifer Kalenberg (Unsplash)' },
  // Tops
  { file: 'silk-blouse-front', url: 'https://images.unsplash.com/photo-1718278867451-0af1bcb0dfc5?auto=format&fit=crop&w=1080&q=85', credit: 'sombre (Unsplash)' },
  { file: 'silk-blouse-alt', url: 'https://images.unsplash.com/photo-1718278868077-653adf14e28a?auto=format&fit=crop&w=1080&q=85', credit: 'sombre (Unsplash)' },
  { file: 'merino-top-front', url: 'https://images.unsplash.com/photo-1774897796206-69ff2088516d?auto=format&fit=crop&w=1080&q=85', credit: 'Alex Larrondo (Unsplash)' },
  { file: 'merino-top-alt', url: 'https://images.unsplash.com/photo-1774897795463-e6e4618a4997?auto=format&fit=crop&w=1080&q=85', credit: 'Alex Larrondo (Unsplash)' },
  { file: 'organza-shirt-front', url: 'https://images.unsplash.com/photo-1636153279424-cb5d1e00f5a2?auto=format&fit=crop&w=1080&q=85', credit: 'Valeria Lendel (Unsplash)' },
  { file: 'organza-shirt-alt', url: 'https://images.unsplash.com/photo-1637248666034-d5f4e91870a3?auto=format&fit=crop&w=1080&q=85', credit: 'Peter Kokhanets (Unsplash)' },
  // Bottoms
  { file: 'wool-trouser-front', url: 'https://images.unsplash.com/photo-1613915617430-8ab0fd7c6baf?auto=format&fit=crop&w=1080&q=85', credit: 'Chyntia Juls (Unsplash)' },
  { file: 'wool-trouser-alt', url: 'https://images.unsplash.com/photo-1580651214613-f4692d6d138f?auto=format&fit=crop&w=1080&q=85', credit: 'Vladimir Fedotov (Unsplash)' },
  { file: 'satin-skirt-front', url: 'https://images.unsplash.com/photo-1708363390847-b4af54f45273?auto=format&fit=crop&w=1080&q=85', credit: 'Liviu Boldis (Unsplash)' },
  { file: 'satin-skirt-alt', url: 'https://images.unsplash.com/photo-1664076458686-3449062080ac?auto=format&fit=crop&w=1080&q=85', credit: 'Lauro Rodriguez (Unsplash)' },
  { file: 'crepe-pant-front', url: 'https://images.unsplash.com/photo-1779406165962-7df12de281b1?auto=format&fit=crop&w=1080&q=85', credit: 'ola szkolda (Unsplash)' },
  { file: 'crepe-pant-alt', url: 'https://images.unsplash.com/photo-1722188423919-13925e2de861?auto=format&fit=crop&w=1080&q=85', credit: 'Diana Yildirim (Unsplash)' },
  // Outerwear
  { file: 'cashmere-coat-front', url: 'https://images.unsplash.com/photo-1705798543468-5b951da25e1e?auto=format&fit=crop&w=1080&q=85', credit: 'Omer Haktan Bulut (Unsplash)' },
  { file: 'cashmere-coat-alt', url: 'https://images.unsplash.com/photo-1705798543441-37d6e3eb7ff3?auto=format&fit=crop&w=1080&q=85', credit: 'Omer Haktan Bulut (Unsplash)' },
  { file: 'boucle-jacket-front', url: 'https://images.unsplash.com/photo-1795194878767-2a514864e448?auto=format&fit=crop&w=1080&q=85', credit: 'Mikhail Seleznev (Unsplash)' },
  { file: 'boucle-jacket-alt', url: 'https://images.unsplash.com/photo-1622023585366-dce239c89db2?auto=format&fit=crop&w=1080&q=85', credit: 'ERNEST TARASOV (Unsplash)' },
  { file: 'peak-blazer-front', url: 'https://images.unsplash.com/photo-1552772111-a678e1aadde5?auto=format&fit=crop&w=1080&q=85', credit: 'Marvin Meyer (Unsplash)' },
  { file: 'peak-blazer-alt', url: 'https://images.unsplash.com/photo-1668952135120-7d997b1b3778?auto=format&fit=crop&w=1080&q=85', credit: 'Onur Senay (Unsplash)' },
  // Accessories
  { file: 'calfskin-clutch-front', url: 'https://images.unsplash.com/photo-1630701875820-1250d036825d?auto=format&fit=crop&w=1080&q=85', credit: '777 S (Unsplash)' },
  { file: 'calfskin-clutch-alt', url: 'https://images.unsplash.com/photo-1758542988969-39a10168b2ce?auto=format&fit=crop&w=1080&q=85', credit: 'kimia kazemi (Unsplash)' },
  { file: 'silk-scarf-front', url: 'https://images.unsplash.com/photo-1631785216030-719b59b0a033?auto=format&fit=crop&w=1080&q=85', credit: 'mojtaba mosayebzadeh (Unsplash)' },
  { file: 'silk-scarf-alt', url: 'https://images.unsplash.com/photo-1777795530497-205664bbd965?auto=format&fit=crop&w=1080&q=85', credit: 'Branislav Rodman (Unsplash)' },
];

const creditsManifest = [];

for (const item of productSources) {
  try {
    const res = await fetch(item.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    const outBase = path.join(productsDir, item.file);

    await sharp(buf)
      .resize(900, 1200, { fit: 'cover', position: 'attention' })
      .webp({ quality: 82 })
      .toFile(`${outBase}.webp`);

    await sharp(buf)
      .resize(900, 1200, { fit: 'cover', position: 'attention' })
      .jpeg({ quality: 84, mozjpeg: true })
      .toFile(`${outBase}.jpg`);

    creditsManifest.push({ file: item.file, source: item.credit, url: item.url });
    console.log(`[OK] Downloaded & optimized ${item.file}.{webp,jpg}`);
  } catch (err) {
    console.error(`[FAIL] ${item.file}: ${err.message}`);
  }
}

await fs.writeFile(
  path.join(rootDir, 'frontend/assets/images/IMAGE_CREDITS.json'),
  JSON.stringify(
    {
      note: 'Editorial hero, atelier campaign, and 4 Shop the Look full-body images were AI-generated specifically for VYBE. Product lookbook images are licensed free-use photography from Unsplash, optimized locally to WebP/JPEG and designed to be replaced with studio photography in Supabase Storage.',
      generated_assets: generatedMapping.map((g) => `${g.outName}.webp`),
      temporary_licensed_product_assets: creditsManifest,
    },
    null,
    2
  )
);
console.log('Asset optimization complete.');
