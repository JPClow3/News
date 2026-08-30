import { OutletsDirectory } from "@/components/outlets-directory";
import { BRAND_NAME } from "@/lib/brand";

export const metadata = {
  title: `Media Bias & Reliability Map | ${BRAND_NAME}`,
  description: "Interactive media bias spectrum and journalistic reliability directory for 24+ global news outlets.",
};

export default function OutletsPage() {
  return (
    <main className="mx-auto max-w-[1400px] px-4 pb-32 pt-6 sm:px-6 sm:pb-24 sm:pt-8">
      <OutletsDirectory />
    </main>
  );
}
