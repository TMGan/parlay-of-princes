'use client';

import { useState } from 'react';
import { formatOdds, formatDateTimeET } from '@/lib/utils/format';
import { ChevronDown, Loader2 } from 'lucide-react';
import { PlaceBetFromOdds } from './PlaceBetFromOdds';
import { API_SPORTS } from '@/lib/constants/sports';

/**
 * Sports where we show the collapsed spread/totals quick-preview.
 * All other sports (MLB, MLS, Golf, UFC, Boxing, NASCAR) go straight to
 * "expand to view" — either player props or h2h are the focus there.
 */
const SPORTS_WITH_SPREAD_PREVIEW = new Set([
  'americanfootball_nfl',
  'americanfootball_ncaaf',
  'basketball_nba',
  'basketball_ncaab',
  'icehockey_nhl',
]);

interface Outcome {
  name: string;
  price: number;
  point?: number;
  description?: string;
}

interface Market {
  key: string;
  outcomes?: Outcome[];
}

interface Bookmaker {
  title: string;
  markets?: Market[];
}

export interface SportsEvent {
  id: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers?: Bookmaker[];
}

interface EventCardProps {
  event: SportsEvent;
  sport: string;
  userId: string;
}

interface PlayerProp {
  id: string;
  description: string;
  odds: number;
  marketKey: string;
  marketName: string;
  playerName: string;
  propType: string;
  line: number | null;
}

// Human-readable market category names
const MARKET_LABELS: Record<string, string> = {
  // NFL / NCAAF
  player_pass_tds:           'Pass TDs',
  player_pass_yds:           'Pass Yards',
  player_pass_attempts:      'Pass Attempts',
  player_pass_interceptions: 'Interceptions',
  player_rush_yds:           'Rush Yards',
  player_receptions:         'Receptions',
  player_reception_yds:      'Rec Yards',
  player_anytime_td:         'Anytime TD',
  player_kicking_points:     'Kicking Points',
  player_sacks:              'Sacks',
  // NBA / NCAAB
  player_points:                  'Points',
  player_rebounds:                'Rebounds',
  player_assists:                 'Assists',
  player_threes:                  '3-Pointers',
  player_blocks:                  'Blocks',
  player_steals:                  'Steals',
  player_points_rebounds_assists: 'Pts+Reb+Ast',
  player_double_double:           'Double-Double',
  player_first_basket:            'First Basket',
  // NHL
  player_goals:               'Goals',
  player_shots_on_goal:       'Shots on Goal',
  player_blocked_shots:       'Blocked Shots',
  player_total_saves:         'Total Saves',
  player_power_play_points:   'Power Play Pts',
  player_goal_scorer_anytime: 'Anytime Goal Scorer',
  player_goal_scorer_first:   'First Goal Scorer',
  player_goal_scorer_last:    'Last Goal Scorer',
  // MLB — batters
  batter_home_runs:    'Home Runs',
  batter_hits:         'Hits',
  batter_total_bases:  'Total Bases',
  batter_rbis:         'RBIs',
  batter_runs_scored:  'Runs Scored',
  batter_walks:        'Walks (Batter)',
  batter_strikeouts:   'K (Batter)',
  batter_stolen_bases: 'Stolen Bases',
  // MLB — pitchers
  pitcher_strikeouts:   'K (Pitcher)',
  pitcher_hits_allowed: 'Hits Allowed',
  pitcher_earned_runs:  'Earned Runs',
  pitcher_walks:        'Walks (Pitcher)',
  pitcher_outs:         'Outs Recorded',
  // Soccer (player_goal_scorer_* keys shared with NHL above)
  player_shots_on_target: 'Shots on Target',
  // Golf
  golfer_win_tournament: 'Win Tournament',
  golfer_top_5_finish:   'Top 5 Finish',
  golfer_top_10_finish:  'Top 10 Finish',
  golfer_top_20_finish:  'Top 20 Finish',
  golfer_make_cut:       'Make the Cut',
};

function marketLabel(key: string) {
  return (
    MARKET_LABELS[key] ??
    key
      .replace(/^(player_|batter_|pitcher_|golfer_)/i, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

/** Column label for a propType + line combo, e.g. "Over 0.5" → "Anytime", "Over 1.5" → "1.5+" */
function colLabel(propType: string, line: number | null): string {
  if (line === null) return propType;
  if (propType === 'Over') {
    if (line === 0.5) return 'Anytime';
    return `${line}+`;
  }
  if (propType === 'Under') return `U${line}`;
  return `${propType} ${line}`;
}

type ColKey = string; // e.g. "Over_0.5"

interface PropGroup {
  marketKey: string;
  cols: ColKey[];
  colLabels: Record<ColKey, string>;
  // playerName → colKey → { odds, prop }
  rows: Record<string, Record<ColKey, PlayerProp>>;
  playerOrder: string[];
}

function groupProps(props: PlayerProp[]): PropGroup[] {
  const byMarket: Record<string, PlayerProp[]> = {};
  for (const p of props) {
    if (!byMarket[p.marketKey]) byMarket[p.marketKey] = [];
    byMarket[p.marketKey]!.push(p);
  }

  return Object.entries(byMarket).map(([marketKey, marketProps]) => {
    const colSet = new Set<ColKey>();
    const rows: Record<string, Record<ColKey, PlayerProp>> = {};

    for (const p of marketProps) {
      const colKey = `${p.propType}_${p.line ?? 'x'}`;
      colSet.add(colKey);
      if (!rows[p.playerName]) rows[p.playerName] = {};
      rows[p.playerName]![colKey] = p;
    }

    // Sort columns: Over lines first (ascending), then Under
    const cols = Array.from(colSet).sort((a, b) => {
      const [atA, lineA] = a.split('_');
      const [atB, lineB] = b.split('_');
      if (atA === 'Over' && atB !== 'Over') return -1;
      if (atA !== 'Over' && atB === 'Over') return 1;
      return Number(lineA ?? 0) - Number(lineB ?? 0);
    });

    const colLabels: Record<ColKey, string> = {};
    for (const c of cols) {
      const [pt, lineStr] = c.split('_');
      const line = lineStr === 'x' || lineStr === undefined ? null : Number(lineStr);
      colLabels[c] = colLabel(pt ?? '', line);
    }

    // Sort players: by best Anytime/first-col odds desc, then alphabetically
    const firstCol = cols[0];
    const playerOrder = Object.keys(rows).sort((a, b) => {
      if (firstCol) {
        const oddsA = rows[a]?.[firstCol]?.odds ?? 0;
        const oddsB = rows[b]?.[firstCol]?.odds ?? 0;
        if (oddsA !== oddsB) return oddsA - oddsB;
      }
      return a.localeCompare(b);
    });

    return { marketKey, cols, colLabels, rows, playerOrder };
  });
}

export function EventCard({ event, sport, userId }: EventCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPlayerProps, setShowPlayerProps] = useState(false);
  const [playerProps, setPlayerProps] = useState<PlayerProp[]>([]);
  const [isLoadingProps, setIsLoadingProps] = useState(false);
  const [activeMarket, setActiveMarket] = useState<string | null>(null);
  const [selectedProp, setSelectedProp] = useState<{ description: string; odds: number; gameStartTime: Date } | null>(null);

  const startTime = new Date(event.commence_time);
  const homeTeam = event.home_team;
  const awayTeam = event.away_team;

  const bookmaker = event.bookmakers?.[0];
  const markets = bookmaker?.markets || [];

  const spreadMarket = markets.find((m: Market) => m.key === 'spreads');
  const totalsMarket = markets.find((m: Market) => m.key === 'totals');

  const homeSpread = spreadMarket?.outcomes?.find((o: Outcome) => o.name === homeTeam && o.price >= 100);
  const awaySpread = spreadMarket?.outcomes?.find((o: Outcome) => o.name === awayTeam && o.price >= 100);
  const overTotal = totalsMarket?.outcomes?.find((o: Outcome) => o.name === 'Over' && o.price >= 100);
  const underTotal = totalsMarket?.outcomes?.find((o: Outcome) => o.name === 'Under' && o.price >= 100);
  const positiveOddsCount = [homeSpread, awaySpread, overTotal, underTotal].filter(Boolean).length;

  const fetchPlayerProps = async () => {
    if (playerProps.length > 0) {
      setShowPlayerProps(!showPlayerProps);
      return;
    }
    setIsLoadingProps(true);
    setShowPlayerProps(true);
    try {
      const response = await fetch(`/api/odds/player-props-enhanced?sport=${sport}&eventId=${event.id}`);
      if (!response.ok) throw new Error('Failed to fetch player props');
      const data = (await response.json()) as PlayerProp[];
      setPlayerProps(data);
      if (data.length > 0) setActiveMarket(data[0]!.marketKey);
    } catch (error) {
      console.error('Error fetching player props:', error);
      setPlayerProps([]);
    } finally {
      setIsLoadingProps(false);
    }
  };

  const handleSelectProp = (description: string, odds: number) => {
    setSelectedProp({ description, odds, gameStartTime: startTime });
  };

  const sportLabel = API_SPORTS.find((s) => s.key === sport)?.label ?? sport;
  const showSpreadPreview = SPORTS_WITH_SPREAD_PREVIEW.has(sport);

  const propGroups = groupProps(playerProps);
  const activeGroup = propGroups.find((g) => g.marketKey === activeMarket) ?? propGroups[0] ?? null;

  const spreadLabel = (team: string, o: Outcome) => `${team} ${(o.point ?? 0) > 0 ? '+' : ''}${o.point ?? 0}`;
  const quickPicks = [
    awaySpread && { label: spreadLabel(awayTeam, awaySpread), short: `${(awaySpread.point ?? 0) > 0 ? '+' : ''}${awaySpread.point ?? 0}`, price: awaySpread.price, kind: 'Spread' },
    homeSpread && { label: spreadLabel(homeTeam, homeSpread), short: `${(homeSpread.point ?? 0) > 0 ? '+' : ''}${homeSpread.point ?? 0}`, price: homeSpread.price, kind: 'Spread' },
    overTotal && { label: `Over ${overTotal.point ?? 0}`, short: `O ${overTotal.point ?? 0}`, price: overTotal.price, kind: 'Total' },
    underTotal && { label: `Under ${underTotal.point ?? 0}`, short: `U ${underTotal.point ?? 0}`, price: underTotal.price, kind: 'Total' },
  ].filter(Boolean) as { label: string; short: string; price: number; kind: string }[];

  const timeLabel = formatDateTimeET(startTime);

  return (
    <li>
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3.5 text-left transition-colors hover:bg-raised/50 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:px-5"
      >
        <span className="col-span-2 font-display text-sm font-semibold uppercase tracking-wide text-brass tabular-nums sm:col-span-1">{timeLabel}</span>
        <span className="mt-1 min-w-0 sm:mt-0">
          <span className="block truncate font-display text-lg font-bold uppercase leading-tight tracking-wide">{awayTeam}</span>
          <span className="block truncate font-display text-lg font-bold uppercase leading-tight tracking-wide">
            <span className="font-semibold text-dim">at </span>
            {homeTeam}
          </span>
        </span>
        <span className="flex items-center gap-3 self-end sm:self-center">
          {showSpreadPreview && positiveOddsCount > 0 && !isExpanded && (
            <span className="hidden font-mono text-xs text-faint tabular-nums md:inline">
              {positiveOddsCount} plus-money line{positiveOddsCount === 1 ? '' : 's'}
            </span>
          )}
          <ChevronDown
            size={16}
            strokeWidth={1.5}
            className={`text-faint transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-5 border-t border-line bg-background-light/40 px-4 py-5 sm:px-5">
          {quickPicks.length > 0 && (
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-wider text-foreground">Game lines</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {quickPicks.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => handleSelectProp(q.label, q.price)}
                    className="flex items-baseline justify-between gap-2 rounded-lg border border-line-strong bg-raised px-3 py-2.5 text-left transition-colors hover:border-brass hover:bg-raised-strong"
                  >
                    <span className="min-w-0 truncate text-sm font-medium">{q.label}</span>
                    <span className={`shrink-0 font-display text-lg font-bold tabular-nums ${q.price > 0 ? 'text-win' : 'text-foreground'}`}>{formatOdds(q.price)}</span>
                  </button>
                ))}
              </div>
              {bookmaker && <p className="mt-2 font-mono text-[11px] text-faint">{bookmaker.title}</p>}
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={fetchPlayerProps}
              disabled={isLoadingProps}
              className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-foreground transition-colors hover:text-brass"
            >
              {isLoadingProps ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  Loading player props
                </>
              ) : (
                <>
                  {showPlayerProps ? 'Hide player props' : 'Player props'}
                  <ChevronDown size={14} strokeWidth={1.5} className={showPlayerProps ? 'rotate-180' : ''} />
                </>
              )}
            </button>
          </div>

          {showPlayerProps && !isLoadingProps && (
            <div className="space-y-3">
              {playerProps.length === 0 ? (
                <p className="text-sm text-dim">No player props for this game yet</p>
              ) : (
                <>
                  <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
                    {propGroups.map((g) => (
                      <button
                        key={g.marketKey}
                        type="button"
                        onClick={() => setActiveMarket(g.marketKey)}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                          activeMarket === g.marketKey
                            ? 'bg-raised-strong text-foreground'
                            : 'text-dim hover:bg-raised hover:text-foreground'
                        }`}
                      >
                        {marketLabel(g.marketKey)}
                      </button>
                    ))}
                  </div>

                  {activeGroup && (
                    <div className="overflow-x-auto rounded-lg border border-line">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-line">
                            <th className="min-w-[140px] px-3 py-2 text-left text-xs font-normal text-faint">Player</th>
                            {activeGroup.cols.map((c) => (
                              <th key={c} className="whitespace-nowrap px-3 py-2 text-right text-xs font-normal text-faint">
                                {activeGroup.colLabels[c]}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {activeGroup.playerOrder.map((player) => (
                            <tr key={player}>
                              <td className="whitespace-nowrap px-3 py-2">{player}</td>
                              {activeGroup.cols.map((c) => {
                                const prop = activeGroup.rows[player]?.[c];
                                return (
                                  <td key={c} className="px-2 py-1.5 text-right">
                                    {prop ? (
                                      <button
                                        type="button"
                                        onClick={() => handleSelectProp(prop.description, prop.odds)}
                                        className="rounded-md px-2.5 py-1 font-display text-base font-bold tabular-nums transition-colors hover:bg-raised-strong"
                                      >
                                        {formatOdds(prop.odds)}
                                      </button>
                                    ) : (
                                      <span className="px-2.5 font-mono text-ghost">-</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {selectedProp && (
        <PlaceBetFromOdds
          userId={userId}
          sport={sportLabel}
          description={selectedProp.description}
          odds={selectedProp.odds}
          gameStartTime={selectedProp.gameStartTime}
          onClose={() => setSelectedProp(null)}
        />
      )}
    </li>
  );
}
