"use client";

import { useEffect, useState } from "react";
import { PackageIcon } from "@phosphor-icons/react";
import { useQueryBranchProducts } from "@/services/domains/salons/hooks/useQueryBranchProducts";
import type { IPublicSalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import type { TPagedResult } from "@/services/common/data-types/SharedDataTypes";
import type { ISalonBranch } from "@/services/domains/salons/types/booking-browse.type";
import { salonImageSrc } from "@/shared/utils/salonDisplay";
import ServicePrice from "@/shared/components/composites/service-price/ServicePrice";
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
        <div className="grid grid-cols-2 gap-2">
          <div className="h-44 animate-pulse rounded-[16px] bg-foreground/10" />
          <div className="h-44 animate-pulse rounded-[16px] bg-foreground/10" />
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
        {items.map((product) => {
          const src = productImage(product);
          return (
            <li key={product.publicId} className="flex flex-col overflow-hidden rounded-[16px] bg-surface">
              <div className="relative aspect-square bg-surface-brand text-content-brand">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center">
                    <PackageIcon size={32} weight="duotone" />
                  </span>
                )}
                <span
                  className={cn(
                    "absolute bottom-2 right-2 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    product.inStock ? "bg-success-background text-success" : "bg-foreground/10 text-foreground-muted"
                  )}
                >
                  {product.inStock ? "موجود" : "ناموجود"}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <p className="break-words text-sm font-bold text-foreground">{product.name}</p>
                <p className="text-xs text-foreground-muted">
                  {[product.brand, product.categoryName].filter(Boolean).join(" · ")}
                </p>
                <ServicePrice
                  className="mt-auto items-start"
                  price={product.finalPrice}
                  basePrice={product.discountedPrice != null ? product.price : null}
                />
              </div>
            </li>
          );
        })}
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
