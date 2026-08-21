import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { GifResult } from "@/lib/types";

/**
 * Giphy proxy.
 *
 * The key stays on the server — a `NEXT_PUBLIC_` key would ship to every
 * browser and be trivially lifted from the bundle, and Giphy rate-limits per
 * key. Requests are also gated on a signed-in session so the key can't be used
 * as an open Giphy relay by anyone who finds the URL.
 */

const GIPHY_API = "https://api.giphy.com/v1/gifs";
const LIMIT = 24;

// `fixed_width` is Giphy's 200px-wide rendition — the one they recommend for
// messaging. Big enough for a chat bubble, small enough not to punish someone
// scrolling a thread on mobile data.
type GiphyImage = { url?: string; width?: string; height?: string };
type GiphyItem = {
  id?: string;
  title?: string;
  images?: { fixed_width?: GiphyImage };
};

function toResult(item: GiphyItem): GifResult | null {
  const image = item.images?.fixed_width;
  if (!item.id || !image?.url) return null;

  const width = Number.parseInt(image.width ?? "", 10);
  const height = Number.parseInt(image.height ?? "", 10);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;

  return {
    id: item.id,
    url: image.url,
    width,
    height,
    // Giphy titles are often empty; the fallback keeps alt text meaningful.
    title: item.title?.trim() || "GIF",
  };
}

export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const key = process.env.GIPHY_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Giphy isn't configured on this server." },
      { status: 501 }
    );
  }

  const query = (new URL(request.url).searchParams.get("q") ?? "").trim();

  const params = new URLSearchParams({
    api_key: key,
    limit: String(LIMIT),
    rating: "pg-13",
    bundle: "messaging_non_clips",
  });
  if (query) params.set("q", query.slice(0, 100));

  const endpoint = `${GIPHY_API}/${query ? "search" : "trending"}?${params}`;

  try {
    const response = await fetch(endpoint, {
      // Trending shifts slowly and searches repeat constantly while someone
      // types, so a short shared cache keeps us well inside Giphy's limits.
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Giphy is not responding right now." },
        { status: 502 }
      );
    }

    const body = (await response.json()) as { data?: GiphyItem[] };
    const results = (body.data ?? [])
      .map(toResult)
      .filter((g): g is GifResult => g !== null);

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Giphy is not responding right now." },
      { status: 502 }
    );
  }
}
