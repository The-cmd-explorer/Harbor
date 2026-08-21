"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/Avatar";
import Wordmark from "@/components/Wordmark";
import { ThemeToggleButton } from "@/components/ThemeToggle";
import { displayName, relativeTime } from "@/lib/utils";
import type {
  ConversationRead,
  ConversationSummary,
  Message,
  Profile,
} from "@/lib/types";

export default function Sidebar({ self }: { self: Profile }) {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [reads, setReads] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const [highlight, setHighlight] = useState(0);

  // Profiles we've already resolved, so a new message doesn't cost a round
  // trip just to learn who sent it.
  const knownPartners = useRef<Map<string, Profile>>(new Map());

  const loadReads = useCallback(async () => {
    const { data } = await supabase
      .from("conversation_reads")
      .select("*")
      .eq("user_id", self.id);
    const map: Record<string, string> = {};
    for (const r of (data as ConversationRead[]) ?? []) {
      map[r.partner_id] = r.last_read_at;
    }
    setReads(map);
  }, [self.id, supabase]);

  const loadConversations = useCallback(async () => {
    const { data: msgs } = await supabase
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${self.id},recipient_id.eq.${self.id}`)
      .order("created_at", { ascending: false });

    if (!msgs) {
      setLoaded(true);
      return;
    }

    const latestByPartner = new Map<string, Message>();
    for (const m of msgs as Message[]) {
      const partnerId = m.sender_id === self.id ? m.recipient_id : m.sender_id;
      if (!latestByPartner.has(partnerId)) latestByPartner.set(partnerId, m);
    }

    const partnerIds = [...latestByPartner.keys()];
    if (partnerIds.length === 0) {
      setConversations([]);
      setLoaded(true);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .in("id", partnerIds);

    const byId = new Map((profiles as Profile[])?.map((p) => [p.id, p]) ?? []);
    byId.forEach((p, id) => knownPartners.current.set(id, p));
    const summaries: ConversationSummary[] = partnerIds
      .map((id) => {
        const partner = byId.get(id);
        const lastMessage = latestByPartner.get(id)!;
        if (!partner) return null;
        return { partner, lastMessage, unread: false };
      })
      .filter(Boolean) as ConversationSummary[];

    summaries.sort(
      (a, b) =>
        new Date(b.lastMessage.created_at).getTime() -
        new Date(a.lastMessage.created_at).getTime()
    );

    setConversations(summaries);
    setLoaded(true);
  }, [self.id, supabase]);

  // Fold a single new message into the list without re-reading the whole
  // mailbox. Only an unfamiliar partner needs a round trip.
  const applyMessage = useCallback(
    (m: Message) => {
      const partnerId = m.sender_id === self.id ? m.recipient_id : m.sender_id;
      const partner = knownPartners.current.get(partnerId);
      if (!partner) {
        loadConversations();
        return;
      }
      setConversations((prev) => {
        const rest = prev.filter((c) => c.partner.id !== partnerId);
        return [{ partner, lastMessage: m, unread: false }, ...rest];
      });
    },
    [loadConversations, self.id]
  );

  useEffect(() => {
    loadConversations();
    loadReads();

    const channel = supabase
      .channel("sidebar-messages")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${self.id}`,
        },
        (payload) => applyMessage(payload.new as Message)
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${self.id}`,
        },
        (payload) => applyMessage(payload.new as Message)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [applyMessage, loadConversations, loadReads, self.id, supabase]);

  // Leaving a thread marks it read, so pick the new state up on navigation.
  useEffect(() => {
    loadReads();
  }, [pathname, loadReads]);

  // Unread is derived, not stored on the row: it depends on read state that
  // changes as you move around. Whatever thread is open counts as read.
  const items = useMemo(
    () =>
      conversations.map((c) => {
        const readAt = reads[c.partner.id];
        const unread =
          c.lastMessage.sender_id !== self.id &&
          pathname !== `/app/${c.partner.id}` &&
          (!readAt ||
            new Date(c.lastMessage.created_at).getTime() >
              new Date(readAt).getTime());
        return { ...c, unread };
      }),
    [conversations, reads, pathname, self.id]
  );

  // Debounced user search.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (timer.current) clearTimeout(timer.current);
    if (!q) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .neq("id", self.id)
        .order("username")
        .limit(8);
      setResults((data as Profile[]) ?? []);
      setHighlight(0);
      setSearching(false);
    }, 220);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, self.id, supabase]);

  function openConversation(id: string) {
    setQuery("");
    setResults([]);
    router.push(`/app/${id}`);
  }

  function onSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setQuery("");
      setResults([]);
      return;
    }
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = results[highlight];
      if (picked) openConversation(picked.id);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between px-4 pb-3 pt-4">
        <Wordmark />
        <div className="flex items-center gap-0.5">
          <ThemeToggleButton />
          <Link
            href="/app/settings"
            aria-label="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-paper hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path
                d="M12 15a3 3 0 100-6 3 3 0 000 6z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M19.4 13a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 008 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 003.68 15a1.65 1.65 0 00-1.51-1H2a2 2 0 110-4h.09A1.65 1.65 0 003.6 8.6a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 3.68a1.65 1.65 0 001-1.51V2a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0020.32 9c.14.63.66 1.1 1.29 1.09H22a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </header>

      <div className="relative px-4 pb-3">
        <div className="flex items-center rounded-xl border border-line bg-paper px-3">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-muted" fill="none">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M21 21l-4-4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Find someone by name or username"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full bg-transparent px-2.5 text-sm text-ink placeholder:text-muted focus:outline-none"
          />
        </div>

        {query.trim() && (
          <div className="absolute inset-x-4 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
            {searching && (
              <p className="px-3.5 py-3 text-sm text-muted">Searching…</p>
            )}
            {!searching && results.length === 0 && (
              <p className="px-3.5 py-3 text-sm text-muted">
                No one by that name yet.
              </p>
            )}
            {results.map((p, i) => (
              <button
                key={p.id}
                onClick={() => openConversation(p.id)}
                onMouseEnter={() => setHighlight(i)}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition ${
                  i === highlight ? "bg-paper" : ""
                }`}
              >
                <Avatar name={displayName(p)} url={p.avatar_url} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">
                    {displayName(p)}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    @{p.username}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <nav className="scroll-slim flex-1 overflow-y-auto px-2 pb-2">
        {!loaded && <ListSkeleton />}

        {loaded && items.length === 0 && (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-ink">No conversations yet</p>
            <p className="mx-auto mt-1 max-w-[15rem] text-sm text-muted">
              Search a username above to start talking to someone.
            </p>
          </div>
        )}

        {items.map(({ partner, lastMessage, unread }) => {
          const active = pathname === `/app/${partner.id}`;
          const mine = lastMessage.sender_id === self.id;
          return (
            <Link
              key={partner.id}
              href={`/app/${partner.id}`}
              className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition ${
                active ? "bg-accent-soft" : "hover:bg-paper"
              }`}
            >
              <Avatar name={displayName(partner)} url={partner.avatar_url} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span
                    className={`truncate text-[0.95rem] font-semibold ${
                      active ? "text-accent" : "text-ink"
                    }`}
                  >
                    {displayName(partner)}
                  </span>
                  <span
                    className={`shrink-0 text-xs ${
                      unread ? "font-medium text-accent" : "text-muted"
                    }`}
                  >
                    {relativeTime(lastMessage.created_at)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span
                    className={`block min-w-0 flex-1 truncate text-sm ${
                      unread ? "font-medium text-ink" : "text-muted"
                    }`}
                  >
                    {mine && "You: "}
                    {lastMessage.kind === "gif" ? "GIF" : lastMessage.content}
                  </span>
                  {unread && (
                    <span
                      aria-label="Unread"
                      className="h-2 w-2 shrink-0 rounded-full bg-accent"
                    />
                  )}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>

      <Link
        href="/app/settings"
        className="flex items-center gap-3 border-t border-line px-4 py-3 transition hover:bg-paper"
      >
        <Avatar name={displayName(self)} url={self.avatar_url} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">
            {displayName(self)}
          </span>
          <span className="block truncate text-xs text-muted">
            @{self.username}
          </span>
        </span>
      </Link>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-1 px-0.5 pt-1">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
          <div className="h-10 w-10 shrink-0 rounded-full bg-line" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-line" />
            <div className="h-3 w-2/3 rounded bg-line/70" />
          </div>
        </div>
      ))}
    </div>
  );
}
