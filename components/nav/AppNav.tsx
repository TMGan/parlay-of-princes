'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Ellipsis,
  Home,
  KeyRound,
  ListOrdered,
  LogOut,
  MessageSquare,
  Plus,
  Radio,
  Settings,
  Star,
  Ticket,
  TrendingUp,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { Avatar } from '@/components/ui/Avatar';

export interface NavLeague {
  id: string;
  name: string;
  isLeagueAdmin: boolean;
}

interface AppNavProps {
  username: string;
  avatarUrl: string | null;
  leagues: NavLeague[];
  isAdmin: boolean;
  hasActiveBonusPick: boolean;
  signOutAction: () => Promise<void>;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const MAIN: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/bets', label: 'My bets', icon: Ticket },
  { href: '/live', label: 'Live picks', icon: Radio },
  { href: '/bonus-bets', label: 'Bonus picks', icon: Star },
  { href: '/leaderboard', label: 'Standings', icon: ListOrdered },
  { href: '/odds', label: 'Odds', icon: TrendingUp },
  { href: '/profile', label: 'Profile', icon: User },
];

// Phone tab bar: the four screens people open every week, plus a More sheet.
const TABS: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/bets', label: 'Bets', icon: Ticket },
  { href: '/leaderboard', label: 'Standings', icon: ListOrdered },
  { href: '/odds', label: 'Odds', icon: TrendingUp },
];

const ICON = { size: 18, strokeWidth: 1.5 } as const;

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Wordmark() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <Image src="/logo.png" alt="" width={28} height={28} unoptimized priority className="shrink-0" />
      <span className="text-[15px] font-medium tracking-tight">Parlay of Princes</span>
    </Link>
  );
}

/** Unread messages by league, checked on each screen change and once a minute. */
function useUnread(): Record<string, number> {
  const pathname = usePathname();
  const [unread, setUnread] = useState<Record<string, number>>({});
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const res = await fetch('/api/user/unread').catch(() => null);
      if (res?.ok) setUnread(await res.json());
    };
    const first = setTimeout(check, 0);
    const timer = setInterval(check, 60_000);
    window.addEventListener('chat-read', check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener('chat-read', check);
    };
  }, [pathname]);
  return unread;
}

function UnreadCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      role="status"
      aria-label={`${count} unread`}
      className={cn('flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brass px-1 text-[11px] font-bold leading-none tabular-nums text-ink', className)}
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}

/** A brass dot that marks a bonus pick waiting to be claimed. */
function NewDot({ label }: { label: string }) {
  return (
    <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-brass" role="status" aria-label={label} />
  );
}

function SideLink({
  href,
  label,
  icon: Icon,
  active,
  trailing,
  onClick,
}: NavItem & { active: boolean; trailing?: React.ReactNode | undefined; onClick?: (() => void) | undefined }) {
  return (
    <Link
      href={href}
      {...(onClick ? { onClick } : {})}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors',
        active
          ? 'bg-raised text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
          : 'text-dim hover:bg-raised/60 hover:text-foreground'
      )}
    >
      <Icon {...ICON} className={active ? 'text-foreground' : 'text-faint'} aria-hidden="true" />
      <span className="truncate">{label}</span>
      {trailing}
    </Link>
  );
}

function LeagueLinks({ leagues, onNavigate }: { leagues: NavLeague[]; onNavigate?: (() => void) | undefined }) {
  const isActive = useIsActive();
  const pathname = usePathname();
  return (
    <>
      <p className="mb-2 mt-6 px-2.5 text-xs text-faint">Leagues</p>
      <div className="space-y-0.5">
        {leagues.map((l) => (
          <SideLink
            key={l.id}
            href={`/leagues/${l.id}`}
            label={l.name}
            icon={Users}
            active={isActive(`/leagues/${l.id}`) && !pathname.endsWith('/chat')}
            onClick={onNavigate}
            trailing={l.isLeagueAdmin ? <span className="ml-auto text-xs text-faint">Admin</span> : undefined}
          />
        ))}
        {/* Two separate links: anyone, in a league or not, can join another or start their own. */}
        <SideLink
          href="/leagues/join"
          label="Join a league"
          icon={KeyRound}
          active={isActive('/leagues/join')}
          onClick={onNavigate}
        />
        <SideLink
          href="/leagues/create"
          label="Start a league"
          icon={Plus}
          active={isActive('/leagues/create')}
          onClick={onNavigate}
        />
      </div>
    </>
  );
}

function SignOutButton({ action, withLabel }: { action: () => Promise<void>; withLabel?: boolean }) {
  return (
    <form action={action}>
      <button
        type="submit"
        aria-label="Sign out"
        title="Sign out"
        className={cn(
          'flex h-9 items-center gap-2.5 rounded-lg text-sm text-dim transition-colors hover:bg-raised/60 hover:text-foreground',
          withLabel ? 'w-full px-2.5' : 'w-9 justify-center'
        )}
      >
        <LogOut {...ICON} className="text-faint" aria-hidden="true" />
        {withLabel && 'Sign out'}
      </button>
    </form>
  );
}

export function AppNav({ username, avatarUrl, leagues, isAdmin, hasActiveBonusPick, signOutAction }: AppNavProps) {
  const isActive = useIsActive();
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = () => setMoreOpen(false);

  // Chat opens on the same league as the home screen, or the one whose chat you are in
  const pathname = usePathname();
  const inChat = pathname.endsWith('/chat');
  const unread = useUnread();
  const unreadTotal = Object.values(unread).reduce((a, b) => a + b, 0);
  const chatLeague = leagues.find((l) => unread[l.id]) ?? leagues[0];
  const chatHref = chatLeague ? `/leagues/${chatLeague.id}/chat` : null;

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [moreOpen]);

  const bonusDot = hasActiveBonusPick ? <NewDot label="New bonus pick" /> : undefined;
  const moreActive = !inChat && !TABS.some((t) => isActive(t.href));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-background-light md:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Wordmark />
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          <div className="space-y-0.5">
            {MAIN.map((item) => (
              <SideLink
                key={item.href}
                {...item}
                active={isActive(item.href)}
                trailing={item.href === '/bonus-bets' ? bonusDot : undefined}
              />
            ))}
            {chatHref && (
              <SideLink href={chatHref} label="Chat" icon={MessageSquare} active={inChat} trailing={<UnreadCount count={unreadTotal} className="ml-auto" />} />
            )}
            {isAdmin && <SideLink href="/admin" label="Admin" icon={Settings} active={isActive('/admin')} />}
          </div>
          <LeagueLinks leagues={leagues} />
        </nav>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-line px-3 py-3">
          <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised/60">
            <Avatar username={username} imageUrl={avatarUrl} size="sm" />
            <span className="truncate text-sm">{username}</span>
          </Link>
          <SignOutButton action={signOutAction} />
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-background/95 px-4 backdrop-blur md:hidden">
        <Wordmark />
        <Link href="/profile" aria-label="Your profile">
          <Avatar username={username} imageUrl={avatarUrl} size="sm" />
        </Link>
      </header>

      {/* Phone tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background-light pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className={cn('grid h-16', chatHref ? 'grid-cols-6' : 'grid-cols-5')}>
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                  active ? 'text-foreground' : 'text-faint'
                )}
              >
                <Icon {...ICON} size={20} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
          {chatHref && (
            <Link
              href={chatHref}
              aria-current={inChat ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                inChat ? 'text-foreground' : 'text-faint'
              )}
            >
              <MessageSquare {...ICON} size={20} aria-hidden="true" />
              Chat
              <UnreadCount count={unreadTotal} className="absolute left-1/2 top-1.5 ml-1" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 text-[11px] transition-colors',
              moreActive ? 'text-foreground' : 'text-faint'
            )}
          >
            <Ellipsis {...ICON} size={20} aria-hidden="true" />
            More
            {hasActiveBonusPick && (
              <span className="absolute right-[calc(50%-14px)] top-3 h-1.5 w-1.5 rounded-full bg-brass" aria-label="New bonus pick" />
            )}
          </button>
        </div>
      </nav>

      {/* Phone "More" sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More">
          <div className="absolute inset-0 bg-black/60" onClick={closeMore} aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-line bg-background-light px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-2 motion-safe:animate-[sheet-in_220ms_var(--ease-out)]">
            <div className="flex h-12 items-center justify-between px-2.5">
              <span className="text-sm font-medium">More</span>
              <button
                type="button"
                onClick={closeMore}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-dim hover:bg-raised"
              >
                <X {...ICON} aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-0.5">
              <SideLink href="/live" label="Live picks" icon={Radio} active={isActive('/live')} onClick={closeMore} />
              <SideLink href="/bonus-bets" label="Bonus picks" icon={Star} active={isActive('/bonus-bets')} onClick={closeMore} trailing={bonusDot} />
              <SideLink href="/profile" label="Profile" icon={User} active={isActive('/profile')} onClick={closeMore} />
              {isAdmin && <SideLink href="/admin" label="Admin" icon={Settings} active={isActive('/admin')} onClick={closeMore} />}
            </div>
            <LeagueLinks leagues={leagues} onNavigate={closeMore} />
            <div className="mt-4 border-t border-line pt-2">
              <SignOutButton action={signOutAction} withLabel />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
