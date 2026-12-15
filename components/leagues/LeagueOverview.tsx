'use client';

import { useState } from 'react';
import { Copy, Check, Link2 } from 'lucide-react';
import type { getLeagueWithMembers } from '@/lib/db/league-queries';

type League = NonNullable<Awaited<ReturnType<typeof getLeagueWithMembers>>>;

interface LeagueOverviewProps {
  league: League;
  currentUserId: string;
}

/** League page header: name, who runs it, how full it is, and the two ways to invite someone. */
export function LeagueOverview({ league, currentUserId }: LeagueOverviewProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const activeMemberCount = league.members.filter((m) => m.status === 'ACTIVE').length;
  const isAdmin = league.members.some((m) => m.userId === currentUserId && m.status === 'ACTIVE' && m.role === 'ADMIN');

  const copy = (what: 'code' | 'link') => {
    const text = what === 'code' ? league.joinCode : `${window.location.origin}/leagues/join?code=${league.joinCode}`;
    void navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-dim">
          {league.isPublic ? 'Public' : 'Private'} · {activeMemberCount} of {league.maxMembers} seats · run by{' '}
          {league.creator.username}
          {isAdmin && ' · you\u2019re an admin'}
        </p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">{league.name}</h1>
        {league.description && <p className="mt-1.5 max-w-xl text-sm text-dim">{league.description}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => copy('code')}
          aria-label="Copy join code"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 font-mono text-sm tracking-wider transition-colors hover:border-line-hover"
        >
          {league.joinCode}
          {copied === 'code' ? (
            <Check size={14} strokeWidth={1.5} className="text-win" />
          ) : (
            <Copy size={14} strokeWidth={1.5} className="text-faint" />
          )}
        </button>
        <button type="button" onClick={() => copy('link')} className="btn-secondary h-9 gap-2 px-3 text-sm">
          {copied === 'link' ? <Check size={14} strokeWidth={1.5} /> : <Link2 size={14} strokeWidth={1.5} />}
          {copied === 'link' ? 'Copied' : 'Invite link'}
        </button>
      </div>
    </header>
  );
}
