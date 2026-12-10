import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import consultationsService from "./consultations.service";
import type { IRecordConsultationOutcome } from "./types";

export const CONSULTATION_SALON_KEY = "CONSULTATION_SALON";
export const CONSULTATION_MINE_KEY = "CONSULTATION_MINE";

export function useQuerySalonConsultation(appointmentPublicId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [CONSULTATION_SALON_KEY, appointmentPublicId],
    queryFn: () => consultationsService.getForSalon(appointmentPublicId!),
    enabled: enabled && !!appointmentPublicId,
  });
}

export function useQueryMyConsultation(appointmentPublicId: string | undefined) {
  return useQuery({
    queryKey: [CONSULTATION_MINE_KEY, appointmentPublicId],
    queryFn: () => consultationsService.getMine(appointmentPublicId!),
    enabled: !!appointmentPublicId,
  });
}

export function useRecordConsultationOutcome(appointmentPublicId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { consultationPublicId: string; body: IRecordConsultationOutcome }) =>
      consultationsService.recordOutcome(input.consultationPublicId, input.body),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [CONSULTATION_SALON_KEY, appointmentPublicId] });
    },
  });
}

export function useDeclineConsultationQuote(appointmentPublicId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (quotePublicId: string) => consultationsService.declineQuote(quotePublicId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [CONSULTATION_MINE_KEY, appointmentPublicId] });
    },
  });
}
