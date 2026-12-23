"use client";

import { useQuery } from "@tanstack/react-query";
import salonProductsService from "@/services/domains/salon-products/salon-products.service";
import { BRANCH_PRODUCTS_QUERY_KEY } from "@/services/domains/salon-products/hooks";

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
