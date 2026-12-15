import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { BetSlip, type SlipBet } from '@/components/dashboard/BetSlip';
import { PadlockMark } from '@/components/ui/PadlockMark';

// An example week, scored with the real rule: a winning pick pays its odds, the King Lock pays double.
const kickoff = new Date('2026-12-27T18:00:00Z');
const exampleWeek: SlipBet[] = [
  { id: 'e1', sport: 'NFL', description: 'Chiefs ML vs Broncos', oddsLocked: 150, isKingLock: false, isBonusBet: false, status: 'WON', pointsAwarded: 150, gameStartTime: kickoff },
  { id: 'e2', sport: 'NBA', description: 'Lakers +5.5 at Celtics', oddsLocked: 110, isKingLock: false, isBonusBet: false, status: 'WON', pointsAwarded: 110, gameStartTime: kickoff },
  { id: 'e3', sport: 'NHL', description: 'Rangers at Bruins, over 5.5 goals', oddsLocked: 120, isKingLock: false, isBonusBet: false, status: 'LOST', pointsAwarded: 0, gameStartTime: kickoff },
  { id: 'e4', sport: 'NFL', description: 'Mahomes over 2.5 passing TDs', oddsLocked: 200, isKingLock: true, isBonusBet: false, status: 'WON', pointsAwarded: 400, gameStartTime: kickoff },
];

const steps = [
  {
    n: '01',
    title: 'Pick three',
    body: 'Any game, any sport on the board. Odds lock the moment you pick.',
  },
  {
    n: '02',
    title: 'Lock one',
    body: 'Your King Lock is the pick you trust most. It pays double.',
    lock: true,
  },
  {
    n: '03',
    title: 'Score the odds',
    body: 'A +250 winner is 250 points. The standings settle every Sunday night.',
  },
];

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <nav className="flex h-16 items-center justify-between">
          <span className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="" width={28} height={28} unoptimized priority />
            <span className="text-[15px] font-medium tracking-tight">Parlay of Princes</span>
          </span>
          <Link href="/login" className="text-sm text-dim transition-colors hover:text-foreground">
            Sign in
          </Link>
        </nav>

        <section className="grid items-center gap-12 py-12 md:py-20 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-16">
          <div className="max-w-xl">
            <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">Free · invite only · real odds</p>
            <h1 className="mt-4 text-[40px] font-medium leading-[1.05] tracking-tight sm:text-6xl">
              The weekly picks league for you and your friends
            </h1>
            <p className="mt-5 text-lg text-dim">
              Three picks and a King Lock every week against real sportsbook odds. Hit a long shot and climb the
              standings. No money changes hands.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/login" className="btn-primary h-12 px-6 text-base">
                Sign in
              </Link>
              <Link href="/register" className="text-sm text-dim underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Have an invite code? Join
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[26rem] lg:mx-0">
            <div className="rotate-[-1.5deg] shadow-[0_24px_48px_-16px_rgb(0_0_0/0.6)]">
              <BetSlip bets={exampleWeek} weekNumber={52} ticketCode="0052-YOU" now={new Date('2026-12-28T12:00:00Z')} />
            </div>
          </div>
        </section>

        <section aria-labelledby="how" className="border-t border-line py-14 md:py-20">
          <h2 id="how" className="font-display text-base font-bold uppercase tracking-wider text-foreground">
            How a week works
          </h2>
          <ol className="mt-8 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((s) => (
              <li key={s.n}>
                <span className="flex items-center gap-2 font-mono text-xs text-faint">
                  {s.n}
                  {s.lock && <PadlockMark size={13} className="text-brass" />}
                </span>
                <h3 className="mt-3 text-xl font-medium tracking-tight">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-dim">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t border-line py-10 text-xs leading-relaxed text-faint">
          <p className="max-w-3xl">
            Parlay of Princes is a free fantasy sports game for entertainment only. No real money is exchanged,
            wagered or awarded; picks are scored in virtual points and no bets are placed with any sportsbook. It is
            not affiliated with any sportsbook or betting operator. Players must be 18 or older and follow local
            laws on fantasy sports.
          </p>
        </footer>
      </div>
    </main>
  );
}
