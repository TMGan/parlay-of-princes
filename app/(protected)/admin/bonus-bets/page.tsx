import { requireAdmin } from '@/lib/auth/session';
import { getAllBonusBets } from '@/lib/db/bonus-bet-queries';
import { BonusBetForm } from '@/components/admin/BonusBetForm';
import { BonusBetList } from '@/components/admin/BonusBetList';

export default async function AdminBonusBetsPage() {
  await requireAdmin();

  const bonusBets = await getAllBonusBets();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
          Bonus picks
        </h1>
        <p className="mt-1.5 text-sm text-dim">
          Drop a themed event players can claim as an extra pick
        </p>
      </div>

      <BonusBetForm />

      <div className="space-y-4">
        <h2 className="font-display text-base font-bold uppercase tracking-wider text-foreground">All events</h2>
        <BonusBetList bonusBets={bonusBets} />
      </div>
    </div>
  );
}
