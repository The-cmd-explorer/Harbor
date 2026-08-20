import { Mark } from "@/components/Wordmark";

export default function AppIndexPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-paper px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface shadow-card">
        <Mark className="h-7 w-7 text-accent" />
      </div>
      <h2 className="mt-5 font-display text-2xl font-semibold text-ink">
        Your conversations live here
      </h2>
      <p className="mt-2 max-w-sm text-[0.95rem] leading-relaxed text-muted">
        Pick a conversation on the left, or search a username to start a new
        one. Messages arrive the moment they're sent.
      </p>
    </div>
  );
}
