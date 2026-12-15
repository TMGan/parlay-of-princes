'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface CreateLeagueForm {
  name: string;
  description: string;
  isPublic: boolean;
  maxMembers: number;
}

export default function CreateLeaguePage() {
  const router = useRouter();

  const [form, setForm] = useState<CreateLeagueForm>({
    name: '',
    description: '',
    isPublic: false,
    maxMembers: 20,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const updateForm = (updates: Partial<CreateLeagueForm>) =>
    setForm((prev) => ({ ...prev, ...updates }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    if (form.name.trim().length < 3) {
      setError('League name must be at least 3 characters');
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/leagues/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          isPublic: form.isPublic,
          maxMembers: form.maxMembers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create league');
      }

      router.push(`/leagues/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-8">
      <header>
        <h1 className="font-display text-[32px] font-bold uppercase leading-none tracking-wide">Create a league</h1>
        <p className="mt-1.5 text-sm text-dim">You get a join code to send to friends</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-loss/40 px-4 py-3 text-sm text-loss" role="alert">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm text-dim">
            Name
          </label>
          <input
            id="name"
            type="text"
            value={form.name}
            onChange={(e) => updateForm({ name: e.target.value })}
            placeholder="Sunday regulars"
            maxLength={50}
            className="input w-full"
            required
            aria-required="true"
          />
          <p className="mt-1 text-right font-mono text-[11px] text-faint">{form.name.length}/50</p>
        </div>

        <div>
          <label htmlFor="description" className="mb-1.5 block text-sm text-dim">
            Description <span className="text-faint">optional</span>
          </label>
          <textarea
            id="description"
            value={form.description}
            onChange={(e) => updateForm({ description: e.target.value })}
            placeholder="House rules, rivalries, inside jokes"
            rows={3}
            maxLength={200}
            className="input w-full resize-none"
          />
          <p className="mt-1 text-right font-mono text-[11px] text-faint">{form.description.length}/200</p>
        </div>

        <div>
          <label htmlFor="maxMembers" className="mb-1.5 block text-sm text-dim">
            Seats
          </label>
          <select
            id="maxMembers"
            value={form.maxMembers}
            onChange={(e) => updateForm({ maxMembers: parseInt(e.target.value) })}
            className="input w-full"
          >
            {[5, 10, 15, 20, 25, 30].map((n) => (
              <option key={n} value={n}>
                {n} players
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={form.isPublic}
              onChange={(e) => updateForm({ isPublic: e.target.checked })}
              className="mt-1 accent-[var(--brass)]"
            />
            <div>
              <span className="text-sm">Public</span>
              <p className="text-xs text-dim mt-1">
                Anyone with the code gets straight in. Leave it off to approve each request.
              </p>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="h-10 rounded-lg px-4 text-sm text-dim transition-colors hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || form.name.trim().length < 3}
            className="btn-primary h-10 px-5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="animate-spin" size={16} />
                Creating
              </span>
            ) : (
              'Create league'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
