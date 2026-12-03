import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type {
  IInviteStaffRequest,
  IStaffTimeBlockRequest,
  TStaffTimeBlockEntity,
  TStaffTimeBlocksEntity,
  THourlyLeavePolicyEntity,
  IScheduleConflict,
  IScheduleExceptionRequest,
  IUpdateStaffRequest,
  IWeeklyDay,
  TMyStaffEntity,
  TRemovalImpactEntity,
  TScheduleExceptionEntity,
  TStaffItemEntity,
  TStaffListEntity,
  TTeamScheduleEntity,
  TWeeklyScheduleEntity,
  TSalonWeeklyHoursEntity,
  ISalonHoursOverride,
  ISalonHoursOverrideRequest,
  TScheduleHistoryEntity,
} from "./types/staff.type";

class StaffService {
  async list() {
    return await axiosInstance.get<unknown, TStaffListEntity>(API_ADDRESS.STAFF.BASE);
  }

  async me() {
    return await axiosInstance.get<unknown, TMyStaffEntity>(API_ADDRESS.STAFF.ME);
  }

  async invite(body: IInviteStaffRequest) {
    return await axiosInstance.post<unknown, TStaffItemEntity>(API_ADDRESS.STAFF.INVITATIONS, body);
  }

  async update(publicId: string, body: IUpdateStaffRequest) {
    return await axiosInstance.patch<unknown, TStaffItemEntity>(API_ADDRESS.STAFF.BY_ID(publicId), body);
  }

  async remove(publicId: string) {
    return await axiosInstance.delete(API_ADDRESS.STAFF.BY_ID(publicId));
  }

  async removalImpact(publicId: string) {
    return await axiosInstance.get<unknown, TRemovalImpactEntity>(API_ADDRESS.STAFF.REMOVAL_IMPACT(publicId));
  }

  async resendInvitation(publicId: string) {
    return await axiosInstance.post(API_ADDRESS.STAFF.RESEND_INVITATION(publicId));
  }

  async saveWeekly(publicId: string, days: IWeeklyDay[]) {
    return await axiosInstance.put<unknown, TWeeklyScheduleEntity>(API_ADDRESS.STAFF.WEEKLY(publicId), { days });
  }

  async getScheduleHistory(beforeId?: number) {
    return axiosInstance.get<unknown, TScheduleHistoryEntity>(API_ADDRESS.STAFF.SCHEDULE_HISTORY, {
      params: { beforeId },
    });
  }

  async listSalonHoursOverrides() {
    return axiosInstance.get<unknown, TResponse<ISalonHoursOverride[]>>(API_ADDRESS.STAFF.SALON_HOURS_OVERRIDES);
  }

  async previewSalonHoursOverride(body: ISalonHoursOverrideRequest) {
    return axiosInstance.post<unknown, TResponse<IScheduleConflict[]>>(`${API_ADDRESS.STAFF.SALON_HOURS_OVERRIDES}/preview`, body);
  }

  async saveSalonHoursOverride(body: ISalonHoursOverrideRequest) {
    return axiosInstance.put<unknown, TResponse<IScheduleConflict[]>>(API_ADDRESS.STAFF.SALON_HOURS_OVERRIDES, body);
  }

  async getSalonWeeklyHours() {
    return axiosInstance.get<unknown, TSalonWeeklyHoursEntity>(API_ADDRESS.STAFF.SALON_WEEKLY_HOURS);
  }

  async previewSalonWeeklyHours(days: IWeeklyDay[]) {
    return axiosInstance.post<unknown, TResponse<IScheduleConflict[]>>(`${API_ADDRESS.STAFF.SALON_WEEKLY_HOURS}/preview`, { days });
  }

  async saveSalonWeeklyHours(days: IWeeklyDay[]) {
    return axiosInstance.put<unknown, TSalonWeeklyHoursEntity>(API_ADDRESS.STAFF.SALON_WEEKLY_HOURS, { days });
  }

  async listSalonClosures() {
    return axiosInstance.get<unknown, TStaffTimeBlocksEntity>(API_ADDRESS.STAFF.SALON_CLOSURES);
  }

  async saveSalonClosure(blockId: string | null, request: IStaffTimeBlockRequest, preview = false) {
    const url = API_ADDRESS.STAFF.SALON_CLOSURES;
    return blockId
      ? axiosInstance.put<unknown, TStaffTimeBlockEntity>(`${url}/${blockId}`, request, { params: { preview } })
      : axiosInstance.post<unknown, TStaffTimeBlockEntity>(url, request, { params: { preview } });
  }

  async deleteSalonClosure(blockId: string) {
    return axiosInstance.delete(`${API_ADDRESS.STAFF.SALON_CLOSURES}/${blockId}`);
  }

  async getHourlyLeavePolicy() {
    return axiosInstance.get<unknown, THourlyLeavePolicyEntity>(API_ADDRESS.STAFF.HOURLY_LEAVE_POLICY);
  }

  async setHourlyLeavePolicy(required: boolean) {
    return axiosInstance.put<unknown, THourlyLeavePolicyEntity>(API_ADDRESS.STAFF.HOURLY_LEAVE_POLICY, { required });
  }

  async reviewTimeBlock(publicId: string, blockId: string, approve: boolean) {
    return axiosInstance.post<unknown, TStaffTimeBlockEntity>(
      `${API_ADDRESS.STAFF.TIME_BLOCKS(publicId)}/${blockId}/review`, { approve }
    );
  }

  async listTimeBlocks(publicId: string) {
    return axiosInstance.get<unknown, TStaffTimeBlocksEntity>(API_ADDRESS.STAFF.TIME_BLOCKS(publicId));
  }

  async saveTimeBlock(publicId: string, blockId: string | null, request: IStaffTimeBlockRequest, preview = false) {
    const url = API_ADDRESS.STAFF.TIME_BLOCKS(publicId);
    return blockId
      ? axiosInstance.put<unknown, TStaffTimeBlockEntity>(`${url}/${blockId}`, request, { params: { preview } })
      : axiosInstance.post<unknown, TStaffTimeBlockEntity>(url, request, { params: { preview } });
  }

  async deleteTimeBlock(publicId: string, blockId: string) {
    return axiosInstance.delete(`${API_ADDRESS.STAFF.TIME_BLOCKS(publicId)}/${blockId}`);
  }

  async previewWeekly(publicId: string, days: IWeeklyDay[]) {
    return axiosInstance.post<unknown, TResponse<IScheduleConflict[]>>(API_ADDRESS.STAFF.WEEKLY_PREVIEW(publicId), { days });
  }

  async previewException(publicId: string, body: IScheduleExceptionRequest) {
    return await axiosInstance.post<unknown, TScheduleExceptionEntity>(API_ADDRESS.STAFF.EXCEPTION_PREVIEW(publicId), body);
  }

  async addException(publicId: string, body: IScheduleExceptionRequest) {
    return await axiosInstance.post<unknown, TScheduleExceptionEntity>(API_ADDRESS.STAFF.EXCEPTIONS(publicId), body);
  }

  async team(from: string, to: string) {
    return await axiosInstance.get<unknown, TTeamScheduleEntity>(API_ADDRESS.STAFF.TEAM_SCHEDULE, {
      params: { from, to },
    });
  }
}

const staffService = new StaffService();
export default staffService;
