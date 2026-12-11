import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { it, expect, vi } from "vitest";
import { useQueryAgenda } from "./useQueryAgenda";
import { useQuerySalonAppointmentDetails } from "./useSalonAppointment";

const state = vi.hoisted(() => ({ status: 1 }));
vi.mock("@/services/salon-context-store/useSalonContextStore", () => ({
  useSalonContextStore: (select: (s: { salonId: number }) => unknown) => select({ salonId: 1 }),
}));
vi.mock("@/services/domains/salons/hooks/useQuerySalonById", () => ({ useQuerySalonById: () => ({}) }));
vi.mock("../appointments.service", () => ({ default: {
  getAgenda: async () => ({ data: { days: [{ items: [{ numericId: 1, status: state.status }] }] } }),
  getSalonDetails: async () => ({ data: { status: state.status } }),
} }));

it("refreshes the visible agenda and open details after the server checks a customer in", async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const view = renderHook(() => ({
    list: useQueryAgenda({ from: "2026-12-11", to: "2026-12-11" }),
    detail: useQuerySalonAppointmentDetails("appointment"),
  }), { wrapper: ({ children }: { children: ReactNode }) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  try {
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(view.result.current.list.items[0].status).toBe(1);
    expect(view.result.current.detail.data?.data.status).toBe(1);
    state.status = 5;
    await act(async () => { await vi.advanceTimersByTimeAsync(30100); });
    expect(view.result.current.list.items[0].status).toBe(5);
    expect(view.result.current.detail.data?.data.status).toBe(5);
  } finally {
    view.unmount();
    client.clear();
    vi.useRealTimers();
  }
});
