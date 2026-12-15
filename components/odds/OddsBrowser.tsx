"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { EventCard } from "./EventCard"
import type { SportsEvent } from "./EventCard"
import { API_SPORTS } from "@/lib/constants/sports"

interface OddsBrowserProps {
  userId: string
}

export function OddsBrowser({ userId }: OddsBrowserProps) {
  const [selectedSport, setSelectedSport] = useState("americanfootball_nfl")
  const [events, setEvents] = useState<SportsEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  const sports = API_SPORTS

  useEffect(() => {
    fetchEvents()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSport])

  const fetchEvents = async () => {
    setIsLoading(true)
    setError("")

    try {
      const response = await fetch(`/api/odds/events?sport=${selectedSport}`)

      if (!response.ok) {
        throw new Error("Failed to fetch events")
      }

      const data = (await response.json()) as SportsEvent[]
      setEvents(data)
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Failed to fetch events")
      setError(error.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {sports.map((sport) => (
          <button
            key={sport.key}
            onClick={() => setSelectedSport(sport.key)}
            className={`shrink-0 rounded-lg px-3 py-1.5 font-display text-base font-bold uppercase tracking-wide transition-colors ${
              selectedSport === sport.key ? "bg-brass text-black" : "text-dim hover:bg-raised hover:text-foreground"
            }`}
          >
            {sport.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-loss/40 px-4 py-3">
          <p className="text-sm text-loss">{error}</p>
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-faint" size={20} />
        </div>
      )}

      {!isLoading && !error && (
        <>
          {events.length === 0 ? (
            <p className="rounded-[14px] border border-dashed border-line-strong px-5 py-6 text-sm text-dim">No upcoming games with odds for this sport</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
              {events.map((event) => (
                <EventCard key={event.id} event={event} sport={selectedSport} userId={userId} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
