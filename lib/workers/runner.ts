/** Scheduling, tick execution, backoff, lifecycle and public API. */
import { WORKER_INTERVALS, WORKER_IDLE_CEIL, JITTER_RATIO, STAGGER_MS, WORKER_IDLE_TIMEOUT_MS, type WorkerName } from "./config";
import { store, getState, logProcessed, logError, type WorkersStore, type WorkerState } from "./state";
// Ticks pull in DB/Redis clients. Load them only when the pool is actually
// woken, so importing the wake helper in a route stays cheap and side-effect
// free.
let tickTable: typeof import("./ticks").TICKS | null = null;
async function getTicks(): Promise<typeof import("./ticks").TICKS> {
  if (!tickTable) tickTable = (await import("./ticks")).TICKS;
  return tickTable;
}

function withJitter(ms: number): number {
  const delta = ms * JITTER_RATIO * (Math.random() * 2 - 1);
  return Math.max(25, Math.round(ms + delta));
}

/** Arm the rolling idle timer. Only one timer exists for the whole pool. */
function armIdleShutdown(s: WorkersStore): void {
  if (s.idleTimer) clearTimeout(s.idleTimer);
  if (!s.idleDeadline) return;

  const timer = setTimeout(() => {
    if (!s.stopping && s.idleDeadline !== null && Date.now() >= s.idleDeadline) {
      stopWorkers();
    }
  }, Math.max(0, s.idleDeadline - Date.now()));
  if (typeof timer.unref === "function") timer.unref();
  s.idleTimer = timer;
}

/** Called on wake and on any tick that found work. */
function extendIdleDeadline(s: WorkersStore): void {
  s.idleDeadline = Date.now() + WORKER_IDLE_TIMEOUT_MS;
  armIdleShutdown(s);
}

function schedule(s: WorkersStore, name: WorkerName, delayMs: number): void {
  if (s.stopping) return;
  const timer = setTimeout(() => {
    void runTick(name);
  }, withJitter(delayMs));
  // Never keep the Node process alive just for workers.
  if (typeof timer.unref === "function") timer.unref();
  const prev = s.timers.get(name);
  if (prev) clearTimeout(prev);
  s.timers.set(name, timer);
}

async function runTick(name: WorkerName): Promise<void> {
  const s = store();
  if (s.stopping || s.inflight.has(name)) return;
  s.inflight.add(name);
  const st = getState(s, name);
  st.lastRun = Date.now();
  try {
    const processed = await (await getTicks())[name]();
    st.lastProcessed = processed;
    st.consecutiveErrors = 0;
    if (processed > 0) {
      // Work found => back to the fast cadence immediately.
      st.idleStreak = 0;
      st.nextDelayMs = WORKER_INTERVALS[name];
      // Busy work keeps the pool alive for another full idle window.
      extendIdleDeadline(s);
      logProcessed(name, processed);
    } else {
      // Idle => exponential backoff up to the ceiling.
      st.idleStreak += 1;
      st.nextDelayMs = Math.min(
        WORKER_INTERVALS[name] * 2 ** Math.min(st.idleStreak, 8),
        WORKER_IDLE_CEIL[name]
      );
    }
  } catch (error) {
    // Errors never kill the loop; they back off like idleness so a
    // down dependency isn't hammered at the fast cadence.
    st.idleStreak = 0;
    st.consecutiveErrors += 1;
    st.nextDelayMs = Math.min(
      WORKER_INTERVALS[name] * 2 ** Math.min(st.consecutiveErrors, 6),
      WORKER_IDLE_CEIL[name]
    );
    logError(name, error);
  }
  s.inflight.delete(name);
  schedule(s, name, st.nextDelayMs);
}

function hookGracefulShutdown(s: WorkersStore): void {
  if (s.hooked || typeof process === "undefined" || typeof process.once !== "function") return;
  s.hooked = true;
  process.once("SIGTERM", stopWorkers);
  process.once("SIGINT", stopWorkers);
}

export function startWorkers(): Map<WorkerName, NodeJS.Timeout> {
  const s = store();
  if (s.started && s.timers.size > 0) return s.timers;
  s.started = true;
  s.stopping = false;
  hookGracefulShutdown(s);

  const names = Object.keys(WORKER_INTERVALS) as WorkerName[];
  names.forEach((name, idx) => {
    const st = getState(s, name);
    st.nextDelayMs = WORKER_INTERVALS[name];
    // Stagger first fires so workers don't hit Redis simultaneously.
    // Capped at 200ms so the first pass after a wake is prompt.
    schedule(s, name, Math.min(WORKER_INTERVALS[name], 200) + idx * STAGGER_MS);
  });

  console.log("[Workers] started", {
    intervals: { ...WORKER_INTERVALS },
    idleCeilings: { ...WORKER_IDLE_CEIL },
    idleTimeoutMs: WORKER_IDLE_TIMEOUT_MS,
  });
  return s.timers;
}

/**
 * On-demand entry point: start the pool if it is asleep, otherwise just push
 * the idle deadline out. Never called at boot — see instrumentation removal.
 */
export function wakeWorkers(): { started: boolean; remainingMs: number } {
  const s = store();
  extendIdleDeadline(s);
  if (!s.started || s.timers.size === 0) startWorkers();
  return { started: s.started, remainingMs: WORKER_IDLE_TIMEOUT_MS };
}

export function stopWorkers(): void {
  const s = store();
  s.stopping = true;
  for (const timer of s.timers.values()) clearTimeout(timer);
  s.timers.clear();
  if (s.idleTimer) clearTimeout(s.idleTimer);
  s.idleTimer = null;
  s.idleDeadline = null;
  s.inflight.clear();
  s.started = false;
  s.stopping = false;
  console.log("[Workers] stopped");
}

export function getWorkersStatus(): {
  running: boolean;
  intervals: typeof WORKER_INTERVALS;
  idleCeilings: Record<WorkerName, number>;
  activeTicks: WorkerName[];
  idleDeadline: number | null;
  remainingMs: number;
  workers: Record<WorkerName, WorkerState>;
} {
  const s = store();
  return {
    running: s.started && s.timers.size > 0,
    intervals: { ...WORKER_INTERVALS },
    idleCeilings: { ...WORKER_IDLE_CEIL },
    activeTicks: [...s.inflight],
    idleDeadline: s.idleDeadline,
    remainingMs: s.idleDeadline ? Math.max(0, s.idleDeadline - Date.now()) : 0,
    workers: (Object.keys(WORKER_INTERVALS) as WorkerName[]).reduce(
      (acc, name) => {
        acc[name] = { ...getState(s, name) };
        return acc;
      },
      {} as Record<WorkerName, WorkerState>
    ),
  };
}
