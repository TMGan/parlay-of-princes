import { Activity } from 'lucide-react';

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
    <div className="card space-y-4">
      <h2 className="text-lg font-medium flex items-center gap-2">
        <Activity size={18} className="text-dim" />
        Recent Activity
      </h2>

      {activities.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-faint text-sm">Results and new members show up here</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {activities.map((a) => (
            <div key={a.id} className="flex items-start gap-3 p-3 rounded-lg bg-background hover:bg-background/80 transition-colors">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TYPE_DOT[a.type] ?? 'bg-faint'}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm">{a.message}</p>
              </div>
              <span className="text-xs text-faint flex-shrink-0">{timeAgo(a.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
