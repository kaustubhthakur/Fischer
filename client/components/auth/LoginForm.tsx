"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@/lib/api";
import { authApi } from "@/lib/auth-api";
import { safeRedirect } from "@/lib/utils";
import { useAuth } from "@/context/AuthProvider";
import { useCountdown } from "@/hooks/useCountdown";
import { Alert } from "./Alert";
import { AuthCard } from "./AuthCard";
import { Field } from "./Field";
import { SubmitButton } from "./SubmitButton";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 90;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, setUser } = useAuth();
  const next = safeRedirect(params.get("next"));

  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    params.get("registered") ? "Account created. Log in to verify your email." : null
  );
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useCountdown();

  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  const showError = (err: unknown) => {
    if (err instanceof ApiError && err.status === 429 && err.retryAfter) {
      setError(`Too soon. Try again in ${err.retryAfter}s.`);
      return;
    }

    setError(err instanceof Error ? err.message : "Something went wrong");
  };

  const submitCredentials = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await authApi.login(email.trim(), password);
      setUserId(res.userId);
      setStep("otp");
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code: string) => {
    if (!userId || busy) return;

    setBusy(true);
    setError(null);

    try {
      const res = await authApi.verifyOtp(userId, code);
      setUser(res.user);
      router.replace(next);
    } catch (err) {
      setOtp("");
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const onOtpChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, OTP_LENGTH);
    setOtp(digits);

    if (digits.length === OTP_LENGTH) void verify(digits);
  };

  const resend = async () => {
    if (!userId || cooldown > 0 || busy) return;

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      await authApi.sendOtp(userId);
      setCooldown(RESEND_SECONDS);
      setNotice("A new code was sent to your email.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 429 && err.retryAfter) {
        setCooldown(err.retryAfter);
      }
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  if (step === "otp") {
    return (
      <AuthCard
        title="Check your email"
        subtitle={`We sent a 6-digit code to ${email.trim()}. It expires in 5 minutes.`}
        footer={
          <button
            type="button"
            onClick={() => {
              setStep("credentials");
              setOtp("");
              setError(null);
              setNotice(null);
            }}
            className="font-medium text-indigo-600 hover:underline"
          >
            Use a different account
          </button>
        }
      >
        {error && <Alert>{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}

        <Field
          label="Verification code"
          name="otp"
          value={otp}
          onChange={(e) => onOtpChange(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={OTP_LENGTH}
          placeholder="123456"
          disabled={busy}
          autoFocus
        />

        <SubmitButton
          type="button"
          loading={busy}
          disabled={otp.length !== OTP_LENGTH}
          onClick={() => verify(otp)}
        >
          Verify and continue
        </SubmitButton>

        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0 || busy}
          className="w-full text-sm font-medium text-indigo-600 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to your Fischer workspace."
      footer={
        <>
          New to Fischer?{" "}
          <Link href="/register" className="font-medium text-indigo-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <form onSubmit={submitCredentials} className="space-y-4">
        <Field
          label="Email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <Field
          label="Password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        <SubmitButton type="submit" loading={busy}>
          Continue
        </SubmitButton>
      </form>
    </AuthCard>
  );
}