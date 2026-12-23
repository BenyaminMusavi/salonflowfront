import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type {
  ICreateSalonProductRequest,
  ISalonProductListParams,
  ISetSalonProductBranchListingRequest,
  IUpdateSalonProductRequest,
  TProductCategoriesEntity,
  IPublicSalonProductListParams,
  TPublicSalonProductEntity,
  TPublicSalonProductsEntity,
  TSalonProductEntity,
  TSalonProductsEntity,
} from "./types/salon-products.type";

class SalonProductsService {
  async listCategories() {
    return await axiosInstance.get<unknown, TProductCategoriesEntity>(
      API_ADDRESS.SALON_PRODUCTS.CATEGORIES
    );
  }

  async list(params: ISalonProductListParams = {}) {
    return await axiosInstance.get<unknown, TSalonProductsEntity>(
      API_ADDRESS.SALON_PRODUCTS.BASE,
      {
        params: {
          includeInactive: params.includeInactive ?? true,
          branchPublicId: params.branchPublicId || undefined,
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
        },
      }
    );
  }

  async getById(publicId: string) {
    return await axiosInstance.get<unknown, TSalonProductEntity>(
      API_ADDRESS.SALON_PRODUCTS.BY_ID(publicId)
    );
  }

  async create(body: ICreateSalonProductRequest) {
    return await axiosInstance.post<unknown, TSalonProductEntity>(
      API_ADDRESS.SALON_PRODUCTS.BASE,
      body
    );
  }

  async update(publicId: string, body: IUpdateSalonProductRequest) {
    return await axiosInstance.put<unknown, TSalonProductEntity>(
      API_ADDRESS.SALON_PRODUCTS.BY_ID(publicId),
      body
    );
  }

  async patchActive(publicId: string, isActive: boolean) {
    return await axiosInstance.patch<unknown, void>(
      API_ADDRESS.SALON_PRODUCTS.ACTIVE(publicId),
      null,
      { params: { isActive } }
    );
  }

  async remove(publicId: string) {
    return await axiosInstance.delete<unknown, void>(
      API_ADDRESS.SALON_PRODUCTS.BY_ID(publicId)
    );
  }

  async deletePhoto(publicId: string, photoPublicId: string) {
    return await axiosInstance.delete<unknown, void>(
      API_ADDRESS.SALON_PRODUCTS.PHOTO(publicId, photoPublicId)
    );
  }

  async setBranchListing(
    publicId: string,
    branchPublicId: string,
    body: ISetSalonProductBranchListingRequest
  ) {
    return await axiosInstance.put<unknown, TSalonProductEntity>(
      API_ADDRESS.SALON_PRODUCTS.BRANCH(publicId, branchPublicId),
      body
    );
  }

  async listPublic(branchPublicId: string, params: IPublicSalonProductListParams = {}) {
    return await axiosInstance.get<unknown, TPublicSalonProductsEntity>(
      API_ADDRESS.SALON.BRANCH_PRODUCTS(branchPublicId),
      {
        params: {
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 8,
          search: params.search || undefined,
          categoryPublicId: params.categoryPublicId || undefined,
          sort: params.sort && params.sort !== "newest" ? params.sort : undefined,
        },
      }
    );
  }

  async listPublicCategories(branchPublicId: string) {
    return await axiosInstance.get<unknown, TProductCategoriesEntity>(
      API_ADDRESS.SALON.BRANCH_PRODUCT_CATEGORIES(branchPublicId)
    );
  }

  async getPublic(branchPublicId: string, productPublicId: string) {
    return await axiosInstance.get<unknown, TPublicSalonProductEntity>(
      API_ADDRESS.SALON.BRANCH_PRODUCT(branchPublicId, productPublicId)
    );
  }
}

const salonProductsService = new SalonProductsService();
export default salonProductsService;
