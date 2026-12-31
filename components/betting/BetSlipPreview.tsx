'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageIcon, X } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface BetSlipPreviewProps {
  betId: string;
  /** Whose slip it is. Leave out on the player's own picks. */
  username?: string | undefined;
  /** "paper" when the button sits on the printed bet slip, "icon" where there is no room for the word. */
  tone?: 'dark' | 'paper' | 'icon';
}

/** Button that opens the screenshot saved with a pick. The picture only loads when opened. */
export function BetSlipPreview({ betId, username, tone = 'dark' }: BetSlipPreviewProps) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
        aria-label={username ? `See the screenshot for ${username}'s pick` : 'See your screenshot'}
        title="Screenshot"
        className={cn(
          'inline-flex items-center justify-center rounded-md transition-colors',
          tone === 'paper'
            ? 'h-8 w-8 text-ink-muted hover:bg-paper-line hover:text-ink'
            : tone === 'icon'
              ? 'h-9 w-9 text-soft hover:bg-raised-strong hover:text-brass'
              : 'h-7 gap-1.5 border border-line-strong px-2 text-xs text-soft hover:text-foreground'
        )}
      >
        <ImageIcon size={tone === 'icon' ? 18 : 14} strokeWidth={1.5} />
        {tone === 'dark' && 'Slip'}
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Slip screenshot"
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-background-light"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="font-display text-base font-bold uppercase tracking-wide">
                  {username ? `${username}'s slip` : 'Your slip'}
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center text-dim transition-colors hover:text-foreground"
                >
                  <X size={18} strokeWidth={1.5} />
                </button>
              </div>
              {failed ? (
                <p className="px-4 py-8 text-center text-sm text-dim">Could not load this screenshot</p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/bets/${betId}/slip`}
                  alt="Slip screenshot saved with this pick"
                  onError={() => setFailed(true)}
                  className="max-h-[78vh] w-full bg-black object-contain"
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
