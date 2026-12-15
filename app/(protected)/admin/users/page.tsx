import { requireAdmin } from '@/lib/auth/session';
import { getAllUsersWithStats } from '@/lib/db/queries';
import { isSuperAdmin } from '@/lib/auth/permissions';
import { UserManagementTable } from '@/components/admin/UserManagementTable';

export default async function ManageUsersPage() {
  const admin = await requireAdmin();
  const users = await getAllUsersWithStats();
  const adminIsSuperAdmin = isSuperAdmin(admin.email);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
          Players
        </h1>
        <p className="mt-1.5 text-sm text-dim">
          {users.length} accounts{adminIsSuperAdmin ? ' · super admin' : ''}
        </p>
      </div>

      <UserManagementTable
        users={users}
        adminEmail={admin.email}
        isSuperAdmin={adminIsSuperAdmin}
      />
    </div>
  );
}
