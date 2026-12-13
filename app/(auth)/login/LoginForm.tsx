"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

interface LoginFormProps {
  notice: string | null;
  callbackUrl: string;
}

export function LoginForm({ notice, callbackUrl }: LoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false
      });

      if (result?.error) {
        setError("Invalid email or password");
        setIsLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="font-heading text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Parlay of Princes
          </h1>
          <p className="mt-2 text-dim">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {notice && !error && (
            <div role="status" className="bg-win/10 border border-win/40 text-win px-4 py-3 rounded-xl text-sm">
              {notice}
            </div>
          )}

          {error && (
            <div role="alert" className="bg-accent/10 border border-accent text-accent px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-2">
              Email
            </label>
            <input
              {...register("email")}
              type="email"
              id="email"
              autoComplete="email"
              className="input w-full"
              placeholder="you@example.com"
            />
            {errors.email && <p className="mt-1 text-sm text-accent">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="password" className="block text-sm font-medium">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowForgotHelp((v) => !v)}
                className="text-sm text-dim hover:text-foreground"
                aria-expanded={showForgotHelp}
              >
                Forgot password?
              </button>
            </div>
            <PasswordInput {...register("password")} id="password" autoComplete="current-password" />
            {errors.password && (
              <p className="mt-1 text-sm text-accent">{errors.password.message}</p>
            )}
            {showForgotHelp && (
              <p className="mt-2 text-sm text-dim">
                Ask the Parlay of Princes admin to send you a password reset link. It works for one
                hour.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Signing in..." : "Sign In"}
          </button>

          <p className="text-center text-sm text-dim">
            {"Don't have an account?"}{" "}
            <Link href="/register" className="text-secondary hover:text-secondary-light">
              Register here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
