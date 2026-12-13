import { LoginForm } from "./LoginForm";

// Only allow redirects to paths on this site ("/bets"), never to another site ("//evil.com").
function safeCallbackUrl(value: string | undefined): string {
  if (value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) {
    return value;
  }
  return "/dashboard";
}

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ registered?: string; reset?: string; callbackUrl?: string }>;
}) {
  const { registered, reset, callbackUrl } = await searchParams;

  const notice =
    registered === "true"
      ? "Account created. Sign in to get started."
      : reset === "true"
        ? "Password updated. Sign in with your new password."
        : null;

  return <LoginForm notice={notice} callbackUrl={safeCallbackUrl(callbackUrl)} />;
}
