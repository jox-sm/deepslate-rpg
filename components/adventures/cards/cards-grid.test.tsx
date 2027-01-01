import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CardsGrid from "./cards-grid";
import { CODEX_CACHE_KEY } from "@/utilities/clientUtilities/codexCache";
import type { CardProps } from "@/types/cards";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

function card(id: string): CardProps {
  return { id, name: `Delve ${id}`, description: "Dark halls", tags: ["dark"], image: "img", likes_count: 3 };
}

function setViewport(width: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
}

beforeEach(() => {
  setViewport(375); // phone: one column, batch of 6
  sessionStorage.clear();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true }) as Response));
});

describe("CardsGrid", () => {
  it("renders cards from the fetcher", async () => {
    render(<CardsGrid fetchCards={async () => [card("1"), card("2")]} batchSize={6} />);
    expect(await screen.findByText("Delve 1")).toBeInTheDocument();
    expect(screen.getByText("Delve 2")).toBeInTheDocument();
  });

  it("shows an empty state when there are no delves", async () => {
    render(<CardsGrid fetchCards={async () => []} batchSize={6} />);
    expect(await screen.findByText("The codex is empty")).toBeInTheDocument();
  });

  it("shows an error with retry on fetch failure", async () => {
    const fetchCards = vi.fn(async () => { throw new Error("down"); });
    render(<CardsGrid fetchCards={fetchCards} batchSize={6} />);
    expect(await screen.findByText("No path found")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Try again"));
    await waitFor(() => expect(fetchCards).toHaveBeenCalledTimes(2));
  });

  it("hydrates from session cache without fetching", async () => {
    sessionStorage.setItem(
      CODEX_CACHE_KEY,
      JSON.stringify({ cards: [card("9")], offset: 1, exhausted: true, batchSize: 6 })
    );
    const fetchCards = vi.fn(async () => [card("x")]);
    render(<CardsGrid fetchCards={fetchCards} batchSize={6} />);
    expect(await screen.findByText("Delve 9")).toBeInTheDocument();
    expect(fetchCards).not.toHaveBeenCalled();
  });

  it.each([
    [6, 375],
    [12, 800],
    [18, 1440],
  ])("loads %i cards on a %ipx viewport", async (expectedLimit, width) => {
    setViewport(width);
    const fetchCards = vi.fn(async () => []);
    render(<CardsGrid fetchCards={fetchCards} />);
    await waitFor(() => expect(fetchCards).toHaveBeenCalledWith(0, expectedLimit));
  });

  it("ignores a cache written at a different batch size", async () => {
    sessionStorage.setItem(
      CODEX_CACHE_KEY,
      JSON.stringify({ cards: [card("stale")], offset: 1, exhausted: true, batchSize: 6 })
    );
    setViewport(1440);
    const fetchCards = vi.fn(async () => [card("fresh")]);
    render(<CardsGrid fetchCards={fetchCards} />);
    expect(await screen.findByText("Delve fresh")).toBeInTheDocument();
    expect(screen.queryByText("Delve stale")).not.toBeInTheDocument();
  });
});
