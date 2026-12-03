import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import axiosInstance from "@/services/common/http/axios-instance";
import { useAppointmentCoordination } from "@/services/domains/appointments/hooks/useAppointmentCoordination";
import AppointmentCoordination from "./AppointmentCoordination";

const id = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";

function Panel({ canPropose }: { canPropose: boolean }) {
  const coordination = useAppointmentCoordination(id, true, canPropose);
  return <AppointmentCoordination coordination={coordination} salon canPropose={canPropose} canRecordDelay={!canPropose} />;
}

it("lets the salon withdraw its own proposal and refreshes the empty proposal state", async () => {
  const proposalId = "68c9d2d8-cbf4-49e4-bf8c-b0e228299071";
  let withdrawn = false;
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async (url) =>
    url.endsWith("/salon-delay")
      ? { data: { recordedAt: null, canCancelWithoutPenalty: false } }
      : withdrawn ? "" : { data: {
        id: proposalId, originalStartTime: "2027-01-10T09:00:00Z",
        proposedStartTime: "2027-01-11T09:00:00Z", proposedBySalon: true,
      } },
  );
  const remove = vi.spyOn(axiosInstance, "delete").mockImplementation(async () => { withdrawn = true; });
  const client = new QueryClient();
  try {
    render(<QueryClientProvider client={client}><Panel canPropose /></QueryClientProvider>);
    const withdraw = await screen.findByRole("button", { name: "پس گرفتن پیشنهاد" });
    expect(screen.queryByRole("button", { name: "تأیید زمان جدید" })).not.toBeInTheDocument();

    fireEvent.click(withdraw);
    expect(await screen.findByRole("button", { name: "پیشنهاد جابه‌جایی" })).toBeVisible();
    expect(remove.mock.calls).toEqual([[`/api/appointments/${id}/reschedule-proposal/${proposalId}`]]);
  } finally {
    client.clear();
    get.mockRestore();
    remove.mockRestore();
  }
});

it("records a delay once and displays the server's penalty-free cancellation state", async () => {
  let recordedAt: string | null = null;
  const get = vi.spyOn(axiosInstance, "get").mockImplementation(async () => ({
    data: { recordedAt, canCancelWithoutPenalty: recordedAt !== null },
  }));
  const post = vi.spyOn(axiosInstance, "post").mockImplementation(async () => {
    recordedAt = "2027-01-10T09:15:00Z";
  });
  const client = new QueryClient();
  try {
    render(<QueryClientProvider client={client}><Panel canPropose={false} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "ثبت تأخیر سالن" }));

    await waitFor(() => expect(screen.getByText(/تأخیر سالن ثبت شد.*لغو بدون جریمه/)).toBeVisible());
    expect(screen.queryByRole("button", { name: "ثبت تأخیر سالن" })).not.toBeInTheDocument();
    expect(post.mock.calls).toEqual([[`/api/appointments/${id}/salon-delay`]]);
  } finally {
    client.clear();
    get.mockRestore();
    post.mockRestore();
  }
});
