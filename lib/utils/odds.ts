import { formatOdds } from './format';

/** Lowest odds a pick can have. */
export const MIN_ODDS = 100;
/** Cap a league starts with. League admins can raise it or turn it off. */
export const DEFAULT_MAX_ODDS = 10_000;
/** Ceiling for leagues with no cap, so a typo can't create a runaway score. */
export const HARD_MAX_ODDS = 1_000_000;

/** "+10,000" */
export function formatCap(odds: number): string {
  return `+${odds.toLocaleString('en-US')}`;
}

/**
 * Why these odds can't be used in a league, or null when they are fine.
 * @param maxOdds the league's cap; null means the league has no cap
 */
export function oddsError(odds: number, maxOdds: number | null): string | null {
  if (!Number.isInteger(odds)) return 'Odds must be a whole number';
  if (odds < MIN_ODDS) return `Odds must be ${formatOdds(MIN_ODDS)} or higher`;
  if (odds > HARD_MAX_ODDS) return `Odds can't be higher than ${formatCap(HARD_MAX_ODDS)}`;
  if (maxOdds !== null && odds > maxOdds) return `This league's odds cap is ${formatCap(maxOdds)}`;
  return null;
}
