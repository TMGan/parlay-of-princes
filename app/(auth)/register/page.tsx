"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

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
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="font-heading text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Join the Arena
          </h1>
          <p className="mt-2 text-dim">Create your account</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {error && (
            <div role="alert" className="bg-accent/10 border border-accent text-accent px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="inviteCode" className="block text-sm font-medium mb-2">
              Invite Code
            </label>
            <input
              {...register("inviteCode")}
              type="text"
              id="inviteCode"
              autoComplete="off"
              className="input w-full uppercase placeholder:normal-case"
              placeholder="Enter your invite code"
            />
            {errors.inviteCode && (
              <p className="mt-1 text-sm text-accent">{errors.inviteCode.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="username" className="block text-sm font-medium mb-2">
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
              <p className="mt-1 text-sm text-accent">{errors.username.message}</p>
            )}
          </div>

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
            <label htmlFor="password" className="block text-sm font-medium mb-2">
              Password
            </label>
            <PasswordInput
              {...register("password")}
              id="password"
              autoComplete="new-password"
              aria-describedby="password-rules"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-accent">{errors.password.message}</p>
            )}
            <p id="password-rules" className="mt-1.5 text-sm text-dim">
              At least 8 characters, with an uppercase letter, a lowercase letter, and a number.
            </p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Creating Account..." : "Create Account"}
          </button>

          <p className="text-center text-sm text-dim">
            Already have an account?{" "}
            <Link href="/login" className="text-secondary hover:text-secondary-light">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
