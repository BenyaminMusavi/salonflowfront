"use client";

import Link from "next/link";
import { RouteAddress } from "@/shared/data/routeAddress";
import { CheckIcon } from "@phosphor-icons/react";
import { IBranchService } from "@/services/domains/salons/types/booking-browse.type";
import { formatToman } from "@/shared/utils/salonDisplay";
import ServicePrice from "@/shared/components/composites/service-price/ServicePrice";
import { cn } from "@/shared/utils/className";
import { APP_LOCALE } from "@/shared/utils/locale";
import { groupByCategory } from "@/shared/utils/groupByCategory";
import { BookPricingMatrix } from "./BookPricingMatrix";
import { OptionQuantityField, previewOption } from "@/shared/components/composites/pricing/OptionQuantityField";

interface BookServicesStepProps {
  services: IBranchService[];
  selectedServices: IBranchService[];
  isLoading?: boolean;
  onConfigure: (service: IBranchService) => void;
  releasedOfferingId?: string | null;
  quoteAppointmentId?: string;
  quoteUnavailable: boolean;
  onToggle: (service: IBranchService) => void;
}

export default function BookServicesStep({
  services,
  selectedServices,
  isLoading = false,
  onToggle,
  onConfigure,
  quoteAppointmentId,
  releasedOfferingId,
  quoteUnavailable,
}: BookServicesStepProps) {
  if (quoteAppointmentId) {
    const service = selectedServices[0];
    return <section className="rounded-2xl bg-surface p-4">
      {quoteUnavailable ? <><p>پیشنهاد قطعی در این شعبه در دسترس نیست یا اعتبار آن تمام شده است.</p>
        <Link className="mt-2 inline-block text-sm font-semibold text-primary" href={RouteAddress.RESERVATION.DETAILS(quoteAppointmentId)}>جزئیات جلسه مشاوره</Link></>
        : service?.quote ? <><h2 className="font-bold">{service.name}</h2>
          <p>{formatToman(service.quote.price)} تومان · {service.quote.durationMinutes} دقیقه</p>
          <p>بیعانه {formatToman(service.quote.depositDue)} تومان</p></>
        : "در حال بررسی پیشنهاد قطعی…"}
    </section>;
  }

  const consultationService = services.find((service) =>
    service.servicePublicId === "a0000000-0000-0000-0000-000000000049" && service.isOnlineBookable !== false);
  const multiSelected = selectedServices.length > 1;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-bold text-foreground">انتخاب خدمات</h2>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[72px] animate-pulse rounded-2xl bg-surface"
            />
          ))}
        </div>
      ) : null}

      {!isLoading && services.length === 0 ? (
        <div className="rounded-2xl bg-surface px-4 py-6 text-center">
          <p className="text-sm text-foreground-muted">
            خدمتی برای این شعبه تعریف نشده است.
          </p>
        </div>
      ) : null}

      {!isLoading && services.length > 0 ? (
        <div className="flex flex-col gap-4">
          {groupByCategory(services).map((group) => (
          <div key={group.name} className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold text-foreground-muted">{group.name}</h3>
          <ul className="flex flex-col gap-2">
          {group.rows.map((svc) => {
            const picked = selectedServices.find(
              (s) => s.offeringPublicId === svc.offeringPublicId
            );

            const selected = !!picked;
            const option = svc.options?.find((row) => row.id === picked?.selectedOptionPublicId);
            const quantity = picked?.quantity ?? 1;
            const optionPreview = option ? previewOption(option, quantity) : null;
            const estimate = svc.priceEstimate;
            const needsConsultation = (svc.requiresConsultationForOnlineBooking && releasedOfferingId !== svc.offeringPublicId) ||
              (estimate?.from != null && !estimate.allowsDirectBooking && (!svc.options?.length || svc.isOnlineBookable === false));
            const consultationSelected = !!consultationService && selectedServices.some((row) =>
              row.offeringPublicId === consultationService.offeringPublicId && row.targetOfferingPublicId === svc.offeringPublicId);
            const needsMain = !!svc.requiredMainServiceTypePublicIds?.length &&
              !selectedServices.some((main) => !main.requiredMainServiceTypePublicIds?.length &&
                svc.requiredMainServiceTypePublicIds?.includes(main.servicePublicId));
            return (
              <li key={svc.offeringPublicId}>
                <button
                  type="button"
                  onClick={() => onToggle(svc)}
                  aria-pressed={selected}
                  disabled={!selected && (svc.isOnlineBookable === false || needsConsultation)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-2xl px-4 py-3.5 text-right transition",
                    selected
                      ? "bg-primary/10 ring-1 ring-primary"
                      : "bg-surface hover:bg-surface-hover"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-input"
                    )}
                    aria-hidden
                  >
                    {selected ? <CheckIcon size={14} weight="bold" /> : null}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words text-sm font-bold text-foreground">
                        {svc.name}
                      </p>
                      {estimate?.from != null ? <span className="text-xs text-foreground-muted">
                        برآورد {estimate.to != null ? formatToman(estimate.from) + " تا " + formatToman(estimate.to) : "از " + formatToman(estimate.from)} تومان
                      </span> : !svc.options?.length ? <ServicePrice
                        className="shrink-0"
                        price={svc.price}
                        basePrice={svc.basePrice}
                        validTo={svc.specialPriceValidTo}
                      /> : null}
                    </div>
                    {svc.description && <p className="mt-1 whitespace-pre-line break-words text-xs text-foreground-muted">{svc.description}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-foreground-muted">
                        {svc.durationMinutes.toLocaleString(APP_LOCALE)} دقیقه
                      </span>
                      {(!estimate || estimate.allowsDirectBooking) && !svc.options?.length && svc.requiresDeposit ? (
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                          {(svc.depositAmount ?? 0) > 0
                            ? `بیعانه ${formatToman(svc.depositAmount ?? 0)} تومان`
                            : "بیعانه دارد"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
                {needsConsultation
                  ? <div className="px-4 py-1 text-xs text-foreground-muted">
                    <p>برای رزرو این خدمت ابتدا مشاوره بگیرید.</p>
                    {consultationService ? <button type="button" className="py-2 font-semibold text-primary"
                      onClick={() => {
                        const linked = { ...consultationService, targetOfferingPublicId: svc.offeringPublicId };
                        if (consultationSelected || !selectedServices.some((row) =>
                          row.offeringPublicId === consultationService.offeringPublicId)) onToggle(linked);
                        else onConfigure(linked);
                      }}>{consultationSelected ? "حذف جلسه مشاوره" : "انتخاب جلسه مشاوره"}</button> : null}
                  </div>
                  : svc.isOnlineBookable === false
                    ? <p className="px-4 py-1 text-xs text-foreground-muted">رزرو آنلاین این خدمت فعال نیست.</p>
                    : null}
                {selected && needsMain ? <p className="px-4 py-1 text-xs text-foreground-muted">یکی از خدمات اصلی را هم انتخاب کنید.</p> : null}
                {svc.packageComponentOfferingPublicIds?.length ? <p className="px-4 py-1 text-xs text-foreground-muted">
                  پکیج {svc.packageComponentOfferingPublicIds.length} خدمت با یک نفر
                </p> : null}
                {picked && !!svc.options?.length ? (
                  <div className="flex flex-col gap-2 px-4 py-2 text-sm">
                    {svc.pricingAttributes?.length ? (
                      <BookPricingMatrix attributes={svc.pricingAttributes} options={svc.options}
                        selectedOptionId={option?.id ?? undefined}
                        onSelect={(selectedOptionPublicId) => onConfigure({ ...picked, selectedOptionPublicId, quantity: 1 })} />
                    ) : <label className="flex flex-col gap-1">
                      گزینه خدمت
                      <select className="rounded-xl border border-input-border bg-input p-2"
                        value={option?.id ?? ""}
                        onChange={(event) => onConfigure({ ...picked, selectedOptionPublicId: event.target.value || undefined, quantity: 1 })}>
                        <option value="">انتخاب گزینه</option>
                        {svc.options.filter((row) => row.id).map((row) => (
                          <option key={row.id} value={row.id!}>
                            {row.name} · {formatToman(row.price)} تومان
                            {row.maxQuantity > 1 && !row.fixedPriceForQuantity ? " برای هر " + (row.unitName || "واحد") : ""}
                            {" · "}{row.durationMinutes} دقیقه
                            {row.maxQuantity > 1 && row.durationPerUnit ? " برای هر " + (row.unitName || "واحد") : ""}
                          </option>
                        ))}
                      </select>
                    </label>}
                    {option && option.maxQuantity > 1 ? <OptionQuantityField
                      key={option.id} option={option} quantity={quantity}
                      axes={svc.pricingAttributes}
                      label={svc.pricingAttributes?.find((attribute) => attribute.id === option.numericRate?.attributeId)?.title}
                      onChange={(quantity) => onConfigure({ ...picked, quantity })} /> : null}
                    {optionPreview && option && (option.maxQuantity > 1 || !!svc.pricingAttributes?.length) ? (
                      <p role="status" className="text-xs text-foreground-muted">
                        {svc.pricingAttributes?.length ? "مبلغ ترکیب انتخاب‌شده" : "مبلغ گزینه برای تعداد انتخاب‌شده"}{" "}
                        {formatToman(optionPreview.price)} تومان · {optionPreview.duration} دقیقه
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
          </ul>
          </div>
          ))}
        </div>
      ) : null}

      {multiSelected ? (
        <p className="text-xs leading-5 text-foreground-muted">
          همه خدمات انتخاب‌شده با یک نفر رزرو می‌شوند.
        </p>
      ) : null}
    </section>
  );
}
