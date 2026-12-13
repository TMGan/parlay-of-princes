import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserLeagues } from "@/lib/db/league-queries";
import { getActiveBonusBet } from "@/lib/db/bonus-bet-queries";
import { prisma } from "@/lib/db/client";
import { signOut } from "@/lib/auth/config";
import { AppNav } from "@/components/nav/AppNav";

async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const [userLeagues, activeBonusPick, dbUser] = await Promise.all([
    getUserLeagues(user.id),
    getActiveBonusBet().catch(() => null),
    prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } }),
  ]);

  const signOutAction = async () => {
    "use server";
    await signOut({ redirectTo: "/login" });
  };

  return (
    <div className="min-h-screen bg-background">
      <AppNav
        username={user.username ?? user.name ?? "Player"}
        avatarUrl={dbUser?.avatarUrl ?? null}
        leagues={userLeagues.map((m) => ({
          id: m.league.id,
          name: m.league.name,
          isLeagueAdmin: m.role === "ADMIN",
        }))}
        isAdmin={user.role === "ADMIN"}
        hasActiveBonusPick={!!activeBonusPick}
        signOutAction={signOutAction}
      />

      {/* Sidebar is 240px on desktop; the phone tab bar is 64px plus the safe area. */}
      <main className="md:pl-60">
        <div className="mx-auto max-w-6xl px-4 pb-[calc(env(safe-area-inset-bottom)+96px)] pt-6 sm:px-6 md:pb-12 md:pt-10 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export default ProtectedLayout;
