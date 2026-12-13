import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthProvider";
import "./globals.css";

export const metadata = {
  title: "Fischer",
  description: "Visual knowledge mapping",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}