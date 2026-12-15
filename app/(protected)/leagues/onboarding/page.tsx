import Link from 'next/link';
import { ChevronRight, KeyRound, Plus } from 'lucide-react';

const paths = [
  {
    href: '/leagues/join',
    icon: KeyRound,
    title: 'Join with a code',
    body: 'A friend runs the league and sends you a six-letter code',
  },
  {
    href: '/leagues/create',
    icon: Plus,
    title: 'Start your own',
    body: 'You run it, set the seats and send the code around',
  },
];

export default function LeagueOnboardingPage() {
  return (
    <div className="mx-auto max-w-md space-y-8 py-4 md:py-12">
      <header>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">Find your league</h1>
        <p className="mt-1.5 text-sm text-dim">
          Your picks count in every league you join. Each one has its own standings and chat.
        </p>
      </header>

      <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-muted">
        {paths.map(({ href, icon: Icon, title, body }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-raised">
              <Icon size={18} strokeWidth={1.5} className="shrink-0 text-dim" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="mt-0.5 block text-sm text-dim">{body}</span>
              </span>
              <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
