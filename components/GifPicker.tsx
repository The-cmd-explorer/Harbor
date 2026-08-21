"use client";

import { useEffect, useRef, useState } from "react";
import type { GifResult } from "@/lib/types";

/**
 * The GIF tray that opens above the composer. Shows what's trending until you
 * type, then searches. Picking one sends it straight away — a GIF is the whole
 * message, not an attachment to a draft.
 */
export default function GifPicker({
  onPick,
  onClose,
}: {
  onPick: (gif: GifResult) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GifResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Escape closes, and so does a click that lands outside the tray.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onPointerDown(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [onClose]);

  // Debounced so a fast typist doesn't spend the whole Giphy rate limit.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/giphy?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal }
        );
        const body = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          setError(body.error ?? "Couldn't reach Giphy.");
          setResults([]);
        } else {
          setResults(body.results ?? []);
        }
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setError("Couldn't reach Giphy.");
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, query ? 300 : 0);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Choose a GIF"
      className="absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
    >
      <div className="border-b border-line p-2.5">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIFs"
          aria-label="Search GIFs"
          className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
        />
      </div>

      <div className="scroll-slim h-64 overflow-y-auto p-2.5">
        {loading && (
          <div className="grid grid-cols-2 gap-2" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg bg-paper"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <p className="px-1 py-8 text-center text-sm text-muted">{error}</p>
        )}

        {!loading && !error && results.length === 0 && (
          <p className="px-1 py-8 text-center text-sm text-muted">
            {query.trim() ? "No GIFs for that." : "No GIFs to show."}
          </p>
        )}

        {!loading && !error && results.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {results.map((gif) => (
              <button
                key={gif.id}
                onClick={() => onPick(gif)}
                className="aspect-square overflow-hidden rounded-lg bg-paper transition hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {/* Plain <img>: next/image re-encodes, which kills animation. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={gif.url}
                  alt={gif.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Giphy's terms require visible attribution wherever their results appear. */}
      <p className="border-t border-line px-3 py-1.5 text-[0.65rem] uppercase tracking-wide text-muted">
        Powered by GIPHY
      </p>
    </div>
  );
}
