"use client";

import { useState } from "react";
import { Unauthenticated } from "convex/react";
import { useClerk } from "@clerk/nextjs";
import { X } from "lucide-react";
import { Button } from "@/ui/primitives/button";

/** Small, dismissible sign-in nudge. Never covers the page or blocks scroll. */
export default function UnauthenticatedHint() {
  const clerk = useClerk();
  const [dismissed, setDismissed] = useState(false);

  return (
    <Unauthenticated>
      {!dismissed && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 w-[min(20rem,calc(100vw-2rem))]">
          <div className="dungeon-card pointer-events-auto space-y-3 p-4 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-lg font-semibold tracking-tight">
                  Deepslate Dungeons
                </p>
                <p className="text-xs text-text-muted">Sign in to forge your adventure</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss sign-in hint"
                onClick={() => setDismissed(true)}
                className="rounded p-1 text-text-muted transition-colors hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={() => clerk.openSignIn({})}>
                Sign in
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => clerk.openSignUp({})}
              >
                Sign up
              </Button>
            </div>
          </div>
        </div>
      )}
    </Unauthenticated>
  );
}
