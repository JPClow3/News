export type PublicationVisual = {
  src: string;
  alt: string;
};

const PUBLICATION_VISUALS: Record<string, PublicationVisual> = {
  "reuters.com": {
    src: "/news-visuals/reuters-front-page.png",
    alt: "Monochrome newspaper page with a restrained orange editorial mark",
  },
  "wsj.com": {
    src: "/news-visuals/wsj-front-page.png",
    alt: "Monochrome broadsheet newspaper page with dense editorial columns",
  },
  "nytimes.com": {
    src: "/news-visuals/nation-front-page.png",
    alt: "Warm ivory current-affairs newspaper page with a coral editorial accent",
  },
  "foxnews.com": {
    src: "/news-visuals/wsj-front-page.png",
    alt: "Monochrome broadsheet newspaper page with dense editorial columns",
  },
};

const FALLBACK_VISUAL: PublicationVisual = {
  src: "/news-visuals/nation-front-page.png",
  alt: "Warm ivory current-affairs newspaper page with a coral editorial accent",
};

export function getPublicationVisual(domain: string): PublicationVisual {
  return PUBLICATION_VISUALS[domain] ?? FALLBACK_VISUAL;
}
