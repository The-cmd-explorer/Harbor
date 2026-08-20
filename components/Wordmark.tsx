export function Mark({ className = "" }: { className?: string }) {
  // A small anchor-inspired glyph: a harbor for messages.
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 7.5V20M6 12h12M12 20c-3.6 0-6.5-2.6-6.9-6M12 20c3.6 0 6.5-2.6 6.9-6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Wordmark({
  className = "",
  showMark = true,
}: {
  className?: string;
  showMark?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {showMark && <Mark className="h-6 w-6 text-accent" />}
      <span className="font-display text-[1.35rem] font-semibold tracking-tight text-ink">
        Harbor
      </span>
    </span>
  );
}
