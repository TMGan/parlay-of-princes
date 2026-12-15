import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAdmin } from '@/lib/auth/session';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { prisma } from '@/lib/db/client';
import { cn } from '@/lib/utils/cn';

export default async function AdminPage() {
  const admin = await requireAdmin();
  const superAdmin = isSuperAdmin(admin.email);

  const [userCount, activeInvites, pendingBets, totalBets, leagueCount] = await Promise.all([
    prisma.user.count(),
    prisma.inviteCode.count({ where: { isActive: true } }),
    prisma.bet.count({ where: { status: 'PENDING' } }),
    prisma.bet.count(),
    superAdmin ? prisma.league.count() : Promise.resolve(null),
  ]);

  // Ordered by how often each is needed; the one with work waiting is marked in brass.
  const rows = [
    { href: '/admin/resolve', title: 'Resolve picks', count: pendingBets, unit: 'open', urgent: pendingBets > 0 },
    { href: '/admin/bonus-bets', title: 'Bonus picks', count: null, unit: '' },
    { href: '/admin/users', title: 'Players', count: userCount, unit: 'accounts' },
    { href: '/admin/invites', title: 'Invite codes', count: activeInvites, unit: 'active' },
    ...(superAdmin ? [{ href: '/admin/leagues', title: 'All leagues', count: leagueCount, unit: 'leagues' }] : []),
    { href: '/admin/settings', title: 'Site stats', count: totalBets, unit: 'picks all time' },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">Admin</p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Run the league</h1>
      </header>

      <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-raised">
              <span className="flex-1 text-[15px] font-semibold">{r.title}</span>
              {r.count !== null && (
                <span className={cn('font-display text-xl font-bold tabular-nums', 'urgent' in r && r.urgent ? 'text-brass' : 'text-foreground')}>
                  {r.count.toLocaleString()} <span className="font-display text-xs font-semibold uppercase tracking-wide text-dim">{r.unit}</span>
                </span>
              )}
              <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
