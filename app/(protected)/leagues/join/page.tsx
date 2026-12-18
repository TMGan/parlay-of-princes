'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, Loader2 } from 'lucide-react';

function JoinLeagueForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [joinCode, setJoinCode] = useState(params.get('code')?.toUpperCase() ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    setSuccessMessage('');

    const trimmedCode = joinCode.trim().toUpperCase();

    if (trimmedCode.length < 6) {
      setError('Join code must be at least 6 characters');
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/leagues/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ joinCode: trimmedCode }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to join league');
      }

      if (data.needsApproval) {
        setSuccessMessage(data.message);
        setJoinCode('');
      } else {
        router.push(`/leagues/${data.leagueId}`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-8">
      <header>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">Join a league</h1>
        <p className="mt-1.5 text-sm text-dim">Ask the league admin for its six-letter code</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-loss/40 px-4 py-3 text-sm text-loss" role="alert">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="rounded-lg border border-win/40 px-4 py-3 text-sm text-win" role="status">
            {successMessage}
          </div>
        )}

        <div>
          <label htmlFor="joinCode" className="mb-1.5 block text-sm text-dim">
            Join code
          </label>
          <input
            id="joinCode"
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={10}
            className="input h-14 w-full text-center font-mono text-2xl tracking-[0.3em]"
            required
            aria-required="true"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="h-10 rounded-lg px-4 text-sm text-dim transition-colors hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || joinCode.trim().length < 6}
            className="btn-primary h-10 px-5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="animate-spin" size={16} />
                Joining
              </span>
            ) : (
              'Join'
            )}
          </button>
        </div>
      </form>

      <p className="text-xs leading-relaxed text-faint">
        Public leagues let you straight in. Private ones send the admin a request first.
      </p>

      <Link
        href="/leagues/create"
        className="flex items-center justify-between rounded-lg border border-line px-4 py-3 transition-colors hover:border-line-strong"
      >
        <span className="font-display text-base font-bold uppercase tracking-wide">Start your own league</span>
        <ChevronRight size={16} strokeWidth={1.5} className="text-dim" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default function JoinLeaguePage() {
  return (
    <Suspense>
      <JoinLeagueForm />
    </Suspense>
  );
}
