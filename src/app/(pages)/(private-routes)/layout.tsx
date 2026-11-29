import { privatePageMetadata } from "@/shared/seo/site";
import PrivateRoutesShell from "./PrivateRoutesShell";

/** Salon panel + onboarding: signed-in only, never indexed. */
export const metadata = privatePageMetadata("پنل سالن");

export default function PrivateRoutesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <PrivateRoutesShell>{children}</PrivateRoutesShell>;
}
