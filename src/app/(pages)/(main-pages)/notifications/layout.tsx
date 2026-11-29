import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("اعلان‌ها");

export default function NotificationsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
