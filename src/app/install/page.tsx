import Link from "next/link";
import { privatePageMetadata, SITE_URL } from "@/shared/seo/site";
import { InstallGuide } from "./InstallGuide";

export const metadata = { ...privatePageMetadata(), title: "نصب صفا" };

export default function InstallPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-safe-area py-8">
      <Link href="/" className="inline-flex min-h-11 items-center self-start text-sm font-bold text-primary">صفحه اصلی صفا</Link>
      <h1 className="text-2xl font-bold">نصب صفا</h1>
      <InstallGuide siteUrl={SITE_URL} />
    </main>
  );
}
