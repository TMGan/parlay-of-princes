'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

interface League {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  isPublic: boolean;
  maxMembers: number;
  createdAt: string;
  creator: {
    username: string;
    email: string;
  };
  _count: {
    members: number;
    messages: number;
  };
}

export function AllLeaguesView() {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetch('/api/admin/leagues')
      .then((r) => r.json())
      .then(setLeagues)
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = leagues.filter(
    (l) =>
      l.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.creator.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.joinCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalMembers = leagues.reduce((s, l) => s + l._count.members, 0);
  const totalMessages = leagues.reduce((s, l) => s + l._count.messages, 0);

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-faint">Loading</p>;
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <dl className="grid grid-cols-3 border-y border-line">
        {[
          { label: 'Leagues', value: leagues.length },
          { label: 'Members', value: totalMembers },
          { label: 'Chat messages', value: totalMessages },
        ].map((f, i) => (
          <div key={f.label} className={`py-4 pr-3 ${i > 0 ? 'border-l border-line pl-4' : ''}`}>
            <dt className="text-xs text-faint">{f.label}</dt>
            <dd className="mt-2 font-display text-[36px] font-bold leading-none tabular-nums">{f.value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      {/* Search */}
      <div>
        <input
          type="text"
          placeholder="Search leagues"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[14px] border border-line bg-muted">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-dim">
            {searchTerm ? `No leagues matching "${searchTerm}"` : 'No leagues created yet'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-background-light">
                <tr className="text-left text-dim text-sm">
                  <th className="px-6 py-4">League</th>
                  <th className="px-6 py-4">Creator</th>
                  <th className="px-6 py-4">Join Code</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4 text-center">Members</th>
                  <th className="px-6 py-4 text-center">Messages</th>
                  <th className="px-6 py-4">Created</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((league) => (
                  <tr key={league.id} className="hover:bg-background-light transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium">{league.name}</p>
                      {league.description && (
                        <p className="text-xs text-dim mt-0.5 line-clamp-1">
                          {league.description}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm">{league.creator.username}</p>
                      <p className="text-xs text-dim">{league.creator.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      <code className="text-sm bg-background px-2 py-1 rounded font-mono">
                        {league.joinCode}
                      </code>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          league.isPublic
                            ? 'bg-win/20 text-win'
                            : 'bg-raised-strong text-soft'
                        }`}
                      >
                        {league.isPublic ? 'Public' : 'Private'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-sm">
                        {league._count.members}/{league.maxMembers}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-sm">{league._count.messages}</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-dim">
                      {formatDistanceToNow(new Date(league.createdAt), { addSuffix: true })}
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        href={`/admin/leagues/${league.id}`}
                        className="text-xs px-3 py-1 bg-raised text-foreground rounded hover:bg-raised transition-colors"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
