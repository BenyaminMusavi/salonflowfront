import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("نوبت‌های من");

export default function ReservationLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
