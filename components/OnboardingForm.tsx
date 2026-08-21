"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AvatarUpload from "@/components/AvatarUpload";
import { DISPLAY_NAME_MAX, writeErrorMessage } from "@/lib/utils";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export default function OnboardingForm({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = createClient();

  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = username.trim().toLowerCase();
  const trimmedName = name.trim();
  const valid =
    USERNAME_RE.test(normalized) && trimmedName.length <= DISPLAY_NAME_MAX;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (trimmedName.length > DISPLAY_NAME_MAX) {
      setError(`Display names are at most ${DISPLAY_NAME_MAX} characters.`);
      return;
    }
    if (!USERNAME_RE.test(normalized)) {
      setError(
        "Usernames are 3–20 characters: lowercase letters, numbers, and underscores."
      );
      return;
    }
    setLoading(true);

    // Make sure the name is free before we upload anything.
    const { data: taken } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", normalized)
      .maybeSingle();

    if (taken) {
      setLoading(false);
      setError("That username is taken. Try another.");
      return;
    }

    let avatarUrl: string | null = null;
    if (file) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });
      if (uploadError) {
        setLoading(false);
        setError("We couldn't upload that photo. Please try again.");
        return;
      }
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      avatarUrl = data.publicUrl;
    }

    const { error: insertError } = await supabase.from("profiles").insert({
      id: userId,
      username: normalized,
      display_name: trimmedName || null,
      avatar_url: avatarUrl,
    });

    setLoading(false);
    if (insertError) {
      console.error("Harbor: saving profile failed", insertError);
      setError(
        writeErrorMessage(
          insertError,
          "Something went wrong saving your profile."
        )
      );
      return;
    }

    router.push("/app");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="animate-fade-up space-y-6">
      <AvatarUpload name={trimmedName || normalized || "you"} onSelect={setFile} />

      <label className="block">
        <span className="mb-1.5 block text-[0.8rem] font-medium text-ink">
          Display name{" "}
          <span className="font-normal text-muted">(optional)</span>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Rowan Ellis"
          autoComplete="name"
          maxLength={DISPLAY_NAME_MAX}
          className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
        />
        <p className="mt-1.5 text-xs text-muted">
          The name shown above your messages. Leave it blank to go by your
          username.
        </p>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-[0.8rem] font-medium text-ink">
          Username
        </span>
        <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
          <span className="text-[0.95rem] text-muted">@</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="rowan"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full bg-transparent pl-1 text-[0.95rem] text-ink placeholder:text-muted/70 focus:outline-none"
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          This is how people find you. You can change it later.
        </p>
      </label>

      {error && (
        <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !valid}
        className="flex h-11 w-full items-center justify-center rounded-xl bg-accent text-[0.95rem] font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
      >
        {loading ? "Setting things up…" : "Enter Harbor"}
      </button>
    </form>
  );
}
