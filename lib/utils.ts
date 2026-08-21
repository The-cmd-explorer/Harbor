export const DISPLAY_NAME_MAX = 40;

/**
 * What to call someone on screen. Display names are optional, so everything
 * falls back to the username people signed up with.
 */
export function displayName(profile: {
  display_name?: string | null;
  username: string;
}): string {
  const name = profile.display_name?.trim();
  return name ? name : profile.username;
}

export function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], {
    month: "long",
    day: "numeric",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

/**
 * Turn a Supabase write error into something the person looking at the screen
 * can act on.
 *
 * PGRST204 is the one worth naming: PostgREST returns it when the app sends a
 * column the database doesn't have, which means Harbor is newer than the schema
 * it's pointed at. Reported as a bare "something went wrong" it looks like a
 * bug in the app rather than a migration that hasn't been run.
 */
export function writeErrorMessage(
  error: { code?: string; message?: string },
  fallback: string
): string {
  if (error.code === "23505") return "That username is taken. Try another.";

  if (error.code === "PGRST204") {
    return "Harbor is newer than its database. Re-run supabase-schema.sql in the Supabase SQL editor, then try again.";
  }

  if (error.code === "42501") {
    return "Your session has expired. Sign in again and retry.";
  }

  return fallback;
}
