'use client';

import { formatDateET } from '@/lib/utils/format';

interface InviteCode {
  id: string;
  code: string;
  isActive: boolean;
  createdAt: Date;
  usedAt: Date | null;
  usedByUser: { username: string } | null;
}

export function InviteCodeList({ codes }: { codes: InviteCode[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-faint">
            <th className="px-4 py-2.5 font-normal">Code</th>
            <th className="px-4 py-2.5 font-normal">Status</th>
            <th className="px-4 py-2.5 font-normal">Used by</th>
            <th className="px-4 py-2.5 font-normal">Created</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {codes.map((code) => (
            <tr key={code.id}>
              <td className="px-4 py-3 font-mono tracking-wider">{code.code}</td>
              <td className="px-4 py-3">
                {code.isActive ? (
                  <span className="flex items-center gap-2 text-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                    Unused
                  </span>
                ) : (
                  <span className="text-faint">Used</span>
                )}
              </td>
              <td className="px-4 py-3 text-dim">{code.usedByUser?.username || "-"}</td>
              <td className="px-4 py-3 font-mono text-xs text-faint">
                {formatDateET(code.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
