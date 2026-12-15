'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';

interface ResetLinkModalProps {
  user: { id: string; username: string };
  onClose: () => void;
}

/** Creates a one-time reset link for a player and lets the admin copy it to text them. */
export function ResetLinkModal({ user, onClose }: ResetLinkModalProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/password-reset-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(data.error || 'Could not create a reset link');
        else setUrl(data.url);
      })
      .catch(() => !cancelled && setError('Could not create a reset link'));
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-link-title"
        className="card w-full max-w-lg space-y-4 font-body"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="reset-link-title" className="font-display text-xl font-bold uppercase tracking-wide">
            Password reset link for {user.username}
          </h2>
          <button onClick={onClose} className="text-dim hover:text-foreground" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {error && <p className="text-sm text-loss">{error}</p>}
        {!url && !error && <p className="text-sm text-dim">Creating link...</p>}

        {url && (
          <>
            <p className="text-sm text-dim">
              Text this link to {user.username}. It works once and expires in 1 hour. Creating a new
              link cancels this one.
            </p>
            <div className="flex gap-2">
              <input readOnly value={url} className="input flex-1 text-sm" onFocus={(e) => e.target.select()} />
              <button onClick={copy} className="btn-primary px-4 text-sm">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
