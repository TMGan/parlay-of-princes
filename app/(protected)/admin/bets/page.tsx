import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { BetResolutionForm } from "@/components/admin/BetResolutionForm";
import { HistoricalBetForm } from "@/components/admin/HistoricalBetForm";
import { formatOdds, getWeekNumber, formatDateTimeET, weekName } from "@/lib/utils/format";
import { getAllUsersForAdmin } from "@/lib/db/queries";
import { ResolvedBetsList, type ResolvedBet } from "@/components/admin/ResolvedBetsList";
import { KingLockBadge } from '@/components/ui/Badge';
import { BetSlipPreview } from '@/components/betting/BetSlipPreview';

export default async function AdminBetsPage() {
  await requireAdmin();

  const currentWeek = getWeekNumber(new Date());

  const [pendingBets, resolvedBetsRaw, allUsers] = await Promise.all([
    prisma.bet.findMany({
      where: {
        status: "PENDING"
      },
      include: {
        slip: { select: { betId: true } },
        user: {
          select: {
            username: true
          }
        }
      },
      orderBy: {
        gameStartTime: "asc"
      }
    }),
    prisma.bet.findMany({
      where: {
        status: {
          in: ["WON", "LOST"]
        }
      },
      include: {
        slip: { select: { betId: true } },
        user: {
          select: { username: true }
        }
      },
      orderBy: {
        updatedAt: "desc"
      },
      take: 20
    }),
    getAllUsersForAdmin()
  ]);

  const resolvedBets: ResolvedBet[] = resolvedBetsRaw.map((bet) => ({
    id: bet.id,
    sport: bet.sport,
    weekNumber: bet.weekNumber,
    description: bet.description,
    oddsAmerican: bet.oddsAmerican,
    isKingLock: bet.isKingLock,
    status: bet.status as "WON" | "LOST",
    gameStartTime: bet.gameStartTime.toISOString(),
    hasSlip: bet.slip !== null,
    user: {
      username: bet.user.username
    }
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
          Picks
        </h1>
        <p className="mt-1.5 text-sm text-dim">
          {weekName(currentWeek)} · Settle open picks or add picks for past weeks
        </p>
      </div>

      {pendingBets.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line-strong px-5 py-6">
          <p className="font-medium">Nothing to settle</p>
          <p className="mt-0.5 text-sm text-dim">Every pick so far has a result</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingBets.map((bet) => (
            <div key={bet.id} className="card">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="text-sm font-medium text-dim px-2 py-1 bg-raised rounded">
                      {bet.sport}
                    </span>
                    <span className="text-sm text-dim">{weekName(bet.weekNumber)}</span>
                    {bet.isKingLock && (
                      <KingLockBadge />
                    )}
                    {bet.slip && <BetSlipPreview betId={bet.id} username={bet.user.username} />}
                  </div>
                  <h3 className="font-medium mb-1">{bet.description}</h3>
                  <p className="text-sm text-dim">
                    {bet.user.username} · {formatOdds(bet.oddsLocked)} •{" "}
                    {formatDateTimeET(bet.gameStartTime)}
                  </p>
                  {bet.gradeNote && <p className="mt-1 text-sm text-dim">Needs you: {bet.gradeNote}</p>}
                </div>
                <BetResolutionForm betId={bet.id} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <h2 className="font-display text-base font-bold uppercase tracking-wider text-foreground">Recently settled</h2>
          <p className="text-dim text-sm">Flip outcomes if something was resolved incorrectly.</p>
        </div>
        <ResolvedBetsList bets={resolvedBets} />
      </div>

      <div className="card mt-8">
        <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-foreground">Add a pick for a past week</h2>
        <p className="text-dim text-sm mb-6">
          Add bets for past weeks (up to 6 months). Bets are added as PENDING and must be resolved separately.
        </p>
        <HistoricalBetForm users={allUsers} />
      </div>
    </div>
  );
}
