/**
 * Backfill tiny cover images.
 *
 * For every game whose cover has no tiny copy: download the Supabase original,
 * build a ~10KB WebP, upload it to `games/tiny/` next to the original, then
 * write the tiny URL to Neon (games.tiny_image) and to Redis (tiny:<hash>).
 * The original object is never modified.
 *
 * Usage:
 *   node --env-file=.env --env-file=.env.local db/backfill-tiny-images.mjs          # dry run
 *   node --env-file=.env --env-file=.env.local db/backfill-tiny-images.mjs --yes    # apply
 */
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { Redis } from '@upstash/redis';
import sharp from 'sharp';

const APPLY = process.argv.includes('--yes');
const FORCE = process.argv.includes('--force');
const {
  DATABASE_URL,
  UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN,
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
} = process.env;

const missing = Object.entries({
  DATABASE_URL,
  UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN,
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
}).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Missing env var(s): ${missing.join(', ')}`);
  process.exit(1);
}

const supabaseKey = SUPABASE_SERVICE_ROLE_KEY || NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sql = neon(DATABASE_URL);
const redis = new Redis({
  url: UPSTASH_REDIS_REST_URL,
  token: UPSTASH_REDIS_REST_TOKEN,
  retry: false,
  automaticDeserialization: false,
});

const MAX_BYTES = 10 * 1024;
const MIN_EDGE = 48;
const QUALITY_STEPS = [60, 50, 40, 32, 24, 16];
const TTL = 60 * 60 * 24 * 30;

const cacheKey = (url) => `tiny:${createHash('sha256').update(url).digest('hex').slice(0, 24)}`;

function storageLocation(url) {
  const match = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!match) return null;
  const parts = match[2].split('/');
  const fileName = parts.pop();
  if (!fileName) return null;
  if (parts[parts.length - 1] !== 'tiny') parts.push('tiny');
  return { bucket: match[1], path: [...parts, fileName].join('/') };
}

async function tinyWebp(source) {
  let output = await sharp(source).webp({ quality: 80 }).toBuffer();
  const meta = await sharp(output).metadata();
  let width = Math.min(meta.width ?? 320, 320);
  let height = Math.min(meta.height ?? 200, 200);
  for (const quality of QUALITY_STEPS) {
    if (output.length <= MAX_BYTES) break;
    width = Math.max(MIN_EDGE, Math.round(width * 0.75));
    height = Math.max(MIN_EDGE, Math.round(height * 0.75));
    output = await sharp(output).resize({ width, height, fit: 'inside' }).webp({ quality, effort: 6 }).toBuffer();
  }
  return output;
}

const games = await sql.query(FORCE
  ? "SELECT id, image FROM games WHERE image IS NOT NULL"
  : "SELECT id, image FROM games WHERE image IS NOT NULL AND (tiny_image IS NULL OR tiny_image = '')"
);
console.log(APPLY ? 'BACKFILL (destructive to tiny_image column)' : 'DRY RUN - nothing written');
console.log(`games needing a tiny cover: ${games.length}`);
if (!APPLY) process.exit(0);

let done = 0;
let failed = 0;
for (const game of games) {
  try {
    const location = storageLocation(game.image);
    if (!location) throw new Error('not a Supabase public URL');

    const original = await fetch(game.image);
    if (!original.ok) throw new Error(`original download ${original.status}`);
    const tiny = await tinyWebp(Buffer.from(await original.arrayBuffer()));

    const objectUrl = `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${location.bucket}/${location.path}`;
    const upload = await fetch(objectUrl, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'content-type': 'image/webp',
        'cache-control': 'public, max-age=31536000',
        'x-upsert': 'true',
      },
      body: tiny,
    });
    if (!upload.ok) throw new Error(`tiny upload ${upload.status}: ${(await upload.text()).slice(0, 120)}`);

    const tinyUrl = `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${location.bucket}/${location.path}`;
    await sql.query('UPDATE games SET tiny_image = $1 WHERE id = $2', [tinyUrl, game.id]);
    await redis.set(cacheKey(game.image), tinyUrl, { ex: TTL });
    done += 1;
    console.log(`[ok] ${game.id} -> ${location.path} (${tiny.length} bytes)`);
  } catch (error) {
    failed += 1;
    console.error(`[fail] ${game.id}: ${error.message}`);
  }
}

console.log(`\nBackfill complete: ${done} updated, ${failed} failed.`);
