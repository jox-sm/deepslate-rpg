/**
 * Rotating hero cover. The candidates are real WebP covers already in
 * Supabase Storage, so no DB/API round trip is needed to render the header.
 * Refresh this list from `games` if those objects ever change.
 */
const COVER_BASE =
  'https://taeltdzrygfgphozyjtd.supabase.co/storage/v1/object/public/deepslate-rpg/games';

const COVER_FILES = [
  '792b552f-6895-4847-bb74-b4132a78ce9c-upload.webp',
  '42580475-2086-442e-8f92-a0fc8a95268e-upload.webp',
  'ccafb177-75be-4424-b655-af728d838fec-upload.webp',
  'ed01c112-49b2-4574-841d-4e3343de08f3-upload.webp',
  '3c7592ab-7e35-4a9e-8183-0cc382c33a13-upload.webp',
  '0ea1c920-2dd8-4bb5-91c9-908bf7b7f25c-upload.webp',
  '71f13249-69f9-4217-94a9-3f8bcaefcede-upload.webp',
  '53d7b466-f27f-4576-8f31-81b45a93c4e3-upload.webp',
] as const;

export function getRandomHeroImage(): { src: string; tinyImageUrl: string } {
  const file = COVER_FILES[Math.floor(Math.random() * COVER_FILES.length)];
  return {
    src: `${COVER_BASE}/${file}`,
    tinyImageUrl: `${COVER_BASE}/tiny/${file}`,
  };
}
