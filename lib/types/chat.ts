export interface MessageAuthor {
  id: string;
  username: string;
}

/** CHAT is typed by a player. WIN and AWARDS are posted by the app about that player. */
export type MessageKind = 'CHAT' | 'WIN' | 'AWARDS';

export interface Message {
  id: string;
  kind: string;
  content: string;
  createdAt: string | Date;
  user: MessageAuthor;
  replyTo: { id: string; kind: string; content: string; user: MessageAuthor } | null;
  reactions: { emoji: string; user: MessageAuthor }[];
}

export const REACTIONS = ['👍', '😂', '🔥', '👑', '💀', '🤡'] as const;
