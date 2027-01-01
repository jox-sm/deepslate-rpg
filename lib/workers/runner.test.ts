import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { ticks } = vi.hoisted(() => ({
  ticks: {
    mongoGames: vi.fn(async () => 0),
    neonGames: vi.fn(async () => 0),
    neonLikes: vi.fn(async () => 0),
    fetchBatch: vi.fn(async () => 0),
    cacheWarmup: vi.fn(async () => 0),
  },
}));

vi.mock('./ticks', () => ({ TICKS: ticks }));

import { wakeWorkers, stopWorkers, getWorkersStatus } from './runner';
import { WORKER_IDLE_TIMEOUT_MS } from './config';

beforeEach(() => {
  vi.useFakeTimers();
  stopWorkers();
  for (const tick of Object.values(ticks)) {
    tick.mockReset();
    tick.mockResolvedValue(0);
  }
});

afterEach(() => {
  stopWorkers();
  vi.useRealTimers();
});

describe('on-demand workers', () => {
  it('stays idle until woken, then dies back after 20s of no activity', async () => {
    expect(getWorkersStatus().running).toBe(false);

    wakeWorkers();
    expect(getWorkersStatus().running).toBe(true);
    expect(ticks.mongoGames).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(300);
    expect(ticks.mongoGames).toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(WORKER_IDLE_TIMEOUT_MS);
    expect(getWorkersStatus().running).toBe(false);
  });

  it('pushes the deadline out when a tick finds work', async () => {
    ticks.mongoGames.mockResolvedValueOnce(1);

    wakeWorkers();
    await vi.advanceTimersByTimeAsync(300); // busy tick lands and extends

    expect(getWorkersStatus().remainingMs).toBeGreaterThan(WORKER_IDLE_TIMEOUT_MS - 1_000);
    await vi.advanceTimersByTimeAsync(WORKER_IDLE_TIMEOUT_MS - 500);
    expect(getWorkersStatus().running).toBe(true);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(getWorkersStatus().running).toBe(false);
  });

  it('resets the 20s window on every wake while already running', async () => {
    wakeWorkers();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(getWorkersStatus().running).toBe(true);
    expect(getWorkersStatus().remainingMs).toBeLessThan(6_000);

    wakeWorkers();
    expect(getWorkersStatus().remainingMs).toBe(WORKER_IDLE_TIMEOUT_MS);

    await vi.advanceTimersByTimeAsync(15_000);
    expect(getWorkersStatus().running).toBe(true);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(getWorkersStatus().running).toBe(false);
  });
});
