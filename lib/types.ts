export type Profile = {
  id: string;
  username: string;
  /** Optional free-form name. Falls back to `username` — see `displayName`. */
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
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
