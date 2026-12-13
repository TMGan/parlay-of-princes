"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { X } from "lucide-react"
import { formatOdds, formatDateTimeET } from "@/lib/utils/format"
import { PadlockMark } from '@/components/ui/PadlockMark';

interface PlaceBetFromOddsProps {
  userId: string
  sport: string
  description: string
  odds: number
  gameStartTime: Date
  onClose: () => void
}

interface ActiveBonusBet {
  id: string
  name: string
  description: string
  sport: string
  claimed: boolean
}

export function PlaceBetFromOdds({ sport, description, odds, gameStartTime, onClose }: PlaceBetFromOddsProps) {
  const router = useRouter()
  const [isKingLock, setIsKingLock] = useState(false)
  const [isBonusBet, setIsBonusBet] = useState(false)
  const [activeBonusBet, setActiveBonusBet] = useState<ActiveBonusBet | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetch("/api/bonus-bets/active")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.claimed) setActiveBonusBet(data)
      })
      .catch(() => {})
  }, [])

  const handleKingLockChange = (checked: boolean) => {
    setIsKingLock(checked)
    if (checked) setIsBonusBet(false)
  }

  const handleBonusChange = (checked: boolean) => {
    setIsBonusBet(checked)
    if (checked) setIsKingLock(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const endpoint = isBonusBet ? "/api/bets/place-bonus" : "/api/bets/place"
      const body = isBonusBet
        ? {
            bonusBetId: activeBonusBet!.id,
            description,
            oddsAmerican: odds,
            gameStartTime: gameStartTime.toISOString(),
          }
        : {
            sport,
            description,
            oddsAmerican: odds,
            gameStartTime: gameStartTime.toISOString(),
            isKingLock,
          }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to place bet")
      }

      onClose()
      router.refresh()
      router.push("/bets")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to place bet")
    } finally {
      setIsLoading(false)
    }
  }

  const effectivePoints = isBonusBet ? odds : isKingLock ? odds * 2 : odds

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="card max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-medium">Place Bet</h3>
          <button onClick={onClose} className="p-2 hover:bg-background rounded transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-loss/10 border border-loss/40 text-loss px-4 py-3 rounded text-sm">
              {error}
            </div>
          )}

          <div className="bg-background p-4 rounded space-y-2">
            <div className="flex justify-between">
              <span className="text-dim">Sport</span>
              <span className="font-medium">{sport}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-dim">Bet</span>
              <span className="font-medium text-right max-w-[60%]">{description}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-dim">Odds</span>
              <span className="font-medium text-foreground">{formatOdds(odds)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-dim">Game Time</span>
              <span className="font-medium text-sm">{formatDateTimeET(gameStartTime)}</span>
            </div>
          </div>

          {/* King Lock */}
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="kingLockOdds"
              checked={isKingLock}
              onChange={(e) => handleKingLockChange(e.target.checked)}
              className="w-4 h-4"
            />
            <label htmlFor="kingLockOdds" className="text-sm">
              <span className="inline-flex items-center gap-1.5"><PadlockMark size={14} className="text-brass" /> King Lock <span className="font-mono text-xs text-faint">2x</span></span>
            </label>
          </div>

          {/* Bonus Pick — only shown if there's an active unclaimed bonus bet */}
          {activeBonusBet && (
            <div className="flex items-start space-x-2 p-3 rounded-xl border border-secondary/30 bg-secondary/5">
              <input
                type="checkbox"
                id="bonusBetOdds"
                checked={isBonusBet}
                onChange={(e) => handleBonusChange(e.target.checked)}
                className="w-4 h-4 mt-0.5"
              />
              <label htmlFor="bonusBetOdds" className="text-sm cursor-pointer">
                Use as a bonus pick
                <span className="block text-xs text-dim mt-0.5">{activeBonusBet.name}</span>
              </label>
            </div>
          )}

          <div className="bg-raised border border-line-hover p-4 rounded">
            <p className="text-sm text-dim mb-1">Potential Points</p>
            <p className="text-2xl font-medium text-foreground">+{effectivePoints} pts</p>
            {isKingLock && <p className="text-xs text-dim mt-1">King Lock 2× multiplier applied</p>}
          </div>

          <div className="flex space-x-3">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-background rounded hover:bg-background-light transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isLoading} className="flex-1 btn-primary disabled:opacity-50">
              {isLoading ? "Placing..." : "Place Bet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
