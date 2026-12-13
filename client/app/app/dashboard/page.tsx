"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthProvider";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Hi, {user?.name}</h1>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-100"
        >
          Log out
        </button>
      </div>
      <p className="mt-2 text-sm text-gray-600">Your notes and map will live here.</p>
    </main>
  );
}