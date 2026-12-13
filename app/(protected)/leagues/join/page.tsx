'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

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
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-4xl font-medium">
          Join a League
        </h1>
        <p className="text-dim mt-2">Enter the join code to join an existing league</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-6">
        {error && (
          <div className="bg-loss/10 border border-loss/40 text-loss px-4 py-3 rounded text-sm" role="alert">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="bg-win/10 border border-win/40 text-win px-4 py-3 rounded text-sm" role="status">
            {successMessage}
          </div>
        )}

        <div>
          <label htmlFor="joinCode" className="block text-sm font-medium mb-2">
            Join Code <span className="text-loss">*</span>
          </label>
          <input
            id="joinCode"
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="e.g., ABC123"
            maxLength={10}
            className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none text-center text-2xl font-mono"
            required
            aria-required="true"
          />
          <p className="text-xs text-faint mt-2 text-center">
            Ask the league admin for the join code
          </p>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-line">
          <button
            type="button"
            onClick={() => router.back()}
            className="text-dim hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || joinCode.trim().length < 6}
            className="btn-primary px-8 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="animate-spin" size={16} />
                Joining...
              </span>
            ) : (
              'Join League'
            )}
          </button>
        </div>
      </form>

      <div className="card bg-background-light/50 p-6">
        <h3 className="text-sm font-medium mb-3">How to Join</h3>
        <ol className="text-sm text-dim space-y-1.5 list-decimal list-inside">
          <li>Get the join code from the league admin</li>
          <li>Enter it above and click &quot;Join League&quot;</li>
          <li>If it&apos;s a public league, you&apos;re in immediately</li>
          <li>If it&apos;s a private league, wait for admin approval</li>
        </ol>
      </div>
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
