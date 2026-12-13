"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/auth-api";
import { Alert } from "./Alert";
import { AuthCard } from "./AuthCard";
import { Field } from "./Field";
import { SubmitButton } from "./SubmitButton";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initialForm = {
  username: "",
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  occupation: "",
  organization: "",
  phone: "",
};

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set =
    (key: keyof typeof initialForm) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const validate = () => {
    if (!form.username.trim()) return "Username is required";
    if (!form.name.trim()) return "Name is required";
    if (!EMAIL_REGEX.test(form.email.trim())) return "Enter a valid email";
    if (form.password.length < 8) return "Password must be at least 8 characters";
    if (form.password !== form.confirmPassword) return "Passwords do not match";
    if (!form.occupation.trim()) return "Occupation is required";
    return null;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const problem = validate();

    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await authApi.register({
        username: form.username.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        occupation: form.occupation.trim(),
        organization: form.organization.trim() || undefined,
        phone: form.phone.trim() || undefined,
      });

      router.push("/login?registered=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start mapping what you know."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}

      <form onSubmit={submit} className="space-y-4">
        <Field label="Username" name="username" value={form.username} onChange={set("username")} autoComplete="username" required />
        <Field label="Full name" name="name" value={form.name} onChange={set("name")} autoComplete="name" required />
        <Field label="Email" name="email" type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        <Field label="Password" name="password" type="password" value={form.password} onChange={set("password")} autoComplete="new-password" hint="At least 8 characters" required />
        <Field label="Confirm password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={set("confirmPassword")} autoComplete="new-password" required />
        <Field label="Occupation" name="occupation" value={form.occupation} onChange={set("occupation")} required />
        <Field label="Organization (optional)" name="organization" value={form.organization} onChange={set("organization")} autoComplete="organization" />
        <Field label="Phone (optional)" name="phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />

        <SubmitButton type="submit" loading={busy}>
          Create account
        </SubmitButton>
      </form>
    </AuthCard>
  );
}