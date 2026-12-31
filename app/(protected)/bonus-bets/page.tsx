import { requireAuth } from '@/lib/auth/session';
import { getActiveBonusBet, getAllBonusBets, getUserClaimForBonusBet } from '@/lib/db/bonus-bet-queries';
import { getUserLeagues } from '@/lib/db/league-queries';
import { formatDateET, formatTimeET } from '@/lib/utils/format';
import { BonusBetClaimButton } from '@/components/betting/BonusBetClaimButton';
import { DEFAULT_MAX_ODDS } from '@/lib/utils/odds';
import { Star } from 'lucide-react';

export default async function BonusBetsPage() {
  const user = await requireAuth();

  const [activePick, allPicks, userLeagues] = await Promise.all([
    getActiveBonusBet(),
    getAllBonusBets(),
    getUserLeagues(user.id),
  ]);

  // Scope the claim check to THIS specific bonus pick, not any bonus bet this week.
  // Without this, a prior pick's claim (same week, different bonusBetId) would
  // incorrectly mark the new pick as already claimed.
  const userClaim = activePick ? await getUserClaimForBonusBet(user.id, activePick.id) : null;

  // Use first league as default context for bonus claim
  const defaultLeague = userLeagues[0]?.league;

  const claimed = !!userClaim;
  const now = new Date();
  const pastPicks = allPicks.filter((p) => new Date(p.expiryDate) < now && p.id !== activePick?.id);

  const expiry = activePick ? new Date(activePick.expiryDate) : null;
  const hoursLeft =
    expiry && !claimed ? Math.max(0, Math.round((expiry.getTime() - now.getTime()) / 1000 / 60 / 60)) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header>
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">Separate from your weekly slip</p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Bonus picks</h1>
      </header>

      {activePick ? (
        <section className="card space-y-5" aria-labelledby="active-bonus">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-mono text-xs text-faint">
                <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                {claimed ? 'Submitted' : 'Open now'} · {activePick.sport}
              </p>
              <h2 id="active-bonus" className="mt-2 font-display text-2xl font-bold uppercase tracking-wide">
                {activePick.name}
              </h2>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-sm tabular-nums">
                {hoursLeft === null ? 'In' : hoursLeft <= 0 ? '<1h' : `${hoursLeft}h`}
              </p>
              <p className="mt-0.5 text-xs text-faint">{hoursLeft === null ? 'you\u2019re in' : 'left'}</p>
            </div>
          </div>

          <p className="border-l-2 border-brass/60 pl-3 text-[15px] leading-relaxed text-soft">{activePick.description}</p>

          <p className="font-mono text-xs text-faint">
            Closes {formatDateET(activePick.expiryDate, { weekday: 'short', month: 'short', day: 'numeric' })},{' '}
            {formatTimeET(activePick.expiryDate)}
          </p>

          <div className="border-t border-line pt-5">
            <BonusBetClaimButton
              bonusBetId={activePick.id}
              sport={activePick.sport}
              claimed={claimed}
              claimedBet={
                userClaim
                  ? {
                      status: userClaim.status as 'PENDING' | 'WON' | 'LOST' | 'VOIDED',
                      description: userClaim.description,
                    }
                  : null
              }
              leagueId={defaultLeague?.id}
              maxOdds={defaultLeague ? defaultLeague.maxOdds : DEFAULT_MAX_ODDS}
            />
          </div>
        </section>
      ) : (
        <section className="flex items-center gap-4 rounded-[14px] border border-dashed border-line-strong px-5 py-6">
          <Star size={18} strokeWidth={1.5} className="shrink-0 text-faint" />
          <div>
            <p className="font-medium">No bonus pick open</p>
            <p className="mt-0.5 text-sm text-dim">A brass dot appears on Bonus picks in the menu when one drops</p>
          </div>
        </section>
      )}

      {pastPicks.length > 0 && (
        <section aria-labelledby="past-bonus">
          <h2 id="past-bonus" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
            Past events
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {pastPicks.slice(0, 12).map((pick) => (
              <li key={pick.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 py-3 sm:grid-cols-[4rem_minmax(0,1fr)_auto]">
                <span className="font-mono text-xs leading-5 text-faint tabular-nums">
                  {formatDateET(pick.availableDate, { month: 'short', day: 'numeric' })}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{pick.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-dim">{pick.description}</p>
                </div>
                <span className="col-start-2 mt-1 font-mono text-xs text-faint sm:col-start-auto sm:mt-0 sm:leading-5">
                  {pick.sport}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
