import { api } from "./api";
import type { UpdateProfileInput, User } from "@/types/auth";

interface UserResponse {
  success: boolean;
  message?: string;
  user: User;
}

export const userApi = {
  update: (id: string, input: UpdateProfileInput) =>
    api<UserResponse>(`/user/${id}`, { method: "PATCH", body: input }),

  uploadAvatar: (id: string, file: File) => {
    const form = new FormData();
    form.append("profile_picture", file);

    return api<UserResponse>(`/user/${id}/profile-picture`, {
      method: "PUT",
      body: form,
    });
  },
};