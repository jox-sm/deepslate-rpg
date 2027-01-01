import { describe, it, expect } from 'vitest';
import { getGridColumns, getCodexBatchSize, GRID_BREAKPOINTS } from './codexBatch';

describe('codexBatch', () => {
  it('matches the grid columns to the Tailwind breakpoints', () => {
    expect(getGridColumns(0)).toBe(1);
    expect(getGridColumns(GRID_BREAKPOINTS.sm - 1)).toBe(1);
    expect(getGridColumns(GRID_BREAKPOINTS.sm)).toBe(2);
    expect(getGridColumns(GRID_BREAKPOINTS.lg - 1)).toBe(2);
    expect(getGridColumns(GRID_BREAKPOINTS.lg)).toBe(3);
  });

  it('scales the base batch by the number of visible columns', () => {
    expect(getCodexBatchSize(6, 375)).toBe(6);
    expect(getCodexBatchSize(6, 800)).toBe(12);
    expect(getCodexBatchSize(6, 1440)).toBe(18);
    expect(getCodexBatchSize(4, 1440)).toBe(12);
  });
});
