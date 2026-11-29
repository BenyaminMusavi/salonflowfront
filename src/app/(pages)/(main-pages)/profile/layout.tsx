import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("پروفایل");

export default function ProfileLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
