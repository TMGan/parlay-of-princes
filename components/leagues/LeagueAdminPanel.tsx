'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { UserCheck, UserX } from 'lucide-react';

interface PendingRequest {
  id: string;
  joinedAt: string;
  user: {
    id: string;
    username: string;
    email: string;
  };
}

interface LeagueAdminPanelProps {
  leagueId: string;
}

export function LeagueAdminPanel({ leagueId }: LeagueAdminPanelProps) {
  const [requests, setRequests] = useState<PendingRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      const response = await fetch(`/api/leagues/${leagueId}/pending-requests`);
      if (!response.ok) throw new Error('Failed to fetch requests');
      const data = await response.json();
      setRequests(data);
      setError('');
    } catch (err) {
      setError('Failed to load pending requests');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleApprove = async (userId: string) => {
    setActionInProgress(userId);
    try {
      const response = await fetch(`/api/leagues/${leagueId}/members/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (!response.ok) throw new Error('Failed to approve');
      await fetchRequests();
    } catch (err) {
      setError('Failed to approve request');
      console.error(err);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDeny = async (userId: string) => {
    setActionInProgress(userId);
    try {
      const response = await fetch(`/api/leagues/${leagueId}/members/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (!response.ok) throw new Error('Failed to deny');
      await fetchRequests();
    } catch (err) {
      setError('Failed to deny request');
      console.error(err);
    } finally {
      setActionInProgress(null);
    }
  };

  // Nothing to do, nothing to show
  if (isLoading || (requests.length === 0 && !error)) return null;

  return (
    <section aria-labelledby="join-requests" className="rounded-[14px] border border-brass/40 px-4 py-3">
      <h2 id="join-requests" className="flex items-center gap-2 text-sm font-medium">
        <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
        {requests.length} {requests.length === 1 ? 'person wants' : 'people want'} to join
      </h2>

      {error && (
        <p className="mt-2 text-sm text-loss" role="alert">
          {error}
        </p>
      )}

      <ul className="mt-2 divide-y divide-line">
        {requests.map((req) => {
          const isActing = actionInProgress === req.user.id;
          return (
            <li key={req.id} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm">{req.user.username}</p>
                <p className="font-mono text-xs text-faint">
                  {formatDistanceToNow(new Date(req.joinedAt), { addSuffix: true })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleDeny(req.user.id)}
                  disabled={isActing}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm text-dim transition-colors hover:text-foreground disabled:opacity-50"
                >
                  <UserX size={14} strokeWidth={1.5} />
                  Deny
                </button>
                <button
                  type="button"
                  onClick={() => handleApprove(req.user.id)}
                  disabled={isActing}
                  className="btn-primary h-8 gap-1.5 px-3 text-sm disabled:opacity-50"
                >
                  <UserCheck size={14} strokeWidth={1.5} />
                  Approve
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
