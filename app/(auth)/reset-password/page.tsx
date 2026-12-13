import Link from "next/link";
import { ResetPasswordForm } from "./ResetPasswordForm";

export default async function ResetPasswordPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="font-heading text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            New Password
          </h1>
          <p className="mt-2 text-dim">Choose a new password for your account</p>
        </div>

        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-dim">
              This page needs a reset link. Ask the Parlay of Princes admin to send you one.
            </p>
            <Link href="/login" className="text-secondary hover:text-secondary-light text-sm">
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
