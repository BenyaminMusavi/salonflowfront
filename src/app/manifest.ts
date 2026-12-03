import type { MetadataRoute } from "next";
import { SITE_NAME, SITE_TAGLINE } from "@/shared/seo/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_TAGLINE,
    start_url: "/",
    scope: "/",
    display: "standalone",
    categories: ["lifestyle", "business"],
    prefer_related_applications: false,
    shortcuts: [{ name: "جستجوی سالن‌ها", url: "/search" }],
    dir: "rtl",
    lang: "fa",
    background_color: "#ffffff",
    theme_color: "#4fa39a",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
