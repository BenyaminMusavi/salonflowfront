"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import mediaService from "@/services/domains/media/media.service";
import { MediaEntityType, MediaUsageType } from "@/services/common/enums/domain-enums";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import salonProductsService from "../salon-products.service";
import type {
  ICreateSalonProductRequest,
  ISalonProductListParams,
  ISetSalonProductBranchListingRequest,
  IUpdateSalonProductRequest,
} from "../types/salon-products.type";

export const SALON_PRODUCTS_QUERY_KEY = "SALON_PRODUCTS_QUERY_KEY";
export const SALON_PRODUCT_QUERY_KEY = "SALON_PRODUCT_QUERY_KEY";
export const PRODUCT_CATEGORIES_QUERY_KEY = "PRODUCT_CATEGORIES_QUERY_KEY";
export const BRANCH_PRODUCTS_QUERY_KEY = "BRANCH_PRODUCTS_QUERY_KEY";

export const useQueryProductCategories = (enabled = true) => {
  const salonId = useSalonContextStore((s) => s.salonId);
  return useQuery({
    queryKey: [PRODUCT_CATEGORIES_QUERY_KEY, salonId],
    queryFn: () => salonProductsService.listCategories(),
    enabled: enabled && !!salonId,
  });
};

export const useQuerySalonProducts = (params: ISalonProductListParams = {}) => {
  const salonId = useSalonContextStore((s) => s.salonId);
  return useQuery({
    queryKey: [SALON_PRODUCTS_QUERY_KEY, salonId, params],
    queryFn: () => salonProductsService.list(params),
    enabled: !!salonId,
  });
};

export const useQuerySalonProduct = (publicId: string | null) => {
  const salonId = useSalonContextStore((s) => s.salonId);
  return useQuery({
    queryKey: [SALON_PRODUCT_QUERY_KEY, salonId, publicId],
    queryFn: () => salonProductsService.getById(publicId!),
    enabled: !!salonId && !!publicId,
  });
};

export const useQueryBranchProducts = (
  branchPublicId: string | null,
  page = 1,
  pageSize = 20
) => {
  return useQuery({
    queryKey: [BRANCH_PRODUCTS_QUERY_KEY, branchPublicId, page, pageSize],
    queryFn: () => salonProductsService.listPublic(branchPublicId!, page, pageSize),
    enabled: !!branchPublicId,
  });
};

export const useMutateSalonProducts = () => {
  const queryClient = useQueryClient();
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [SALON_PRODUCTS_QUERY_KEY] }),
      queryClient.invalidateQueries({ queryKey: [SALON_PRODUCT_QUERY_KEY] }),
      queryClient.invalidateQueries({ queryKey: [BRANCH_PRODUCTS_QUERY_KEY] }),
    ]);

  return {
    create: useMutation({
      mutationFn: (body: ICreateSalonProductRequest) => salonProductsService.create(body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ publicId, body }: { publicId: string; body: IUpdateSalonProductRequest }) =>
        salonProductsService.update(publicId, body),
      onSuccess: invalidate,
    }),
    patchActive: useMutation({
      mutationFn: ({ publicId, isActive }: { publicId: string; isActive: boolean }) =>
        salonProductsService.patchActive(publicId, isActive),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (publicId: string) => salonProductsService.remove(publicId),
      onSuccess: invalidate,
    }),
    setBranchListing: useMutation({
      mutationFn: ({
        publicId,
        branchPublicId,
        body,
      }: {
        publicId: string;
        branchPublicId: string;
        body: ISetSalonProductBranchListingRequest;
      }) => salonProductsService.setBranchListing(publicId, branchPublicId, body),
      onSuccess: invalidate,
    }),
    uploadPhoto: useMutation({
      mutationFn: ({
        productPublicId,
        file,
        displayOrder,
      }: {
        productPublicId: string;
        file: File;
        displayOrder?: number;
      }) =>
        mediaService.upload(MediaEntityType.SalonProduct, productPublicId, {
          file,
          usageType: MediaUsageType.Gallery,
          displayOrder,
        }),
      onSuccess: invalidate,
    }),
    deletePhoto: useMutation({
      mutationFn: ({
        productPublicId,
        photoPublicId,
      }: {
        productPublicId: string;
        photoPublicId: string;
      }) => salonProductsService.deletePhoto(productPublicId, photoPublicId),
      onSuccess: invalidate,
    }),
  };
};
