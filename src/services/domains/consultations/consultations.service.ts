import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import {
  IRecordConsultationOutcome,
  TConsultationCustomerEntity,
  TConsultationSalonEntity,
} from "./types";

function isAbsent(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === 404 || status === 204;
}

class ConsultationsService {
  async getForSalon(appointmentPublicId: string): Promise<TConsultationSalonEntity | null> {
    try {
      const body = await axiosInstance.get<unknown, TConsultationSalonEntity | "">(
        API_ADDRESS.CONSULTATION.SALON(appointmentPublicId)
      );
      if (!body || typeof body !== "object" || !body.data) return null;
      return body;
    } catch (error) {
      if (isAbsent(error)) return null;
      throw error;
    }
  }

  async getMine(appointmentPublicId: string): Promise<TConsultationCustomerEntity | null> {
    try {
      const body = await axiosInstance.get<unknown, TConsultationCustomerEntity | "">(
        API_ADDRESS.CONSULTATION.MINE(appointmentPublicId)
      );
      if (!body || typeof body !== "object" || !body.data) return null;
      return body;
    } catch (error) {
      if (isAbsent(error)) return null;
      throw error;
    }
  }

  async recordOutcome(consultationPublicId: string, body: IRecordConsultationOutcome) {
    return axiosInstance.put<unknown, TConsultationSalonEntity>(
      API_ADDRESS.CONSULTATION.OUTCOME(consultationPublicId),
      body
    );
  }

  async declineQuote(quotePublicId: string) {
    await axiosInstance.post(API_ADDRESS.CONSULTATION.DECLINE_QUOTE(quotePublicId));
  }
}

const consultationsService = new ConsultationsService();
export default consultationsService;
