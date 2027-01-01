# On-demand worker pool

The worker scheduler lives under `lib/workers/`; `lib/workers.ts` is a compatibility
barrel. Workers do not start during Next.js instrumentation. Queue-writing routes call
`wakeWorkers()` after enqueueing, and `POST /api/workers` can wake the pool directly.
`GET /api/workers` reports the current pool and tick state.

## Modules

- `config.ts` defines worker cadences, idle backoff, jitter, and the default 20-second
  pool idle timeout (`WORKER_IDLE_TIMEOUT_MS`).
- `state.ts` keeps one scheduler state on `globalThis` so dev HMR does not orphan timers.
- `ticks.ts` checks Mongo games, Neon games, Neon likes, fetch batches, and cache warm-up.
- `runner.ts` lazily imports the tick table, schedules ticks with backoff, and stops the
  pool after the rolling idle deadline expires.

## Lifecycle

1. `wakeWorkers()` sets or extends the pool idle deadline and starts the tick timers if
   the pool is asleep.
2. Each tick checks its queue or cache work. Busy ticks reset their cadence and extend
   the idle deadline; empty ticks back off up to their configured ceiling.
3. When the deadline expires without a wake or busy tick, `stopWorkers()` clears timers
   and active state.

Direct drains in API handlers remain available. The pool runs in the current Next.js
server process; it is not a separate worker service.

Unit coverage for pool wake, idle shutdown, and status is in
`lib/workers/runner.test.ts`.
