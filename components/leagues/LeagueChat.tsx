'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crown, Reply, Send, SmilePlus, Trash2, X } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { openMention, splitMentions } from '@/lib/leagues/mentions';
import { REACTIONS, type Message, type MessageAuthor } from '@/lib/types/chat';
import { cn } from '@/lib/utils/cn';
import { dateET, formatDateET, formatTimeET } from '@/lib/utils/format';

const REFRESH_INTERVAL = 10_000;
const MAX_LENGTH = 500;
const PAGE = 50;

interface LeagueChatProps {
  leagueId: string;
  me: MessageAuthor;
  isLeagueAdmin: boolean;
  /** Usernames in the league, for @mentions. */
  players: string[];
}

/** Message text with @tags picked out. */
function Text({ text, players, me }: { text: string; players: string[]; me: string }) {
  return splitMentions(text, players).map((part, i) =>
    part.player ? (
      <span key={i} className={cn('font-semibold text-brass', part.player === me && 'rounded bg-brass/20 px-1')}>
        {part.text}
      </span>
    ) : (
      <Fragment key={i}>{part.text}</Fragment>
    )
  );
}

export function LeagueChat({ leagueId, me, isLeagueAdmin, players }: LeagueChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasOlder, setHasOlder] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [cursor, setCursor] = useState(0);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reactingTo, setReactingTo] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  /** Stay at the newest message, unless the player has scrolled up to read. */
  const atBottom = useRef(true);
  /** Height before older messages went in above, to keep the view still. */
  const heightBefore = useRef<number | null>(null);
  const lastRead = useRef<string | null>(null);
  const loadedOnce = useRef(false);
  const url = `/api/leagues/${leagueId}/messages`;

  const call = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(path, init);
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || 'Something went wrong. Try again.');
    return data;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const latest: Message[] = await call(url);
      setMessages((prev) => {
        // Keep older pages already loaded; the latest page replaces the rest, deletions included
        const start = latest[0];
        const at = start ? prev.findIndex((m) => m.id === start.id) : -1;
        return at > 0 ? [...prev.slice(0, at), ...latest] : latest;
      });
      if (!loadedOnce.current) setHasOlder(latest.length === PAGE);
      loadedOnce.current = true;
      setLoading(false); // with the messages, so the scroll to the newest one happens once they show
      setError('');
      const newest = latest.at(-1)?.id ?? null;
      if (newest !== lastRead.current) {
        await call(url, { method: 'PATCH' });
        lastRead.current = newest;
        window.dispatchEvent(new Event('chat-read'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Messages could not be loaded');
    } finally {
      setLoading(false);
    }
  }, [call, url]);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const first = setTimeout(whenVisible, 0);
    const timer = setInterval(whenVisible, REFRESH_INTERVAL);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [refresh]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (heightBefore.current !== null) {
      list.scrollTop += list.scrollHeight - heightBefore.current;
      heightBefore.current = null;
    } else if (atBottom.current) {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages, loading, replyTo, reactingTo]);

  /** Run something, then show the result or say what went wrong. */
  const act = async (job: () => Promise<unknown>) => {
    try {
      await job();
      await refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      return false;
    }
  };

  const loadOlder = async () => {
    const first = messages[0];
    if (!first) return;
    try {
      const older: Message[] = await call(`${url}?before=${first.id}`);
      heightBefore.current = listRef.current?.scrollHeight ?? null;
      setMessages((prev) => [...older, ...prev]);
      setHasOlder(older.length === PAGE);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Older messages could not be loaded');
    }
  };

  const send = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    atBottom.current = true;
    const sent = await act(() =>
      call(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, replyToId: replyTo?.id ?? null }),
      })
    );
    if (sent) {
      setDraft('');
      setReplyTo(null);
    }
    setSending(false);
  };

  const react = (id: string, emoji: string) => {
    setReactingTo(null);
    void act(() =>
      call(`${url}/${id}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      })
    );
  };

  const remove = (id: string) => {
    if (confirm('Delete this message?')) void act(() => call(`${url}/${id}`, { method: 'DELETE' }));
  };

  const tag = openMention(draft, cursor);
  const suggestions = tag ? players.filter((p) => p !== me.username && p.toLowerCase().startsWith(tag.query)).slice(0, 5) : [];

  const complete = (player: string) => {
    if (!tag) return;
    const start = `${draft.slice(0, tag.from)}@${player} `;
    setDraft((start + draft.slice(cursor)).slice(0, MAX_LENGTH));
    setCursor(start.length);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(start.length, start.length);
    });
  };

  const iconButton = 'flex h-9 w-9 items-center justify-center rounded-lg text-dim transition-colors hover:bg-raised hover:text-foreground';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-0 md:pr-3"
        aria-live="polite"
      >
        {hasOlder && (
          <button type="button" onClick={loadOlder} className="btn-secondary mx-auto mb-4 flex">
            Older messages
          </button>
        )}
        {loading ? (
          <p className="py-8 text-center text-sm text-dim">Loading</p>
        ) : messages.length === 0 && !error ? (
          <p className="py-8 text-center text-sm text-dim">No messages yet. Wins and weekly awards will show up here too.</p>
        ) : (
          <ol>
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const newDay = !prev || dateET(prev.createdAt) !== dateET(m.createdAt);
              const isPost = m.kind !== 'CHAT';
              const counts = REACTIONS.map((emoji) => ({ emoji, who: m.reactions.filter((r) => r.emoji === emoji).map((r) => r.user) })).filter((r) => r.who.length > 0);

              return (
                <li key={m.id}>
                  {newDay && (
                    <p className="my-4 text-center font-display text-sm font-semibold uppercase tracking-wide text-dim">
                      {formatDateET(m.createdAt, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                  )}
                  <div
                    className={cn(
                      'mb-2.5 rounded-xl border px-3.5 pb-3 pt-1.5',
                      m.kind === 'WIN' && 'border-win/40 bg-win/10',
                      m.kind === 'AWARDS' && 'border-brass/50 bg-brass/10',
                      !isPost && (m.user.id === me.id ? 'ml-8 border-line-strong bg-raised-strong' : 'mr-8 border-line bg-raised')
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 font-display text-base font-bold uppercase leading-tight tracking-wide [overflow-wrap:anywhere]">
                        {m.kind === 'AWARDS' && <Crown size={16} strokeWidth={2.25} className="shrink-0 text-brass" aria-hidden="true" />}
                        {m.kind === 'WIN' && m.content.startsWith('King Lock') && <PadlockMark size={14} className="shrink-0 text-brass" />}
                        {m.user.username}
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-dim">{formatTimeET(m.createdAt)}</span>
                      <span className="-mr-2 ml-auto flex shrink-0">
                        <button
                          type="button"
                          onClick={() => setReactingTo(reactingTo === m.id ? null : m.id)}
                          aria-label="React"
                          aria-expanded={reactingTo === m.id}
                          className={iconButton}
                        >
                          <SmilePlus size={17} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(m);
                            inputRef.current?.focus();
                          }}
                          aria-label={`Reply to ${m.user.username}`}
                          className={iconButton}
                        >
                          <Reply size={17} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </span>
                    </div>

                    {m.replyTo && (
                      <p className="mb-1.5 mt-0.5 line-clamp-2 border-l-2 border-line-hover pl-2.5 text-sm text-dim">
                        <span className="font-semibold">{m.replyTo.user.username}</span> {m.replyTo.content}
                      </p>
                    )}

                    <p className="whitespace-pre-wrap break-words text-[15px] leading-snug text-foreground">
                      <Text text={m.content} players={isPost ? [] : players} me={me.username} />
                    </p>

                    {counts.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {counts.map(({ emoji, who }) => {
                        const mine = who.some((u) => u.id === me.id);
                        const names = who.map((u) => u.username).join(', ');
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => react(m.id, emoji)}
                            aria-pressed={mine}
                            aria-label={`${emoji} from ${names}`}
                            title={names}
                            className={cn('flex h-8 items-center gap-1.5 rounded-lg border px-2 text-sm tabular-nums', mine ? 'border-brass bg-brass/15' : 'border-line-strong bg-background/40')}
                          >
                            <span aria-hidden="true">{emoji}</span>
                            {who.length}
                          </button>
                        );
                      })}
                      </div>
                    )}

                    {reactingTo === m.id && (
                      <div className="-mb-1.5 mt-2.5 flex justify-between border-t border-line-strong pt-1.5 sm:justify-start sm:gap-1">
                        {REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => react(m.id, emoji)}
                            aria-label={`React with ${emoji}`}
                            className="flex h-11 w-9 items-center justify-center rounded-lg text-2xl hover:bg-raised-strong"
                          >
                            {emoji}
                          </button>
                        ))}
                        {!isPost && (m.user.id === me.id || isLeagueAdmin) && (
                          <button type="button" onClick={() => remove(m.id)} aria-label="Delete message" className={cn(iconButton, 'h-11 hover:text-loss sm:ml-auto')}>
                            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="shrink-0 border-t border-line bg-background px-4 py-3 md:px-0"
      >
        {error && (
          <p className="mb-2 text-sm text-loss" role="alert">
            {error}
          </p>
        )}
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 border-l-2 border-brass pl-2.5">
            <p className="line-clamp-2 min-w-0 flex-1 text-sm text-dim">
              Replying to <span className="font-semibold text-foreground">{replyTo.user.username}</span>: {replyTo.content}
            </p>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className={iconButton}>
              <X size={17} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        {suggestions.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Tag a player">
            {suggestions.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => complete(p)}
                className="h-10 rounded-lg border border-line-strong bg-raised px-3 text-sm font-medium hover:border-brass"
              >
                @{p}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setCursor(e.target.selectionStart);
            }}
            onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && suggestions[0]) {
                e.preventDefault();
                complete(suggestions[0]);
              } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Message, @ to tag"
            maxLength={MAX_LENGTH}
            rows={draft.length > 60 || draft.includes('\n') ? 3 : 1}
            className="input min-w-0 flex-1 resize-none"
            aria-label="Message"
          />
          <button type="submit" disabled={!draft.trim() || sending} className="btn-primary h-10 w-11 shrink-0 p-0 disabled:opacity-50" aria-label="Send">
            <Send size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {draft.length > MAX_LENGTH * 0.8 && (
          <p className="mt-1 text-right text-sm tabular-nums text-dim">
            {draft.length} of {MAX_LENGTH}
          </p>
        )}
      </form>
    </div>
  );
}
