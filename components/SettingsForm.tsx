"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AvatarUpload from "@/components/AvatarUpload";
import { ThemeToggleGroup } from "@/components/ThemeToggle";
import { DISPLAY_NAME_MAX, writeErrorMessage } from "@/lib/utils";
import type { Profile } from "@/lib/types";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export default function SettingsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const supabase = createClient();

  const [username, setUsername] = useState(profile.username);
  const [name, setName] = useState(profile.display_name ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const normalized = username.trim().toLowerCase();
  const trimmedName = name.trim();
  const usernameValid = USERNAME_RE.test(normalized);
  const nameValid = trimmedName.length <= DISPLAY_NAME_MAX;
  const changed =
    normalized !== profile.username ||
    trimmedName !== (profile.display_name ?? "") ||
    file !== null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!nameValid) {
      setError(`Display names are at most ${DISPLAY_NAME_MAX} characters.`);
      return;
    }
    if (!usernameValid) {
      setError(
        "Usernames are 3–20 characters: lowercase letters, numbers, and underscores."
      );
      return;
    }
    setSaving(true);

    if (normalized !== profile.username) {
      const { data: taken } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", normalized)
        .neq("id", profile.id)
        .maybeSingle();
      if (taken) {
        setSaving(false);
        setError("That username is taken. Try another.");
        return;
      }
    }

    const updates: Partial<Profile> = {
      username: normalized,
      display_name: trimmedName || null,
    };

    if (file) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${profile.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });
      if (uploadError) {
        setSaving(false);
        setError("We couldn't upload that photo. Please try again.");
        return;
      }
      updates.avatar_url = supabase.storage
        .from("avatars")
        .getPublicUrl(path).data.publicUrl;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", profile.id);

    setSaving(false);
    if (updateError) {
      console.error("Harbor: saving settings failed", updateError);
      setError(
        writeErrorMessage(
          updateError,
          "Something went wrong saving your changes."
        )
      );
      return;
    }
    setFile(null);
    setSaved(true);
    router.refresh();
  }

  async function signOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-6">
        <AvatarUpload
          name={trimmedName || normalized || profile.username}
          currentUrl={profile.avatar_url}
          onSelect={(f) => {
            setFile(f);
            setSaved(false);
          }}
        />

        <label className="block">
          <span className="mb-1.5 block text-[0.8rem] font-medium text-ink">
            Display name{" "}
            <span className="font-normal text-muted">(optional)</span>
          </span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            placeholder={profile.username}
            autoComplete="name"
            maxLength={DISPLAY_NAME_MAX}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
          />
          <p className="mt-1.5 text-xs text-muted">
            Shown to other people instead of your username. Clear it to go back
            to @{profile.username}.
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
              onChange={(e) => {
                setUsername(e.target.value);
                setSaved(false);
              }}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              className="h-11 w-full bg-transparent pl-1 text-[0.95rem] text-ink focus:outline-none"
            />
          </div>
        </label>

        {error && (
          <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {saved && (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
            Saved.
          </p>
        )}

        <button
          type="submit"
          disabled={saving || !changed || !usernameValid || !nameValid}
          className="flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-[0.95rem] font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>

      <div className="border-t border-line pt-6">
        <h3 className="text-[0.8rem] font-medium text-ink">Appearance</h3>
        <p className="mb-3 mt-1 text-xs text-muted">
          Choose how Harbor looks on this device.
        </p>
        <ThemeToggleGroup />
      </div>

      <div className="border-t border-line pt-6">
        <button
          onClick={signOut}
          disabled={signingOut}
          className="flex h-11 items-center justify-center rounded-xl border border-line bg-surface px-5 text-[0.95rem] font-semibold text-ink transition hover:bg-paper disabled:opacity-60"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
