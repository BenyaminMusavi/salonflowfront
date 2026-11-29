import { privatePageMetadata } from "@/shared/seo/site";
import AuthLayoutShell from "./AuthLayoutShell";

/** Sign-in / sign-up / password reset: never indexed. */
export const metadata = privatePageMetadata("ورود یا ثبت‌نام");

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AuthLayoutShell>{children}</AuthLayoutShell>;
}
