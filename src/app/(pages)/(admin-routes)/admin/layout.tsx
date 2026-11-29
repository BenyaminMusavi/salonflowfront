import AdminLayoutClient from "./AdminLayoutClient";
import { privatePageMetadata } from "@/shared/seo/site";

export const dynamic = "force-dynamic";

/** Platform admin: never indexed. */
export const metadata = privatePageMetadata("مدیریت صفا");

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
