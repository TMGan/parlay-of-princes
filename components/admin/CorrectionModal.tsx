'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, X } from 'lucide-react';
import { formatDateET, formatOdds, formatPoints, weekName } from '@/lib/utils/format';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';
import { cn } from '@/lib/utils/cn';

type Result = 'WON' | 'LOST' | 'VOIDED';

interface League {
  id: string;
  name: string;
  season: number;
  points: number;
  wins: number;
  bestHit: number;
  winsByHand: number;
  bestHitByHand: boolean;
}
interface Pick {
  id: string;
  leagueId: string | null;
  weekNumber: number;
  season: number;
  description: string;
  oddsLocked: number;
  isKingLock: boolean;
  isBonusBet: boolean;
  status: Result | 'PENDING';
  pointsAwarded: number | null;
  hasSlip: boolean;
}
interface PointChange {
  id: string;
  leagueId: string | null;
  season: number;
  amount: number;
  reason: string;
  createdAt: string;
}
interface Data {
  leagues: League[];
  bets: Pick[];
  adjustments: PointChange[];
}

const RESULTS: { value: Result; label: string }[] = [
  { value: 'WON', label: 'Won' },
  { value: 'LOST', label: 'Lost' },
  { value: 'VOIDED', label: 'Void' },
];
const TABS = [
  { id: 'result', label: 'Pick result' },
  { id: 'points', label: 'Points' },
  { id: 'totals', label: 'Totals' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const PAGE = 10;
const entryKey = (l: League) => `${l.id}:${l.season}`;
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${formatPoints(Math.abs(n))}`;
/** What a pick is worth with a given result: its odds, doubled for a King Lock. */
const worth = (pick: Pick, result: Result) =>
  result === 'WON' ? pick.oddsLocked * (pick.isKingLock ? 2 : 1) : 0;

async function send(url: string, body: object): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not save. Try again');
}

/** Fix one player's record: a wrong result, a points change, or a total that is off. */
export function CorrectionModal({ user, onClose }: { user: { id: string; username: string }; onClose: () => void }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [entry, setEntry] = useState('');
  const [tab, setTab] = useState<Tab>('result');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/corrections?userId=${user.id}`);
    if (!res.ok) throw new Error("Could not load this player's record");
    const next = (await res.json()) as Data;
    setData(next);
    setEntry((current) => current || (next.leagues[0] ? entryKey(next.leagues[0]) : ''));
  }, [user.id]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  /** Save, then reload so every number on screen is the saved one. */
  const save = async (action: () => Promise<void>, message: string): Promise<boolean> => {
    setSaving(true);
    setError('');
    setDone('');
    try {
      await action();
      await load();
      setDone(message);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not save. Try again');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const league = data?.leagues.find((l) => entryKey(l) === entry);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fix-title"
        className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-2xl border border-line bg-background-light sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="fix-title" className="font-display text-xl font-bold uppercase tracking-wide">
            Fix {user.username}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center text-dim transition-colors hover:text-foreground"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-5">
          {!data && !error && (
            <p className="flex items-center gap-2 text-sm text-dim">
              <Loader2 size={14} className="animate-spin" /> Loading
            </p>
          )}
          {data && !league && <p className="text-sm text-dim">This player isn&apos;t in a league yet</p>}

          {data && league && (
            <>
              {data.leagues.length > 1 && (
                <select
                  aria-label="League and season"
                  value={entry}
                  onChange={(e) => {
                    setEntry(e.target.value);
                    setDone('');
                    setError('');
                  }}
                  className="input w-full"
                >
                  {data.leagues.map((l) => (
                    <option key={entryKey(l)} value={entryKey(l)}>
                      {l.name}, {l.season}
                    </option>
                  ))}
                </select>
              )}

              <dl className="grid grid-cols-3 gap-4">
                {[
                  ['Points', formatPoints(league.points)],
                  ['Wins', String(league.wins)],
                  ['Best hit', formatPoints(league.bestHit)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-soft">{label}</dt>
                    <dd className="font-display text-2xl font-bold tabular-nums sm:text-3xl">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="grid grid-cols-3 gap-1 rounded-lg bg-background p-1" role="tablist" aria-label="What to fix">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => {
                      setTab(t.id);
                      setDone('');
                      setError('');
                    }}
                    className={cn(
                      'h-10 rounded-md font-display text-sm font-bold uppercase tracking-wide transition-colors',
                      tab === t.id ? 'bg-raised text-foreground' : 'text-dim hover:text-foreground'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div aria-live="polite">
            {error && <p className="text-sm text-loss">{error}</p>}
            {done && <p className="text-sm text-win">{done}</p>}
          </div>

          {data && league && tab === 'result' && (
            <ResultTab
              key={entry}
              picks={data.bets.filter((b) => b.leagueId === league.id && b.season === league.season)}
              username={user.username}
              saving={saving}
              onChange={(pick, result, label) =>
                save(() => send('/api/admin/override-bet', { betId: pick.id, status: result }), `Changed to ${label}`)
              }
            />
          )}
          {data && league && tab === 'points' && (
            <PointsTab
              key={entry}
              points={league.points}
              changes={data.adjustments.filter(
                (a) => a.season === league.season && (a.leagueId === league.id || a.leagueId === null)
              )}
              saving={saving}
              onSave={(amount, reason) =>
                save(
                  () => send('/api/admin/adjust-points', { userId: user.id, leagueId: league.id, season: league.season, amount, reason }),
                  `${signed(amount)} points saved`
                )
              }
            />
          )}
          {data && league && tab === 'totals' && (
            <TotalsTab
              key={`${entry}-${league.wins}-${league.bestHit}`}
              league={league}
              saving={saving}
              onSave={(change) =>
                save(
                  () => send('/api/admin/adjust-stats', { userId: user.id, leagueId: league.id, season: league.season, ...change }),
                  'Totals saved'
                )
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ResultTab({
  picks,
  username,
  saving,
  onChange,
}: {
  picks: Pick[];
  username: string;
  saving: boolean;
  onChange: (pick: Pick, result: Result, label: string) => Promise<boolean>;
}) {
  const [shown, setShown] = useState(PAGE);
  const [draft, setDraft] = useState<{ pickId: string; result: Result } | null>(null);

  if (picks.length === 0) return <p className="text-sm text-dim">No picks here yet</p>;

  return (
    <div>
      <p className="text-sm text-soft">Choose the right result and the points follow</p>
      <ul className="mt-2 divide-y divide-line">
        {picks.slice(0, shown).map((pick) => {
          const next = draft?.pickId === pick.id ? draft.result : null;
          const change = next ? worth(pick, next) - (pick.pointsAwarded ?? 0) : 0;
          const label = RESULTS.find((r) => r.value === next)?.label ?? '';
          return (
            <li key={pick.id} className="py-3.5">
              <p className="text-[15px] font-medium leading-snug">{pick.description}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-soft">
                <span>{weekName(pick.weekNumber)}</span>
                <span className="font-display text-base font-bold tabular-nums text-foreground">
                  {formatOdds(pick.oddsLocked)}
                </span>
                {pick.isKingLock && (
                  <span className="inline-flex items-center gap-1 text-brass">
                    <PadlockMark size={12} /> King Lock
                  </span>
                )}
                {pick.isBonusBet && <span>Bonus</span>}
                {pick.hasSlip && <BetSlipPreview betId={pick.id} username={username} />}
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="group" aria-label={`Result for ${pick.description}`}>
                {RESULTS.map((r) => {
                  const current = pick.status === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      aria-pressed={current}
                      disabled={saving}
                      onClick={() => setDraft(current ? null : { pickId: pick.id, result: r.value })}
                      className={cn(
                        'h-10 rounded-lg border font-display text-sm font-bold uppercase tracking-wide transition-colors disabled:opacity-50',
                        current && r.value === 'WON' && 'border-win/50 bg-win/15 text-win',
                        current && r.value === 'LOST' && 'border-loss/50 bg-loss/15 text-loss',
                        current && r.value === 'VOIDED' && 'border-line-strong bg-raised text-foreground',
                        !current && next === r.value && 'border-brass text-brass',
                        !current && next !== r.value && 'border-line text-dim hover:border-line-strong hover:text-foreground'
                      )}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              {next && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm">
                    {change === 0 ? 'Points stay the same' : `${signed(change)} points`}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setDraft(null)} className="btn-secondary h-10 px-3 text-sm">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        if (await onChange(pick, next, label)) setDraft(null);
                      }}
                      className="btn-primary h-10 px-4 text-sm disabled:opacity-50"
                    >
                      {saving ? 'Saving' : `Change to ${label}`}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {picks.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-secondary mt-2 w-full text-sm">
          Show older picks
        </button>
      )}
    </div>
  );
}

function PointsTab({
  points,
  changes,
  saving,
  onSave,
}: {
  points: number;
  changes: PointChange[];
  saving: boolean;
  onSave: (amount: number, reason: string) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(true);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');

  const count = Math.abs(Math.trunc(Number(value))) || 0;
  const amount = adding ? count : -count;

  return (
    <div className="space-y-5">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await onSave(amount, reason.trim())) {
            setValue('');
            setReason('');
          }
        }}
      >
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Add or take away">
          {[true, false].map((option) => (
            <button
              key={String(option)}
              type="button"
              aria-pressed={adding === option}
              onClick={() => setAdding(option)}
              className={cn(
                'h-10 rounded-lg border font-display text-sm font-bold uppercase tracking-wide transition-colors',
                adding === option
                  ? option
                    ? 'border-win/50 bg-win/15 text-win'
                    : 'border-loss/50 bg-loss/15 text-loss'
                  : 'border-line text-dim hover:border-line-strong hover:text-foreground'
              )}
            >
              {option ? 'Add' : 'Take away'}
            </button>
          ))}
        </div>
        <label className="block text-sm">
          Points
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={10000000}
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="250"
            className="input mt-1.5 w-full"
          />
        </label>
        <label className="block text-sm">
          Reason
          <input
            type="text"
            required
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Missed pick from week 50"
            className="input mt-1.5 w-full"
          />
        </label>
        {count > 0 && (
          <p className="text-sm text-soft">
            {formatPoints(points)} becomes{' '}
            <span className="font-display text-lg font-bold tabular-nums text-foreground">{formatPoints(points + amount)}</span>
          </p>
        )}
        <button type="submit" disabled={saving || count === 0} className="btn-primary w-full disabled:opacity-50">
          {saving ? 'Saving' : count === 0 ? 'Save points' : `${adding ? 'Add' : 'Take away'} ${formatPoints(count)} points`}
        </button>
      </form>

      {changes.length > 0 && (
        <section aria-labelledby="past-changes">
          <h3 id="past-changes" className="font-display text-base font-bold uppercase tracking-wide">
            Past changes
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {changes.slice(0, 5).map((c) => (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-2.5 text-sm">
                <span className="break-words">{c.reason}</span>
                <span
                  className={cn(
                    'row-span-2 font-display text-lg font-bold tabular-nums',
                    c.amount >= 0 ? 'text-win' : 'text-loss'
                  )}
                >
                  {signed(c.amount)}
                </span>
                <span className="text-dim">{formatDateET(c.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function TotalsTab({
  league,
  saving,
  onSave,
}: {
  league: League;
  saving: boolean;
  onSave: (change: { betsWon?: number; biggestHit?: number | null }) => Promise<boolean>;
}) {
  const [wins, setWins] = useState(String(league.wins));
  const [best, setBest] = useState(String(league.bestHit));

  const winsChanged = wins !== '' && Number(wins) !== league.wins;
  const bestChanged = best !== '' && Number(best) !== league.bestHit;
  const fromPicks = league.wins - league.winsByHand;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          ...(winsChanged ? { betsWon: Number(wins) } : {}),
          ...(bestChanged ? { biggestHit: Number(best) } : {}),
        });
      }}
    >
      <p className="text-sm text-soft">Type what the number should be. New results still count on top</p>
      <label className="block text-sm">
        Wins
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={wins}
          onChange={(e) => setWins(e.target.value)}
          className="input mt-1.5 w-full"
        />
        {league.winsByHand !== 0 && (
          <span className="mt-1.5 block text-dim">
            {fromPicks} from picks, {signed(league.winsByHand)} set by an admin
          </span>
        )}
      </label>
      <label className="block text-sm">
        Best hit
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={best}
          onChange={(e) => setBest(e.target.value)}
          className="input mt-1.5 w-full"
        />
      </label>
      {league.bestHitByHand && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave({ biggestHit: null })}
          className="btn-secondary w-full text-sm disabled:opacity-50"
        >
          Use the best hit from their picks
        </button>
      )}
      <button
        type="submit"
        disabled={saving || (!winsChanged && !bestChanged)}
        className="btn-primary w-full disabled:opacity-50"
      >
        {saving ? 'Saving' : 'Save totals'}
      </button>
    </form>
  );
}
