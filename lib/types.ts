export type Profile = {
  id: string;
  username: string;
  /** Optional free-form name. Falls back to `username` — see `displayName`. */
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

/** A message is either typed text or a GIF picked from Giphy. */
export type MessageKind = "text" | "gif";

export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  /** The text sent, or — for a GIF — its title, used as alt text. */
  content: string;
  kind: MessageKind;
  gif_url: string | null;
  gif_width: number | null;
  gif_height: number | null;
  created_at: string;
};

/** One Giphy result, trimmed to what the picker and the bubble need. */
export type GifResult = {
  id: string;
  url: string;
  width: number;
  height: number;
  title: string;
};

export type ConversationSummary = {
  partner: Profile;
  lastMessage: Message;
  unread: boolean;
};

/** How far through a conversation someone has read. */
export type ConversationRead = {
  user_id: string;
  partner_id: string;
  last_read_at: string;
};

/**
 * A message as the thread sees it. Optimistically sent messages appear
 * immediately with a local id and a status, then settle once the insert
 * comes back.
 */
export type MessageStatus = "sent" | "pending" | "failed";

export type ThreadMessage = Message & { status?: MessageStatus };
