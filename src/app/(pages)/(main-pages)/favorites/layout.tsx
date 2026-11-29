import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("علاقه‌مندی‌ها");

export default function FavoritesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
