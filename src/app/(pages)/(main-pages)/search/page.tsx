import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SearchView from "@/app/(pages)/(main-pages)/search/SearchView";
import { getApprovedSalonsPage } from "@/services/domains/salons/server/publicSalonData";
import { isInteractiveSearch, SEARCH_PAGE_SIZE, searchPageHref } from "./searchPagination";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const title = "جستجوی سالن‌های زیبایی و پیرایش";
const description = "سالن‌های زیبایی و پیرایش را بر اساس خدمت، قیمت، امتیاز و محدوده پیدا کنید و آنلاین نوبت بگیرید.";

function parsePage(raw: string | string[] | undefined): number {
  if (raw === undefined) return 1;
  if (typeof raw !== "string" || !/^[1-9][0-9]*$/.test(raw)) notFound();
  const page = Number(raw);
  if (page > 100_000) notFound(); // Upper bound of the backend's PaginationRequest.
  return page;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  if (isInteractiveSearch(params)) {
    return { title, description, robots: { index: false, follow: true } };
  }

  const page = parsePage(params.page);
  return {
    title: page > 1 ? `${title}، صفحه ${page}` : title,
    description,
    alternates: { canonical: searchPageHref(page) },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const interactive = isInteractiveSearch(params);
  const page = interactive ? 1 : parsePage(params.page);
  if (!interactive && params.page === "1") {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === "page" || value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
    }
    redirect(query.size ? `/search?${query}` : "/search");
  }

  // Bound the catalog query by its current size before asking SQL Server for a large offset.
  const first = interactive ? undefined : await getApprovedSalonsPage(1, SEARCH_PAGE_SIZE);
  if (first && first.status !== "ok") throw new Error("Search: public salon catalog unavailable");
  if (page > 1 && first && page > first.data.totalPages) notFound();
  const result = page === 1 ? first : await getApprovedSalonsPage(page, SEARCH_PAGE_SIZE);
  if (result && result.status !== "ok") throw new Error("Search: public salon catalog unavailable");
  if (page > 1 && !result?.data.items.length) notFound();
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <SearchView page={page} initialPage={result?.data} />
    </>
  );
}
