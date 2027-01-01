import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServiceRoleSupabaseClient } from '@/lib/auth';
import { redis } from '@/lib/queue';
import { retry } from '@/lib/retry';
import { classifyError } from '@/utilities/errorHandler';
import { convertToWebp } from '@/utilities/imagesUtils';

const KEY_PREFIX = 'tiny:';
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days, matches the game cache
const MAX_BYTES = 10 * 1024;
const MIN_EDGE = 48;
const QUALITY_STEPS = [60, 50, 40, 32, 24, 16];

function previewKey(imageUrl: string): string {
  return `${KEY_PREFIX}${createHash('sha256').update(imageUrl).digest('hex').slice(0, 24)}`;
}

/** Re-encode progressively smaller copies until the WebP fits in ~10KB. */
async function shrinkToTarget(webp: Buffer): Promise<Buffer> {
  let output = webp;
  const meta = await sharp(webp).metadata();
  // Cap both edges: a very tall or very wide source stays huge when only the
  // width is scaled down.
  let width = Math.min(meta.width ?? 320, 320);
  let height = Math.min(meta.height ?? 200, 200);

  for (const quality of QUALITY_STEPS) {
    if (output.length <= MAX_BYTES) return output;
    width = Math.max(MIN_EDGE, Math.round(width * 0.75));
    height = Math.max(MIN_EDGE, Math.round(height * 0.75));
    output = await sharp(webp)
      .resize({ width, height, fit: 'inside' })
      .webp({ quality, effort: 6 })
      .toBuffer();
  }
  return output;
}

/** Build the tiny WebP buffer that gets uploaded to Supabase Storage. */
export async function buildTinyWebp(source: Buffer): Promise<Buffer> {
  return shrinkToTarget(await convertToWebp(source));
}

function storageLocation(originalUrl: string): { bucket: string; path: string } | null {
  const match = originalUrl.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!match) return null;
  const parts = match[2].split('/');
  const fileName = parts.pop();
  if (!fileName) return null;
  // games/cover.webp -> games/tiny/cover.webp; never nest twice.
  if (parts[parts.length - 1] !== 'tiny') parts.push('tiny');
  return { bucket: match[1], path: [...parts, fileName].join('/') };
}

function resolveClient(client?: SupabaseClient): SupabaseClient {
  if (client) return client;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return createServiceRoleSupabaseClient();
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

/** Cache only the tiny URL in Redis — never the image bytes. */
export async function setTinyUrl(originalUrl: string, tinyUrl: string): Promise<void> {
  try {
    await retry(() => redis.set(previewKey(originalUrl), tinyUrl, { ex: CACHE_TTL_SECONDS }), 2, 300);
  } catch (error) {
    const classified = classifyError(error, 'tinyPreview.setTinyUrl');
    console.error('[TinyPreview] failed to cache URL:', classified.message);
  }
}

/**
 * Create the tiny WebP, upload it next to the original in Supabase Storage
 * (original untouched), and cache the resulting URL in Redis.
 */
export async function uploadTinyCover(
  originalUrl: string,
  source: Buffer,
  client?: SupabaseClient
): Promise<string | null> {
  const location = storageLocation(originalUrl);
  if (!location) return null;

  try {
    const tiny = await buildTinyWebp(source);
    const supabase = resolveClient(client);
    const { error } = await retry(
      () => supabase.storage.from(location.bucket).upload(location.path, tiny, {
        contentType: 'image/webp',
        cacheControl: 'public, max-age=31536000',
        upsert: true,
      }),
      3,
      500
    );
    if (error) throw error;

    const { data } = supabase.storage.from(location.bucket).getPublicUrl(location.path);
    await setTinyUrl(originalUrl, data.publicUrl);
    return data.publicUrl;
  } catch (error) {
    const classified = classifyError(error, 'tinyPreview.uploadTinyCover');
    console.error('[TinyPreview] failed to create tiny cover:', classified.message);
    return null;
  }
}

/** One MGET for a page of cards; returns original URL -> tiny URL. */
export async function getTinyUrls(originalUrls: string[]): Promise<Record<string, string>> {
  const urls = [...new Set(originalUrls.filter(Boolean))];
  if (urls.length === 0) return {};

  try {
    const values = await retry(
      () => redis.mget<(string | null)[]>(...urls.map(previewKey)),
      2,
      300
    );
    const found: Record<string, string> = {};
    urls.forEach((url, i) => {
      const value = values[i];
      if (typeof value === 'string' && value.startsWith('http')) found[url] = value;
    });
    return found;
  } catch (error) {
    const classified = classifyError(error, 'tinyPreview.getTinyUrls');
    console.error('[TinyPreview] failed to read URLs:', classified.message);
    return {};
  }
}

/** Redis is the fast path; the Neon `tiny_image` column is the durable fallback. */
export async function attachTinyPreviews<T extends { image?: string | null; tiny_image?: string | null }>(
  games: T[]
): Promise<Array<T & { tiny_image?: string | null }>> {
  const cached = await getTinyUrls(games.map((game) => game.image ?? ''));
  return games.map((game) => {
    const tiny = (game.image ? cached[game.image] : undefined) ?? game.tiny_image;
    return { ...game, tiny_image: tiny ?? null } as T & { tiny_image?: string | null };
  });
}
