import { getCurrentUser } from "@/lib/auth/session"
import { OddsBrowser } from "@/components/odds/OddsBrowser"

export default async function OddsPage() {
  const user = await getCurrentUser()

  if (!user) {
    return null
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-brass">Plus-money lines and player props</p>
        <h1 className="mt-2 font-display text-[32px] font-bold uppercase leading-none tracking-wide">Odds</h1>
      </header>

      <OddsBrowser userId={user.id} />
    </div>
  )
}
