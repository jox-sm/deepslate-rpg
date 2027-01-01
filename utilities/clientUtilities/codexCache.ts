import type { CardProps } from '@/types/cards';
import { tryOrErrorSync } from '@/utilities/errorHandler';

export type CachedCodexGrid = {
  cards: CardProps[];
  offset: number;
  exhausted: boolean;
  batchSize: number;
};

export const CODEX_CACHE_KEY = 'cards-grid-cache';

export function saveCodexCache(
  cards: CardProps[],
  offset: number,
  exhausted: boolean,
  batchSize: number
): void {
  tryOrErrorSync(() => {
    sessionStorage.setItem(
      CODEX_CACHE_KEY,
      JSON.stringify({ cards, offset, exhausted, batchSize })
    );
  }, { context: 'CardsGrid.saveCache' });
}

export function loadCodexCache(): CachedCodexGrid | null {
  const result = tryOrErrorSync(() => {
    const raw = sessionStorage.getItem(CODEX_CACHE_KEY);
    return raw ? (JSON.parse(raw) as CachedCodexGrid) : null;
  }, { context: 'CardsGrid.loadCache' });
  return result.ok ? result.data : null;
}

export function clearCodexCache(): void {
  tryOrErrorSync(() => sessionStorage.removeItem(CODEX_CACHE_KEY), {
    context: 'CardsGrid.clearCache',
  });
}
