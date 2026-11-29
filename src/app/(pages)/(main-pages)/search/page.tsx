import { Suspense } from "react";
import type { Metadata } from "next";
import SearchView from "@/app/(pages)/(main-pages)/search/SearchView";

/**
 * One indexable search URL. Filters, sort, view and text search live in the query string and are
 * applied in the browser, so every `/search?…` serves the same initial HTML — the canonical
 * folds them all into `/search` instead of letting each combination compete in results.
 */
export const metadata: Metadata = {
  title: "جستجوی سالن‌های زیبایی و پیرایش",
  description:
    "سالن‌های زیبایی و پیرایش را بر اساس خدمت، قیمت، امتیاز و محدوده پیدا کنید و آنلاین نوبت بگیرید.",
  alternates: { canonical: "/search" },
};

export default function SearchPage() {
  return (
    <>
      <h1 className="sr-only">جستجوی سالن‌های زیبایی و پیرایش</h1>
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center text-sm text-foreground-muted">
            در حال بارگذاری…
          </div>
        }
      >
        <SearchView />
      </Suspense>
    </>
  );
}
