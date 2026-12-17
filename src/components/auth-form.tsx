"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field } from "@/components/field";
import { useApiForm } from "@/lib/use-api-form";
import { loginSchema, registerSchema } from "@/lib/validation/auth";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { fields, isSaving, submit } = useApiForm();
  const router = useRouter();
  const isRegister = mode === "register";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = {
      name: isRegister ? formData.get("name") : undefined,
      email: formData.get("email"),
      password: formData.get("password"),
    };
    const result = await submit(isRegister ? registerSchema : loginSchema, values, {
      method: "POST",
      path: `/api/auth/${mode}`,
      success: isRegister ? "Account created." : "Welcome back.",
    });
    if (result) {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-sm">
      <h1 className="mb-6 text-xl font-semibold">{isRegister ? "Create an account" : "Log in"}</h1>
      <form onSubmit={handleSubmit} noValidate className="card space-y-4">
        {isRegister && (
          <Field label="Name" error={fields?.name}>
            <input name="name" className="input" autoComplete="name" aria-invalid={!!fields?.name} />
          </Field>
        )}
        <Field label="Email" error={fields?.email}>
          <input name="email" type="email" className="input" autoComplete="email" aria-invalid={!!fields?.email} />
        </Field>
        <Field label="Password" error={fields?.password}>
          <input
            name="password"
            type="password"
            className="input"
            autoComplete={isRegister ? "new-password" : "current-password"}
            aria-invalid={!!fields?.password}
          />
        </Field>
        {isRegister && (
          <p className="text-xs text-gray-500">
            At least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.
          </p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={isSaving}>
          {isSaving ? "Please wait..." : isRegister ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-gray-600">
        {isRegister ? "Already have an account? " : "New here? "}
        <Link href={isRegister ? "/login" : "/register"} className="underline">
          {isRegister ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
