"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { registerSchema } from "@/lib/validations/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

// Same password rules as signing up, plus the two fields must match.
const resetSchema = z
  .object({
    password: registerSchema.shape.password,
    confirmPassword: z.string()
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"]
  });

type ResetInput = z.infer<typeof resetSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<ResetInput>({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (data: ResetInput) => {
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: data.password })
      });
      const result = await res.json();

      if (!res.ok) {
        setError(result.error || "Could not reset your password");
        setIsLoading(false);
        return;
      }

      router.push("/login?reset=true");
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && (
        <div role="alert" className="bg-loss/10 border border-loss/40 text-loss px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm text-dim">
          New password
        </label>
        <PasswordInput
          {...register("password")}
          id="password"
          autoComplete="new-password"
          aria-describedby="password-rules"
        />
        {errors.password && <p className="mt-1 text-sm text-loss">{errors.password.message}</p>}
        <p id="password-rules" className="mt-1.5 text-sm text-dim">
          At least 8 characters, with an letter, a lowercase letter, and a number.
        </p>
      </div>

      <div>
        <label htmlFor="confirmPassword" className="mb-1.5 block text-sm text-dim">
          Confirm new password
        </label>
        <PasswordInput {...register("confirmPassword")} id="confirmPassword" autoComplete="new-password" />
        {errors.confirmPassword && (
          <p className="mt-1 text-sm text-loss">{errors.confirmPassword.message}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="btn-primary h-11 w-full disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? "Saving" : "Save new password"}
      </button>

      <p className="text-center text-sm text-dim">
        <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
