'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import ProfileCard from '@/components/adventures/cards/cards';
import { CardProps } from '@/types/cards';
import { RevealItem } from '@/ui/primitives/motion';
import { Button } from '@/ui/primitives/button';
import { classifyError } from '@/utilities/errorHandler';
import { getCodexBatchSize } from '@/utilities/clientUtilities/codexBatch';
import { loadCodexCache, saveCodexCache, clearCodexCache } from '@/utilities/clientUtilities/codexCache';

type CardsGridProps = {
  fetchCards: (offset: number, limit: number) => Promise<CardProps[]>;
  batchSize?: number;
};

const COLUMN_CLASSES = 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3';

function CardSkeleton() {
  return (
    <div className="dungeon-card overflow-hidden" aria-hidden>
      <div className="aspect-[16/10] animate-pulse bg-bg-surface" />
      <div className="space-y-2 p-4">
        <div className="h-5 w-2/3 animate-pulse rounded bg-bg-surface" />
        <div className="h-4 w-full animate-pulse rounded bg-bg-surface" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-bg-surface" />
      </div>
    </div>
  );
}

export default function CardsGrid({
  fetchCards,
  batchSize = 6,
}: CardsGridProps) {
  const [batch, setBatch] = useState(batchSize);
  const [isReady, setIsReady] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [cards, setCards] = useState<CardProps[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExhausted, setIsExhausted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offsetRef = useRef(0);
  const isLoadingRef = useRef(false);
  const isExhaustedRef = useRef(false);
  const initializedRef = useRef(false);

  // 6 cards for a phone, 12 for a tablet, 18 for a laptop/PC — one extra
  // screenful per visible grid column.
  useEffect(() => {
    const update = () => setBatch(getCodexBatchSize(batchSize, window.innerWidth));
    update();
    setIsReady(true);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const loadMore = useCallback(async () => {
    if (isLoadingRef.current || isExhaustedRef.current) return;
    isLoadingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchCards(offsetRef.current, batch);
      const exhausted = result.length < batch;
      const nextOffset = offsetRef.current + result.length;
      if (exhausted) {
        isExhaustedRef.current = true;
        setIsExhausted(true);
      }
      setCards((prev) => {
        const next = [...prev, ...result];
        saveCodexCache(next, nextOffset, exhausted, batch);
        return next;
      });
      offsetRef.current = nextOffset;
    } catch (err) {
      setError('The codex could not be reached. Check your path and try again.');
      const classified = classifyError(err, 'CardsGrid.fetch');
      console.error('[CardsGrid] fetch error:', classified.message);
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, [fetchCards, batch]);

  const loadMoreRef = useRef(loadMore);

  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  // Wait for the viewport-derived batch size before touching the session
  // cache: a cache written at a different width has page offsets we can't
  // safely reuse.
  useEffect(() => {
    if (!isReady || initializedRef.current) return;
    initializedRef.current = true;

    const cached = loadCodexCache();
    if (cached && cached.batchSize === batch && Array.isArray(cached.cards)) {
      setCards(cached.cards);
      setIsExhausted(cached.exhausted);
      isExhaustedRef.current = cached.exhausted;
      offsetRef.current = cached.offset;
    } else {
      if (cached) clearCodexCache();
      loadMoreRef.current();
    }
    setIsHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, batch, batchSize]);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY + window.innerHeight;
      const total = document.documentElement.scrollHeight;
      if (scrolled >= total - 300) {
        loadMoreRef.current();
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!isHydrated) {
    return (
      <div className={COLUMN_CLASSES}>
        {[0, 1, 2].map((i) => <CardSkeleton key={`hydrate-${i}`} />)}
      </div>
    );
  }

  if (!isLoading && cards.length === 0 && error) {
    return (
      <div className="dungeon-card mx-auto max-w-lg p-8 text-center">
        <h3 className="font-display text-xl font-semibold">No path found</h3>
        <p className="mx-auto mt-2 text-sm text-text-muted">{error}</p>
        <Button className="mt-5" onClick={() => loadMoreRef.current()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!isLoading && cards.length === 0 && !error) {
    return (
      <div className="dungeon-card mx-auto max-w-lg p-8 text-center">
        <h3 className="font-display text-xl font-semibold">The codex is empty</h3>
        <p className="mx-auto mt-2 text-sm text-text-muted">
          No delves yet. Forge the first world and it will appear here.
        </p>
        <Button className="mt-5" asChild>
          <a href="/inventory">Forge a world</a>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className={COLUMN_CLASSES}>
        {cards.map((card, i) => (
          <RevealItem key={`${card.id}-${i}`}>
            <ProfileCard
              id={card.id}
              likes_count={card.likes_count}
              image={card.image}
              name={card.name}
              description={card.description}
              tags={card.tags}
              tiny_image={card.tiny_image}
            />
          </RevealItem>
        ))}
        {isLoading &&
          [0, 1, 2].map((i) => <CardSkeleton key={`skeleton-${i}`} />)}
      </div>

      {error && cards.length > 0 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <p className="text-sm text-text-muted">{error}</p>
          <Button variant="outline" size="sm" onClick={() => loadMoreRef.current()}>
            Retry
          </Button>
        </div>
      )}

      {isExhausted && cards.length > 0 && (
        <p className="mt-8 text-center text-sm text-text-muted">
          You have mapped every known delve.
        </p>
      )}
    </div>
  );
}
