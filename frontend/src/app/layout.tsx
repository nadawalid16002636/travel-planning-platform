import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
import "./p1.css";
import "./p4.css";

export const metadata: Metadata = {
  title: {
    default: "Tripwise | Find a stay that feels right",
    template: "%s | Tripwise",
  },
  description:
    "Discover considered stays, compare available rooms, and plan your next trip with Tripwise.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
