import { api } from "./api";
import type {
  LoginResponse,
  RegisterInput,
  User,
  VerifyOtpResponse,
} from "@/types/auth";

export const authApi = {
  register: (input: RegisterInput) =>
    api<{ success: boolean; user: User }>("/auth/register", {
      method: "POST",
      body: input,
    }),

  login: (email: string, password: string) =>
    api<LoginResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),

  sendOtp: (userId: string) =>
    api<{ success: boolean }>("/auth/send-otp", {
      method: "POST",
      body: { userId, method: "email" },
    }),

  verifyOtp: (userId: string, otp: string) =>
    api<VerifyOtpResponse>("/auth/verify-otp", {
      method: "POST",
      body: { userId, otp, method: "email" },
    }),

  logout: () => api<{ success: boolean }>("/auth/logout", { method: "POST" }),

  me: () => api<{ user: User }>("/user/me"),
};