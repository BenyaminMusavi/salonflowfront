"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { useQueryBranchServices } from "@/services/domains/salons/hooks/useQueryBranchServices";
import type { IBranchService, ISalonBranch } from "@/services/domains/salons/types/booking-browse.type";
import { ISalonServiceSummary } from "@/services/domains/salons/types/salon.type";
import { RouteAddress } from "@/shared/data/routeAddress";
import { getServiceTypeIcon } from "@/shared/data/serviceTypeIcons";
import { formatToman } from "@/shared/utils/salonDisplay";
import { APP_LOCALE } from "@/shared/utils/locale";
import EstimatedPriceLabel from "@/shared/components/composites/pricing/EstimatedPriceLabel";
import { depositSummary } from "@/services/domains/catalog/utils/financePolicy";
import ServicePrice from "@/shared/components/composites/service-price/ServicePrice";
import { groupByCategory } from "@/shared/utils/groupByCategory";
import { reportFunnelEvent, telemetryEnabled } from "@/shared/seo/telemetry";

interface SalonsDetailServicesProps {
  salonId: string;
  branches?: ISalonBranch[] | null;
  /** The branch picked on the page (shared with «امکانات و رفاه»); absent = the first active branch. */
  branchPublicId?: string | null;
  /** Names only — shown while/if the priced list can't load. */
  services?: ISalonServiceSummary[] | null;
  /** Server-read priced list (SSR) for one branch — used for that branch until the client copy loads. */
  initialItems?: { branchPublicId: string; items: IBranchService[] };
}

/**
 * «خدمات» with price and duration (the first active branch's priced list — every salon has one,
 * most have only one). A row starts booking with that service already picked.
 */
export default function SalonsDetailServices({ salonId, branches, branchPublicId, services, initialItems }: SalonsDetailServicesProps) {
  const active = (branches ?? []).filter((b) => b.publicId && b.isActive !== false);
  const branch = active.find((b) => b.publicId === branchPublicId) ?? active[0] ?? (branches ?? []).find((b) => b.publicId) ?? null;
  const fallback = initialItems && initialItems.branchPublicId === branch?.publicId ? initialItems.items : [];
  const priced = useQueryBranchServices(branch?.publicId ?? null).data?.data ?? fallback;
  const items = priced.filter((s) => s.offeringPublicId);
  const section = useRef<HTMLDivElement>(null);
  const hasServices = Boolean(items.length || services?.length);
  useEffect(() => {
    if (!telemetryEnabled || !hasServices || !section.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        reportFunnelEvent("salon_services_view", salonId);
        observer.disconnect();
      }
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, [hasServices, salonId]);

  if (!hasServices) return null;

  const reportBookingLink = (offeringPublicId?: string | null) => {
    reportFunnelEvent("booking_start", salonId);
    if (offeringPublicId) reportFunnelEvent("booking_service_selected", offeringPublicId);
  };

  const bookHref = (offeringPublicId?: string | null) => {
    const q = new URLSearchParams();
    if (offeringPublicId) q.set("service", offeringPublicId);
    if (branch?.publicId) q.set("branch", branch.publicId);
    const qs = q.toString();
    return `${RouteAddress.SALONS.BOOK(salonId)}${qs ? `?${qs}` : ""}`;
  };

  return (
    <div ref={section} className="mt-6 px-safe-area">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-foreground">خدمات</h2>
        {active.length > 1 && branch ? (
          <span className="text-[11px] text-foreground-muted">قیمت‌ها در شعبه‌ی {branch.name}</span>
        ) : null}
      </div>

      {items.length ? (
        <div className="flex flex-col gap-4">
          {groupByCategory(items).map((group) => (
          <div key={group.name}>
          <h3 className="mb-2 text-xs font-semibold text-foreground-muted">{group.name}</h3>
          <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-surface">
          {group.rows.map((svc) => {
            const Icon = getServiceTypeIcon(svc.serviceTypeName ?? svc.name);
            const bounds = svc.optionRange;
            const deposit = svc.requiresDeposit && !svc.priceEstimate && !svc.options?.length
              ? depositSummary(svc) : null;
            const durationLabel = bounds
              ? bounds.minimumDurationMinutes === bounds.maximumDurationMinutes
                ? `${bounds.minimumDurationMinutes} دقیقه`
                : `${bounds.minimumDurationMinutes} تا ${bounds.maximumDurationMinutes} دقیقه`
              : svc.options?.length ? "مدت وابسته به انتخاب"
                : `${svc.durationMinutes.toLocaleString(APP_LOCALE)} دقیقه`;
            return (
              <Link
                key={svc.offeringPublicId}
                href={bookHref(svc.offeringPublicId)}
                onClick={() => reportBookingLink(svc.offeringPublicId)}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover active:bg-surface-hover"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-brand text-content-brand">
                  <Icon size={18} weight="duotone" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-bold text-foreground">{svc.name}</span>
                  {svc.description && <span className="block whitespace-pre-line break-words text-xs text-foreground-muted">{svc.description}</span>}
                  <span className="block text-xs text-foreground-muted">
                    {durationLabel}
                  </span>
                  {deposit && <span className="mt-1 block text-xs font-medium leading-5 text-primary">{deposit}</span>}
                </span>
                {svc.priceEstimate?.from != null ? <EstimatedPriceLabel from={svc.priceEstimate.from}
                  to={svc.priceEstimate.to} deposit={svc.priceEstimate.allowsDirectBooking ? svc.depositAmount : null}
                  className="max-w-[45%] text-xs text-foreground-muted" /> : bounds ? <span className="text-xs text-foreground-muted">
                  {bounds.minimumPrice === bounds.maximumPrice ? formatToman(bounds.minimumPrice)
                    : formatToman(bounds.minimumPrice) + " تا " + formatToman(bounds.maximumPrice)} تومان
                </span> : svc.requiresConsultationForOnlineBooking ? (
                  <span className="text-xs text-foreground-muted">قیمت پس از مشاوره</span>
                ) : svc.options?.length ? (
                  <span className="text-xs text-foreground-muted">بسته به گزینه</span>
                ) : svc.price <= 0 ? (
                  <span className="text-xs text-foreground-muted">قیمت مشخص نشده</span>
                ) : <ServicePrice
                  className="shrink-0"
                  price={svc.price}
                  basePrice={svc.basePrice}
                  validTo={svc.specialPriceValidTo}
                />}
                <CaretLeftIcon size={16} className="shrink-0 text-foreground-muted" />
              </Link>
            );
          })}
          </div>
          </div>
          ))}
        </div>
      ) : (
        <div className="no-scrollbar -mx-safe-area flex gap-2 overflow-x-auto px-safe-area">
          {(services ?? []).map((service, index) => (
            <Link
              key={service.offeringPublicId || service.id || `${service.name}-${index}`}
              href={bookHref(service.offeringPublicId)}
              onClick={() => reportBookingLink(service.offeringPublicId)}
              className="shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground"
            >
              {service.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
