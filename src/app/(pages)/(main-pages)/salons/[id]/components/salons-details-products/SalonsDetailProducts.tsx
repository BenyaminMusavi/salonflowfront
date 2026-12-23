"use client";

import { useEffect, useMemo, useState } from "react";
import { MagnifyingGlassIcon, PackageIcon } from "@phosphor-icons/react";
import {
  PUBLIC_PRODUCTS_PAGE_SIZE,
  useInfiniteBranchProducts,
  useQueryBranchProductCategories,
} from "@/services/domains/salons/hooks/useQueryBranchProducts";
import type { IPublicSalonProduct, TPublicSalonProductSort } from "@/services/domains/salon-products/types/salon-products.type";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ISalonBranch } from "@/services/domains/salons/types/booking-browse.type";
import { formatToman, salonImageSrc } from "@/shared/utils/salonDisplay";
import { Button } from "@/shared/components/primitives/button/Button";
import { cn } from "@/shared/utils/className";

const SORTS: { value: TPublicSalonProductSort; label: string }[] = [
  { value: "newest", label: "جدیدترین" },
  { value: "priceAsc", label: "ارزان‌ترین" },
  { value: "priceDesc", label: "گران‌ترین" },
];

interface SalonsDetailProductsProps {
  branches?: ISalonBranch[] | null;
  branchPublicId?: string | null;
  initialItems?: { branchPublicId: string; page: TPagedResult<IPublicSalonProduct> };
}

function productImage(product: IPublicSalonProduct) {
  const photo = product.photos?.[0];
  return salonImageSrc(photo?.thumbnailUrl || photo?.url, "");
}

function productDiscount(product: IPublicSalonProduct) {
  return product.discountedPrice != null && product.discountedPrice < product.price
    ? product.discountedPrice
    : null;
}

function ProductCard({ product }: { product: IPublicSalonProduct }) {
  const src = productImage(product);
  const discounted = productDiscount(product);
  const shownPrice = discounted ?? product.finalPrice;

  return (
    <li className="flex h-full flex-col overflow-hidden rounded-[16px] bg-surface">
      <div className="relative aspect-square bg-surface-brand text-content-brand">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            className={cn("h-full w-full object-cover", !product.inStock && "opacity-60")}
          />
        ) : (
          <span className="flex h-full items-center justify-center">
            <PackageIcon size={28} weight="duotone" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 min-h-10 break-words text-sm font-bold leading-5 text-foreground">
          {product.name}
        </p>
        {product.brand ? <p className="truncate text-xs text-foreground-muted">{product.brand}</p> : null}
        {product.categoryName ? (
          <p className="truncate text-[11px] text-foreground-muted">{product.categoryName}</p>
        ) : null}
        <div className="mt-auto flex flex-col gap-0.5 pt-1">
          <p
            className={cn(
              "text-sm font-bold tabular-nums",
              discounted != null ? "text-primary" : "text-foreground"
            )}
          >
            {formatToman(shownPrice)}{" "}
            <span className="text-xs font-medium text-foreground-muted">تومان</span>
          </p>
          {discounted != null ? (
            <p className="text-xs font-medium tabular-nums text-foreground-muted line-through">
              {formatToman(product.price)}
            </p>
          ) : null}
          <p
            className={cn(
              "text-[11px] font-semibold",
              product.inStock ? "text-success" : "text-foreground-muted"
            )}
          >
            {product.inStock ? "موجود" : "ناموجود"}
          </p>
        </div>
      </div>
    </li>
  );
}

/** Catalog of the selected branch. Shown only inside the «محصولات» tab. */
export default function SalonsDetailProducts({
  branches,
  branchPublicId,
  initialItems,
}: SalonsDetailProductsProps) {
  const active = (branches ?? []).filter((b) => b.publicId && b.isActive !== false);
  const branch = active.find((b) => b.publicId === branchPublicId) ?? active[0] ?? (branches ?? []).find((b) => b.publicId) ?? null;
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryPublicId, setCategoryPublicId] = useState<string | null>(null);
  const [sort, setSort] = useState<TPublicSalonProductSort>("newest");

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setSearchInput("");
    setSearch("");
    setCategoryPublicId(null);
    setSort("newest");
  }, [branch?.publicId]);

  const filters = useMemo(
    () => ({
      search: search || undefined,
      categoryPublicId: categoryPublicId || undefined,
      sort,
    }),
    [search, categoryPublicId, sort]
  );
  const unfiltered = !search && !categoryPublicId && sort === "newest";
  const query = useInfiniteBranchProducts(branch?.publicId ?? null, filters, true);
  const categories = useQueryBranchProductCategories(branch?.publicId ?? null, true);

  const fallback =
    unfiltered && initialItems && initialItems.branchPublicId === branch?.publicId
      ? initialItems.page
      : undefined;
  const pages = query.data?.pages ?? [];
  const items = pages.length
    ? pages.flatMap((page) => page.data?.items ?? [])
    : (fallback?.items ?? []);
  const totalCount = pages[0]?.data?.totalCount ?? fallback?.totalCount ?? 0;
  const hasNext = query.hasNextPage ?? Boolean(fallback?.hasNext);
  const loading = query.isLoading && !items.length && !fallback;

  return (
    <section className="mt-6 px-safe-area" aria-labelledby="salon-products-title">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="salon-products-title" className="text-base font-bold text-foreground">محصولات</h2>
        {active.length > 1 && branch ? (
          <span className="text-[11px] text-foreground-muted">در شعبه‌ی {branch.name}</span>
        ) : null}
      </div>

      <label className="mb-3 flex items-center gap-2 rounded-full bg-background-secondary px-4 py-3">
        <MagnifyingGlassIcon size={18} className="shrink-0 text-foreground-muted" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="جستجوی نام محصول"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-input-placeholder"
        />
      </label>

      {(categories.data?.data?.length ?? 0) > 0 ? (
        <div className="no-scrollbar -mx-safe-area mb-3 flex gap-2 overflow-x-auto px-safe-area" role="listbox" aria-label="دسته‌بندی محصولات">
          <button
            type="button"
            role="option"
            aria-selected={!categoryPublicId}
            onClick={() => setCategoryPublicId(null)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold",
              !categoryPublicId ? "bg-primary text-primary-foreground" : "bg-surface text-foreground-muted"
            )}
          >
            همه
          </button>
          {categories.data!.data.map((category) => {
            const selected = category.publicId === categoryPublicId;
            return (
              <button
                key={category.publicId}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => setCategoryPublicId(category.publicId)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold",
                  selected ? "bg-primary text-primary-foreground" : "bg-surface text-foreground-muted"
                )}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mb-3 flex rounded-full bg-background-secondary p-1" role="radiogroup" aria-label="ترتیب محصولات">
        {SORTS.map((option) => {
          const selected = sort === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setSort(option.value)}
              className={cn(
                "min-w-0 flex-1 truncate rounded-full px-2 py-2 text-[12px] font-semibold transition-colors",
                selected ? "bg-primary/15 text-primary ring-1 ring-primary" : "text-foreground-muted"
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <p className="mb-3 text-xs text-foreground-muted">{totalCount} محصول</p>

      {query.isError && !items.length ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-surface p-4 text-sm">
          دریافت محصولات ناموفق بود.
          <Button type="button" variant="ghost" onClick={() => void query.refetch()}>
            تلاش دوباره
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-busy="true" aria-label="در حال بارگذاری محصولات">
          {Array.from({ length: PUBLIC_PRODUCTS_PAGE_SIZE }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-[16px] bg-foreground/10" />
          ))}
        </div>
      ) : null}

      {!loading && !query.isError && items.length === 0 ? (
        <p className="rounded-[16px] bg-surface p-4 text-sm text-foreground-muted">
          محصولی با این مشخصات پیدا نشد.
        </p>
      ) : null}

      {items.length ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((product) => (
            <ProductCard key={product.publicId} product={product} />
          ))}
        </ul>
      ) : null}

      {hasNext ? (
        <div className="mt-3 flex justify-center">
          <Button
            type="button"
            variant="ghost"
            isLoading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            مشاهده محصولات بیشتر
          </Button>
        </div>
      ) : null}
    </section>
  );
}
