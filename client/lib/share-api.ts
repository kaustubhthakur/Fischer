import type {
  LinkPayload,
  NoteShare,
  SharePermission,
  ShareTarget,
} from "@/types/share";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
const NOTES = `${API_URL}/notes`;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const res = await fetch(`${NOTES}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body?.error ?? res.statusText ?? "Request failed", res.status);
  }
  return body as T;
}


export async function searchShareTargets(
  q: string,
  signal?: AbortSignal
): Promise<ShareTarget[]> {
  const { users } = await request<{ users: ShareTarget[] }>(
    `/share-targets?q=${encodeURIComponent(q)}`,
    { signal }
  );
  return users;
}

export async function listShares(noteId: string | number): Promise<NoteShare[]> {
  const { shares } = await request<{ shares: NoteShare[] }>(
    `/${noteId}/shares`
  );
  return shares;
}

export async function shareWithUser(
  noteId: string | number,
  userId: string | number,
  permission: SharePermission
): Promise<NoteShare> {
  const { share } = await request<{
    share: {
      permission: SharePermission;
      created_at: string;
      user: NoteShare;
    };
  }>(`/${noteId}/shares`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId, permission }),
  });

  return { ...share.user, permission: share.permission, shared_at: share.created_at };
}

export function removeShare(
  noteId: string | number,
  userId: string | number
): Promise<void> {
  return request<void>(`/${noteId}/shares/${userId}`, { method: "DELETE" });
}

export function leaveShare(noteId: string | number): Promise<void> {
  return request<void>(`/${noteId}/leave`, { method: "DELETE" });
}


export function enableLink(noteId: string | number): Promise<LinkPayload> {
  return request<LinkPayload>(`/${noteId}/link`, { method: "POST" });
}

export function regenerateLink(noteId: string | number): Promise<LinkPayload> {
  return request<LinkPayload>(`/${noteId}/link/regenerate`, { method: "POST" });
}

export function disableLink(noteId: string | number): Promise<void> {
  return request<void>(`/${noteId}/link`, { method: "DELETE" });
}