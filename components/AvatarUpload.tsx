"use client";

import { useRef, useState } from "react";
import Avatar from "@/components/Avatar";

export default function AvatarUpload({
  name,
  currentUrl,
  onSelect,
}: {
  name: string;
  currentUrl?: string | null;
  onSelect: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File | null) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("Keep it under 3 MB.");
      return;
    }
    setPreview(URL.createObjectURL(file));
    onSelect(file);
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Your photo"
            className="h-20 w-20 rounded-full object-cover ring-1 ring-inset ring-ink/10"
          />
        ) : (
          <Avatar name={name || "?"} size="xl" />
        )}
      </div>
      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-paper"
        >
          {preview ? "Change photo" : "Upload a photo"}
        </button>
        <p className="mt-1.5 text-xs text-muted">JPG or PNG, up to 3 MB.</p>
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </div>
    </div>
  );
}
