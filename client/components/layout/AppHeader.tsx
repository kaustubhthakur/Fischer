"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthProvider";
import { Avatar } from "@/components/profile/Avatar";

const links = [
  { href: "/notes", label: "Notes" },
  { href: "/notes/new", label: "New note" },
];

export function AppHeader() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="text-lg font-semibold">
            Fischer
          </Link>
          <nav className="flex gap-4 text-sm">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={
                  pathname === link.href
                    ? "font-medium text-indigo-600"
                    : "text-gray-600 hover:text-gray-900"
                }
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {user && (
            <Link href="/profile" className="flex items-center gap-2" aria-label="Your profile">
              <Avatar user={user} size={32} />
              <span className="hidden text-gray-700 sm:inline">{user.name}</span>
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-100"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}