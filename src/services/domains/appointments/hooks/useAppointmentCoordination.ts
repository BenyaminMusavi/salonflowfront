"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import { APPOINTMENT_KEYS } from "./useSalonAppointment";
import { MY_APPOINTMENTS_QUERY_KEY } from "./useQueryMyAppointments";
import { MY_APPOINTMENT_DETAIL_QUERY_KEY } from "./useQueryMyAppointmentById";

type Delay = { recordedAt: string | null; canCancelWithoutPenalty: boolean };
type Proposal = { id: string; originalStartTime: string; proposedStartTime: string; proposedBySalon: boolean };
type Change =
  | { kind: "delay" }
  | { kind: "propose"; start: string }
  | { kind: "accept" | "dismiss"; proposalId: string };

export function useAppointmentCoordination(id: string | undefined, salon: boolean, proposalsEnabled: boolean) {
  const client = useQueryClient();
  const key = ["appointment-coordination", salon, id];
  const address = API_ADDRESS.APPOINTMENTS;
  const delay = useQuery({
    queryKey: [...key, "delay"],
    enabled: !!id,
    refetchInterval: 60_000,
    queryFn: async () => (await axiosInstance.get<unknown, TResponse<Delay>>(address.SALON_DELAY(id!))).data,
  });
  const proposal = useQuery({
    queryKey: [...key, "proposal"],
    enabled: !!id && proposalsEnabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const result = await axiosInstance.get<unknown, TResponse<Proposal> | string>(address.RESCHEDULE_PROPOSAL(id!));
      return typeof result === "object" ? result?.data ?? null : null;
    },
  });
  const change = useMutation({
    mutationFn: async (action: Change) => {
      if (!id) return;
      if (action.kind === "delay") await axiosInstance.post(address.SALON_DELAY(id));
      if (action.kind === "propose") await axiosInstance.post(address.RESCHEDULE_PROPOSAL(id), { proposedStartTime: action.start });
      if (action.kind === "accept") await axiosInstance.post(address.ACCEPT_RESCHEDULE_PROPOSAL(id, action.proposalId));
      if (action.kind === "dismiss") await axiosInstance.delete(address.RESCHEDULE_PROPOSAL(id, action.proposalId));
    },
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ["appointment-coordination"] }),
      ...[...APPOINTMENT_KEYS, MY_APPOINTMENTS_QUERY_KEY, MY_APPOINTMENT_DETAIL_QUERY_KEY]
        .map((queryKey) => client.invalidateQueries({ queryKey: [queryKey] })),
    ]),
  });
  return { delay, proposal, change };
}
