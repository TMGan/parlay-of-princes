
interface ActivityItem {
  id: string;
  userId: string;
  username: string;
  type: string;
  message: string;
  points: number | null;
  createdAt: Date;
}

/** A small status dot per event type, instead of emoji. */
const TYPE_DOT: Record<string, string> = {
  BET_WON: 'bg-win',
  BET_LOST: 'border-[1.5px] border-loss/70',
  BET_VOIDED: 'bg-faint',
  MEMBER_JOINED: 'bg-brass',
};

function timeAgo(date: Date) {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  if (m > 0) return `${m}m ago`;
  return 'just now';
}

export function LeagueActivityFeed({ activities }: { activities: ActivityItem[] }) {
  return (
    <section aria-labelledby="league-activity">
      <h2 id="league-activity" className="mb-3 font-display text-base font-bold uppercase tracking-wider text-foreground">
        Recent activity
      </h2>

      {activities.length === 0 ? (
        <p className="text-sm text-faint">Results and new members show up here</p>
      ) : (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto border-y border-line">
          {activities.map((a) => (
            <li key={a.id} className="flex items-start gap-3 py-2.5">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TYPE_DOT[a.type] ?? 'bg-faint'}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm">{a.message}</p>
              </div>
              <span className="shrink-0 font-mono text-xs text-faint">{timeAgo(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
