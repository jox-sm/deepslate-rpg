import { describe, it, expect, beforeEach, vi } from 'vitest';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';

const { setMock, mgetMock } = vi.hoisted(() => ({
  setMock: vi.fn(async (_key: string, _value: string, _options?: { ex: number }) => 'OK'),
  mgetMock: vi.fn(async (..._keys: string[]): Promise<(string | null)[]> => []),
}));

vi.mock('@/lib/queue', () => ({
  redis: { set: setMock, mget: mgetMock },
}));

import {
  buildTinyWebp,
  uploadTinyCover,
  setTinyUrl,
  getTinyUrls,
  attachTinyPreviews,
} from './tinyPreview';

const ORIGINAL = 'https://taeltdzrygfgphozyjtd.supabase.co/storage/v1/object/public/deepslate-rpg/games/cover.webp';
const TINY_URL = 'https://taeltdzrygfgphozyjtd.supabase.co/storage/v1/object/public/deepslate-rpg/games/tiny/cover.webp';

async function noisyPng(width = 800, height = 600): Promise<Buffer> {
  const raw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(Math.random() * 256);
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

beforeEach(() => {
  setMock.mockClear();
  mgetMock.mockClear();
  mgetMock.mockResolvedValue([]);
});

describe('buildTinyWebp', () => {
  it('returns a WebP buffer under 10KB even for a noisy source', async () => {
    const tiny = await buildTinyWebp(await noisyPng(1200, 800));
    expect(tiny.length).toBeLessThanOrEqual(10 * 1024);
    const meta = await sharp(tiny).metadata();
    expect(meta.format).toBe('webp');
  });
});

describe('uploadTinyCover', () => {
  it('uploads to games/tiny/ and caches only the URL in Redis', async () => {
    const upload = vi.fn(async () => ({ error: null }));
    const getPublicUrl = vi.fn(() => ({ data: { publicUrl: TINY_URL } }));
    const client = {
      storage: { from: vi.fn(() => ({ upload, getPublicUrl })) },
    } as unknown as SupabaseClient;

    expect(await uploadTinyCover(ORIGINAL, await noisyPng(200, 120), client)).toBe(TINY_URL);

    expect(client.storage.from).toHaveBeenCalledWith('deepslate-rpg');
    expect(upload).toHaveBeenCalledWith(
      'games/tiny/cover.webp',
      expect.any(Buffer),
      expect.objectContaining({ contentType: 'image/webp', upsert: true })
    );
    expect(setMock).toHaveBeenCalledOnce();
    const [key, value, options] = setMock.mock.calls[0];
    expect(key).toMatch(/^tiny:[a-f0-9]{24}$/);
    expect(value).toBe(TINY_URL); // no base64 image bytes in Redis
    expect(options).toEqual({ ex: 60 * 60 * 24 * 30 });
  });

  it('ignores URLs that are not Supabase public objects', async () => {
    expect(await uploadTinyCover('/images/project.jpg', Buffer.from('x'))).toBeNull();
    expect(setMock).not.toHaveBeenCalled();
  });
});

describe('getTinyUrls', () => {
  it('maps one MGET back by URL and ignores non-URL values', async () => {
    mgetMock.mockResolvedValueOnce([TINY_URL, 'not-a-url']);
    const found = await getTinyUrls([ORIGINAL, 'https://example.com/other.webp']);
    expect(found).toEqual({ [ORIGINAL]: TINY_URL });
    expect(mgetMock).toHaveBeenCalledOnce();
  });
});

describe('attachTinyPreviews', () => {
  it('prefers the Redis URL and falls back to the Neon column', async () => {
    mgetMock.mockResolvedValueOnce([TINY_URL]);
    const attached = await attachTinyPreviews([
      { image: ORIGINAL, tiny_image: null },
      { image: 'https://example.com/no-cache.webp', tiny_image: TINY_URL },
      { image: null, tiny_image: null },
    ]);

    expect(attached[0].tiny_image).toBe(TINY_URL);
    expect(attached[1].tiny_image).toBe(TINY_URL);
    expect(attached[2].tiny_image).toBeNull();
  });
});
