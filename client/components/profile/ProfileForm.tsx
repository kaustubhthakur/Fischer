"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/auth/Alert";
import { Field } from "@/components/auth/Field";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { useAuth } from "@/context/AuthProvider";
import { userApi } from "@/lib/user-api";
import type { User } from "@/types/auth";

const toForm = (user: User) => ({
  username: user.username,
  name: user.name,
  phone: user.phone ?? "",
  occupation: user.occupation,
  organization: user.organization ?? "",
});

export function ProfileForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [form, setForm] = useState(() => toForm(user));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const original = toForm(user);
  const dirty = (Object.keys(form) as (keyof typeof form)[]).some(
    (key) => form[key].trim() !== original[key]
  );

  const set =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setNotice(null);
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !dirty) return;

    if (!form.username.trim()) return setError("Username cannot be empty");
    if (!form.name.trim()) return setError("Name cannot be empty");
    if (!form.occupation.trim()) return setError("Occupation cannot be empty");

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await userApi.update(user.id, {
        username: form.username.trim(),
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        occupation: form.occupation.trim(),
        organization: form.organization.trim() || null,
      });

      setUser(res.user);
      setForm(toForm(res.user));
      setNotice("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <Field label="Username" name="username" value={form.username} onChange={set("username")} autoComplete="username" required />
      <Field label="Full name" name="name" value={form.name} onChange={set("name")} autoComplete="name" required />
      <Field label="Occupation" name="occupation" value={form.occupation} onChange={set("occupation")} required />
      <Field label="Organization" name="organization" value={form.organization} onChange={set("organization")} autoComplete="organization" />
      <Field label="Phone" name="phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />

      <SubmitButton type="submit" loading={busy} disabled={!dirty}>
        Save changes
      </SubmitButton>
    </form>
  );
}