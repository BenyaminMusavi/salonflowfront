import {
  PRODUCT_MAX_BRAND,
  PRODUCT_MAX_DESCRIPTION,
  PRODUCT_MAX_NAME,
  PRODUCT_MAX_SKU,
} from "../types/salon-products.type";

export type ProductInfoDraft = {
  categoryPublicId: string;
  name: string;
  description: string;
  brand: string;
  sku: string;
};

export type ProductBranchDraft = {
  branchPublicId: string;
  selected: boolean;
  price: number | null;
  purchasePrice: number | null;
  discountedPrice: number | null;
  stockQuantity: number | null;
  lowStockThreshold: number | null;
  isActive: boolean;
};

export function validateProductInfo(draft: ProductInfoDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.categoryPublicId) errors.categoryPublicId = "دسته‌بندی کالا الزامی است.";
  const name = draft.name.trim();
  if (!name) errors.name = "نام کالا الزامی است.";
  else if (name.length > PRODUCT_MAX_NAME) errors.name = "نام کالا حداکثر 150 نویسه است.";
  if (draft.description.trim().length > PRODUCT_MAX_DESCRIPTION) {
    errors.description = "توضیحات کالا حداکثر 2000 نویسه است.";
  }
  if (draft.brand.trim().length > PRODUCT_MAX_BRAND) errors.brand = "برند کالا حداکثر 100 نویسه است.";
  if (draft.sku.trim().length > PRODUCT_MAX_SKU) errors.sku = "کد کالا حداکثر 64 نویسه است.";
  return errors;
}

export function validateProductBranch(draft: ProductBranchDraft): string | null {
  if (!draft.selected) return null;
  if (draft.price == null || draft.price <= 0) return "قیمت کالا باید بزرگ‌تر از صفر باشد.";
  if (draft.stockQuantity == null || !Number.isInteger(draft.stockQuantity) || draft.stockQuantity < 0) {
    return "موجودی کالا نمی‌تواند منفی باشد.";
  }
  if (draft.purchasePrice != null && draft.purchasePrice < 0) return "قیمت خرید نمی‌تواند منفی باشد.";
  if (draft.discountedPrice != null) {
    if (draft.discountedPrice <= 0) return "قیمت با تخفیف باید بزرگ‌تر از صفر باشد.";
    if (draft.price != null && draft.discountedPrice >= draft.price) {
      return "قیمت با تخفیف باید کمتر از قیمت فروش باشد.";
    }
  }
  if (draft.lowStockThreshold != null && (!Number.isInteger(draft.lowStockThreshold) || draft.lowStockThreshold < 0)) {
    return "آستانه هشدار موجودی نمی‌تواند منفی باشد.";
  }
  return null;
}

export function parseNonNegativeInt(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}
