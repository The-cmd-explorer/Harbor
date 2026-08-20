import Link from "next/link";
import Wordmark from "@/components/Wordmark";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 text-center">
      <Wordmark />
      <h1 className="mt-8 font-display text-3xl font-semibold text-ink">
        We couldn't find that.
      </h1>
      <p className="mt-2 max-w-sm text-[0.95rem] text-muted">
        The page or person you're looking for may have moved on.
      </p>
      <Link
        href="/app"
        className="mt-6 flex h-11 items-center rounded-xl bg-accent px-5 text-[0.95rem] font-semibold text-accent-fg transition hover:bg-accent-hover"
      >
        Back to Harbor
      </Link>
    </main>
  );
}
