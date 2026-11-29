"use client";

import { useQuery } from "@tanstack/react-query";
import { customerMoney } from "./customerMoney.service";

export const appointmentMoneyKey = (id: string) => ["appointment-money", id];

export function useDepositStatus(id?: string) {
  return useQuery({
    queryKey: [...appointmentMoneyKey(id ?? ""), "status"],
    queryFn: () => customerMoney.status(id!),
    enabled: !!id,
    refetchOnWindowFocus: "always",
    refetchInterval: ({ state }) => ["pending", "unknown"].includes(state.data?.status ?? "") ? 15_000 : false,
  });
}
