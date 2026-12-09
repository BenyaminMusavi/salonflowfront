"use client";

import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

import { useEffect, useState } from "react";
import { CaretDownIcon, TrashIcon } from "@phosphor-icons/react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/shared/components/primitives/drawer/Drawer";
import { Button } from "@/shared/components/primitives/button/Button";
import { Checkbox } from "@/shared/components/primitives/checkbox/Checkbox";
import { Input } from "@/shared/components/primitives/input/Input";
import { MoneyInput } from "@/shared/components/primitives/input/MoneyInput";
import { DurationPicker } from "@/shared/components/primitives/input/DurationPicker";
import { Switch } from "@/shared/components/primitives/switch/Switch";
import {
  useMutateCatalogOfferings,
  useMutateOfferingStaff,
  useMutatePricingRules,
  useQueryOfferingStaff,
  useQueryPricingRules,
} from "@/services/domains/catalog/hooks";
import {
  PricingRuleScopeType,
  type IServiceOffering,
  type ServiceOfferingOption,
} from "@/services/domains/catalog/types/catalog.type";
import type { IServiceType } from "@/services/domains/service-type/types/service-type.type";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useMediaQuery } from "@/shared/hooks";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDate, salonWallClockToUtcIso, utcToSalonYmd } from "@/shared/utils/salonTime";
import { isValidServiceDuration } from "@/shared/utils/serviceDuration";
import { cn } from "@/shared/utils/className";
import { groupServiceTypeOptions } from "@/shared/utils/groupByCategory";
import {
  EMPTY_POLICY,
  policyFromOffering,
  policyToRequest,
  validatePolicy,
  type PolicyDraft,
} from "@/services/domains/catalog/utils/financePolicy";
import { InlineDateField } from "../_agenda/DayTimePicker";
import { SalonPolicySelect } from "../_components/SalonPolicySelect";
import { DepositFields } from "./FinancePolicyFields";
import { panelSheetClass } from "../_components/panelSheet";
import { DashboardSelect } from "../_components/DashboardSelect";
import type { DashboardToastState } from "../_components/DashboardToast";
import type { ISalonStaffMember } from "../_staff/useSalonStaff";

type Branch = { branchId: number; publicId: string; name: string };

const chip = (active: boolean) =>
  cn(
    "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
    active ? "bg-primary text-primary-foreground" : "bg-surface-hover text-foreground-muted"
  );

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="px-1 text-xs font-semibold text-foreground-muted">{children}</h3>;
}

/** «چه کسانی انجام می‌دهند» — toggles save at once; a person's own price/duration opens below. */
function Providers({
  offering,
  staff,
  onToast,
}: {
  offering: IServiceOffering;
  staff: ISalonStaffMember[];
  onToast: (t: DashboardToastState) => void;
}) {
  const assigned = useQueryOfferingStaff(offering.id).data?.data ?? [];
  const mutate = useMutateOfferingStaff();
  const [openId, setOpenId] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const bookable = staff.filter((s) => s.staffMemberId != null);

  const toggle = async (staffMemberId: number, on: boolean) => {
    try {
      if (on) await mutate.assign.mutateAsync({ offeringId: offering.id, body: { staffMemberId } });
      else await mutate.unassign.mutateAsync({ offeringId: offering.id, staffMemberId });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ذخیره ناموفق بود.") });
    }
  };

  const openPerson = (staffMemberId: number) => {
    const a = assigned.find((x) => x.staffMemberId === staffMemberId && x.isActive);
    setPrice(a?.customPrice ?? null);
    setDuration(a?.customDurationMinutes ?? null);
    setOpenId(openId === staffMemberId ? null : staffMemberId);
  };

  const savePerson = async (staffMemberId: number) => {
    if (duration != null && !isValidServiceDuration(duration)) {
      onToast({ type: "error", message: "مدت باید مضرب 15 دقیقه باشد." });
      return;
    }
    try {
      await mutate.assign.mutateAsync({
        offeringId: offering.id,
        body: { staffMemberId, customPrice: price, customDurationMinutes: duration },
      });
      setOpenId(null);
      onToast({ type: "success", message: "قیمت و مدت این نفر ذخیره شد." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ذخیره ناموفق بود.") });
    }
  };

  if (bookable.length === 0) {
    return (
      <p className="rounded-[16px] bg-background-secondary px-4 py-3 text-xs text-foreground-muted">
        هنوز پرسنل فعالی نیست. از «سالن ← پرسنل» دعوت کنید.
      </p>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
      {bookable.map((s) => {
        const a = assigned.find((x) => x.staffMemberId === s.staffMemberId && x.isActive);
        const on = !!a;
        const custom = a && (a.customPrice != null || a.customDurationMinutes != null);
        const expanded = on && openId === s.staffMemberId;
        return (
          <div key={s.publicId} className="flex flex-col">
            <div className="flex items-center gap-3 px-4 py-3">
              <Checkbox
                checked={on}
                disabled={mutate.assign.isPending || mutate.unassign.isPending}
                onCheckedChange={(v) => void toggle(s.staffMemberId!, v === true)}
                aria-label={`${s.name} این خدمت را انجام می‌دهد`}
              />
              <button
                type="button"
                disabled={!on}
                onClick={() => openPerson(s.staffMemberId!)}
                className="flex min-w-0 flex-1 items-center gap-2 text-right"
              >
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm font-semibold", on ? "text-foreground" : "text-foreground-muted")}>
                    {s.name}
                  </span>
                  {on ? (
                    <span className="block truncate text-xs tabular-nums text-foreground-muted">
                      {custom
                        ? `${formatToman(a!.customPrice ?? offering.basePrice)} تومان · ${a!.customDurationMinutes ?? offering.durationMinutes} دقیقه`
                        : "قیمت و مدت پیش‌فرض"}
                    </span>
                  ) : null}
                </span>
                {on ? (
                  <CaretDownIcon size={14} className={cn("shrink-0 text-foreground-muted transition-transform", expanded && "rotate-180")} />
                ) : null}
              </button>
            </div>
            {expanded ? (
              <div className="flex flex-col gap-3 px-4 pb-4">
                <MoneyInput
                  placeholder={`قیمت ${s.name} (پیش‌فرض ${formatToman(offering.basePrice)})`}
                  value={price}
                  onValueChange={setPrice}
                  className="rounded-[12px]"
                />
                <DurationPicker label={`مدت ${s.name}`} optional value={duration} onChange={setDuration} />
                <Button
                  type="button"
                  size="sm"
                  className="self-start rounded-[12px]"
                  isLoading={mutate.assign.isPending}
                  onClick={() => void savePerson(s.staffMemberId!)}
                >
                  ذخیره برای {s.name}
                </Button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** «قیمت ویژه»: a different price for a period (e.g. a discount), whole salon, at least one date. */
function SpecialPrices({
  offering,
  branches,
  onToast,
  onDelete,
}: {
  offering: IServiceOffering;
  branches: Branch[];
  onToast: (t: DashboardToastState) => void;
  onDelete: (ruleId: number, label: string) => void;
}) {
  const rules = (useQueryPricingRules().data?.data ?? []).filter(
    (r) => r.serviceTypeId === offering.serviceTypeId && r.scopeType !== PricingRuleScopeType.StaffSpecific
  );
  const mutate = useMutatePricingRules();
  const [adding, setAdding] = useState(false);
  const [price, setPrice] = useState<number | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Older branch-specific rules are no longer accepted by the backend; they stay listed so they can be removed.
  const describe = (r: (typeof rules)[number]) => {
    const where =
      r.scopeType === PricingRuleScopeType.BranchSpecific
        ? `شعبه ${branches.find((b) => b.branchId === r.branchId)?.name ?? ""}`
        : "";
    const dates = [r.validFrom, r.validTo]
      .map((d) => (d ? formatSalonDate(d, { day: "numeric", month: "long" }) : null))
      .filter(Boolean)
      .join(" تا ");
    return [where, dates].filter(Boolean).join(" · ");
  };

  // Two active special prices of one service can't overlap (an open end counts as unbounded).
  const overlapsExisting = () =>
    rules.some((r) => {
      if (!r.isActive || r.scopeType !== PricingRuleScopeType.Standard) return false;
      const rFrom = r.validFrom ? utcToSalonYmd(r.validFrom) : "0000-01-01";
      const rTo = r.validTo ? utcToSalonYmd(r.validTo) : "9999-12-31";
      return (from || "0000-01-01") <= rTo && rFrom <= (to || "9999-12-31");
    });

  const add = async () => {
    if (price == null || price <= 0) return onToast({ type: "error", message: "قیمت ویژه باید بیشتر از صفر باشد." });
    if (!from && !to) return onToast({ type: "error", message: "حداقل یکی از تاریخ‌ها را انتخاب کنید." });
    if (from && to && from > to) return onToast({ type: "error", message: "تاریخ «از» نباید بعد از «تا» باشد." });
    if (overlapsExisting()) {
      return onToast({ type: "error", message: "در این بازه قیمت ویژه‌ی فعال دیگری دارید؛ اول آن را حذف کنید." });
    }
    try {
      await mutate.create.mutateAsync({
        serviceTypeId: offering.serviceTypeId,
        serviceOfferingId: offering.id,
        scopeType: PricingRuleScopeType.Standard,
        price,
        validFrom: from ? salonWallClockToUtcIso(from, "00:00") : null,
        validTo: to ? salonWallClockToUtcIso(to, "23:59") : null,
      });
      setAdding(false);
      setPrice(null);
      setFrom("");
      setTo("");
      onToast({ type: "success", message: "قیمت ویژه ثبت شد." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "ثبت قیمت ویژه ناموفق بود.") });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {rules.length > 0 ? (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
          {rules.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold tabular-nums text-foreground">
                  {formatToman(r.price)} تومان
                </span>
                <span className="block truncate text-xs text-foreground-muted">{describe(r)}</span>
              </span>
              <button
                type="button"
                aria-label="حذف قیمت ویژه"
                onClick={() => onDelete(r.id, `${formatToman(r.price)} تومان · ${describe(r)}`)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-foreground-muted hover:bg-surface-hover"
              >
                <TrashIcon size={16} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {adding ? (
        <div className="flex flex-col gap-3 rounded-[16px] bg-background-secondary p-4">
          <MoneyInput placeholder="قیمت ویژه" value={price} onValueChange={setPrice} className="rounded-[12px]" />
          {/* Stacked: each field opens a full-width calendar under itself. */}
          <div className="flex flex-col gap-2">
            <InlineDateField label="از" value={from} onChange={setFrom} />
            <InlineDateField label="تا" value={to} onChange={setTo} />
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" className="rounded-[12px]" isLoading={mutate.create.isPending} onClick={() => void add()}>
              ثبت قیمت ویژه
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
              انصراف
            </Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="self-start px-1 text-xs font-semibold text-primary">
          ＋ قیمت ویژه
        </button>
      )}
    </div>
  );
}

/**
 * One service: what it costs and takes, who does it (and at what price each), special prices.
 * Creating shows only the basics; after the first save the same sheet continues with providers.
 */
export function ServiceEditor({
  open,
  offering,
  offerings,
  serviceTypes,
  usedServiceTypeNames,
  branches,
  staff,
  onOpenChange,
  onCreated,
  onRequestDelete,
  onRequestDeleteRule,
  onToast,
}: {
  open: boolean;
  offering: IServiceOffering | null;
  offerings: IServiceOffering[];
  serviceTypes: IServiceType[];
  usedServiceTypeNames: Set<string>;
  branches: Branch[];
  staff: ISalonStaffMember[];
  onOpenChange: (open: boolean) => void;
  onCreated: (offeringId: number) => void;
  onRequestDelete: (offering: IServiceOffering) => void;
  onRequestDeleteRule: (ruleId: number, label: string) => void;
  onToast: (t: DashboardToastState) => void;
}) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const mutations = useMutateCatalogOfferings();
  const editing = !!offering;
  const [serviceTypePublicId, setServiceTypePublicId] = useState("");
  const [estimateFrom, setEstimateFrom] = useState<number | null>(null);
  const [estimateTo, setEstimateTo] = useState<number | null>(null);
  const [options, setOptions] = useState<ServiceOfferingOption[]>([]);
  const [required, setRequired] = useState<string[]>([]);
  const [components, setComponents] = useState<string[]>([]);
  const [consultation, setConsultation] = useState(false);
  const [online, setOnline] = useState(true);
  const updateOption = (index: number, patch: Partial<ServiceOfferingOption>) =>
    setOptions((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const [basePrice, setBasePrice] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(45);
  const [policy, setPolicy] = useState<PolicyDraft>(EMPTY_POLICY);
  const [active, setActive] = useState(true);
  const [branchId, setBranchId] = useState<number | "">("");
  const [color, setColor] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [error, setError] = useState("");
  const [restorePublicId, setRestorePublicId] = useState("");
  const dirty = serviceTypePublicId !== "" || restorePublicId !== "" ||
    basePrice !== (offering?.basePrice ?? null) || duration !== (offering?.durationMinutes ?? 45) ||
    estimateFrom !== (offering?.priceEstimate?.from ?? null) || estimateTo !== (offering?.priceEstimate?.to ?? null) ||
    consultation !== (offering?.consultationMode === 1) || online !== (offering?.isOnlineBookable ?? true) ||
    active !== (offering?.isActive ?? true) || branchId !== (offering?.branchId ?? "") || color !== (offering?.color ?? "") ||
    JSON.stringify(options) !== JSON.stringify(offering?.options ?? []) ||
    JSON.stringify(required) !== JSON.stringify(offering?.requiredMainServiceTypePublicIds ?? []) ||
    JSON.stringify(components) !== JSON.stringify(offering?.packageComponentOfferingPublicIds ?? []) ||
    JSON.stringify(policy) !== JSON.stringify(policyFromOffering(offering));
  useUnsavedChanges(open && dirty);

  useEffect(() => {
    if (!open) return;
    setServiceTypePublicId("");
    setBasePrice(offering?.basePrice ?? null);
    setEstimateFrom(offering?.priceEstimate?.from ?? null);
    setEstimateTo(offering?.priceEstimate?.to ?? null);
    setOptions(offering?.options ?? []);
    setRequired(offering?.requiredMainServiceTypePublicIds ?? []);
    setComponents(offering?.packageComponentOfferingPublicIds ?? []);
    setConsultation(offering?.consultationMode === 1);
    setOnline(offering?.isOnlineBookable ?? true);
    setDuration(offering?.durationMinutes ?? 45);
    setPolicy(policyFromOffering(offering));
    setActive(offering?.isActive ?? true);
    setBranchId(offering?.branchId ?? "");
    setColor(offering?.color ?? "");
    setMoreOpen(false);
    setError("");
    setRestorePublicId("");
  }, [open, offering]);


  const save = async () => {
    if (!editing && !serviceTypePublicId) return setError("نوع خدمت را انتخاب کنید.");
    if (basePrice == null || basePrice < 0) return setError("قیمت را وارد کنید.");
    if (!isValidServiceDuration(duration)) return setError("مدت باید مضرب 15 دقیقه و حداکثر 12 ساعت باشد.");
    if ((estimateFrom != null && estimateFrom <= 0) ||
      (estimateTo != null && (estimateFrom == null || estimateTo <= estimateFrom))) {
      return setError("مبلغ شروع و پایان بازه را بررسی کنید.");
    }
    if (options.some((row) => !row.name.trim() || row.price <= 0 ||
      !isValidServiceDuration(row.durationMinutes) || !Number.isInteger(row.maxQuantity) ||
      row.maxQuantity < 1 || row.maxQuantity > 1000 ||
      (row.maxQuantity > 1 && !row.unitName?.trim()) ||
      (row.durationPerUnit && row.durationMinutes * row.maxQuantity > 720))) {
      return setError("نام، مبلغ، مدت و تعداد گزینه‌های خدمت را بررسی کنید.");
    }
    if (components.length && (components.length < 2 || components.length > 12 || basePrice <= 0)) {
      return setError("پکیج باید قیمت مثبت و 2 تا 12 خدمت داشته باشد.");
    }
    const policyError = validatePolicy(policy, basePrice);
    if (policyError) return setError(policyError);
    setError("");
    const body = {
      branchId: branchId ? Number(branchId) : null,
      durationMinutes: duration!,
      basePrice,
      bufferBeforeMinutes: offering?.bufferBeforeMinutes ?? 0,
      bufferAfterMinutes: offering?.bufferAfterMinutes ?? 0,
      isOnlineBookable: online,
      consultationMode: consultation ? 1 : 0,
      priceEstimate: estimateFrom == null ? {} : { from: estimateFrom, to: estimateTo },
      options,
      requiredMainServiceTypePublicIds: required,
      packageComponentOfferingPublicIds: components,
      ...policyToRequest(policy),
      color: color || null,
    };
    try {
      if (offering) {
        await mutations.update.mutateAsync({ id: offering.id, body });
        if (active !== offering.isActive) await mutations.patchActive.mutateAsync({ id: offering.id, isActive: active });
        onToast({ type: "success", message: "خدمت ذخیره شد." });
        onOpenChange(false);
      } else {
        const res = await mutations.create.mutateAsync({
          ...body,
          serviceTypePublicId,
          ...(restorePublicId.trim() ? { restorePublicId: restorePublicId.trim() } : {}),
        });
        onToast({ type: "success", message: "خدمت اضافه شد. حالا مشخص کنید چه کسانی انجامش می‌دهند." });
        const id = (res as { data?: { id?: number } })?.data?.id;
        if (id) onCreated(id);
        else onOpenChange(false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "ذخیره‌ی خدمت ناموفق بود."));
    }
  };

  const busy = mutations.create.isPending || mutations.update.isPending || mutations.patchActive.isPending;

  return (
    <Drawer open={open} onOpenChange={(next) => {
      if (next || (!busy && confirmNavigation(dirty))) onOpenChange(next);
    }} direction={isDesktop ? "left" : "bottom"}>
      <DrawerContent className={cn("border-border bg-background", panelSheetClass(isDesktop, 460))}>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-safe-area pb-6 pt-2 lg:px-6 lg:pt-6">
          <div className="mb-4">
            <DrawerTitle className="text-base font-bold">
              {offering ? offering.serviceTypeName : "خدمت جدید"}
            </DrawerTitle>
            <DrawerDescription className="sr-only">قیمت، مدت و پرسنل این خدمت</DrawerDescription>
          </div>

          <div className="flex flex-col gap-5">
            <section className="flex flex-col gap-3">
              {!editing ? (
                <DashboardSelect value={serviceTypePublicId} onChange={(e) => setServiceTypePublicId(e.target.value)}>
                  <option value="">نوع خدمت</option>
                  {groupServiceTypeOptions(serviceTypes.filter((t) => t.listingPolicy !== 2 || usedServiceTypeNames.has(`${t.name}|${branchId || ""}`) || [...usedServiceTypeNames].some((k) => k.startsWith(`${t.name}|`)))).map((group) => (
                    <optgroup key={group.name} label={group.name}>
                      {group.rows.map((t) => (
                        <option
                          key={String(t.id)}
                          value={String(t.id)}
                          disabled={usedServiceTypeNames.has(`${t.name}|${branchId || ""}`)}
                        >
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </DashboardSelect>
              ) : null}
              {error.includes("سابقه‌ی حذف") ? (
                <Input
                  dir="ltr"
                  value={restorePublicId}
                  onChange={(e) => setRestorePublicId(e.target.value)}
                  placeholder="شناسه سابقه‌ی حذف‌شده"
                  className="rounded-[12px]"
                />
              ) : null}
              <MoneyInput placeholder="قیمت پایه" value={basePrice} onValueChange={setBasePrice} className="rounded-[12px]" />
              <DurationPicker label="مدت" value={duration} onChange={setDuration} />
              <label className="flex items-center justify-between gap-3 text-sm">
                رزرو آنلاین
                <Switch checked={online} onCheckedChange={setOnline} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm">
                رزرو پس از مشاوره
                <Switch checked={consultation} onCheckedChange={setConsultation} />
              </label>
              <details className="rounded-2xl bg-background-secondary p-3">
                <summary className="cursor-pointer text-sm font-semibold">برآورد قیمت و گزینه‌ها</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <MoneyInput aria-label="قیمت شروع" placeholder="قیمت شروع" value={estimateFrom} onValueChange={setEstimateFrom} />
                  <MoneyInput aria-label="سقف بازه" placeholder="سقف بازه (اختیاری)" value={estimateTo} onValueChange={setEstimateTo} />
                  {options.map((row, index) => (
                    <div key={row.id ?? index} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                      <Input aria-label="نام گزینه" placeholder="نام گزینه" maxLength={100} value={row.name}
                        onChange={(event) => updateOption(index, { name: event.target.value })} />
                      <MoneyInput aria-label="مبلغ گزینه" placeholder="مبلغ گزینه یا نرخ واحد" value={row.price || null}
                        onValueChange={(price) => updateOption(index, { price: price ?? 0 })} />
                      <DurationPicker label="مدت گزینه" value={row.durationMinutes}
                        onChange={(durationMinutes) => updateOption(index, { durationMinutes: durationMinutes ?? 0 })} />
                      <Input aria-label="نام واحد" placeholder="نام واحد (مثلاً ناخن)" maxLength={30} value={row.unitName ?? ""}
                        onChange={(event) => updateOption(index, { unitName: event.target.value || null })} />
                      <label className="text-sm">حداکثر تعداد
                        <Input type="number" dir="ltr" inputMode="numeric" min={1} max={1000} value={row.maxQuantity || ""}
                          onChange={(event) => updateOption(index, { maxQuantity: event.target.valueAsNumber || 0 })} />
                      </label>
                      <label className="flex items-center justify-between text-sm">مدت به ازای هر واحد
                        <Switch checked={row.durationPerUnit} onCheckedChange={(durationPerUnit) => updateOption(index, { durationPerUnit })} />
                      </label>
                      <button type="button" className="self-start text-sm text-error"
                        onClick={() => setOptions((rows) => rows.filter((_, i) => i !== index))}>حذف گزینه</button>
                    </div>
                  ))}
                  <button type="button" className="self-start text-sm text-primary"
                    onClick={() => setOptions((rows) => [...rows, {
                      name: "", price: 0, durationMinutes: 45, maxQuantity: 1, durationPerUnit: false,
                    }])}>افزودن گزینه</button>
                </div>
              </details>
              <details className="rounded-2xl bg-background-secondary p-3">
                <summary className="cursor-pointer text-sm font-semibold">خدمت تکمیلی و اجزای پکیج</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <DashboardSelect aria-label="افزودن نوع خدمت اصلی" value="" onChange={(event) => {
                    if (event.target.value) setRequired([...required, event.target.value]);
                  }}>
                    <option value="">افزودن نوع خدمت اصلی</option>
                    {groupServiceTypeOptions(serviceTypes).map((group) => (
                      <optgroup key={group.name} label={group.name}>
                        {group.rows.filter((type) => !required.includes(String(type.id)) && String(type.id) !== serviceTypePublicId && type.name !== offering?.serviceTypeName)
                          .map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                      </optgroup>
                    ))}
                  </DashboardSelect>
                  {required.map((id) => (
                    <button key={id} type="button" className="self-start text-sm text-primary"
                      onClick={() => setRequired(required.filter((value) => value !== id))}>
                      حذف {serviceTypes.find((type) => String(type.id) === id)?.name ?? "خدمت اصلی"}
                    </button>
                  ))}
                  <DashboardSelect aria-label="افزودن جزء پکیج" value="" onChange={(event) => {
                    if (event.target.value) setComponents([...components, event.target.value]);
                  }}>
                    <option value="">افزودن جزء پکیج</option>
                    {offerings.filter((row) => row.isActive && row.id !== offering?.id &&
                      !row.packageComponentOfferingPublicIds?.length && row.serviceTypeName !== offering?.serviceTypeName &&
                      row.serviceTypeName !== serviceTypes.find((type) => String(type.id) === serviceTypePublicId)?.name &&
                      (row.branchId == null || row.branchId === branchId) && !components.includes(row.publicId))
                      .map((row) => <option key={row.publicId} value={row.publicId}>{row.serviceTypeName}</option>)}
                  </DashboardSelect>
                  {components.map((id) => (
                    <button key={id} type="button" className="self-start text-sm text-primary"
                      onClick={() => setComponents(components.filter((value) => value !== id))}>
                      حذف {offerings.find((row) => row.publicId === id)?.serviceTypeName ?? "جزء پکیج"}
                    </button>
                  ))}
                </div>
              </details>
              <DepositFields value={policy} onChange={setPolicy} />
              {offering?.publicId && <SalonPolicySelect key={offering.publicId} offeringId={offering.publicId} />}
              {editing ? (
                <label className="flex items-center justify-between gap-3 rounded-[16px] bg-background-secondary px-4 py-3">
                  <span>
                    <span className="block text-sm font-semibold text-foreground">قابل رزرو</span>
                    <span className="block text-xs text-foreground-muted">خاموش یعنی در رزرو آنلاین و سریع دیده نمی‌شود.</span>
                  </span>
                  <Switch checked={active} onCheckedChange={setActive} />
                </label>
              ) : null}
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="flex items-center gap-1 self-start px-1 text-xs font-semibold text-foreground-muted"
              >
                بیشتر (رنگ، شعبه)
                <CaretDownIcon size={12} className={cn("transition-transform", moreOpen && "rotate-180")} />
              </button>
              {moreOpen ? (
                <div className="flex flex-col gap-3">
                  {branches.length > 1 ? (
                    <DashboardSelect value={branchId} onChange={(e) => setBranchId(Number(e.target.value) || "")}>
                      <option value="">همه‌ی شعبه‌ها</option>
                      {branches.map((b) => (
                        <option key={b.publicId} value={b.branchId}>
                          فقط {b.name}
                        </option>
                      ))}
                    </DashboardSelect>
                  ) : null}
                  <label className="flex items-center justify-between gap-3 text-sm text-foreground">
                    رنگ در تقویم
                    <Input type="color" value={color || "#4fa39a"} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 rounded-[12px] p-1" />
                  </label>
                </div>
              ) : null}
              {error ? <p className="text-xs text-error">{error}</p> : null}
              <Button type="button" className="w-full rounded-[12px]" isLoading={busy} onClick={() => void save()}>
                {editing ? "ذخیره" : "افزودن خدمت"}
              </Button>
            </section>

            {offering ? (
              <>
                <section className="flex flex-col gap-2">
                  <SectionTitle>چه کسانی انجام می‌دهند</SectionTitle>
                  <Providers offering={offering} staff={staff} onToast={onToast} />
                </section>
                <section className="flex flex-col gap-2">
                  <SectionTitle>قیمت ویژه</SectionTitle>
                  <SpecialPrices
                    offering={offering}
                    branches={branches}
                    onToast={onToast}
                    onDelete={onRequestDeleteRule}
                  />
                </section>
                <button
                  type="button"
                  onClick={() => onRequestDelete(offering)}
                  className="self-center py-2 text-sm font-semibold text-error"
                >
                  حذف این خدمت
                </button>
              </>
            ) : null}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
