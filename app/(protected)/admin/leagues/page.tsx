import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/session';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { AllLeaguesView } from '@/components/admin/AllLeaguesView';

export default async function AdminLeaguesPage() {
  const admin = await requireAdmin();

  if (!isSuperAdmin(admin.email)) {
    redirect('/admin');
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
          All leagues
        </h1>
        <p className="mt-1.5 text-sm text-dim">Every league on the site</p>
      </div>

      <AllLeaguesView />
    </div>
  );
}
