import Link from "next/link";
import { redirect } from "next/navigation";
import Wordmark from "@/components/Wordmark";
import { ThemeToggleButton } from "@/components/ThemeToggle";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/app");

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <Wordmark />
        <nav className="flex items-center gap-1.5">
          <ThemeToggleButton />
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-ink/[0.05]"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-paper transition hover:bg-ink/90"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-12 px-6 pb-16 pt-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
        <section className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Real-time, no clutter
          </span>
          <h1 className="mt-5 font-display text-[2.75rem] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[3.5rem]">
            A calmer place
            <br />
            to send a message.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
            Harbor keeps messaging simple: a username, a photo, and the people
            you actually want to talk to. Nothing to sift through.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="flex h-12 items-center rounded-xl bg-accent px-6 text-[0.95rem] font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover"
            >
              Create your account
            </Link>
            <Link
              href="/login"
              className="flex h-12 items-center rounded-xl px-4 text-[0.95rem] font-semibold text-ink transition hover:bg-ink/[0.05]"
            >
              I already have one
            </Link>
          </div>
        </section>

        <section aria-hidden className="animate-fade-up lg:animate-[fade-up_0.5s_ease]">
          <ChatPreview />
        </section>
      </main>
    </div>
  );
}

function ChatPreview() {
  return (
    <div className="rotate-[0.5deg] rounded-2xl border border-line bg-surface p-5 shadow-pop">
      <div className="mb-4 flex items-center gap-3 border-b border-line pb-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
          RW
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Rowan Ellis</p>
          <p className="text-xs text-muted">@rowan · Active now</p>
        </div>
      </div>
      <div className="space-y-3">
        <Bubble side="them">Did the ferry times change for Saturday?</Bubble>
        <Bubble side="me">Yep — pushed to 9:40. I'll grab the tickets.</Bubble>
        <Bubble side="them">You're a lifesaver. Coffee's on me ☕</Bubble>
        <Bubble side="me">Deal.</Bubble>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5">
        <span className="text-sm text-muted">Message Rowan Ellis…</span>
        <span className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-fg">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </div>
  );
}

function Bubble({
  side,
  children,
}: {
  side: "me" | "them";
  children: React.ReactNode;
}) {
  const me = side === "me";
  return (
    <div className={`flex ${me ? "justify-end" : "justify-start"}`}>
      <span
        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-snug ${
          me
            ? "rounded-br-md bg-accent text-accent-fg"
            : "rounded-bl-md bg-paper text-ink ring-1 ring-inset ring-line"
        }`}
      >
        {children}
      </span>
    </div>
  );
}
