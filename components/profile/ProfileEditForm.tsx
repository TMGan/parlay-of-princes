'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ChevronDown, ChevronUp, CheckCircle } from 'lucide-react';

type Section = 'username' | 'password' | null;

export function ProfileEditForm({ currentUsername }: { currentUsername: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<Section>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Shared
  const [currentPassword, setCurrentPassword] = useState('');

  // Username
  const [newUsername, setNewUsername] = useState('');

  // Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const toggle = (section: Section) => {
    setOpen((prev) => (prev === section ? null : section));
    setError('');
    setSuccess('');
    setCurrentPassword('');
    setNewUsername('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (open === 'password' && newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          ...(open === 'username' ? { newUsername } : { newPassword }),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');

      setSuccess(open === 'username' ? 'Username updated' : 'Password updated');
      setOpen(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>

      {success && (
        <div className="flex items-center gap-2 px-4 py-3 text-sm text-win">
          <CheckCircle size={16} strokeWidth={1.5} />
          {success}
        </div>
      )}

      {/* Change Username */}
      <div>
        <button
          type="button"
          onClick={() => toggle('username')}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-raised"
        >
          <div>
            <p className="text-sm">Username</p>
            <p className="font-mono text-xs text-faint">{currentUsername}</p>
          </div>
          {open === 'username' ? <ChevronUp size={16} strokeWidth={1.5} className="text-faint" /> : <ChevronDown size={16} strokeWidth={1.5} className="text-faint" />}
        </button>

        {open === 'username' && (
          <form onSubmit={handleSubmit} className="space-y-4 border-t border-line px-4 pb-4 pt-4">
            {error && <p className="text-sm text-loss">{error}</p>}
            <div>
              <label className="mb-1.5 block text-sm text-dim">New username</label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="e.g. king_james"
                minLength={3}
                maxLength={30}
                required
                className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
              />
              <p className="text-xs text-faint mt-1">Letters, numbers, underscores and hyphens only</p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-dim">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Confirm your password"
                required
                className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
              />
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary h-10 w-full disabled:opacity-50">
              {isSubmitting ? <span className="flex items-center justify-center gap-2"><Loader2 className="animate-spin" size={16} />Saving...</span> : 'Update Username'}
            </button>
          </form>
        )}
      </div>

      {/* Change Password */}
      <div>
        <button
          type="button"
          onClick={() => toggle('password')}
          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-raised"
        >
          <div>
            <p className="text-sm">Password</p>
            <p className="font-mono text-xs text-faint">••••••••</p>
          </div>
          {open === 'password' ? <ChevronUp size={16} strokeWidth={1.5} className="text-faint" /> : <ChevronDown size={16} strokeWidth={1.5} className="text-faint" />}
        </button>

        {open === 'password' && (
          <form onSubmit={handleSubmit} className="space-y-4 border-t border-line px-4 pb-4 pt-4">
            {error && <p className="text-sm text-loss">{error}</p>}
            <div>
              <label className="mb-1.5 block text-sm text-dim">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Your current password"
                required
                className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-dim">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
                className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-dim">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                minLength={8}
                required
                className="w-full px-4 py-2 bg-background border border-line rounded focus:border-brass focus:outline-none"
              />
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary h-10 w-full disabled:opacity-50">
              {isSubmitting ? <span className="flex items-center justify-center gap-2"><Loader2 className="animate-spin" size={16} />Saving...</span> : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
