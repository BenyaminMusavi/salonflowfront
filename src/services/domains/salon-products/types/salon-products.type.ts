import type { TPagedResult, TResponse } from "@/services/common/data-types/SharedDataTypes";

export const PRODUCT_MAX_NAME = 150;
export const PRODUCT_MAX_DESCRIPTION = 2000;
export const PRODUCT_MAX_BRAND = 100;
export const PRODUCT_MAX_SKU = 64;
export const PRODUCT_MAX_PHOTOS = 5;

export interface IProductCategory {
  publicId: string;
  name: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ISalonProductPhoto {
  publicId: string;
  url: string | null;
  thumbnailUrl: string | null;
  displayOrder: number;
}

export interface ISalonProductBranchListing {
  branchPublicId: string;
  branchName: string | null;
  price: number;
  purchasePrice: number | null;
  discountedPrice: number | null;
  finalPrice: number;
  stockQuantity: number;
  lowStockThreshold: number | null;
  isOutOfStock: boolean;
  isLowStock: boolean;
  isActive: boolean;
}

export interface ISalonProduct {
  publicId: string;
  categoryPublicId: string;
  categoryName: string | null;
  categoryIsActive: boolean;
  name: string | null;
  description: string | null;
  brand: string | null;
  sku: string | null;
  isActive: boolean;
  branches: ISalonProductBranchListing[] | null;
  photos: ISalonProductPhoto[] | null;
}

export interface IPublicSalonProduct {
  publicId: string;
  categoryPublicId: string;
  categoryName: string | null;
  name: string | null;
  description: string | null;
  brand: string | null;
  sku: string | null;
  price: number;
  discountedPrice: number | null;
  finalPrice: number;
  inStock: boolean;
  photos: ISalonProductPhoto[] | null;
}

export interface ISalonProductListParams {
  includeInactive?: boolean;
  branchPublicId?: string;
  page?: number;
  pageSize?: number;
}

export type TPublicSalonProductSort = "newest" | "priceAsc" | "priceDesc";

export interface IPublicSalonProductListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  categoryPublicId?: string;
  sort?: TPublicSalonProductSort;
}

export interface ICreateSalonProductBranchRequest {
  branchPublicId: string;
  price: number;
  purchasePrice?: number | null;
  discountedPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold?: number | null;
}

export interface ICreateSalonProductRequest {
  categoryPublicId: string;
  name: string;
  description?: string | null;
  brand?: string | null;
  sku?: string | null;
  branches: ICreateSalonProductBranchRequest[];
}

export interface IUpdateSalonProductRequest {
  categoryPublicId: string;
  name: string;
  description?: string | null;
  brand?: string | null;
  sku?: string | null;
}

export interface ISetSalonProductBranchListingRequest {
  price: number;
  purchasePrice?: number | null;
  discountedPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold?: number | null;
  isActive: boolean;
}

export type TProductCategoriesEntity = TResponse<IProductCategory[]>;
export type TSalonProductsEntity = TResponse<TPagedResult<ISalonProduct>>;
export type TSalonProductEntity = TResponse<ISalonProduct>;
export type TPublicSalonProductsEntity = TResponse<TPagedResult<IPublicSalonProduct>>;
export type TPublicSalonProductEntity = TResponse<IPublicSalonProduct>;
