'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPoints } from '@/lib/utils/format';
import { UserDetailsModal } from './UserDetailsModal';
import { PointAdjustmentModal } from './PointAdjustmentModal';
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
      <div className="card p-4">
        <input
          type="text"
          placeholder="Search by username or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 bg-background border border-line rounded focus:border-primary focus:outline-none"
        />
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-background-light">
              <tr className="text-left text-dim text-sm">
                <th className="px-6 py-4">Username</th>
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Points</th>
                <th className="px-6 py-4">W/L</th>
                <th className="px-6 py-4">Win Rate</th>
                <th className="px-6 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredUsers.map((user) => {
                const isSuperAdminUser = user.email === 'admin@parlayofprinces.com';

                return (
                  <tr key={user.id} className="hover:bg-background-light transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{user.username}</span>
                        {isSuperAdminUser && (
                          <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded">
                            SUPER
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-dim">{user.email}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          user.role === 'ADMIN'
                            ? 'bg-secondary/20 text-secondary'
                            : 'bg-raised-strong text-soft'
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-primary font-bold">{formatPoints(user.totalPoints)}</span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className="text-green-500">{user.betsWon}</span> /{' '}
                      <span className="text-red-500">{user.betsLost}</span>
                    </td>
                    <td className="px-6 py-4 text-sm">{user.winRate}%</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            setSelectedUser(user);
                            setShowDetails(true);
                          }}
                          className="text-xs px-3 py-1 bg-background border border-line-strong rounded hover:border-primary transition-colors"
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
                              className="text-xs px-3 py-1 bg-background border border-line-strong rounded hover:border-primary transition-colors"
                            >
                              Adjust Points
                            </button>

                            <button
                              onClick={() => {
                                setSelectedUser(user);
                                setShowResetLink(true);
                              }}
                              className="text-xs px-3 py-1 bg-background border border-line-strong rounded hover:border-primary transition-colors whitespace-nowrap"
                            >
                              Reset Password
                            </button>

                            {(canPromote(user) || canDemote(user)) && (
                              <button
                                onClick={() => handleRoleChange(user.id, user.role)}
                                title={user.role === 'ADMIN'
                                  ? 'Remove site admin access (cannot resolve bets or manage picks)'
                                  : 'Grant site admin access (can resolve bets, manage picks & invites)'}
                                className={`text-xs px-3 py-1 rounded border transition-colors ${
                                  user.role === 'ADMIN'
                                    ? 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                                    : 'bg-secondary/20 border-secondary/50 text-secondary hover:bg-secondary/30'
                                }`}
                              >
                                {user.role === 'ADMIN' ? 'Remove Admin' : 'Make Site Admin'}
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
        <PointAdjustmentModal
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
