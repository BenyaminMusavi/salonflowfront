"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_ADDRESS } from "@/services/common/apiAddress";
import axiosInstance from "@/services/common/http/axios-instance";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { MY_APPOINTMENT_DETAIL_QUERY_KEY } from "@/services/domains/appointments/hooks/useQueryMyAppointmentById";
import { MY_APPOINTMENTS_QUERY_KEY } from "@/services/domains/appointments/hooks/useQueryMyAppointments";
import { SALON_APPOINTMENT_DETAILS_QUERY_KEY } from "@/services/domains/appointments/hooks/useSalonAppointment";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDayTime } from "@/shared/utils/salonTime";
import { Button } from "@/shared/components/primitives/button/Button";
import { MoneyInput } from "@/shared/components/primitives/input/MoneyInput";

type PriceChanges = {
  lines: { id: string; name: string; price: number }[];
  latest: {
    id: string;
    serviceName: string;
    status: "Proposed" | "AwaitingRefund" | "Applied" | "Declined" | "Expired" | "Closed";
    previousPrice: number;
    newPrice: number;
    refundRequired: number;
    offlineRefundAvailable: number;
    reason: string;
    expiresAtUtc?: string;
  } | null;
};

type Action =
  | { kind: "propose"; servicePublicId: string; newPrice: number; reason: string }
  | { kind: "decision"; id: string; accept: boolean }
  | { kind: "finalize"; id: string; confirmOfflineRefund?: number };

const statusText = {
  Proposed: "در انتظار پاسخ مشتری",
  AwaitingRefund: "تأیید شده · در انتظار تسویه تغییر مبلغ",
  Applied: "مبلغ تازه ثبت شد",
  Declined: "پیشنهاد رد شد",
  Expired: "مهلت پیشنهاد تمام شد",
  Closed: "این نوبت بسته شده است",
};

export function AppointmentPriceChangePanel({ appointmentId, owner = false, canPropose = false }: {
  appointmentId: string;
  owner?: boolean;
  canPropose?: boolean;
}) {
  const client = useQueryClient();
  const queryKey = ["appointment-price-changes", appointmentId, owner];
  const endpoints = API_ADDRESS.APPOINTMENTS;
  const query = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get<unknown, TResponse<PriceChanges>>(
      endpoints.PRICE_CHANGE_VIEW(appointmentId, owner)
    )).data,
    refetchInterval: (query) => query.state.data?.latest?.status === "AwaitingRefund" ? 15_000 : false,
  });
  const [open, setOpen] = useState(false);
  const [lineId, setLineId] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: async (action: Action) => {
      if (action.kind === "propose") {
        const { servicePublicId, newPrice, reason } = action;
        return (await axiosInstance.post<unknown, TResponse<PriceChanges>>(endpoints.PRICE_CHANGES(appointmentId),
          { servicePublicId, newPrice, reason })).data;
      }
      return (await axiosInstance.post<unknown, TResponse<PriceChanges>>(
        endpoints.PRICE_CHANGE_ACTION(appointmentId, action.id, action.kind),
        action.kind === "decision" ? { accept: action.accept } : { confirmOfflineRefund: action.confirmOfflineRefund }
      )).data;
    },
    onSuccess: (data) => {
      client.setQueryData(queryKey, data);
      setOpen(false);
      if (data?.latest?.status === "Declined" || data?.latest?.status === "AwaitingRefund") {
        void client.invalidateQueries({ queryKey: [MY_APPOINTMENT_DETAIL_QUERY_KEY, appointmentId] });
        void client.invalidateQueries({ queryKey: [MY_APPOINTMENTS_QUERY_KEY] });
        void client.invalidateQueries({ queryKey: [SALON_APPOINTMENT_DETAILS_QUERY_KEY] });
      }
    },
  });
  const latest = query.data?.latest;
  useEffect(() => {
    if (latest?.status === "Applied") {
      void client.invalidateQueries({ queryKey: [MY_APPOINTMENT_DETAIL_QUERY_KEY, appointmentId] });
      void client.invalidateQueries({ queryKey: [MY_APPOINTMENTS_QUERY_KEY] });
      void client.invalidateQueries({ queryKey: [SALON_APPOINTMENT_DETAILS_QUERY_KEY] });
    }
  }, [appointmentId, client, latest?.status]);
  const lines = query.data?.lines ?? [];
  const mayPropose = owner && canPropose && lines.length > 0
    && latest?.status !== "Proposed" && latest?.status !== "AwaitingRefund";
  if (!latest && !mayPropose && !query.isError) return null;

  return <section className="grid gap-3 rounded-2xl bg-surface-tertiary p-4 text-sm">
    <h2 className="font-bold">تغییر مبلغ نوبت</h2>
    {query.isError && (
      <Button type="button" variant="outline" onClick={() => void query.refetch()}>دریافت دوباره وضعیت تغییر مبلغ</Button>
    )}
    {latest && <>
      <p>{latest.serviceName}</p>
      <p className="text-foreground-muted">مبلغ قبلی {formatToman(latest.previousPrice)} تومان</p>
      <p className="font-semibold">مبلغ پیشنهادی {formatToman(latest.newPrice)} تومان</p>
      <p className="whitespace-pre-wrap break-words">{latest.reason}</p>
      <p role="status" className="text-foreground-muted">{statusText[latest.status]}</p>
      {latest.status === "Proposed" && latest.expiresAtUtc && (
        <p className="text-xs text-foreground-muted">مهلت پاسخ تا {formatSalonDayTime(latest.expiresAtUtc)}</p>
      )}
      {latest.status === "Proposed" && !owner && <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={save.isPending}
          onClick={() => save.mutate({ kind: "decision", id: latest.id, accept: true })}>تأیید مبلغ جدید</Button>
        <Button type="button" variant="outline" disabled={save.isPending}
          onClick={() => save.mutate({ kind: "decision", id: latest.id, accept: false })}>رد تغییر مبلغ</Button>
      </div>}
      {latest.status === "AwaitingRefund" && <>
        {latest.refundRequired > 0 && <p>مازاد بیعانه برای بازگشت {formatToman(latest.refundRequired)} تومان</p>}
        {owner && canPropose && <div className="grid gap-2">
          {latest.refundRequired > 0 && <p className="text-xs text-foreground-muted">
            پرداخت درگاهی از مسیر درگاه پیگیری می‌شود. بازگشت حضوری را پس از تحویل وجه ثبت کنید.
          </p>}
          {latest.offlineRefundAvailable > 0 && (
            <Button type="button" variant="outline" disabled={save.isPending}
              onClick={() => save.mutate({
                kind: "finalize", id: latest.id, confirmOfflineRefund: latest.offlineRefundAvailable,
              })}>تأیید تحویل {formatToman(latest.offlineRefundAvailable)} تومان</Button>
          )}
          <Button type="button" variant="outline" disabled={save.isPending}
            onClick={() => save.mutate({ kind: "finalize", id: latest.id })}>بررسی استرداد و ثبت مبلغ</Button>
        </div>}
      </>}
    </>}
    {mayPropose && !open && <Button type="button" variant="outline" className="justify-self-start" onClick={() => {
      setLineId(lines[0].id);
      setPrice(lines[0].price);
      setReason("");
      save.reset();
      setOpen(true);
    }}>پیشنهاد مبلغ جدید</Button>}
    {mayPropose && open && (
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (price != null && lineId && reason.trim() && !save.isPending)
          save.mutate({ kind: "propose", servicePublicId: lineId, newPrice: price, reason: reason.trim() });
      }}>
        <label className="grid gap-1">خدمت
          <select className="rounded-xl border border-input-border bg-input p-2" value={lineId} onChange={(event) => {
            setLineId(event.target.value);
            setPrice(lines.find((line) => line.id === event.target.value)?.price ?? null);
          }}>
            {lines.map((line) => <option key={line.id} value={line.id}>{line.name}</option>)}
          </select>
        </label>
        <MoneyInput aria-label="مبلغ پیشنهادی جدید" placeholder="مبلغ پیشنهادی جدید" value={price} onValueChange={setPrice} />
        <label className="grid gap-1">دلیل تغییر مبلغ
          <textarea className="rounded-xl border border-input-border bg-input p-2" required maxLength={500}
            value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <div className="flex gap-2">
          <Button type="submit" isLoading={save.isPending} disabled={price == null || !reason.trim()}>ارسال برای تأیید مشتری</Button>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>انصراف</Button>
        </div>
      </form>
    )}
    {save.isError && <p role="alert" className="text-error">{getApiErrorMessage(save.error, "تغییر مبلغ ثبت نشد.")}</p>}
  </section>;
}
