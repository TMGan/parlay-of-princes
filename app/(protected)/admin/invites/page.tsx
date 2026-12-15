import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { InviteCodeForm } from "@/components/admin/InviteCodeForm";
import { InviteCodeList } from "@/components/admin/InviteCodeList";

export default async function AdminInvitesPage() {
  await requireAdmin();

  const inviteCodes = await prisma.inviteCode.findMany({
    orderBy: { createdAt: "desc" }
  });

  const usedByIds = inviteCodes.map((code) => code.usedBy).filter(Boolean) as string[];
  const users = usedByIds.length
    ? await prisma.user.findMany({
        where: { id: { in: usedByIds } },
        select: { id: true, username: true }
      })
    : [];

  const userMap = new Map(users.map((user) => [user.id, user.username]));

  const inviteCodesWithUser = inviteCodes.map((code) => ({
    ...code,
    usedByUser: code.usedBy ? { username: userMap.get(code.usedBy) ?? "Unknown" } : null
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">
          Invite codes
        </h1>
        <p className="mt-1.5 text-sm text-dim">Codes new players use to create an account</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create New Invite Code */}
        <div className="lg:col-span-1">
          <h2 className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">New code</h2>
          <InviteCodeForm />
        </div>

        {/* Invite Codes List */}
        <div className="overflow-hidden rounded-[14px] border border-line bg-muted lg:col-span-2">
          <h2 className="sr-only">All invite codes</h2>
          <InviteCodeList codes={inviteCodesWithUser} />
        </div>
      </div>
    </div>
  );
}
