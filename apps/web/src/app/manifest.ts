import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "News — Topic Intelligence",
    short_name: "News",
    description:
      "Live topic briefings with multi-dimensional bias analysis for every article.",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0b",
    theme_color: "#0a0a0b",
  };
}
