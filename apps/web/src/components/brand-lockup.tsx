import Image from "next/image";
import { BRAND_NAME } from "@/lib/brand";

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`relative inline-block overflow-hidden ${className}`} aria-hidden="true">
      <Image
        src="/brand/signal-ledger-mark.svg"
        alt=""
        fill
        sizes="48px"
        aria-hidden="true"
        className="object-contain"
        priority
      />
    </span>
  );
}

export function BrandLockup({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  if (compact) return <BrandMark className={`size-8 ${className}`} />;

  return (
    <Image
      src="/brand/signal-ledger-lockup.svg"
      alt={BRAND_NAME}
      width={250}
      height={48}
      className={`h-8 w-auto ${className}`}
      priority
    />
  );
}
