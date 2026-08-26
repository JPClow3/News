import { OutletsDirectory } from "@/components/outlets-directory";

export const metadata = {
  title: "Media Bias & Reliability Spectrum | News Intelligence",
  description: "Interactive media bias spectrum and journalistic reliability directory for 24+ global news outlets.",
};

export default function OutletsPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-6 sm:pt-8">
      <OutletsDirectory />
    </main>
  );
}
