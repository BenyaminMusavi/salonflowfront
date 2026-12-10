"use client";

import Link from "next/link";
import { useState } from "react";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatToman } from "@/shared/utils/salonDisplay";
import { useDeclineConsultationQuote, useQueryMyConsultation } from "@/services/domains/consultations/hooks";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { formatSalonDateTime } from "@/shared/utils/salonTime";

const STATUS_FA: Record<string, string> = {
  Scheduled: "زمان‌بندی شده",
  AwaitingOutcome: "انجام شده",
  Completed: "تمام شده",
  Cancelled: "لغو شده",
  NoShow: "عدم حضور",
};

/** What the customer may see. The salon outcome and recommendation are not requested. */
export function ConsultationCard({ appointmentPublicId, salonPublicId, branchName }: { appointmentPublicId: string; salonPublicId?: string | null; branchName?: string | null }) {
  const query = useQueryMyConsultation(appointmentPublicId);
  const decline = useDeclineConsultationQuote(appointmentPublicId);
  const [confirmQuoteId, setConfirmQuoteId] = useState<string | null>(null);
  const record = query.data?.data;

  if (query.isLoading) {
    return <div className="h-20 animate-pulse rounded-[20px] bg-surface-tertiary" />;
  }
  if (!record) return null;

  const quote = record.quote && !(decline.isSuccess && decline.variables === record.quote.id)
    && Date.parse(record.quote.expiresAt) > Date.now() ? record.quote : null;
  const bookingParams = record.targetOfferingPublicId ? new URLSearchParams({
    service: record.targetOfferingPublicId,
    consultation: appointmentPublicId,
    ...(quote ? { quote: quote.id } : {}),
    ...(branchName ? { branchName } : {}),
  }) : null;

  return (
    <section className="rounded-[20px] bg-surface-tertiary p-4 text-sm">
      <p className="font-bold text-foreground">جلسه مشاوره</p>
      <p className="mt-1 text-xs text-foreground-muted">{STATUS_FA[record.status] ?? record.status}</p>
      <p className="mt-3 whitespace-pre-wrap break-words text-foreground">
        {record.customerNote?.trim() || "یادداشتی برای این جلسه نگذاشته‌اید."}
      </p>
      {record.targetServiceName ? (
        <p className="mt-2 text-foreground-muted">خدمت بعدی: {record.targetServiceName}</p>
      ) : null}
      {quote ? <div className="mt-3 space-y-1 text-foreground">
        <p className="font-semibold">پیشنهاد قطعی</p>
        <p>{formatToman(quote.price)} تومان · {quote.durationMinutes} دقیقه</p>
        <p>بیعانه {formatToman(quote.depositDue)} تومان</p>
        <p className="text-xs text-foreground-muted">
          اعتبار تا {formatSalonDateTime(quote.expiresAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
        </p>
      </div> : null}
      {bookingParams && salonPublicId && (quote || (!record.quote && !!record.releaseExpiresAt &&
        Date.parse(record.releaseExpiresAt) > Date.now())) ? <Link className="mt-3 inline-block font-semibold text-primary"
        href={RouteAddress.SALONS.BOOK(salonPublicId) + "?" + bookingParams}>
        {quote ? "پذیرش پیشنهاد و انتخاب زمان" : "رزرو خدمت بعدی"}
      </Link> : null}
      {quote && (confirmQuoteId === quote.id ? (
        <div className="mt-3 grid gap-2">
          <p>با رد این پیشنهاد، امکان رزرو با همین قیمت و مدت بسته می‌شود.</p>
          <div className="flex gap-3">
            <button type="button" disabled={decline.isPending} className="font-semibold text-error"
              onClick={() => decline.mutate(quote.id)}>تأیید رد پیشنهاد</button>
            <button type="button" disabled={decline.isPending}
              onClick={() => { decline.reset(); setConfirmQuoteId(null); }}>انصراف</button>
          </div>
        </div>
      ) : (
        <button type="button" className="mt-3 block text-sm text-error"
          onClick={() => setConfirmQuoteId(quote.id)}>رد پیشنهاد</button>
      ))}
      {decline.isError && <p role="alert" className="mt-2 text-xs text-error">
        {getApiErrorMessage(decline.error, "رد پیشنهاد ممکن نشد.")}
      </p>}
      <p className="mt-2 text-xs text-foreground-muted">
        {record.quoteDeclined || (decline.isSuccess && decline.variables === record.quote?.id)
          ? "این پیشنهاد را رد کرده‌اید."
          : record.releaseExpiresAt
          ? `می‌توانید خدمت بعدی را تا ${formatSalonDateTime(record.releaseExpiresAt, { day: "numeric", month: "long" })} رزرو کنید.`
          : "مجوز رزرو خدمت بعدی فعال نیست."}
      </p>
    </section>
  );
}
