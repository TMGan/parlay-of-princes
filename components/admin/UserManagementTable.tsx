'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPoints } from '@/lib/utils/format';
import { UserDetailsModal } from './UserDetailsModal';
import { CorrectionModal } from './CorrectionModal';
import { ResetLinkModal } from './ResetLinkModal';

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
  totalPoints: number;
  betsWon: number;
  betsLost: number;
  winRate: number;
}

interface UserManagementTableProps {
  users: User[];
  adminEmail: string;
  isSuperAdmin: boolean;
}

export function UserManagementTable({ users, adminEmail, isSuperAdmin }: UserManagementTableProps) {
  const router = useRouter();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showAdjustPoints, setShowAdjustPoints] = useState(false);
  const [showResetLink, setShowResetLink] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredUsers = users.filter(
    (user) =>
      user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleRoleChange = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'ADMIN' ? 'USER' : 'ADMIN';
    const confirmMessage =
      newRole === 'ADMIN'
        ? 'Grant site-wide admin access to this user?\n\nSite admins can:\n• Resolve & void bets\n• Create bonus picks\n• Manage invite codes\n• View all pending bets\n\nThey CANNOT promote/demote other users or delete leagues (only you can).'
        : 'Remove site admin access from this user?\n\nThey will go back to a regular user account and lose all admin abilities.';

    if (!confirm(confirmMessage)) return;

    try {
      const response = await fetch('/api/admin/change-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, newRole }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to change role');
      }

      router.refresh();
    } catch (error) {
      const err = error instanceof Error ? error : new Error('An error occurred');
      alert(`Error: ${err.message}`);
    }
  };

  const canManageUser = (user: User) => {
    // Super admin can adjust points for everyone, including themselves.
    // Role-change buttons are separately gated by canPromote/canDemote,
    // so there's no risk of accidental self-demotion here.
    if (isSuperAdmin) return true;

    // Regular admins can manage themselves and non-admin users
    if (user.email === adminEmail) return true;
    return user.role !== 'ADMIN';
  };

  const canPromote = (user: User) => {
    return isSuperAdmin && user.role === 'USER';
  };

  const canDemote = (user: User) => {
    return isSuperAdmin && user.role === 'ADMIN' && user.email !== 'admin@parlayofprinces.com';
  };

  return (
    <div className="space-y-6">
      <div>
        <input
          type="text"
          placeholder="Search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="input w-full max-w-sm"
        />
      </div>

      <div className="overflow-hidden rounded-[14px] border border-line bg-muted">
        {/* relative: keeps the hidden Actions label inside, so it can't widen the page on phones */}
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-faint">
                <th className="px-4 py-2.5 font-normal">Username</th>
                <th className="hidden px-4 py-2.5 font-normal md:table-cell">Email</th>
                <th className="hidden px-4 py-2.5 font-normal md:table-cell">Role</th>
                <th className="px-4 py-2.5 font-normal">Points</th>
                <th className="hidden px-4 py-2.5 font-normal md:table-cell">W/L</th>
                <th className="hidden px-4 py-2.5 font-normal md:table-cell">Hit rate</th>
                <th className="px-4 py-2.5 font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredUsers.map((user) => {
                const isSuperAdminUser = user.email === 'admin@parlayofprinces.com';

                return (
                  <tr key={user.id} className="transition-colors hover:bg-raised/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center space-x-2">
                        <span>{user.username}</span>
                        {isSuperAdminUser && (
                          <span className="font-mono text-xs text-faint">super</span>
                        )}
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-dim md:table-cell">{user.email}</td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <span className="text-xs text-dim">{user.role === 'ADMIN' ? 'Admin' : 'Player'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono tabular-nums">{formatPoints(user.totalPoints)}</span>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <span className="font-mono tabular-nums text-dim">
                        {user.betsWon}-{user.betsLost}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell"><span className="font-mono tabular-nums text-dim">{user.winRate}%</span></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-0.5 md:flex-nowrap">
                        <button
                          onClick={() => {
                            setSelectedUser(user);
                            setShowDetails(true);
                          }}
                          className="inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 text-xs text-dim transition-colors hover:bg-raised hover:text-foreground"
                        >
                          Details
                        </button>

                        {canManageUser(user) && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedUser(user);
                                setShowAdjustPoints(true);
                              }}
                              className="inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 text-xs text-dim transition-colors hover:bg-raised hover:text-foreground"
                            >
                              Fix record
                            </button>

                            <button
                              onClick={() => {
                                setSelectedUser(user);
                                setShowResetLink(true);
                              }}
                              className="inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 text-xs text-dim transition-colors hover:bg-raised hover:text-foreground"
                            >
                              Reset link
                            </button>

                            {(canPromote(user) || canDemote(user)) && (
                              <button
                                onClick={() => handleRoleChange(user.id, user.role)}
                                title={user.role === 'ADMIN'
                                  ? 'Remove site admin access (cannot resolve bets or manage picks)'
                                  : 'Grant site admin access (can resolve bets, manage picks & invites)'}
                                className={`inline-flex h-7 items-center whitespace-nowrap rounded-md px-2 text-xs text-dim transition-colors hover:bg-raised hover:text-foreground ${user.role === 'ADMIN' ? 'hover:text-loss' : ''}`}
                              >
                                {user.role === 'ADMIN' ? 'Remove admin' : 'Make admin'}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12 text-dim">
            No users found matching &quot;{searchTerm}&quot;
          </div>
        )}
      </div>

      {selectedUser && showDetails && (
        <UserDetailsModal user={selectedUser} onClose={() => setShowDetails(false)} />
      )}

      {selectedUser && showResetLink && (
        <ResetLinkModal user={selectedUser} onClose={() => setShowResetLink(false)} />
      )}

      {selectedUser && showAdjustPoints && (
        <CorrectionModal
          user={selectedUser}
          onClose={() => {
            setShowAdjustPoints(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
