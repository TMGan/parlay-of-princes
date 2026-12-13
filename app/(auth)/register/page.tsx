"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AuthHeader } from "@/components/ui/AuthHeader";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema)
  });

  const onSubmit = async (data: RegisterInput) => {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Registration failed");
        setIsLoading(false);
        return;
      }

      router.push("/login?registered=true");
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm space-y-8">
        <AuthHeader title="Join the league" subtitle="You need an invite code from a league admin" />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {error && (
            <div role="alert" className="bg-loss/10 border border-loss/40 text-loss px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="inviteCode" className="mb-1.5 block text-sm text-dim">
              Invite code
            </label>
            <input
              {...register("inviteCode")}
              type="text"
              id="inviteCode"
              autoComplete="off"
              className="input w-full placeholder:normal-case"
              placeholder="Enter your invite code"
            />
            {errors.inviteCode && (
              <p className="mt-1 text-sm text-loss">{errors.inviteCode.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="username" className="mb-1.5 block text-sm text-dim">
              Username
            </label>
            <input
              {...register("username")}
              type="text"
              id="username"
              autoComplete="username"
              className="input w-full"
              placeholder="PrinceBetter"
            />
            {errors.username && (
              <p className="mt-1 text-sm text-loss">{errors.username.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm text-dim">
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
            {errors.email && <p className="mt-1 text-sm text-loss">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm text-dim">
              Password
            </label>
            <PasswordInput
              {...register("password")}
              id="password"
              autoComplete="new-password"
              aria-describedby="password-rules"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-loss">{errors.password.message}</p>
            )}
            <p id="password-rules" className="mt-1.5 text-sm text-dim">
              At least 8 characters, with an letter, a lowercase letter, and a number.
            </p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary h-11 w-full disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Creating account" : "Create account"}
          </button>

          <p className="text-center text-sm text-dim">
            Already have an account?{" "}
            <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
