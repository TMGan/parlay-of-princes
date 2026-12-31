/** Where a pick stands while its game is on. Saved with the pick and shown on the home and Live screens. */
export interface LiveView {
  /** `live` without a game means it has started but there is nothing to follow. */
  phase: 'before' | 'live' | 'over';
  game?: {
    id: string;
    /** "FLA @ NEB" */
    name: string;
    /** "FLA 15, NEB 10", missing before the start */
    score?: string;
    /** "11:39 - 3rd", "Halftime", "Final" */
    clock: string;
  };
  /** "61 of 80 rushing yards" */
  text?: string;
  bar?: { value: number; target: number };
  /** How it would end if the game stopped now. */
  ahead?: boolean;
  /** Can't change any more, short of a scoring review. */
  sure?: 'hit' | 'miss';
}
