import Link from "next/link";
import type { ReactNode } from "react";
import { businessPages } from "@/shared/seo/businessSeo";
import { RouteAddress } from "@/shared/data/routeAddress";

export default function BusinessLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pb-32 pt-24">
      <nav aria-label="راهنمای پنل سالن" className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-primary">
        <Link href={businessPages.overview.path}>معرفی صفا</Link>
        <Link href={businessPages.features.path}>امکانات</Link>
        <Link href={businessPages.pricing.path}>تعرفهٔ اشتراک</Link>
        <Link href={RouteAddress.GUIDES.BASE}>راهنماها</Link>
      </nav>
      {children}
    </div>
  );
}
