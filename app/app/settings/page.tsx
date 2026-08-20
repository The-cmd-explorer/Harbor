import Link from "next/link";
import { redirect } from "next/navigation";
import SettingsForm from "@/components/SettingsForm";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Profile — Harbor" };

export default async function SettingsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) redirect("/onboarding");

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
        <Link
          href="/app"
          aria-label="Back to conversations"
          className="-ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-paper hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <path
              d="M15 19l-7-7 7-7"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        <h1 className="text-[0.95rem] font-semibold text-ink">Profile</h1>
      </header>

      <div className="scroll-slim flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto max-w-md">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Your profile
            </h2>
            <p className="mt-1 text-[0.95rem] text-muted">
              Update how you appear to others on Harbor.
            </p>
          </div>
          <SettingsForm profile={profile as Profile} />
        </div>
      </div>
    </div>
  );
}
