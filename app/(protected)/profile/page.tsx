import { getCurrentUser } from '@/lib/auth/session';
import { getUserById, getAllUserBets, getUserLeagues } from '@/lib/db/queries';
import { formatPoints, formatDateET, formatOdds, seasonAt } from '@/lib/utils/format';
import { getAllTimeRecord, getSeasonRecords } from '@/lib/leagues/season-records';
import { ProfileEditForm } from '@/components/profile/ProfileEditForm';
import { AlertSettings } from '@/components/profile/AlertSettings';
import { PhoneSmsForm } from '@/components/profile/PhoneSmsForm';
import { pushKey } from '@/lib/services/push';
import { BetHistory } from '@/components/profile/BetHistory';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { ResultStrip } from '@/components/players/ResultStrip';

export default async function ProfilePage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) return null;

  const [user, allBets, userLeagues] = await Promise.all([
    getUserById(currentUser.id),
    getAllUserBets(currentUser.id),
    getUserLeagues(currentUser.id),
  ]);

  if (!user) return <div>User not found</div>;

  const season = seasonAt();
  const leagues = await Promise.all(
    userLeagues.map(async ({ league }) => ({
      league,
      record: (await getSeasonRecords(league.id, season))(user.id),
      allTime: await getAllTimeRecord(league.id, user.id),
    }))
  );

  const settled = allBets.filter((b) => b.status === 'WON' || b.status === 'LOST');

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-[32px] font-bold uppercase leading-none tracking-wide">{user.username}</h1>
          <p className="mt-0.5 truncate font-mono text-xs text-faint">
            {user.email} · since {formatDateET(user.createdAt, { month: 'short', year: 'numeric' })}
            {user.role === 'ADMIN' && ' · admin'}
          </p>
        </div>
        <AvatarUpload username={user.username} currentAvatarUrl={user.avatarUrl ?? null} />
      </header>

      <section aria-labelledby="my-leagues">
        <h2 id="my-leagues" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          {season} season
        </h2>
        {userLeagues.length === 0 ? (
          <p className="text-sm text-faint">Join a league to see your numbers here</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {leagues.map(({ league, record, allTime }) => {
              const n = record.won + record.lost;
              const figures = [
                { label: 'Points', value: formatPoints(record.points), strong: true },
                { label: 'Record', value: `${record.won}-${record.lost}` },
                { label: 'Hit rate', value: n > 0 ? `${Math.round((record.won / n) * 100)}%` : '-' },
                { label: 'Best hit', value: record.bestHit > 0 ? formatOdds(record.bestHit) : '-', brass: record.bestHit > 0 },
              ];
              return (
                <li key={league.id} className="py-4 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold uppercase tracking-wide">{league.name}</p>
                    {allTime && (
                      <p className="mt-0.5 text-sm text-soft">
                        All time: {formatPoints(allTime.points)} points, {allTime.won}-{allTime.lost}
                      </p>
                    )}
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-3 md:mt-0 md:gap-8">
                    {figures.map((f) => (
                      <div key={f.label} className="md:text-right">
                        <dt className="font-display text-xs font-semibold uppercase tracking-wider text-dim">{f.label}</dt>
                        <dd
                          className={`mt-1 font-display font-bold leading-none tabular-nums ${f.strong ? 'text-[28px]' : 'text-[22px]'} ${f.brass ? 'text-brass' : 'text-foreground'}`}
                        >
                          {f.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="my-form">
        <h2 id="my-form" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          Last {Math.min(settled.length, 30)} picks
        </h2>
        <ResultStrip bets={settled.slice(0, 30)} />
      </section>

      <section aria-labelledby="settings">
        <h2 id="settings" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
          Settings
        </h2>
        <div className="max-w-xl divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
          <ProfileEditForm currentUsername={user.username} />
          <AlertSettings publicKey={pushKey()} lastDay={user.alertLastDay} bonus={user.alertBonus} hit={user.alertHit} />
          <PhoneSmsForm currentPhone={user.phoneNumber ?? null} currentOptIn={user.smsOptIn} />
        </div>
      </section>

      <BetHistory bets={allBets} />
    </div>
  );
}
