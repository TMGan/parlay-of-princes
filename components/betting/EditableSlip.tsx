"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { BetSlip, type SlipBet } from "@/components/dashboard/BetSlip";
import { DeleteBetButton } from "./DeleteBetButton";
import { EditBetModal } from "./EditBetModal";
import { BetSlipPreview } from "./BetSlipPreview";

/** The week's slip on My Bets: same ticket as the home screen, with edit and delete on open picks. */
export function EditableSlip({
  bets,
  weekNumber,
  ticketCode,
  maxOdds,
  slipBetIds,
}: {
  bets: SlipBet[];
  weekNumber: number;
  ticketCode: string;
  maxOdds: number | null;
  /** Picks that have a saved screenshot. */
  slipBetIds: string[];
}) {
  const [editing, setEditing] = useState<SlipBet | null>(null);
  const now = new Date();

  return (
    <>
      <BetSlip
        bets={bets}
        weekNumber={weekNumber}
        ticketCode={ticketCode}
        now={now}
        addHref="#new-pick"
        renderActions={(bet) => {
          // Once the game starts the pick is locked: no edit, no delete.
          const open = bet.status === "PENDING" && new Date(bet.gameStartTime) > now;
          const hasSlip = slipBetIds.includes(bet.id);
          if (!open && !hasSlip) return null;
          return (
            <>
              {hasSlip && <BetSlipPreview betId={bet.id} tone="paper" />}
              {open && (
                <>
              <button
                type="button"
                onClick={() => setEditing(bet)}
                aria-label={`Edit ${bet.description}`}
                title="Edit"
                className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper-line hover:text-ink"
              >
                <Pencil size={14} strokeWidth={1.5} />
              </button>
              <DeleteBetButton betId={bet.id} tone="paper" />
                </>
              )}
            </>
          );
        }}
      />
      {editing && (
        <EditBetModal
          bet={{ ...editing, gameStartTime: new Date(editing.gameStartTime) }}
          maxOdds={maxOdds}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
