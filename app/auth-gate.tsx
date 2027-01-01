"use client";

import { AuthLoading } from "convex/react";
import UnauthenticatedHint from "@/components/authentication/unauthenticated";

/**
 * Auth must never hold the page hostage. The shell (sidebar, scrollbar, hero)
 * renders immediately; auth state only adds a thin progress line and a small
 * non-blocking sign-in hint once it resolves.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}

      <AuthLoading>
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-0.5 overflow-hidden bg-bg-surface"
        >
          <div className="h-full w-1/3 animate-pulse bg-accent" />
        </div>
      </AuthLoading>

      <UnauthenticatedHint />
    </>
  );
}
