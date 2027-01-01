/**
 * Workers are deliberately NOT started at boot. They wake on demand through
 * POST /api/workers (and the routes that enqueue work), then die back after
 * 20 seconds of inactivity. This hook exists only because Next.js expects an
 * instrumentation module; keeping it a no-op avoids the old startup poll loop.
 */
export async function register() {
  // Intentionally empty.
}
