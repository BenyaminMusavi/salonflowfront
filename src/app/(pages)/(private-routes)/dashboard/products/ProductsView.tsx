"use client";

import { useMemo, useState } from "react";
import { CaretLeftIcon, PackageIcon, PlusIcon } from "@phosphor-icons/react";
import { Button } from "@/shared/components/primitives/button/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/primitives/dialog/Dialog";
import {
  useMutateSalonProducts,
  useQuerySalonProducts,
} from "@/services/domains/salon-products/hooks";
import type { ISalonProduct } from "@/services/domains/salon-products/types/salon-products.type";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatToman, salonImageSrc } from "@/shared/utils/salonDisplay";
import { APP_LOCALE } from "@/shared/utils/locale";
import { cn } from "@/shared/utils/className";
import {
  DashboardPage,
  DashboardPageHeader,
  DashboardSelect,
  DashboardSkeleton,
  DashboardToast,
  useIsSalonStaff,
  type DashboardToastState,
} from "../_components";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import { ProductEditor } from "./ProductEditor";
import { listingSummary, listingsForView, productPhotoSrc } from "./productDisplay";

const PAGE_SIZE = 20;

/** «محصولات» — salon retail catalog; a row opens the editor (owner) or a read-only sheet (staff). */
export default function ProductsView() {
  const isStaff = useIsSalonStaff();
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);
  const salon = useQuerySalonById(salonPublicId || undefined).data?.data;
  const branches = useMemo(
    () => (salon?.branches ?? []).filter((branch) => branch.publicId && branch.isActive !== false),
    [salon]
  );

  const [branchPublicId, setBranchPublicId] = useState("");
  const [page, setPage] = useState(1);
  const listQuery = useQuerySalonProducts({
    includeInactive: true,
    branchPublicId: branchPublicId || undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const paged = listQuery.data?.data;
  const products = paged?.items ?? [];
  const mutations = useMutateSalonProducts();

  const [toast, setToast] = useState<DashboardToastState>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [created, setCreated] = useState<ISalonProduct | null>(null);
  const [confirm, setConfirm] = useState<ISalonProduct | null>(null);

  const editing =
    products.find((item) => item.publicId === editingId) ??
    (created?.publicId === editingId ? created : null);

  const openCreate = () => {
    setCreated(null);
    setEditingId(null);
    setEditorOpen(true);
  };

  const doDelete = async () => {
    if (!confirm) return;
    try {
      await mutations.remove.mutateAsync(confirm.publicId);
      setEditorOpen(false);
      setToast({ type: "success", message: "محصول حذف شد." });
    } catch (err) {
      setToast({ type: "error", message: getApiErrorMessage(err, "حذف ناموفق بود.") });
    }
    setConfirm(null);
  };

  const backHref = isStaff ? RouteAddress.DASHBOARD.ME : RouteAddress.DASHBOARD.SALON;

  return (
    <DashboardPage className="gap-4">
      <DashboardPageHeader
        title="محصولات"
        backHref={backHref}
        action={
          isStaff ? null : (
            <Button size="sm" className="gap-1 rounded-[12px]" onClick={openCreate}>
              <PlusIcon size={14} weight="bold" />
              افزودن محصول
            </Button>
          )
        }
      />

      {branches.length > 1 ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">شعبه</span>
          <DashboardSelect
            value={branchPublicId}
            onChange={(event) => {
              setBranchPublicId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">همه شعبه‌ها</option>
            {branches.map((branch) => (
              <option key={branch.publicId} value={branch.publicId}>
                {branch.name}
              </option>
            ))}
          </DashboardSelect>
        </label>
      ) : null}

      {listQuery.isLoading ? (
        <DashboardSkeleton cards={1} rows={4} />
      ) : listQuery.isError && !listQuery.data ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4 text-sm">
          دریافت محصولات ناموفق بود.
          <Button type="button" variant="ghost" onClick={() => void listQuery.refetch()}>
            تلاش دوباره
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[16px] bg-background-secondary p-8 text-center">
          <p className="text-sm font-bold text-foreground">هنوز محصولی تعریف نشده</p>
          <p className="text-xs text-foreground-muted">
            {isStaff
              ? "وقتی سالن‌دار محصول اضافه کند، اینجا دیده می‌شود."
              : "اولین محصول را اضافه کنید و قیمت و موجودی هر شعبه را مشخص کنید."}
          </p>
          {isStaff ? null : (
            <Button size="sm" className="rounded-[12px]" onClick={openCreate}>
              افزودن محصول
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
          {products.map((product) => {
            const listings = listingsForView(product, branchPublicId || null);
            const summary = listingSummary(listings);
            const photo = salonImageSrc(productPhotoSrc(product), "");
            const stockLabel = summary.isOutOfStock
              ? "ناموجود"
              : summary.isLowStock
                ? "کمبود موجودی"
                : summary.stockQuantity != null
                  ? `موجودی ${summary.stockQuantity.toLocaleString(APP_LOCALE)}`
                  : null;
            return (
              <button
                key={product.publicId}
                type="button"
                onClick={() => {
                  setCreated(null);
                  setEditingId(product.publicId);
                  setEditorOpen(true);
                }}
                className="flex items-center gap-3 px-4 py-3 text-right transition-colors hover:bg-surface-hover"
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px]",
                    product.isActive ? "bg-surface-brand text-content-brand" : "bg-surface-hover text-foreground-muted"
                  )}
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <PackageIcon size={22} weight="duotone" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block break-words text-[15px] font-bold", product.isActive ? "text-foreground" : "text-foreground-muted")}>
                    {product.name}
                  </span>
                  <span className="mt-1 block whitespace-normal text-xs leading-6 tabular-nums text-foreground-muted">
                    {[product.brand, product.categoryName].filter(Boolean).join(" · ")}
                    {summary.finalPrice != null ? (
                      <>
                        <br />
                        {summary.discountedPrice != null && summary.price != null && summary.discountedPrice < summary.price ? (
                          <>
                            <span className="line-through">{formatToman(summary.price)}</span>
                            {" "}
                          </>
                        ) : null}
                        {formatToman(summary.finalPrice)} تومان
                      </>
                    ) : null}
                    {stockLabel ? ` · ${stockLabel}` : ""}
                    {product.isActive ? "" : " · غیرفعال"}
                    {!isStaff && summary.purchasePrice != null
                      ? ` · خرید ${formatToman(summary.purchasePrice)} تومان`
                      : ""}
                  </span>
                  {branches.length > 1 && !branchPublicId ? (
                    <span className="block truncate text-xs text-foreground-muted">
                      {listings.length
                        ? listings.map((listing) => listing.branchName).filter(Boolean).join("، ")
                        : "بدون شعبه"}
                    </span>
                  ) : null}
                </span>
                <CaretLeftIcon size={16} className="shrink-0 text-foreground-muted" />
              </button>
            );
          })}
        </div>
      )}

      {paged && (paged.hasNext || paged.hasPrevious) ? (
        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            className={dashboardQuietButtonClass}
            disabled={!paged.hasPrevious}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            قبلی
          </Button>
          <span className="text-xs text-foreground-muted">
            صفحه {paged.page.toLocaleString(APP_LOCALE)} از {Math.max(1, paged.totalPages).toLocaleString(APP_LOCALE)}
          </span>
          <Button
            type="button"
            variant="outline"
            className={dashboardQuietButtonClass}
            disabled={!paged.hasNext}
            onClick={() => setPage((current) => current + 1)}
          >
            بیشتر
          </Button>
        </div>
      ) : null}

      <ProductEditor
        open={editorOpen}
        product={editing}
        productPublicId={editingId}
        branches={branches.map((branch) => ({ publicId: branch.publicId, name: branch.name ?? "شعبه" }))}
        readOnly={isStaff}
        justCreated={!!created}
        onOpenChange={setEditorOpen}
        onCreated={(product) => {
          setCreated(product);
          setEditingId(product.publicId);
        }}
        onRequestDelete={(product) => setConfirm(product)}
        onToast={setToast}
      />

      <Dialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>حذف «{confirm?.name}»؟</DialogTitle>
            <DialogDescription>
              محصول از فهرست سالن برداشته می‌شود و دیگر به مشتری نمایش داده نمی‌شود.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" className={dashboardQuietButtonClass} onClick={() => setConfirm(null)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-error hover:bg-error-background"
              isLoading={mutations.remove.isPending}
              onClick={() => void doDelete()}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DashboardToast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardPage>
  );
}
