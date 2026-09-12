import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/lib/brand";
import { UserStoreProvider } from "@/lib/user-store";
import "./globals.css";

export const metadata = {
  title: `${BRAND_NAME} — Living Briefings`,
  description: BRAND_DESCRIPTION,
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased flex flex-col justify-between">
        <UserStoreProvider>
          <a href="#main-content" className="sr-only fixed left-4 top-3 z-[100] rounded-lg bg-[var(--card)] p-3 text-sm text-[var(--foreground)] shadow-lg focus:not-sr-only">Skip to content</a>
          <SiteHeader />
          <div id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">{children}</div>
          <SiteFooter />
        </UserStoreProvider>
      </body>
    </html>
  );
}
