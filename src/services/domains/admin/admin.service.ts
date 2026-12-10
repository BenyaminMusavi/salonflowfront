import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import {
  IAdminMediaVisibilityRequest,
  IAdminPlatformReportDateParams,
  IAdminSalonListParams,
  IAdminUsersParams,
  IBlockUserRequest,
  IRejectSalonRequest,
  IRevertNoShowRequest,
  ISalonReasonRequest,
  TAdminDashboardSummaryEntity,
  TAdminSeoCacheEntity,
  SeoCacheStatus,
  TAdminConversionsEntity,
  TAdminMediaActionEntity,
  TAdminNoShowReviewEntity,
  TAdminPlatformReportName,
  TAdminPromoPerformanceEntity,
  TAdminReferralPerformanceEntity,
  TAdminSalonActionEntity,
  TAdminSalonDetailEntity,
  TAdminSalonListEntity,
  TAdminUserDetailEntity,
  TAdminUsersEntity,
} from "./types/admin.type";
import {
  IAdminPlatformInvoicesParams,
  IAdminSubscriptionsParams,
  TAdminPlatformInvoicesListEntity,
  TAdminSubscriptionsEntity,
} from "@/services/domains/subscriptions/types/subscriptions.type";

class AdminService {
  async getSeoCacheWork(status: SeoCacheStatus, page: number) {
    return await axiosInstance.get<unknown, TAdminSeoCacheEntity>(API_ADDRESS.ADMIN.SEO_CACHE, {
      params: { status, page, pageSize: 25 },
    });
  }

  async retrySeoCacheWork(id: string) {
    await axiosInstance.post<unknown, void>(API_ADDRESS.ADMIN.SEO_CACHE_RETRY(id));
  }

  async getConversions(params: IAdminPlatformReportDateParams) {
    return await axiosInstance.get<unknown, TAdminConversionsEntity>(
      API_ADDRESS.ADMIN.PLATFORM_REPORTS_CONVERSIONS,
      { params }
    );
  }

  async dashboardSummary() {
    return await axiosInstance.get<unknown, TAdminDashboardSummaryEntity>(
      API_ADDRESS.ADMIN.DASHBOARD_SUMMARY
    );
  }

  async listSalons(params: IAdminSalonListParams) {
    return await axiosInstance.get<unknown, TAdminSalonListEntity>(
      API_ADDRESS.ADMIN.SALONS,
      {
        params: {
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
          approvalStatus: params.approvalStatus,
          trustStatus: params.trustStatus,
          search: params.search || undefined,
        },
      }
    );
  }

  async getSalonDetail(publicId: string) {
    return await axiosInstance.get<unknown, TAdminSalonDetailEntity>(
      API_ADDRESS.ADMIN.SALON_BY_ID(publicId)
    );
  }

  async setSalonOnlineDepositPayment(publicId: string, enabled: boolean) {
    await axiosInstance.put(API_ADDRESS.ADMIN.SALON_ONLINE_DEPOSIT_PAYMENT(publicId), {
      enabled,
    });
  }

  async approveSalon(publicId: string) {
    return await axiosInstance.post<unknown, TAdminSalonActionEntity>(
      API_ADDRESS.ADMIN.SALON_APPROVE(publicId)
    );
  }

  async rejectSalon(publicId: string, data: IRejectSalonRequest) {
    return await axiosInstance.post<unknown, TAdminSalonActionEntity>(
      API_ADDRESS.ADMIN.SALON_REJECT(publicId),
      data
    );
  }

  async suspendSalon(publicId: string, data: ISalonReasonRequest) {
    return await axiosInstance.post<unknown, TAdminSalonActionEntity>(
      API_ADDRESS.ADMIN.SALON_SUSPEND(publicId),
      data
    );
  }

  async restoreSalon(publicId: string, data: ISalonReasonRequest) {
    return await axiosInstance.post<unknown, TAdminSalonActionEntity>(
      API_ADDRESS.ADMIN.SALON_RESTORE(publicId),
      data
    );
  }

  /** Read-only: what a no-show correction would touch (lines, deposit money, whether lines must be chosen). */
  async getNoShowReview(appointmentPublicId: string) {
    return await axiosInstance.get<unknown, TAdminNoShowReviewEntity>(
      API_ADDRESS.ADMIN.APPOINTMENT_NO_SHOW_REVIEW(appointmentPublicId)
    );
  }

  /** Success: 204 No Content. */
  async revertNoShow(appointmentPublicId: string, data: IRevertNoShowRequest) {
    return await axiosInstance.post<unknown, void>(
      API_ADDRESS.ADMIN.APPOINTMENT_REVERT_NO_SHOW(appointmentPublicId),
      data
    );
  }

  async hideMedia(mediaId: number, data: IAdminMediaVisibilityRequest) {
    return await axiosInstance.post<unknown, TAdminMediaActionEntity>(
      API_ADDRESS.ADMIN.MEDIA_HIDE(mediaId),
      data
    );
  }

  async unhideMedia(mediaId: number, data: IAdminMediaVisibilityRequest) {
    return await axiosInstance.post<unknown, TAdminMediaActionEntity>(
      API_ADDRESS.ADMIN.MEDIA_UNHIDE(mediaId),
      data
    );
  }

  async listUsers(params: IAdminUsersParams) {
    return await axiosInstance.get<unknown, TAdminUsersEntity>(API_ADDRESS.ADMIN.USERS, {
      params: {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
        role: params.role,
        search: params.search || undefined,
      },
    });
  }

  async getUserDetail(userPublicId: string) {
    return await axiosInstance.get<unknown, TAdminUserDetailEntity>(
      API_ADDRESS.ADMIN.USER_BY_ID(userPublicId)
    );
  }

  async blockUser(userPublicId: string, data: IBlockUserRequest) {
    return await axiosInstance.post<unknown, void>(
      API_ADDRESS.ADMIN.USER_BLOCK(userPublicId),
      data
    );
  }

  async unblockUser(userPublicId: string) {
    return await axiosInstance.post<unknown, void>(
      API_ADDRESS.ADMIN.USER_UNBLOCK(userPublicId)
    );
  }

  async listSubscriptions(params: IAdminSubscriptionsParams) {
    return await axiosInstance.get<unknown, TAdminSubscriptionsEntity>(
      API_ADDRESS.ADMIN.SUBSCRIPTIONS,
      {
        params: {
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
          status: params.status,
          search: params.search || undefined,
        },
      }
    );
  }

  async listSubscriptionInvoices(params: IAdminPlatformInvoicesParams) {
    return await axiosInstance.get<unknown, TAdminPlatformInvoicesListEntity>(
      API_ADDRESS.ADMIN.SUBSCRIPTION_INVOICES,
      {
        params: {
          page: params.page ?? 1,
          pageSize: params.pageSize ?? 20,
          status: params.status,
          search: params.search || undefined,
        },
      }
    );
  }

  async getPromoPerformance(params: IAdminPlatformReportDateParams) {
    return await axiosInstance.get<unknown, TAdminPromoPerformanceEntity>(
      API_ADDRESS.ADMIN.PLATFORM_REPORTS_PROMO,
      { params }
    );
  }

  async getReferralPerformance(params: IAdminPlatformReportDateParams) {
    return await axiosInstance.get<unknown, TAdminReferralPerformanceEntity>(
      API_ADDRESS.ADMIN.PLATFORM_REPORTS_REFERRAL,
      { params }
    );
  }

  async exportPlatformReport(
    params: IAdminPlatformReportDateParams & { report: TAdminPlatformReportName }
  ) {
    return await axiosInstance.get<unknown, Blob>(
      API_ADDRESS.ADMIN.PLATFORM_REPORTS_EXPORT,
      { params, responseType: "blob" }
    );
  }
}

const adminService = new AdminService();
export default adminService;
