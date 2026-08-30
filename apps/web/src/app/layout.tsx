import { SiteHeader } from "@/components/site-header";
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
      <body className="min-h-screen antialiased">
        <UserStoreProvider>
          <SiteHeader />
          {children}
        </UserStoreProvider>
      </body>
    </html>
  );
}
