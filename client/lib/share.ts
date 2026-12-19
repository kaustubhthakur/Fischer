export type SharePermission = "view" | "edit";

export const SHARE_PERMISSIONS: SharePermission[] = ["view", "edit"];

export interface ShareUser {
  id: string | number;
  username: string;
  name: string | null;
  profile_picture: string | null;
  occupation: string | null;
  organization: string | null;
}

export interface NoteShare extends ShareUser {
  permission: SharePermission;
  shared_at: string;
}

export interface ShareTarget extends ShareUser {
  is_connection: boolean;
}

export interface LinkPayload {
  share_token: string;
  share_url: string;
}
