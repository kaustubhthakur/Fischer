"use client";

import { AvatarUploader } from "@/components/profile/AvatarUploader";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { useAuth } from "@/context/AuthProvider";

export default function ProfilePage() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">Your profile</h1>

      <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
        <AvatarUploader user={user} />

        <dl className="grid gap-3 border-t border-gray-100 pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-gray-500">Email</dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <span className="break-all">{user.email}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  user.email_verified
                    ? "bg-green-50 text-green-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {user.email_verified ? "Verified" : "Not verified"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Member since</dt>
            <dd className="mt-0.5">
              {new Date(user.created_at).toLocaleDateString()}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="mb-4 font-medium">Edit details</h2>
        <ProfileForm key={user.id} user={user} />
      </section>
    </main>
  );
}