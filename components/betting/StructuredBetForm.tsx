'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Loader2 } from 'lucide-react';
import { PadlockMark } from '@/components/ui/PadlockMark';
import { cn } from '@/lib/utils/cn';
import { PropGrid, type PlayerProp } from '@/components/betting/PropGrid';
import { API_SPORTS as SPORTS } from '@/lib/constants/sports';
import { formatDateTimeET } from '@/lib/utils/format';

interface StructuredBetFormProps {
  userId: string;
  currentWeek: number;
  leagueId: string;
  canPlaceRegularBet: boolean;
  canPlaceKingLock: boolean;
}

interface Game {
  id: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  sport: string;
}

export function StructuredBetForm(props: StructuredBetFormProps) {
  const { canPlaceRegularBet, canPlaceKingLock, leagueId } = props;
  const router = useRouter();

  // Step tracking
  const [step, setStep] = useState<'sport' | 'game' | 'prop'>('sport');

  // Selections
  const [selectedSport, setSelectedSport] = useState('');
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [selectedProp, setSelectedProp] = useState<PlayerProp | null>(null);
  const [isKingLock, setIsKingLock] = useState(false);

  // Data
  const [games, setGames] = useState<Game[]>([]);
  const [playerProps, setPlayerProps] = useState<PlayerProp[]>([]);

  // Loading states
  const [isLoadingGames, setIsLoadingGames] = useState(false);
  const [isLoadingProps, setIsLoadingProps] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Errors
  const [error, setError] = useState('');

  // Fetch games when sport is selected
  useEffect(() => {
    if (selectedSport) {
      fetchGames();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSport]);

  // Fetch props when game is selected
  useEffect(() => {
    if (selectedGame) {
      fetchProps();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGame]);

  const fetchGames = async () => {
    setIsLoadingGames(true);
    setError('');

    try {
      const response = await fetch(`/api/odds/games?sport=${selectedSport}`);

      if (!response.ok) {
        throw new Error('Failed to fetch games');
      }

      const data = await response.json();
      setGames(data);
      setStep('game');
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch games');
      setError(error.message);
    } finally {
      setIsLoadingGames(false);
    }
  };

  const fetchProps = async () => {
    setIsLoadingProps(true);
    setError('');

    try {
      const response = await fetch(
        `/api/odds/player-props-enhanced?sport=${selectedSport}&eventId=${selectedGame?.id}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch player props');
      }

      const data = await response.json();

      if (data.length === 0) {
        setError('No player props available for this game yet');
      }

      setPlayerProps(data);
      setStep('prop');
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch player props');
      setError(error.message);
    } finally {
      setIsLoadingProps(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedProp || !selectedGame) return;

    setIsSubmitting(true);
    setError('');

    try {
      const sportLabel = SPORTS.find((s) => s.key === selectedSport)?.label || selectedSport;

      const response = await fetch('/api/bets/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sport: sportLabel,
          description: selectedProp.description,
          oddsAmerican: selectedProp.odds,
          gameStartTime: new Date(selectedGame.commenceTime).toISOString(),
          isKingLock,
          leagueId,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to place bet');
      }

      // Reset form
      setSelectedSport('');
      setSelectedGame(null);
      setSelectedProp(null);
      setIsKingLock(false);
      setStep('sport');
      setGames([]);
      setPlayerProps([]);

      router.refresh();
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to place bet');
      setError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit = (isKingLock ? canPlaceKingLock : canPlaceRegularBet) && selectedProp;
  const sportLabel = SPORTS.find((s) => s.key === selectedSport)?.label;

  const goToSport = () => {
    setStep('sport');
    setSelectedSport('');
    setSelectedGame(null);
    setSelectedProp(null);
    setGames([]);
    setPlayerProps([]);
  };
  const goToGame = () => {
    setStep('game');
    setSelectedGame(null);
    setSelectedProp(null);
    setPlayerProps([]);
  };

  const crumbs: { key: typeof step; label: string; onClick?: (() => void) | undefined }[] = [
    { key: 'sport', label: sportLabel ?? 'Sport', onClick: step !== 'sport' ? goToSport : undefined },
    {
      key: 'game',
      label: selectedGame ? `${selectedGame.awayTeam} @ ${selectedGame.homeTeam}` : 'Game',
      onClick: step === 'prop' ? goToGame : undefined,
    },
    { key: 'prop', label: 'Pick' },
  ];
  const stepIndex = ['sport', 'game', 'prop'].indexOf(step);

  return (
    <div className="space-y-4">
      {/* Where you are: Sport › Game › Pick. Earlier steps are tappable to go back. */}
      <nav aria-label="Pick steps" className="flex min-w-0 items-center gap-1 overflow-hidden text-sm">
        {crumbs.map((c, i) => (
          <span key={c.key} className={cn('flex items-center gap-1', c.key === 'game' ? 'min-w-0' : 'shrink-0')}>
            {i > 0 && <ChevronRight size={14} strokeWidth={1.5} className="shrink-0 text-faint" aria-hidden="true" />}
            {c.onClick ? (
              <button
                type="button"
                onClick={c.onClick}
                className="truncate rounded-md px-1.5 py-0.5 text-dim transition-colors hover:bg-raised hover:text-foreground"
              >
                {c.label}
              </button>
            ) : (
              <span
                aria-current={i === stepIndex ? 'step' : undefined}
                className={cn('truncate px-1.5 py-0.5', i === stepIndex ? 'text-foreground' : 'text-faint')}
              >
                {c.label}
              </span>
            )}
          </span>
        ))}
      </nav>

      {error && (
        <p role="alert" className="rounded-lg border border-loss/30 bg-loss/10 px-3 py-2 text-sm text-loss">
          {error}
        </p>
      )}

      {step === 'sport' && (
        <div className="flex flex-wrap gap-2">
          {SPORTS.map((sport) => (
            <button
              key={sport.key}
              type="button"
              onClick={() => setSelectedSport(sport.key)}
              disabled={isLoadingGames}
              className={cn(
                'h-9 rounded-lg border px-3 text-sm transition-colors',
                selectedSport === sport.key
                  ? 'border-line-hover bg-raised text-foreground'
                  : 'border-line bg-background text-soft hover:border-line-strong hover:bg-raised'
              )}
            >
              {sport.label}
            </button>
          ))}
        </div>
      )}

      {(isLoadingGames || isLoadingProps) && (
        <div className="flex items-center gap-2 py-6 text-sm text-dim">
          <Loader2 size={16} strokeWidth={1.5} className="animate-spin" aria-hidden="true" />
          {isLoadingGames ? 'Loading games' : 'Loading picks'}
        </div>
      )}

      {step === 'game' && !isLoadingGames && (
        games.length === 0 ? (
          <p className="py-4 text-sm text-dim">No games on the board for this sport</p>
        ) : (
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {games.map((game) => (
              <li key={game.id}>
                <button
                  type="button"
                  onClick={() => setSelectedGame(game)}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-raised"
                >
                  <span className="min-w-0 text-sm">
                    <span className="block truncate">{game.awayTeam}</span>
                    <span className="block truncate text-dim">@ {game.homeTeam}</span>
                  </span>
                  <span className="font-mono text-[11px] text-faint">{formatDateTimeET(game.commenceTime)}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      {step === 'prop' && !isLoadingProps && (
        playerProps.length === 0 ? (
          <p className="py-4 text-sm text-dim">{error || 'No picks posted for this game yet'}</p>
        ) : (
          <PropGrid
            key={selectedSport}
            props={playerProps}
            sport={selectedSport}
            selectedProp={selectedProp}
            onSelect={setSelectedProp}
          />
        )
      )}

      {selectedProp && (
        <div className="space-y-3 border-t border-line pt-4">
          <button
            type="button"
            role="switch"
            aria-checked={isKingLock}
            onClick={() => setIsKingLock((v) => !v)}
            disabled={!canPlaceKingLock}
            className={cn(
              'flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors disabled:opacity-50',
              isKingLock ? 'border-brass/50 bg-brass/10' : 'border-line hover:border-line-strong'
            )}
          >
            <span className="flex items-center gap-2.5">
              <PadlockMark size={16} className={isKingLock ? 'text-brass' : 'text-faint'} />
              <span className="text-sm">King Lock</span>
              <span className="font-mono text-xs text-faint">2x</span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'relative h-5 w-9 rounded-full transition-colors',
                isKingLock ? 'bg-brass' : 'bg-raised-strong'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-4 w-4 rounded-full bg-foreground transition-transform duration-150',
                  isKingLock ? 'translate-x-[18px]' : 'translate-x-0.5'
                )}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || isSubmitting}
            className="btn-primary h-11 w-full disabled:opacity-50"
          >
            {isSubmitting ? 'Adding' : 'Add to slip'}
          </button>

          {!canSubmit && (
            <p className="text-sm text-dim">
              {isKingLock ? 'Your King Lock is already on the slip' : 'Your 3 picks are already on the slip'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
