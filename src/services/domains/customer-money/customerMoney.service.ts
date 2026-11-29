import axios from "axios";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import http from "@/services/common/http/axios-instance";

const api = API_ADDRESS.CUSTOMER_MONEY;

export interface DepositStatus {
  attemptId: string | null;
  status: string;
  amount: number;
  holdExpiresAt: string | null;
  depositPaid: boolean;
}

export interface DisputePolicy {
  opensAt: string;
  closesAt: string;
  terms: string;
}

export interface DisputeStatus {
  status: string;
  refundTargetAt: string | null;
  refundReviewAt: string | null;
}

export interface RefundCredit {
  cursor: number;
  id: string;
  amountRial: number;
  creditedAtUtc: string;
}

export interface Withdrawal {
  id: string;
  cursor: number;
  amountRial: number;
  ibanLastFour: string;
  confirmedAtUtc: string | null;
  bankState: number | null;
  releasedAtUtc: string | null;
}

interface DigipayPreference {
  enabled: boolean;
  available: boolean;
  termsVersion: string | null;
  terms: string | null;
}

export async function readMoney<T>(path: string, after?: number) {
  return (await http.get<unknown, TResponse<T>>(path, { params: { after } })).data;
}

async function readOptional<T>(path: string) {
  try {
    return await readMoney<T>(path);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export async function writeMoney<T>(method: "put" | "post", path: string, data?: unknown, skipAuthRetry = false) {
  return (await http.request<unknown, TResponse<T> | undefined>({ method, url: path, data, skipAuthRetry }))?.data;
}

class CustomerMoneyService {
  status = (id: string) => readMoney<DepositStatus>(api.DEPOSIT(id));
  policy = (id: string) => readMoney<DisputePolicy>(api.POLICY(id));
  dispute = (id: string) => readOptional<DisputeStatus>(api.DISPUTE(id));
  openDispute = (id: string) => writeMoney("post", api.DISPUTE(id));
  credits = (after: number) => readMoney<RefundCredit[]>(api.CREDITS, after);
  withdrawal = (id: string) => readOptional<Withdrawal>(api.WITHDRAWAL(id));
  requestWithdrawal = (id: string, data: { iban: string; nationalCode: string; birthDate: string }) =>
    writeMoney<Withdrawal>("put", api.WITHDRAWAL(id), data);
  sendCode = (id: string) => writeMoney("post", api.WITHDRAWAL_CODE(id));
  confirmWithdrawal = (id: string, code: string) =>
    writeMoney<Withdrawal>("post", api.WITHDRAWAL_CONFIRM(id), { code }, true);
  preference = (id: string) => readMoney<DigipayPreference>(api.SALON_DIGIPAY(id));
  savePreference = (id: string, enabled: boolean, acceptedTermsVersion: string | null) =>
    writeMoney<DigipayPreference>("put", api.SALON_DIGIPAY(id), { enabled, acceptedTermsVersion });
}

export const customerMoney = new CustomerMoneyService();
