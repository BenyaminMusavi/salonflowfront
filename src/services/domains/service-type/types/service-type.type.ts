import { TResponse } from "@/services/common/data-types/SharedDataTypes";

export interface ServiceSection {
  code: string;
  name: string;
  sortOrder: number;
}

export interface IServiceType {
  section?: ServiceSection | null;
  id: string | number;
  name: string;
  displayOrder?: number;
  imageUrl?: string | null;
  categoryPublicId?: string | null;
  categoryName?: string | null;
  categorySortOrder?: number;
  /** 1 = open, 2 = existing offerings only. */
  listingPolicy?: number;
}

export type TServiceTypeEntity = TResponse<IServiceType[]>;

export interface IServiceMenuType {
  section?: ServiceSection | null;
  id: string;
  name: string;
  displayOrder: number;
  manageExistingOnly: boolean;
  offeringPublicId?: string | null;
  isActive: boolean;
  isDeleted: boolean;
}

export interface IServiceMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  types: IServiceMenuType[];
}

export type TServiceMenuEntity = TResponse<IServiceMenuCategory[]>;

export interface IService {
  id: number;
  name: string;
  price: number;
  duration?: number;
  description?: string;
}

export type TServicesEntity = TResponse<IService[]>;
