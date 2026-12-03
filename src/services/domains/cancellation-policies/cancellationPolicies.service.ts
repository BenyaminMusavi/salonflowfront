import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";

export interface PolicyChanges {
  persianTitle: string;
  englishTitle: string;
  description: string;
  freeHours: number;
  latePercent: number;
  noShowPercent: number;
  minimumDepositPercent: number;
  graceMinutes: number;
  isDefault: boolean;
  isActive: boolean;
  displayOrder: number;
}

type Policy = PolicyChanges & { policyId: string; versionId: string };
type Settings = {
  salonPolicyId: string | null;
  offerings: { offeringId: string; policyId: string }[] | null;
};

const paths = API_ADDRESS.CANCELLATION_POLICIES;

export const cancellationPolicies = {
  async list(admin: boolean) {
    return (await axiosInstance.get<unknown, TResponse<Policy[]>>(admin ? paths.ADMIN : paths.SALON)).data;
  },
  async save(changes: PolicyChanges, id?: string) {
    return id
      ? axiosInstance.put(paths.ADMIN_BY_ID(id), changes)
      : axiosInstance.post(paths.ADMIN, changes);
  },
  async settings() {
    return (await axiosInstance.get<unknown, TResponse<Settings>>(paths.SETTINGS)).data;
  },
  async select(policyId: string | null, offeringId?: string) {
    await axiosInstance.put(offeringId ? paths.OFFERING(offeringId) : paths.SETTINGS, { policyId });
  },
};
