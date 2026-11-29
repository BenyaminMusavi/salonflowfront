import { privatePageMetadata } from "@/shared/seo/site";

/** Per-user page (also every sub-route): never indexed. */
export const metadata = privatePageMetadata("کیف پول");

export default function WalletLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
