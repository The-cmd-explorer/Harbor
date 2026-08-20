import Link from "next/link";
import Wordmark from "@/components/Wordmark";
import { ThemeToggleButton } from "@/components/ThemeToggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-paper px-5 py-10">
      {/* Ambient wash — quiet, single accent, no gradient cliché. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-[0.55]"
        style={{
          background:
            "radial-gradient(60% 100% at 50% 0%, rgb(var(--color-accent) / 0.12), transparent 70%)",
        }}
      />

      <div className="absolute right-4 top-4">
        <ThemeToggleButton />
      </div>

      <div className="relative w-full max-w-[26rem]">
        <div className="mb-6 flex justify-center">
          <Link href="/" aria-label="Harbor home">
            <Wordmark />
          </Link>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-7 shadow-card sm:p-8">
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          By continuing you agree to keep it kind.
        </p>
      </div>
    </main>
  );
}
