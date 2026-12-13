export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string | null;
  occupation: string;
  organization: string | null;
  profile_picture: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  onboarding_completed: boolean;
  created_at: string;
}

export interface RegisterInput {
  username: string;
  name: string;
  email: string;
  password: string;
  occupation: string;
  organization?: string;
  phone?: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  userId: string;
  method: "email";
}

export interface VerifyOtpResponse {
  success: boolean;
  message: string;
  user: User;
}

export interface UpdateProfileInput {
  username: string;
  name: string;
  phone: string | null;
  occupation: string;
  organization: string | null;
}