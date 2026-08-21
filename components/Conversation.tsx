"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/Avatar";
import { displayName, formatDayLabel, formatTime } from "@/lib/utils";
import GifPicker from "@/components/GifPicker";
import type {
  GifResult,
  Message,
  Profile,
  ThreadMessage,
} from "@/lib/types";

/** The columns a send writes, whichever kind of message it is. */
type OutgoingMessage = Pick<
  Message,
  "content" | "kind" | "gif_url" | "gif_width" | "gif_height"
>;

export default function Conversation({
  self,
  partner,
  initialMessages,
  giphyEnabled,
}: {
  self: Profile;
  partner: Profile;
  initialMessages: Message[];
  /** False when the server has no GIPHY_API_KEY — the tray stays hidden. */
  giphyEnabled: boolean;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<ThreadMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [gifOpen, setGifOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const seenIds = useRef<Set<string>>(new Set(initialMessages.map((m) => m.id)));

  // Remember how far we've read so the sidebar can stop nagging.
  const markRead = useCallback(async () => {
    await supabase.from("conversation_reads").upsert(
      {
        user_id: self.id,
        partner_id: partner.id,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: "user_id,partner_id" }
    );
  }, [partner.id, self.id, supabase]);

  function scrollToBottom(behavior: ScrollBehavior = "auto") {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }

  useLayoutEffect(() => {
    scrollToBottom("auto");
    // Reset thread state when switching conversations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partner.id]);

  useEffect(() => {
    setMessages(initialMessages);
    seenIds.current = new Set(initialMessages.map((m) => m.id));
  }, [initialMessages, partner.id]);

  // Opening a thread reads it.
  useEffect(() => {
    markRead();
  }, [markRead]);

  useEffect(() => {
    const channel = supabase
      .channel(`conversation-${partner.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `recipient_id=eq.${self.id}`,
        },
        (payload) => {
          const msg = payload.new as Message;
          if (msg.sender_id !== partner.id) return;
          if (seenIds.current.has(msg.id)) return;
          seenIds.current.add(msg.id);
          setMessages((prev) => [...prev, msg]);
          markRead();
          requestAnimationFrame(() => scrollToBottom("smooth"));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [markRead, partner.id, self.id, supabase]);

  function autoGrow() {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }

  // Put the message on screen straight away, then reconcile with the row the
  // database gives back. A failure marks the bubble rather than dropping the
  // message on the floor, so nothing is ever silently lost.
  async function deliver(localId: string, payload: OutgoingMessage) {
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: self.id,
        recipient_id: partner.id,
        ...payload,
      })
      .select()
      .single();

    if (error || !data) {
      setMessages((prev) =>
        prev.map((m) => (m.id === localId ? { ...m, status: "failed" } : m))
      );
      return;
    }

    const saved = data as Message;
    seenIds.current.add(saved.id);
    setMessages((prev) =>
      prev.map((m) => (m.id === localId ? { ...saved, status: "sent" } : m))
    );
  }

  function post(payload: OutgoingMessage) {
    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const optimistic: ThreadMessage = {
      id: localId,
      sender_id: self.id,
      recipient_id: partner.id,
      created_at: new Date().toISOString(),
      status: "pending",
      ...payload,
    };

    setMessages((prev) => [...prev, optimistic]);
    requestAnimationFrame(() => scrollToBottom("smooth"));
    deliver(localId, payload);
  }

  function send() {
    const content = draft.trim();
    if (!content) return;

    setDraft("");
    requestAnimationFrame(autoGrow);
    post({
      content,
      kind: "text",
      gif_url: null,
      gif_width: null,
      gif_height: null,
    });
  }

  // A GIF is the whole message, so picking one sends it and closes the tray.
  function sendGif(gif: GifResult) {
    setGifOpen(false);
    post({
      content: gif.title,
      kind: "gif",
      gif_url: gif.url,
      gif_width: gif.width,
      gif_height: gif.height,
    });
  }

  function retry(message: ThreadMessage) {
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, status: "pending" } : m))
    );
    deliver(message.id, {
      content: message.content,
      kind: message.kind,
      gif_url: message.gif_url,
      gif_width: message.gif_width,
      gif_height: message.gif_height,
    });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="flex items-center gap-3 border-b border-line bg-surface/80 px-4 py-3 backdrop-blur">
        <Link
          href="/app"
          aria-label="Back to conversations"
          className="-ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-paper hover:text-ink md:hidden"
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
        <Avatar name={displayName(partner)} url={partner.avatar_url} />
        <div className="min-w-0">
          <p className="truncate text-[0.95rem] font-semibold text-ink">
            {displayName(partner)}
          </p>
          <p className="truncate text-xs text-muted">@{partner.username}</p>
        </div>
      </header>

      <div ref={scrollRef} className="scroll-slim flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-1">
          <Intro partner={partner} empty={messages.length === 0} />
          {messages.map((m, i) => {
            const mine = m.sender_id === self.id;
            const prev = messages[i - 1];
            const showDay =
              !prev ||
              new Date(prev.created_at).toDateString() !==
                new Date(m.created_at).toDateString();
            const grouped =
              prev &&
              prev.sender_id === m.sender_id &&
              new Date(m.created_at).getTime() -
                new Date(prev.created_at).getTime() <
                4 * 60 * 1000 &&
              !showDay;

            return (
              <div key={m.id}>
                {showDay && (
                  <div className="my-4 flex items-center justify-center">
                    <span className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted ring-1 ring-inset ring-line">
                      {formatDayLabel(m.created_at)}
                    </span>
                  </div>
                )}
                <div
                  className={`flex ${mine ? "justify-end" : "justify-start"} ${
                    grouped ? "mt-0.5" : "mt-2"
                  }`}
                >
                  <div
                    className={`group flex max-w-[78%] items-end gap-2 ${
                      mine ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    {m.kind === "gif" && m.gif_url ? (
                      <span
                        className={`overflow-hidden rounded-2xl bg-paper ring-1 ring-inset transition-opacity ${
                          mine ? "rounded-br-md" : "rounded-bl-md"
                        } ${m.status === "pending" ? "opacity-60" : ""} ${
                          m.status === "failed" ? "ring-danger" : "ring-line"
                        }`}
                      >
                        {/* Plain <img>: next/image re-encodes, which kills animation. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.gif_url}
                          alt={m.content}
                          className="block max-w-[13rem] object-cover"
                          style={
                            m.gif_width && m.gif_height
                              ? { aspectRatio: `${m.gif_width} / ${m.gif_height}` }
                              : undefined
                          }
                        />
                      </span>
                    ) : (
                      <span
                        className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[0.95rem] leading-relaxed transition-opacity ${
                          mine
                            ? "rounded-br-md bg-accent text-accent-fg"
                            : "rounded-bl-md bg-surface text-ink ring-1 ring-inset ring-line"
                        } ${m.status === "pending" ? "opacity-60" : ""} ${
                          m.status === "failed" ? "ring-1 ring-inset ring-danger" : ""
                        }`}
                      >
                        {m.content}
                      </span>
                    )}
                    {m.status === "failed" ? (
                      <button
                        onClick={() => retry(m)}
                        className="mb-0.5 shrink-0 text-[0.68rem] font-medium text-danger underline-offset-2 hover:underline"
                      >
                        Not sent — retry
                      </button>
                    ) : (
                      <span className="mb-0.5 shrink-0 text-[0.68rem] text-muted opacity-0 transition group-hover:opacity-100">
                        {m.status === "pending" ? "Sending…" : formatTime(m.created_at)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-line bg-surface px-4 py-3">
        <div className="relative mx-auto flex max-w-2xl items-end gap-2">
          {giphyEnabled && (
            <>
              {gifOpen && (
                <GifPicker onPick={sendGif} onClose={() => setGifOpen(false)} />
              )}
              <button
                onClick={() => setGifOpen((open) => !open)}
                aria-label="Choose a GIF"
                aria-expanded={gifOpen}
                className={`flex h-11 shrink-0 items-center rounded-xl px-3 text-xs font-bold tracking-wide ring-1 ring-inset transition ${
                  gifOpen
                    ? "bg-accent-soft text-accent ring-accent/30"
                    : "text-muted ring-line hover:bg-paper hover:text-ink"
                }`}
              >
                GIF
              </button>
            </>
          )}
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              autoGrow();
            }}
            onKeyDown={onKeyDown}
            placeholder={`Message ${displayName(partner)}`}
            className="scroll-slim max-h-40 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-line bg-paper px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
          />
          <button
            onClick={send}
            disabled={!draft.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-sm transition hover:bg-accent-hover disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
              <path
                d="M5 12h14M13 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function Intro({ partner, empty }: { partner: Profile; empty: boolean }) {
  return (
    <div className="mb-2 flex flex-col items-center py-6 text-center">
      <Avatar name={displayName(partner)} url={partner.avatar_url} size="xl" />
      <p className="mt-3 font-display text-lg font-semibold text-ink">
        {displayName(partner)}
      </p>
      <p className="text-sm text-muted">@{partner.username}</p>
      <p className="mt-1 text-sm text-muted">
        {empty
          ? "This is the beginning of your conversation. Say hello."
          : "You're all caught up."}
      </p>
    </div>
  );
}
