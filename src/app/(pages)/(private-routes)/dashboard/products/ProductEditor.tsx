"use client";

import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";
import { useEffect, useId, useRef, useState } from "react";
import { TrashIcon } from "@phosphor-icons/react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/shared/components/primitives/drawer/Drawer";
import { Button } from "@/shared/components/primitives/button/Button";
import { Checkbox } from "@/shared/components/primitives/checkbox/Checkbox";
import { Input } from "@/shared/components/primitives/input/Input";
import { MoneyInput } from "@/shared/components/primitives/input/MoneyInput";
import { TextArea } from "@/shared/components/primitives/textArea/TextArea";
import { Switch } from "@/shared/components/primitives/switch/Switch";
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
  useQueryProductCategories,
  useQuerySalonProduct,
} from "@/services/domains/salon-products/hooks";
import {
  PRODUCT_MAX_BRAND,
  PRODUCT_MAX_DESCRIPTION,
  PRODUCT_MAX_NAME,
  PRODUCT_MAX_PHOTOS,
  PRODUCT_MAX_SKU,
  type ISalonProduct,
} from "@/services/domains/salon-products/types/salon-products.type";
import {
  parseNonNegativeInt,
  validateProductBranch,
  validateProductInfo,
  type ProductBranchDraft,
} from "@/services/domains/salon-products/utils/productValidation";
import { getApiErrorMessage, getApiFieldErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useMediaQuery } from "@/shared/hooks";
import { salonImageSrc } from "@/shared/utils/salonDisplay";
import { IMAGE_UPLOAD_ACCEPT, validateImageUpload } from "@/shared/utils/imageUpload";
import { cn } from "@/shared/utils/className";
import { panelSheetClass } from "../_components/panelSheet";
import { DashboardSelect } from "../_components/DashboardSelect";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import type { DashboardToastState } from "../_components/DashboardToast";

type BranchOption = { publicId: string; name: string };

function emptyBranch(branch: BranchOption, selected: boolean): ProductBranchDraft {
  return {
    branchPublicId: branch.publicId,
    selected,
    price: null,
    purchasePrice: null,
    discountedPrice: null,
    stockQuantity: 0,
    lowStockThreshold: null,
    isActive: true,
  };
}

function draftsFromProduct(product: ISalonProduct | null, branches: BranchOption[]): ProductBranchDraft[] {
  return branches.map((branch) => {
    const listing = product?.branches?.find((row) => row.branchPublicId === branch.publicId);
    if (!listing) return emptyBranch(branch, !product);
    return {
      branchPublicId: branch.publicId,
      selected: listing.isActive,
      price: listing.price,
      purchasePrice: listing.purchasePrice,
      discountedPrice: listing.discountedPrice,
      stockQuantity: listing.stockQuantity,
      lowStockThreshold: listing.lowStockThreshold,
      isActive: listing.isActive,
    };
  });
}

export function ProductEditor({
  open,
  product,
  productPublicId,
  branches,
  readOnly,
  justCreated,
  onOpenChange,
  onCreated,
  onRequestDelete,
  onToast,
}: {
  open: boolean;
  product: ISalonProduct | null;
  productPublicId: string | null;
  branches: BranchOption[];
  readOnly: boolean;
  justCreated: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (product: ISalonProduct) => void;
  onRequestDelete: (product: ISalonProduct) => void;
  onToast: (toast: DashboardToastState) => void;
}) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const fieldId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const saveInFlight = useRef(false);
  const detailQuery = useQuerySalonProduct(open ? productPublicId : null);
  const live = detailQuery.data?.data ?? product;
  const categoriesQuery = useQueryProductCategories(open);
  const categories = categoriesQuery.data?.data ?? [];
  const mutations = useMutateSalonProducts();

  const [categoryPublicId, setCategoryPublicId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [branchDrafts, setBranchDrafts] = useState<ProductBranchDraft[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [photoToDelete, setPhotoToDelete] = useState<string | null>(null);

  const photos = live?.photos ?? [];
  const photoCount = photos.length + pendingFiles.length;
  const editing = !!live;
  const hydratedKey = useRef<string | null>(null);
  const branchKey = branches.map((branch) => branch.publicId).join(",");

  useEffect(() => {
    if (!open) {
      hydratedKey.current = null;
      return;
    }
    const key = productPublicId ?? "new";
    if (productPublicId && !live) return;
    if (hydratedKey.current === key) return;
    hydratedKey.current = key;
    const source = live;
    setCategoryPublicId(source?.categoryPublicId ?? "");
    setName(source?.name ?? "");
    setDescription(source?.description ?? "");
    setBrand(source?.brand ?? "");
    setSku(source?.sku ?? "");
    setIsActive(source?.isActive ?? true);
    setBranchDrafts(draftsFromProduct(source, branches));
    setPendingFiles([]);
    setFieldErrors({});
    setError("");
    setPhotoToDelete(null);
  }, [open, productPublicId, live, branches, branchKey]);

  const dirty =
    !readOnly &&
    (categoryPublicId !== (live?.categoryPublicId ?? "") ||
      name !== (live?.name ?? "") ||
      description !== (live?.description ?? "") ||
      brand !== (live?.brand ?? "") ||
      sku !== (live?.sku ?? "") ||
      isActive !== (live?.isActive ?? true) ||
      pendingFiles.length > 0 ||
      JSON.stringify(branchDrafts) !== JSON.stringify(draftsFromProduct(live, branches)));
  useUnsavedChanges(open && dirty);

  const busy =
    mutations.create.isPending ||
    mutations.update.isPending ||
    mutations.patchActive.isPending ||
    mutations.setBranchListing.isPending ||
    mutations.uploadPhoto.isPending ||
    mutations.deletePhoto.isPending;

  const updateBranch = (branchPublicId: string, patch: Partial<ProductBranchDraft>) => {
    setBranchDrafts((rows) =>
      rows.map((row) => (row.branchPublicId === branchPublicId ? { ...row, ...patch } : row))
    );
  };

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: File[] = [];
    for (const file of Array.from(files)) {
      const invalid = validateImageUpload(file);
      if (invalid) {
        setError(invalid);
        return;
      }
      next.push(file);
    }
    if (photoCount + next.length > PRODUCT_MAX_PHOTOS) {
      setError("حداکثر 5 عکس برای هر محصول مجاز است.");
      return;
    }
    setError("");
    if (live) {
      void uploadNow(live.publicId, next, photos.length);
    } else {
      setPendingFiles((current) => [...current, ...next]);
    }
  };

  const uploadNow = async (productId: string, files: File[], startOrder: number) => {
    try {
      for (let i = 0; i < files.length; i++) {
        await mutations.uploadPhoto.mutateAsync({
          productPublicId: productId,
          file: files[i],
          displayOrder: startOrder + i,
        });
      }
      onToast({ type: "success", message: "عکس ذخیره شد." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "آپلود عکس ناموفق بود.") });
    }
  };

  const save = async () => {
    if (readOnly || saveInFlight.current || busy) return;
    const infoErrors = validateProductInfo({ categoryPublicId, name, description, brand, sku });
    const selected = branchDrafts.filter((row) => row.selected);
    if (!selected.length) infoErrors.branches = "محصول باید حداقل در یک شعبه عرضه شود.";
    for (const row of selected) {
      const branchError = validateProductBranch(row);
      if (branchError) infoErrors[`branch-${row.branchPublicId}`] = branchError;
    }
    setFieldErrors(infoErrors);
    setError("");
    if (Object.keys(infoErrors).length) return;

    const infoBody = {
      categoryPublicId,
      name: name.trim(),
      description: description.trim() || null,
      brand: brand.trim() || null,
      sku: sku.trim() || null,
    };

    saveInFlight.current = true;
    try {
      if (!live) {
        const created = await mutations.create.mutateAsync({
          ...infoBody,
          branches: selected.map((row) => ({
            branchPublicId: row.branchPublicId,
            price: row.price!,
            purchasePrice: row.purchasePrice,
            discountedPrice: row.discountedPrice,
            stockQuantity: row.stockQuantity ?? 0,
            lowStockThreshold: row.lowStockThreshold,
          })),
        });
        const productId = created.data.publicId;
        if (!isActive) await mutations.patchActive.mutateAsync({ publicId: productId, isActive: false });
        if (pendingFiles.length) await uploadNow(productId, pendingFiles, 0);
        setPendingFiles([]);
        onToast({ type: "success", message: "محصول اضافه شد. می‌توانید عکس هم بگذارید." });
        onCreated(created.data);
      } else {
        await mutations.update.mutateAsync({ publicId: live.publicId, body: infoBody });
        if (isActive !== live.isActive) {
          await mutations.patchActive.mutateAsync({ publicId: live.publicId, isActive });
        }
        for (const row of branchDrafts) {
          const existing = live.branches?.find((listing) => listing.branchPublicId === row.branchPublicId);
          if (!row.selected && !existing) continue;
          if (!row.selected && existing) {
            await mutations.setBranchListing.mutateAsync({
              publicId: live.publicId,
              branchPublicId: row.branchPublicId,
              body: {
                price: existing.price,
                purchasePrice: existing.purchasePrice,
                discountedPrice: existing.discountedPrice,
                stockQuantity: existing.stockQuantity,
                lowStockThreshold: existing.lowStockThreshold,
                isActive: false,
              },
            });
            continue;
          }
          await mutations.setBranchListing.mutateAsync({
            publicId: live.publicId,
            branchPublicId: row.branchPublicId,
            body: {
              price: row.price!,
              purchasePrice: row.purchasePrice,
              discountedPrice: row.discountedPrice,
              stockQuantity: row.stockQuantity ?? 0,
              lowStockThreshold: row.lowStockThreshold,
              isActive: true,
            },
          });
        }
        onToast({ type: "success", message: "محصول ذخیره شد." });
        onOpenChange(false);
      }
    } catch (err) {
      const fields = {
        categoryPublicId: getApiFieldErrorMessage(err, "categoryPublicId"),
        name: getApiFieldErrorMessage(err, "name"),
        description: getApiFieldErrorMessage(err, "description"),
        brand: getApiFieldErrorMessage(err, "brand"),
        sku: getApiFieldErrorMessage(err, "sku"),
        branches: getApiFieldErrorMessage(err, "branches"),
      };
      setFieldErrors(Object.fromEntries(Object.entries(fields).filter(([, value]) => value)) as Record<string, string>);
      if (!Object.values(fields).some(Boolean)) setError(getApiErrorMessage(err, "ذخیره محصول ناموفق بود."));
    } finally {
      saveInFlight.current = false;
    }
  };

  const confirmDeletePhoto = async () => {
    if (!live || !photoToDelete) return;
    try {
      await mutations.deletePhoto.mutateAsync({
        productPublicId: live.publicId,
        photoPublicId: photoToDelete,
      });
      onToast({ type: "success", message: "عکس حذف شد." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "حذف عکس ناموفق بود.") });
    }
    setPhotoToDelete(null);
  };

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (next || (!saveInFlight.current && !busy && confirmNavigation(dirty))) onOpenChange(next);
        }}
        direction={isDesktop ? "left" : "bottom"}
      >
        <DrawerContent
          className={cn("border-border bg-background", panelSheetClass(isDesktop), isDesktop && "w-[460px] max-w-[460px] sm:max-w-[460px]")}
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-safe-area pb-6 pt-2 lg:px-6 lg:pt-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <DrawerTitle className="text-base font-bold">
                  {live ? live.name || "محصول" : "محصول جدید"}
                </DrawerTitle>
                <DrawerDescription className="sr-only">مشخصات، قیمت و موجودی محصول</DrawerDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                className="min-h-11"
                onClick={() => {
                  if (!saveInFlight.current && confirmNavigation(dirty)) onOpenChange(false);
                }}
              >
                {justCreated ? "بازگشت به محصولات" : "بستن"}
              </Button>
            </div>

            {detailQuery.isLoading && productPublicId && !live ? (
              <p role="status" className="text-sm text-foreground-muted">در حال دریافت محصول…</p>
            ) : detailQuery.isError && productPublicId && !live ? (
              <div role="status" className="flex items-center justify-between gap-2 text-sm">
                دریافت محصول ناموفق بود.
                <Button type="button" variant="ghost" onClick={() => void detailQuery.refetch()}>تلاش دوباره</Button>
              </div>
            ) : (
              <form
                className="flex min-w-0 flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save();
                }}
              >
                {justCreated ? (
                  <p className="rounded-2xl bg-accent p-3 text-sm">محصول ثبت شد. در صورت نیاز عکس اضافه کنید.</p>
                ) : null}

                <div className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-name"} className="text-sm font-semibold">نام محصول</label>
                  <Input
                    id={fieldId + "-name"}
                    value={name}
                    maxLength={PRODUCT_MAX_NAME}
                    disabled={readOnly || busy}
                    aria-invalid={!!fieldErrors.name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  {fieldErrors.name ? <p role="alert" className="text-xs text-error">{fieldErrors.name}</p> : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-brand"} className="text-sm font-semibold">برند</label>
                  <Input
                    id={fieldId + "-brand"}
                    value={brand}
                    maxLength={PRODUCT_MAX_BRAND}
                    disabled={readOnly || busy}
                    aria-invalid={!!fieldErrors.brand}
                    onChange={(event) => setBrand(event.target.value)}
                  />
                  {fieldErrors.brand ? <p role="alert" className="text-xs text-error">{fieldErrors.brand}</p> : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-category"} className="text-sm font-semibold">دسته‌بندی</label>
                  {categoriesQuery.isError && !categories.length ? (
                    <div role="status" className="flex items-center justify-between gap-2 text-sm">
                      دریافت دسته‌بندی‌ها ناموفق بود.
                      <Button type="button" variant="ghost" onClick={() => void categoriesQuery.refetch()}>تلاش دوباره</Button>
                    </div>
                  ) : (
                    <DashboardSelect
                      id={fieldId + "-category"}
                      value={categoryPublicId}
                      disabled={readOnly || busy || categoriesQuery.isLoading}
                      aria-invalid={!!fieldErrors.categoryPublicId}
                      onChange={(event) => setCategoryPublicId(event.target.value)}
                    >
                      <option value="">انتخاب دسته‌بندی</option>
                      {categories.map((category) => (
                        <option key={category.publicId} value={category.publicId}>
                          {category.name}
                        </option>
                      ))}
                      {live && !live.categoryIsActive && live.categoryPublicId && !categories.some((c) => c.publicId === live.categoryPublicId) ? (
                        <option value={live.categoryPublicId}>{live.categoryName} (غیرفعال)</option>
                      ) : null}
                    </DashboardSelect>
                  )}
                  {fieldErrors.categoryPublicId ? <p role="alert" className="text-xs text-error">{fieldErrors.categoryPublicId}</p> : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-sku"} className="text-sm font-semibold">کد کالا</label>
                  <Input
                    id={fieldId + "-sku"}
                    value={sku}
                    maxLength={PRODUCT_MAX_SKU}
                    disabled={readOnly || busy}
                    dir="ltr"
                    aria-invalid={!!fieldErrors.sku}
                    onChange={(event) => setSku(event.target.value)}
                  />
                  {fieldErrors.sku ? <p role="alert" className="text-xs text-error">{fieldErrors.sku}</p> : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-description"} className="text-sm font-semibold">توضیحات</label>
                  <TextArea
                    id={fieldId + "-description"}
                    value={description}
                    maxLength={PRODUCT_MAX_DESCRIPTION}
                    disabled={readOnly || busy}
                    rows={4}
                    aria-invalid={!!fieldErrors.description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                  {fieldErrors.description ? <p role="alert" className="text-xs text-error">{fieldErrors.description}</p> : null}
                </div>

                <section className="flex flex-col gap-2">
                  <h3 className="px-1 text-xs font-semibold text-foreground-muted">تصاویر (حداکثر 5)</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((photo) => {
                      const src = salonImageSrc(photo.thumbnailUrl || photo.url, "");
                      return (
                        <div key={photo.publicId} className="relative aspect-square overflow-hidden rounded-[12px] bg-foreground/5">
                          {src ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={src} alt="" className="h-full w-full object-cover" />
                          ) : null}
                          {readOnly ? null : (
                            <button
                              type="button"
                              className="absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-background/90"
                              aria-label="حذف تصویر"
                              onClick={() => setPhotoToDelete(photo.publicId)}
                            >
                              <TrashIcon size={14} className="text-error" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {pendingFiles.map((file, index) => (
                      <div key={`${file.name}-${index}`} className="relative aspect-square overflow-hidden rounded-[12px] bg-foreground/5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={URL.createObjectURL(file)} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          className="absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-background/90"
                          aria-label="حذف تصویر"
                          onClick={() => setPendingFiles((current) => current.filter((_, i) => i !== index))}
                        >
                          <TrashIcon size={14} className="text-error" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {readOnly || photoCount >= PRODUCT_MAX_PHOTOS ? null : (
                    <>
                      <input
                        ref={fileInput}
                        type="file"
                        accept={IMAGE_UPLOAD_ACCEPT}
                        multiple
                        className="sr-only"
                        onChange={(event) => {
                          addFiles(event.target.files);
                          event.target.value = "";
                        }}
                      />
                      <Button type="button" variant="outline" className={dashboardQuietButtonClass} disabled={busy} onClick={() => fileInput.current?.click()}>
                        افزودن تصویر
                      </Button>
                    </>
                  )}
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="px-1 text-xs font-semibold text-foreground-muted">شعبه‌ها، قیمت و موجودی</h3>
                  {fieldErrors.branches ? <p role="alert" className="text-xs text-error">{fieldErrors.branches}</p> : null}
                  {branchDrafts.map((row) => {
                    const branch = branches.find((item) => item.publicId === row.branchPublicId);
                    return (
                      <div key={row.branchPublicId} className="flex flex-col gap-3 rounded-[16px] bg-surface p-3">
                        <label className="flex items-center gap-2 text-sm font-semibold">
                          <Checkbox
                            checked={row.selected}
                            disabled={readOnly || busy}
                            onCheckedChange={(checked) => updateBranch(row.branchPublicId, { selected: checked === true, isActive: checked === true })}
                          />
                          {branch?.name ?? "شعبه"}
                        </label>
                        {row.selected ? (
                          <>
                            <div className="flex flex-col gap-1">
                              <span className="text-xs font-semibold">قیمت فروش</span>
                              <MoneyInput value={row.price} disabled={readOnly || busy} onValueChange={(value) => updateBranch(row.branchPublicId, { price: value })} />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-xs font-semibold">قیمت تخفیف</span>
                              <MoneyInput value={row.discountedPrice} disabled={readOnly || busy} onValueChange={(value) => updateBranch(row.branchPublicId, { discountedPrice: value })} />
                            </div>
                            {readOnly ? null : (
                              <div className="flex flex-col gap-1">
                                <span className="text-xs font-semibold">قیمت خرید</span>
                                <MoneyInput value={row.purchasePrice} disabled={busy} onValueChange={(value) => updateBranch(row.branchPublicId, { purchasePrice: value })} />
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-2">
                              <label className="flex flex-col gap-1 text-xs font-semibold">
                                موجودی
                                <Input
                                  inputMode="numeric"
                                  value={row.stockQuantity ?? ""}
                                  disabled={readOnly || busy}
                                  onChange={(event) => updateBranch(row.branchPublicId, { stockQuantity: parseNonNegativeInt(event.target.value) })}
                                />
                              </label>
                              <label className="flex flex-col gap-1 text-xs font-semibold">
                                آستانه هشدار
                                <Input
                                  inputMode="numeric"
                                  value={row.lowStockThreshold ?? ""}
                                  disabled={readOnly || busy}
                                  onChange={(event) => updateBranch(row.branchPublicId, { lowStockThreshold: parseNonNegativeInt(event.target.value) })}
                                />
                              </label>
                            </div>
                            {fieldErrors[`branch-${row.branchPublicId}`] ? (
                              <p role="alert" className="text-xs text-error">{fieldErrors[`branch-${row.branchPublicId}`]}</p>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </section>

                <section className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3">
                  <span className="text-sm font-semibold">{isActive ? "نمایش به مشتری روشن است" : "نمایش به مشتری خاموش است"}</span>
                  <Switch checked={isActive} disabled={readOnly || busy} onCheckedChange={setIsActive} />
                </section>

                {error ? <p role="alert" className="text-xs text-error">{error}</p> : null}

                {readOnly ? (
                  <p className="text-xs text-foreground-muted">ویرایش محصولات فقط برای سالن‌دار است.</p>
                ) : (
                  <div className="sticky bottom-0 z-10 bg-background pb-[env(safe-area-inset-bottom)] pt-2">
                    <Button type="submit" className="w-full rounded-xl" isLoading={busy}>
                      {editing ? "ذخیره" : "افزودن محصول"}
                    </Button>
                  </div>
                )}

                {live && !readOnly ? (
                  <button
                    type="button"
                    onClick={() => onRequestDelete(live)}
                    className="self-center py-2 text-sm font-semibold text-error"
                  >
                    حذف این محصول
                  </button>
                ) : null}
              </form>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      <Dialog open={!!photoToDelete} onOpenChange={(next) => !next && setPhotoToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>حذف این تصویر؟</DialogTitle>
            <DialogDescription>تصویر از محصول برداشته می‌شود.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" className={dashboardQuietButtonClass} onClick={() => setPhotoToDelete(null)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-error hover:bg-error-background"
              isLoading={mutations.deletePhoto.isPending}
              onClick={() => void confirmDeletePhoto()}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
