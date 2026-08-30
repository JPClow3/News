import {
  Dna,
  Flag,
  FlaskConical,
  Globe2,
  Landmark,
  Leaf,
  Laptop,
  Microchip,
  Orbit,
  Satellite,
  ScrollText,
  Ship,
  CirclePlus,
  SunMedium,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  bot: ScrollText,
  cpu: Microchip,
  dna: Dna,
  flag: Flag,
  "flask-conical": FlaskConical,
  "globe-2": Globe2,
  landmark: Landmark,
  leaf: Leaf,
  laptop: Laptop,
  rocket: Orbit,
  satellite: Satellite,
  ship: Ship,
  sparkles: CirclePlus,
  zap: SunMedium,
};

const TOPIC_ICONS: Record<string, keyof typeof ICONS> = {
  "russia-ukraine-war": "flag",
  "ai-regulation": "bot",
  "clean-energy-transition": "zap",
  "semiconductor-supply-chain": "cpu",
  "commercial-space-race": "rocket",
  "crispr-gene-editing": "dna",
};

const LEGACY_ICONS: Record<string, keyof typeof ICONS> = {
  "🇺🇦": "flag",
  "🤖": "bot",
  "⚡": "zap",
  "🪙": "cpu",
  "🚀": "rocket",
  "🧬": "dna",
  "🌐": "globe-2",
  "🛰️": "satellite",
  "🌿": "leaf",
  "🏛️": "landmark",
  "💻": "laptop",
  "🚢": "ship",
  "🧪": "flask-conical",
};

export const TOPIC_ICON_OPTIONS: Array<{
  value: keyof typeof ICONS;
  label: string;
  Icon: LucideIcon;
}> = [
  { value: "globe-2", label: "Global", Icon: Globe2 },
  { value: "bot", label: "Regulation", Icon: ScrollText },
  { value: "zap", label: "Energy", Icon: SunMedium },
  { value: "cpu", label: "Systems", Icon: Microchip },
  { value: "rocket", label: "Space", Icon: Orbit },
  { value: "dna", label: "Biology", Icon: Dna },
  { value: "flag", label: "Geopolitics", Icon: Flag },
  { value: "landmark", label: "Institutions", Icon: Landmark },
  { value: "leaf", label: "Nature", Icon: Leaf },
  { value: "satellite", label: "Signals", Icon: Satellite },
  { value: "flask-conical", label: "Research", Icon: FlaskConical },
  { value: "ship", label: "Trade", Icon: Ship },
];

export function TopicIcon({
  slug,
  icon,
  className,
}: {
  slug?: string;
  icon?: string;
  className?: string;
}) {
  const iconKey =
    (slug && TOPIC_ICONS[slug]) ||
    (icon && (ICONS[icon] ? icon : LEGACY_ICONS[icon])) ||
    "globe-2";
  const Icon = ICONS[iconKey] ?? Globe2;

  return <Icon className={cn("size-4 shrink-0 stroke-[1.8]", className)} aria-hidden />;
}
