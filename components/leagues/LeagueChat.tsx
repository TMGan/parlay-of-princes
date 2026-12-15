'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Trash2, Smile } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Message } from '@/lib/types/chat';

interface LeagueChatProps {
  leagueId: string;
  currentUserId: string;
  isLeagueAdmin: boolean;
}

const EMOJI_OPTIONS = ['😀', '😂', '🔥', '👍', '👎', '💪', '🎯', '👑', '💰', '🚀'];
const REFRESH_INTERVAL = 30_000;
const MAX_MESSAGE_LENGTH = 500;

export function LeagueChat({ leagueId, currentUserId, isLeagueAdmin }: LeagueChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchMessages = useCallback(async () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(`/api/leagues/${leagueId}/messages`, {
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) throw new Error('Failed to fetch messages');

      const data: Message[] = await response.json();
      setMessages(data);
      setError('');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error('Error fetching messages:', err);
      setError('Unable to load messages');
    } finally {
      setIsLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, REFRESH_INTERVAL);
    return () => {
      clearInterval(interval);
      abortControllerRef.current?.abort();
    };
  }, [fetchMessages]);

  useEffect(() => {
    // Scroll within the chat container only — not the whole page.
    // scrollIntoView() scrolls all ancestors including the page, which would
    // yank the user away from wherever they are on the league page.
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMessage.trim();
    if (!trimmed || isSending) return;

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setError(`Message too long (max ${MAX_MESSAGE_LENGTH} characters)`);
      return;
    }

    setIsSending(true);
    setError('');

    try {
      const response = await fetch(`/api/leagues/${leagueId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send message');
      }

      setNewMessage('');
      await fetchMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!confirm('Delete this message?')) return;

    try {
      const response = await fetch(`/api/leagues/${leagueId}/messages/${messageId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete message');

      await fetchMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-[14px] border border-line bg-muted">
      {/* Header */}
      <div className="flex shrink-0 items-baseline justify-between border-b border-line px-4 py-3">
        <h2 className="font-display text-base font-bold uppercase tracking-wider">Chat</h2>
        <span className="font-mono text-xs text-faint">{messages.length}</span>
      </div>

      {/* Messages */}
      <div ref={messagesContainerRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-faint">Loading</p>
        ) : error && messages.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-loss mb-2">{error}</p>
            <button onClick={fetchMessages} className="text-sm text-foreground hover:underline">
              Retry
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-faint">No messages yet</p>
        ) : (
          messages.map((message) => {
            const isOwnMessage = message.user.id === currentUserId;
            const canDelete = isOwnMessage || isLeagueAdmin;

            return (
              <div
                key={message.id}
                className={`flex items-start gap-3 ${isOwnMessage ? 'flex-row-reverse' : ''}`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-raised-strong text-xs text-soft">
                  {(message.user.username[0] ?? '?').toUpperCase()}
                </div>

                <div className={`flex-1 min-w-0 ${isOwnMessage ? 'text-right' : ''}`}>
                  <div
                    className={`flex items-baseline gap-2 mb-1 ${
                      isOwnMessage ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span className="text-sm font-medium">{message.user.username}</span>
                    <span className="shrink-0 font-mono text-[11px] text-faint">
                      {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                    </span>
                  </div>

                  <div
                    className={`inline-block max-w-[85%] rounded-xl px-3 py-2 text-left ${
                      isOwnMessage ? 'bg-raised-strong' : 'bg-raised'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
                  </div>

                  {canDelete && (
                    <button
                      onClick={() => handleDelete(message.id)}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-ghost transition-colors hover:text-loss"
                      aria-label="Delete message"
                    >
                      <Trash2 size={12} strokeWidth={1.5} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="shrink-0 border-t border-line px-3 py-3">
        <div className="flex items-end gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="p-2 hover:bg-background-light rounded transition-colors"
              aria-label="Insert emoji"
            >
              <Smile size={16} strokeWidth={1.5} className="text-dim" />
            </button>

            {showEmojiPicker && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowEmojiPicker(false)}
                  aria-hidden="true"
                />
                <div className="absolute bottom-full left-0 mb-2 p-3 bg-background-light border border-line rounded-lg z-50 min-w-[240px]">
                  <div className="grid grid-cols-5 gap-2">
                    {EMOJI_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          if (newMessage.length + emoji.length <= MAX_MESSAGE_LENGTH) {
                            setNewMessage((prev) => prev + emoji);
                          }
                          setShowEmojiPicker(false);
                        }}
                        className="text-2xl hover:bg-background p-2 rounded transition-colors w-10 h-10 flex items-center justify-center"
                        aria-label={`Insert ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message"
            maxLength={MAX_MESSAGE_LENGTH}
            rows={1}
            className="input min-h-9 flex-1 resize-none py-2 text-sm"
            aria-label="Message input"
          />

          <button
            type="submit"
            disabled={!newMessage.trim() || isSending}
            className="btn-primary h-9 w-9 shrink-0 p-0 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Send message"
          >
            {isSending ? (
              <span className="block h-4 w-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />
            ) : (
              <Send size={16} strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between mt-1.5">
          <p className="font-mono text-[11px] text-ghost">
            {newMessage.length > MAX_MESSAGE_LENGTH * 0.8 ? `${newMessage.length}/${MAX_MESSAGE_LENGTH}` : ''}
          </p>
          {error && (
            <p className="text-xs text-loss" role="alert">
              {error}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
