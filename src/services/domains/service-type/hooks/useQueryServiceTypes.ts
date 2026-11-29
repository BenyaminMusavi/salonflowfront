import { useQuery } from "@tanstack/react-query";
import serviceTypeService from "@/services/domains/service-type/services-type.service";
import type { IServiceMenuCategory, IServiceType } from "@/services/domains/service-type/types/service-type.type";

export const SERVICE_TYPE_QUERY_KEY = "SERVICE_TYPE_QUERY_KEY";

export const useQueryServiceTypes = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: [SERVICE_TYPE_QUERY_KEY],
    queryFn: () => serviceTypeService.getAll(),
    ...options,
  });
};

export const SERVICE_MENU_QUERY_KEY = "SERVICE_MENU_QUERY_KEY";

export const useQueryServiceMenu = (salonPublicId?: string | null, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: [SERVICE_MENU_QUERY_KEY, salonPublicId ?? "context"],
    queryFn: () => serviceTypeService.getMenu(salonPublicId || undefined),
    ...options,
  });
};

export function menuToServiceTypes(categories: IServiceMenuCategory[] | undefined): IServiceType[] {
  if (!categories?.length) return [];
  return categories.flatMap((category) =>
    category.types.map((type) => ({
      id: type.id,
      name: type.name,
      displayOrder: type.displayOrder,
      section: type.section,
      categoryPublicId: category.id,
      categoryName: category.name,
      categorySortOrder: category.sortOrder,
      listingPolicy: type.manageExistingOnly ? 2 : 1,
    }))
  );
}
