'use client';
import { useAuth } from '@clerk/nextjs';
import CardsGrid from '@/components/adventures/cards/cards-grid';
import { fetchGamesFromApi } from '@/utilities/utils';

export default function CardsGridWrapper() {
  const { isLoaded, isSignedIn } = useAuth();

  // The codex API is Clerk-gated. Skip the request for visitors who can't be
  // authenticated — the shell, hero and sign-in hint still render immediately.
  if (!isLoaded) return <div className="h-64" aria-hidden />;
  if (!isSignedIn) return null;

  return <CardsGrid fetchCards={fetchGamesFromApi} />;
}
