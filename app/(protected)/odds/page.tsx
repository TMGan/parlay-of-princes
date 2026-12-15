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
        <p className="font-mono text-xs text-faint">Plus-money lines and player props</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight">Odds</h1>
      </header>

      <OddsBrowser userId={user.id} />
    </div>
  )
}
