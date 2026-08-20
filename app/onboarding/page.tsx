import { redirect } from "next/navigation";
import Wordmark from "@/components/Wordmark";
import OnboardingForm from "@/components/OnboardingForm";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Set up your profile — Harbor" };

export default async function OnboardingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) redirect("/app");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-10">
      <div className="w-full max-w-[26rem]">
        <div className="mb-6 flex justify-center">
          <Wordmark />
        </div>
        <div className="rounded-2xl border border-line bg-surface p-7 shadow-card sm:p-8">
          <div className="mb-6">
            <h1 className="font-display text-[1.6rem] font-semibold leading-tight text-ink">
              One last thing
            </h1>
            <p className="mt-1.5 text-[0.95rem] text-muted">
              Pick a username and a photo so people know it's you.
            </p>
          </div>
          <OnboardingForm userId={user.id} />
        </div>
      </div>
    </main>
  );
}
