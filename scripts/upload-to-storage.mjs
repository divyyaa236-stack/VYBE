import fs from 'fs/promises';
import path from 'path';
import { env } from '../backend/config/env.js';
import { supabaseAdmin } from '../backend/config/supabase.js';

if (!env.isSupabaseConfigured || !supabaseAdmin) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env. Aborting upload.');
  process.exit(1);
}

const bucket = env.supabaseStorageBucket;

// Ensure bucket exists and is public for catalog images
const { data: buckets } = await supabaseAdmin.storage.listBuckets();
if (!buckets?.some((b) => b.name === bucket)) {
  const { error } = await supabaseAdmin.storage.createBucket(bucket, { public: true });
  if (error) throw error;
  console.log(`Created public Supabase Storage bucket: ${bucket}`);
}

const folders = ['editorial', 'looks', 'products'];
for (const folder of folders) {
  const dir = path.join(env.rootDir, 'frontend/assets/images', folder);
  const files = await fs.readdir(dir);
  for (const file of files) {
    if (!file.endsWith('.webp')) continue;
    const filePath = path.join(dir, file);
    const buffer = await fs.readFile(filePath);
    const storagePath = `${folder}/${file}`;

    const { error } = await supabaseAdmin.storage.from(bucket).upload(storagePath, buffer, {
      contentType: 'image/webp',
      upsert: true,
    });
    if (error) {
      console.error(`[FAIL] ${storagePath}: ${error.message}`);
    } else {
      const { data: pub } = supabaseAdmin.storage.from(bucket).getPublicUrl(storagePath);
      console.log(`[OK] Uploaded ${storagePath} -> ${pub.publicUrl}`);
    }
  }
}
