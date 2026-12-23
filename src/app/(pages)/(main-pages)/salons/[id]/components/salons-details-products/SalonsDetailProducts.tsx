"use client";

import { useEffect, useState } from "react";
import { PackageIcon } from "@phosphor-icons/react";
import { useQueryBranchProducts } from "@/services/domains/salons/hooks/useQueryBranchProducts";
import type { IPublicSalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ISalonBranch } from "@/services/domains/salons/types/booking-browse.type";
import { formatToman, salonImageSrc } from "@/shared/utils/salonDisplay";
import { Button } from "@/shared/components/primitives/button/Button";
import { cn } from "@/shared/utils/className";

const PAGE_SIZE = 20;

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
  const meta = [product.brand, product.categoryName].filter(Boolean).join(" · ");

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
            <PackageIcon size={32} weight="duotone" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="line-clamp-2 min-h-10 break-words text-sm font-bold leading-5 text-foreground">
          {product.name}
        </p>
        {meta ? <p className="truncate text-xs text-foreground-muted">{meta}</p> : null}
        <div className="mt-auto flex flex-col gap-1">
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

/** «محصولات» of the selected branch. Hidden when that branch has nothing to show. */
export default function SalonsDetailProducts({
  branches,
  branchPublicId,
  initialItems,
}: SalonsDetailProductsProps) {
  const active = (branches ?? []).filter((b) => b.publicId && b.isActive !== false);
  const branch = active.find((b) => b.publicId === branchPublicId) ?? active[0] ?? (branches ?? []).find((b) => b.publicId) ?? null;
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  useEffect(() => {
    setPageSize(PAGE_SIZE);
  }, [branch?.publicId]);

  const fallback =
    initialItems && initialItems.branchPublicId === branch?.publicId && pageSize === PAGE_SIZE
      ? initialItems.page
      : undefined;
  const query = useQueryBranchProducts(branch?.publicId ?? null, 1, pageSize);
  const paged = query.data?.data ?? fallback;
  const items = paged?.items ?? [];

  if (query.isError && !items.length) {
    return (
      <div className="mt-6 px-safe-area">
        <h2 className="mb-3 text-base font-bold text-foreground">محصولات</h2>
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-surface p-4 text-sm">
          دریافت محصولات ناموفق بود.
          <Button type="button" variant="ghost" onClick={() => void query.refetch()}>
            تلاش دوباره
          </Button>
        </div>
      </div>
    );
  }

  if (query.isLoading && !items.length && !fallback) {
    return (
      <div className="mt-6 px-safe-area" aria-busy="true" aria-label="در حال بارگذاری محصولات">
        <div className="mb-3 h-5 w-20 animate-pulse rounded-md bg-foreground/10" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="h-56 animate-pulse rounded-[16px] bg-foreground/10" />
          <div className="h-56 animate-pulse rounded-[16px] bg-foreground/10" />
        </div>
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <section className="mt-6 px-safe-area" aria-labelledby="salon-products-title">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="salon-products-title" className="text-base font-bold text-foreground">محصولات</h2>
        {active.length > 1 && branch ? (
          <span className="text-[11px] text-foreground-muted">در شعبه‌ی {branch.name}</span>
        ) : null}
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((product) => (
          <ProductCard key={product.publicId} product={product} />
        ))}
      </ul>

      {paged?.hasNext && pageSize < 100 ? (
        <div className="mt-3 flex justify-center">
          <Button
            type="button"
            variant="ghost"
            isLoading={query.isFetching}
            onClick={() => setPageSize((current) => Math.min(100, current + PAGE_SIZE))}
          >
            نمایش محصولات بیشتر
          </Button>
        </div>
      ) : null}
    </section>
  );
}
