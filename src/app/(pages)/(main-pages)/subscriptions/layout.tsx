import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("اشتراک");

export default function SubscriptionsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
