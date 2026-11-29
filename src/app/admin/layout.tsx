import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { fontVars } from "../fonts";
import "../globals.css";

// The admin area must never be indexed by search engines.
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

// Root layout of the admin tree (the public site has its own under [lang]).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning className={`${fontVars} h-full antialiased`}>
      <body className="min-h-full" suppressHydrationWarning>
        <div className="dark min-h-dvh bg-background text-foreground">
          {children}
          <Toaster richColors position="top-center" />
        </div>
      </body>
    </html>
  );
}
