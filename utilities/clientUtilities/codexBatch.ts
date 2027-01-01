// Matches the CardsGrid Tailwind columns: grid-cols-1 / sm:2 / lg:3.
export const GRID_BREAKPOINTS = { sm: 640, lg: 1024 } as const;

export function getGridColumns(viewportWidth: number): 1 | 2 | 3 {
  if (viewportWidth >= GRID_BREAKPOINTS.lg) return 3;
  if (viewportWidth >= GRID_BREAKPOINTS.sm) return 2;
  return 1;
}

/** One extra screenful of cards per visible column: 6 / 12 / 18 by default. */
export function getCodexBatchSize(baseBatchSize: number, viewportWidth: number): number {
  return baseBatchSize * getGridColumns(viewportWidth);
}
