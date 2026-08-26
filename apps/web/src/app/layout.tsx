import { SiteHeader } from "@/components/site-header";
import { UserStoreProvider } from "@/lib/user-store";
import "./globals.css";

export const metadata = {
  title: "News — Topic Intelligence",
  description: "Continuous evolving models, daily deltas, clustered developments, and transparent multi-dimensional bias analyses.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <UserStoreProvider>
          <SiteHeader />
          {children}
        </UserStoreProvider>
      </body>
    </html>
  );
}
