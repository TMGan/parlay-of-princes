'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

/** tone="paper" when the button sits on the printed bet slip. */
export function DeleteBetButton({ betId, tone = "dark" }: { betId: string; tone?: "dark" | "paper" | undefined }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Delete this pick?")) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`/api/bets/${betId}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Couldn't delete this pick");
      }

      router.refresh();
    } catch (error) {
      console.error("Error deleting bet:", error);
      alert(error instanceof Error ? error.message : "Couldn't delete this pick");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={isLoading}
      aria-label="Delete pick"
      title="Delete"
      className={
        tone === "paper"
          ? "flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper-line hover:text-ink-loss disabled:opacity-50"
          : "flex h-8 w-8 items-center justify-center rounded-md text-faint transition-colors hover:bg-raised hover:text-loss disabled:opacity-50"
      }
    >
      <Trash2 size={14} strokeWidth={1.5} />
    </button>
  );
}
