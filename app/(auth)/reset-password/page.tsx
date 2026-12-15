import Link from "next/link";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { AuthHeader } from "@/components/ui/AuthHeader";

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm space-y-8">
        <AuthHeader title="New password" subtitle="Choose a new password for your account" />

        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-dim">
              This page needs a reset link. Ask the Parlay of Princes admin to send you one.
            </p>
            <Link href="/login" className="text-foreground underline-offset-4 hover:underline text-sm">
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
