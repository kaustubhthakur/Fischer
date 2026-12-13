"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/auth/Alert";
import { useAuth } from "@/context/AuthProvider";
import { AVATAR_ACCEPT, validateAvatar } from "@/lib/files";
import { userApi } from "@/lib/user-api";
import type { User } from "@/types/auth";
import { Avatar } from "./Avatar";

export function AvatarUploader({ user }: { user: User }) {
  const { setUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (list: FileList | null) => {
    const file = list?.[0];

    if (input.current) input.current.value = "";

    if (!file) return;

    const problem = validateAvatar(file);

    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const res = await userApi.uploadAvatar(user.id, file);
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4">
        <div className={busy ? "opacity-50" : undefined}>
          <Avatar user={user} size={72} />
        </div>

        <div>
          <input
            ref={input}
            type="file"
            accept={AVATAR_ACCEPT}
            onChange={(e) => pick(e.target.files)}
            className="hidden"
            id="avatar-input"
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100 disabled:opacity-60"
          >
            {busy ? "Uploading..." : "Change photo"}
          </button>
          <p className="mt-1 text-xs text-gray-500">JPEG, PNG or WebP, up to 5 MB.</p>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
    </div>
  );
}