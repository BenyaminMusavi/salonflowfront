"use client";

import { DepositMode } from "@/services/common/enums/domain-enums";
import { confirmNavigation, useUnsavedChanges } from "@/shared/hooks/useUnsavedChanges";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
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
import { TextArea } from "@/shared/components/primitives/textArea/TextArea";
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
import type { IServiceMenuCategory, IServiceMenuType } from "@/services/domains/service-type/types/service-type.type";
import { getApiErrorMessage, getApiFieldErrorMessage, getApiErrorFieldData } from "@/services/domains/booking/utils/booking-mappers";
import { useMediaQuery } from "@/shared/hooks";
import { formatToman } from "@/shared/utils/salonDisplay";
import { formatSalonDate, salonWallClockToUtcIso, utcToSalonYmd } from "@/shared/utils/salonTime";
import { isValidServiceDuration } from "@/shared/utils/serviceDuration";
import { cn } from "@/shared/utils/className";
import { useServiceEditorHistory } from "./useServiceEditorHistory";
import { ServiceTypePicker } from "./ServiceTypePicker";
import { OfferingMatrixAxes } from "./OfferingMatrixAxes";
import { PricingChoiceFields } from "@/shared/components/composites/pricing/PricingChoiceFields";
import type { PricingAttribute } from "@/services/domains/catalog/pricingTemplates.service";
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
  const assignments = useQueryOfferingStaff(offering.id);
  const assigned = assignments.data?.data ?? [];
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

  if (assignments.isPending) return <p role="status" className="text-sm text-foreground-muted">در حال دریافت پرسنل خدمت…</p>;
  if (assignments.isError && !assignments.data) return (
    <div role="status" className="flex items-center justify-between gap-2 text-sm">
      دریافت پرسنل خدمت ناموفق بود.
      <Button type="button" variant="ghost" onClick={() => void assignments.refetch()}>تلاش دوباره</Button>
    </div>
  );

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
  menu,
  menuLoading,
  menuFailed,
  retryMenu,
  branches,
  staff,
  onOpenChange,
  justCreated,
  onCreated,
  onRequestDelete,
  onRequestDeleteRule,
  onToast,
}: {
  open: boolean;
  offering: IServiceOffering | null;
  offerings: IServiceOffering[];
  menu: IServiceMenuCategory[];
  menuLoading: boolean;
  menuFailed: boolean;
  retryMenu: () => void;
  branches: Branch[];
  staff: ISalonStaffMember[];
  onOpenChange: (open: boolean) => void;
  justCreated: boolean;
  onCreated: (offering: IServiceOffering) => void;
  onRequestDelete: (offering: IServiceOffering) => void;
  onRequestDeleteRule: (ruleId: number, label: string) => void;
  onToast: (t: DashboardToastState) => void;
}) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const mutations = useMutateCatalogOfferings();
  const editing = !!offering;
  const [serviceTypePublicId, setServiceTypePublicId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [estimateFrom, setEstimateFrom] = useState<number | null>(null);
  const [directEstimate, setDirectEstimate] = useState(false);
  const [estimateTo, setEstimateTo] = useState<number | null>(null);
  const [options, setOptions] = useState<ServiceOfferingOption[]>([]);
  const [pricingAttributes, setPricingAttributes] = useState<PricingAttribute[]>([]);
  const numericAxes = pricingAttributes.filter((axis) => axis.isActive && axis.kind >= 3 && axis.kind <= 6);
  const [required, setRequired] = useState<string[]>([]);
  const [components, setComponents] = useState<string[]>([]);
  const [consultation, setConsultation] = useState(false);
  const [online, setOnline] = useState(true);
  const updateOption = (index: number, patch: Partial<ServiceOfferingOption>) =>
    setOptions((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const [basePrice, setBasePrice] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [policy, setPolicy] = useState<PolicyDraft>(EMPTY_POLICY);
  const [branchId, setBranchId] = useState<number | "">("");
  const [color, setColor] = useState("");
  const [error, setError] = useState("");
  const [restorePublicId, setRestorePublicId] = useState("");
  const [restoreCandidates, setRestoreCandidates] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"serviceType" | "displayName" | "description" | "basePrice" | "durationMinutes" | "branchId", string>>>({});
  const fieldId = useId();
  const saveInFlight = useRef(false);
  const offeringId = offering?.id;
  const initialOffering = useRef(offering);
  const tariffRevisionAtOpen = useRef<string | undefined>(undefined);
  const advanced = useRef<HTMLDetailsElement>(null);
  const providersSection = useRef<HTMLElement>(null);
  useLayoutEffect(() => { initialOffering.current = offering; }, [offering]);
  const serviceTypes = menu.flatMap((category) => category.types);
  const selectedType = serviceTypes.find((type) => type.id === serviceTypePublicId);

  function unavailable(type: IServiceMenuType, scope = branchId) {
    if (!type.offeringPublicId || type.isDeleted) return false;
    if (type.manageExistingOnly) return true;
    const match = offerings.find((row) => row.publicId === type.offeringPublicId);
    return !!match && offerings.some((row) => row.serviceTypeId === match.serviceTypeId &&
      (row.branchId ?? "") === scope);
  }

  function resetPlacementErrors() {
    setRestorePublicId("");
    setRestoreCandidates([]);
    setError("");
    setFieldErrors((fields) => ({ ...fields, serviceType: undefined, branchId: undefined }));
  }

  function showFieldErrors(fields: typeof fieldErrors) {
    setFieldErrors(fields);
    const first = Object.keys(fields).find((key) => fields[key as keyof typeof fields]);
    if (first) document.getElementById(fieldId + "-" + first)?.querySelector<HTMLElement>("button, input, select, textarea")?.focus();
  }
  const dirty = serviceTypePublicId !== "" || restorePublicId !== "" ||
    displayName !== (offering?.displayName ?? "") || description !== (offering?.description ?? "") ||
    basePrice !== (offering?.basePrice ?? null) || duration !== (offering?.durationMinutes ?? null) ||
    directEstimate !== (offering?.priceEstimate?.allowsDirectBooking ?? false) || estimateFrom !== (offering?.priceEstimate?.from ?? null) || estimateTo !== (offering?.priceEstimate?.to ?? null) ||
    consultation !== (offering?.consultationMode === 1) || online !== (offering?.isOnlineBookable ?? true) ||
    branchId !== (offering?.branchId ?? "") || color !== (offering?.color ?? "") ||
    JSON.stringify(options) !== JSON.stringify(offering?.options ?? []) ||
    JSON.stringify(pricingAttributes) !== JSON.stringify(offering?.pricingAttributes ?? []) ||
    JSON.stringify(required) !== JSON.stringify(offering?.requiredMainServiceTypePublicIds ?? []) ||
    JSON.stringify(components) !== JSON.stringify(offering?.packageComponentOfferingPublicIds ?? []) ||
    JSON.stringify(policy) !== JSON.stringify(policyFromOffering(offering));
  useUnsavedChanges(open && dirty);

  useEffect(() => {
    if (!open) return;
    const offering = initialOffering.current;
    const revision = offering?.publishedTariffRevisionId;
    tariffRevisionAtOpen.current = revision === null ? "00000000-0000-0000-0000-000000000000" : revision;
    setPickerOpen(false);
    setFieldErrors({});
    setRestoreCandidates([]);
    setServiceTypePublicId("");
    setDisplayName(offering?.displayName ?? "");
    setDescription(offering?.description ?? "");
    setBasePrice(offering?.basePrice ?? null);
    setDirectEstimate(offering?.priceEstimate?.allowsDirectBooking ?? false);
    setEstimateFrom(offering?.priceEstimate?.from ?? null);
    setEstimateTo(offering?.priceEstimate?.to ?? null);
    setOptions(offering?.options ?? []);
    setPricingAttributes(offering?.pricingAttributes ?? []);
    setRequired(offering?.requiredMainServiceTypePublicIds ?? []);
    setComponents(offering?.packageComponentOfferingPublicIds ?? []);
    setConsultation(offering?.consultationMode === 1);
    setOnline(offering?.isOnlineBookable ?? true);
    setDuration(offering?.durationMinutes ?? null);
    setPolicy(policyFromOffering(offering));
    setBranchId(offering?.branchId ?? "");
    setColor(offering?.color ?? "");
    setError("");
    setRestorePublicId("");
  }, [open, offeringId]);


  const save = async () => {
    if (saveInFlight.current || busy) return;
    const fields: typeof fieldErrors = {};
    setError("");
    if (!editing && !selectedType) fields.serviceType = "نوع استاندارد خدمت را انتخاب کنید.";
    if (!editing && selectedType && unavailable(selectedType)) fields.serviceType = "این خدمت برای دامنه انتخاب‌شده از قبل ثبت شده است.";
    if (displayName.trim().length > 150) fields.displayName = "عنوان نمایشی حداکثر 150 نویسه است.";
    if (description.trim().length > 2000) fields.description = "توضیحات حداکثر 2000 نویسه است.";
    if (basePrice == null || basePrice < 0) fields.basePrice = "قیمت پایه را وارد کنید.";
    if (!isValidServiceDuration(duration)) fields.durationMinutes = "مدت را در بازه 15 دقیقه تا 12 ساعت انتخاب کنید.";
    showFieldErrors(fields);
    if (Object.keys(fields).length || basePrice == null) return;
    if (restoreCandidates.length && !restorePublicId) return setError("یکی از سابقه‌های خدمت را برای بازیابی انتخاب کنید.");
    const advancedError = (message: string) => {
      if (advanced.current) advanced.current.open = true;
      setError(message);
    };
    if ((estimateFrom != null && estimateFrom <= 0) ||
      (estimateTo != null && (estimateFrom == null || estimateTo <= estimateFrom))) {
      return advancedError("مبلغ شروع و پایان بازه را بررسی کنید.");
    }
    if (options.some((row) => !row.name.trim() || row.price <= 0 ||
      !isValidServiceDuration(row.durationMinutes) || !Number.isInteger(row.maxQuantity) ||
      row.maxQuantity < 1 || !numericAxes.length && row.maxQuantity > 1000 ||
      (!numericAxes.length && row.maxQuantity > 1 && !row.unitName?.trim()) ||
      (!numericAxes.length && row.durationPerUnit && row.durationMinutes * row.maxQuantity > 720))) {
      return advancedError("نام، مبلغ، مدت و تعداد گزینه‌های خدمت را بررسی کنید.");
    }
    if (required.includes(serviceTypePublicId) || components.some((id) => offerings.find((row) => row.publicId === id)?.serviceTypeName === selectedType?.name)) {
      return advancedError("خدمت انتخاب‌شده را از پیش‌نیازها و اجزای پکیج حذف کنید.");
    }
    if (components.length && (components.length < 2 || components.length > 12 || basePrice <= 0)) {
      return advancedError("پکیج باید قیمت مثبت و 2 تا 12 خدمت داشته باشد.");
    }
    if (directEstimate && (!online || consultation || options.length || pricingAttributes.length || components.length ||
      estimateFrom == null || estimateTo == null || policy.mode !== DepositMode.FixedAmount)) {
      return advancedError("برای رزرو تخمینی، رزرو آنلاین، بازه کامل و بیعانه ثابت را تنظیم کنید و گزینه، پکیج یا مشاوره را بردارید.");
    }
    const policyError = validatePolicy(policy, directEstimate ? estimateFrom : basePrice);
    if (policyError) return advancedError(policyError);
    setError("");
    const body = {
      ...(displayName.trim() !== (offering?.displayName ?? "") ? { displayName: displayName.trim() } : {}),
      ...(description.trim() !== (offering?.description ?? "") ? { description: description.trim() } : {}),
      branchId: branchId ? Number(branchId) : null,
      durationMinutes: duration!,
      basePrice,
      bufferBeforeMinutes: offering?.bufferBeforeMinutes ?? 0,
      bufferAfterMinutes: offering?.bufferAfterMinutes ?? 0,
      isOnlineBookable: online,
      consultationMode: consultation ? 1 : 0,
      priceEstimate: { from: estimateFrom, to: estimateTo, allowsDirectBooking: directEstimate },
      options: options.map((row) => numericAxes.length ? {
        ...row,
        numericRates: numericAxes.map(({ id }) => (row.numericRates ?? (row.numericRate ? [row.numericRate] : []))
          .find((rate) => rate.attributeId === id) ?? { attributeId: id, pricePerStep: 0, minutesPerStep: 0 }),
      } : row.numericRate || row.numericRates?.length ? {
        ...row, maxQuantity: 1, numericRates: [], numericRate: row.numericRate ? { ...row.numericRate, remove: true } : null,
      } : row),
      pricingAttributes,
      requiredMainServiceTypePublicIds: required,
      packageComponentOfferingPublicIds: components,
      ...policyToRequest(policy),
      color: color || null,
    };
    saveInFlight.current = true;
    try {
      if (offering) {
        await mutations.update.mutateAsync({
          id: offering.id,
          body: { ...body, expectedTariffRevisionId: tariffRevisionAtOpen.current },
        });
        onToast({ type: "success", message: "خدمت ذخیره شد." });
        onOpenChange(false);
      } else {
        const res = await mutations.create.mutateAsync({
          ...body,
          serviceTypePublicId,
          ...(restorePublicId.trim() ? { restorePublicId: restorePublicId.trim() } : {}),
        });
        onToast({ type: "success", message: "خدمت اضافه شد. حالا مشخص کنید چه کسانی انجامش می‌دهند." });
        if (res.data?.id) onCreated(res.data);
        else onOpenChange(false);
      }
    } catch (err) {
      const fields = {
        serviceType: getApiFieldErrorMessage(err, "serviceType") ?? getApiFieldErrorMessage(err, "serviceTypePublicId"),
        displayName: getApiFieldErrorMessage(err, "displayName"),
        description: getApiFieldErrorMessage(err, "description"),
        basePrice: getApiFieldErrorMessage(err, "basePrice"),
        durationMinutes: getApiFieldErrorMessage(err, "durationMinutes"),
        branchId: getApiFieldErrorMessage(err, "branchId"),
      };
      showFieldErrors(fields);
      const candidates = getApiErrorFieldData<{ candidates?: string[] }>(err)?.candidates;
      if (Array.isArray(candidates)) {
        setRestoreCandidates(candidates);
        setRestorePublicId("");
      }
      if (!Object.values(fields).some(Boolean)) setError(getApiErrorMessage(err, "ذخیره خدمت ناموفق بود."));
    } finally {
      saveInFlight.current = false;
    }
  };

  const busy = mutations.create.isPending || mutations.update.isPending || mutations.patchActive.isPending;

  const changePickerOpen = useServiceEditorHistory({
    open, pickerOpen, setPickerOpen, dirty, busy: busy || saveInFlight.current, onClose: () => onOpenChange(false),
  });
  const mobilePicker = pickerOpen && !isDesktop;
  const toggleActive = async () => {
    if (!offering || saveInFlight.current || busy) return;
    saveInFlight.current = true;
    try {
      await mutations.patchActive.mutateAsync({ id: offering.id, isActive: !offering.isActive });
      onToast({ type: "success", message: offering.isActive ? "خدمت غیرفعال شد." : "خدمت فعال شد." });
    } catch (err) {
      onToast({ type: "error", message: getApiErrorMessage(err, "تغییر وضعیت خدمت ناموفق بود.") });
    } finally {
      saveInFlight.current = false;
    }
  };

  return (
    <Drawer open={open} onOpenChange={(next) => {
      if (!next && pickerOpen) return changePickerOpen(false);
      if (next || (!saveInFlight.current && !busy && confirmNavigation(dirty))) onOpenChange(next);
    }} direction={isDesktop ? "left" : "bottom"}>
      <DrawerContent
        className={cn("border-border bg-background", panelSheetClass(isDesktop), isDesktop && "w-[460px] max-w-[460px] sm:max-w-[460px]")}
        onEscapeKeyDown={(event) => {
          if (!pickerOpen) return;
          event.preventDefault();
          changePickerOpen(false);
        }}
      >
        <div data-service-editor-scroll className={cn(
          "flex min-h-0 flex-1 flex-col px-safe-area pt-2 lg:px-6 lg:pt-6",
          mobilePicker ? "overflow-hidden" : "overflow-y-auto pb-6",
        )}>
          <div className={cn("mb-4 flex items-start justify-between gap-3", mobilePicker && "sr-only")}>
            <div>
              <DrawerTitle className="text-base font-bold">
                {offering ? (offering.displayName || offering.serviceTypeName) : "خدمت جدید"}
              </DrawerTitle>
              <DrawerDescription className="sr-only">قیمت، مدت و پرسنل این خدمت</DrawerDescription>
            </div>
            {!mobilePicker && <Button type="button" variant="ghost" size="sm" disabled={busy} className="min-h-11"
              onClick={() => { if (!saveInFlight.current && confirmNavigation(dirty)) onOpenChange(false); }}>
              {justCreated ? "بازگشت به خدمات" : "بستن"}
            </Button>}
          </div>

          <div className={cn("flex min-w-0 flex-col gap-4", mobilePicker && "min-h-0 flex-1 gap-0")}>
            {justCreated && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-accent p-3 text-sm">
                خدمت ثبت شد.
                <Button type="button" size="sm" variant="outline" onClick={() => {
                  providersSection.current?.scrollIntoView({ block: "nearest" });
                  providersSection.current?.focus({ preventScroll: true });
                }}>تعیین پرسنل</Button>
              </div>
            )}
            {branches.length > 1 && !mobilePicker && (
              <div id={fieldId + "-branchId"} className="flex flex-col gap-1">
                <label htmlFor={fieldId + "-branch"} className="text-sm font-semibold">دامنه ارائه</label>
                <DashboardSelect id={fieldId + "-branch"} value={branchId} disabled={busy}
                  aria-invalid={!!fieldErrors.branchId} aria-describedby={fieldErrors.branchId ? fieldId + "-branchError" : undefined}
                  onChange={(event) => {
                    const scope = Number(event.target.value) || "";
                    setBranchId(scope);
                    resetPlacementErrors();
                    if (selectedType && unavailable(selectedType, scope)) {
                      setFieldErrors({ serviceType: "این خدمت برای دامنه انتخاب‌شده از قبل ثبت شده است." });
                    }
                  }}>
                  <option value="">همه شعبه‌ها</option>
                  {branches.map((branch) => <option key={branch.publicId} value={branch.branchId}>فقط {branch.name}</option>)}
                </DashboardSelect>
                {fieldErrors.branchId && <p role="alert" id={fieldId + "-branchError"} className="text-xs text-error">{fieldErrors.branchId}</p>}
              </div>
            )}
            {!editing && (
              <div id={fieldId + "-serviceType"} className={mobilePicker ? "flex min-h-0 flex-1 flex-col" : undefined}>
                <ServiceTypePicker categories={menu} loading={menuLoading} failed={menuFailed} retry={retryMenu}
                  desktop={isDesktop} open={pickerOpen} onOpenChange={changePickerOpen} value={serviceTypePublicId}
                  disabled={busy} unavailable={unavailable} error={fieldErrors.serviceType}
                  onChange={(id) => { setServiceTypePublicId(id); resetPlacementErrors(); }} />
              </div>
            )}
            <div className={cn("flex flex-col gap-5", mobilePicker && "hidden")}>
              <form className="flex min-w-0 flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
                {editing && <p className="text-xs text-foreground-muted">نوع استاندارد خدمت · {offering.serviceTypeName}</p>}
                {restoreCandidates.length > 0 && (
                  <label className="flex flex-col gap-1 text-sm">
                    بازیابی سابقه خدمت
                    <DashboardSelect value={restorePublicId} onChange={(event) => setRestorePublicId(event.target.value)}>
                      <option value="">انتخاب سابقه</option>
                      {restoreCandidates.map((id) => <option key={id} value={id}>{id}</option>)}
                    </DashboardSelect>
                  </label>
                )}
                {(selectedType || offering) && (
                  <div id={fieldId + "-displayName"} className="flex flex-col gap-1">
                    <label htmlFor={fieldId + "-name"} className="text-sm font-semibold">عنوان نمایشی (اختیاری)</label>
                    <Input id={fieldId + "-name"} value={displayName} maxLength={150}
                      placeholder={selectedType?.name ?? offering?.serviceTypeName}
                      aria-invalid={!!fieldErrors.displayName}
                      aria-describedby={fieldId + "-nameHint"}
                      onChange={(event) => {
                        setDisplayName(event.target.value);
                        setFieldErrors((fields) => ({ ...fields, displayName: undefined }));
                      }} />
                    <p id={fieldId + "-nameHint"} role={fieldErrors.displayName ? "alert" : undefined}
                      className={cn("text-xs", fieldErrors.displayName ? "text-error" : "text-foreground-muted")}>
                      {fieldErrors.displayName || "اگر خالی بماند، نام استاندارد به مشتری نمایش داده می‌شود."}
                    </p>
                  </div>
                )}
                <div id={fieldId + "-basePrice"} className="flex flex-col gap-1">
                  <label htmlFor={fieldId + "-price"} className="text-sm font-semibold">قیمت پایه</label>
                  <MoneyInput id={fieldId + "-price"} placeholder="مبلغ خدمت" value={basePrice}
                    aria-invalid={!!fieldErrors.basePrice} aria-describedby={fieldErrors.basePrice ? fieldId + "-priceError" : undefined}
                    onValueChange={(value) => { setBasePrice(value); setFieldErrors((fields) => ({ ...fields, basePrice: undefined })); }}
                    className="rounded-xl" />
                  {fieldErrors.basePrice && <p role="alert" id={fieldId + "-priceError"} className="text-xs text-error">{fieldErrors.basePrice}</p>}
                </div>
                <div id={fieldId + "-durationMinutes"} role="group" aria-label="مدت خدمت"
                  aria-describedby={fieldErrors.durationMinutes ? fieldId + "-durationError" : undefined}>
                  <DurationPicker label="مدت خدمت" value={duration}
                    onChange={(value) => { setDuration(value); setFieldErrors((fields) => ({ ...fields, durationMinutes: undefined })); }} />
                  {fieldErrors.durationMinutes && <p role="alert" id={fieldId + "-durationError"} className="mt-1 text-xs text-error">{fieldErrors.durationMinutes}</p>}
                </div>
                <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  <span><span className="block font-semibold">رزرو آنلاین</span>
                  <span className="block text-xs text-foreground-muted">مشتری می‌تواند این خدمت را در صفا رزرو کند.</span></span>
                  <Switch checked={online} onCheckedChange={setOnline} />
                </label>
                <details open={fieldErrors.description ? true : undefined} className="rounded-2xl bg-surface p-3">
                  <summary className="min-h-8 cursor-pointer text-sm font-semibold">توضیحات خدمت (اختیاری)</summary>
                  <div id={fieldId + "-description"} className="mt-2">
                    <TextArea aria-label="توضیحات خدمت" value={description} maxLength={2000}
                      aria-invalid={!!fieldErrors.description}
                      aria-describedby={fieldErrors.description ? fieldId + "-descriptionError" : undefined}
                      onChange={(event) => {
                        setDescription(event.target.value);
                        setFieldErrors((fields) => ({ ...fields, description: undefined }));
                      }} />
                    {fieldErrors.description && <p role="alert" id={fieldId + "-descriptionError"} className="mt-1 text-xs text-error">{fieldErrors.description}</p>}
                  </div>
                </details>
                <details ref={advanced} className="rounded-2xl bg-surface p-3">
                  <summary className="min-h-8 cursor-pointer text-sm font-semibold">قیمت متغیر، مشاوره و خدمات اضافه (اختیاری)</summary>
                  <p className="mt-2 text-xs leading-6 text-foreground-muted">اگر قیمت و مدت خدمت ثابت است، نیازی به تغییر این بخش ندارید. برای تعیین قیمت بعد از بررسی شرایط مشتری، «رزرو پس از مشاوره» را فعال کنید.</p>
                  <div className="mt-2 flex flex-col gap-3">
                    <label className="flex items-center justify-between gap-3 text-sm">
                      رزرو پس از مشاوره
                      <Switch checked={consultation} onCheckedChange={setConsultation} />
                    </label>
                    <details className="rounded-2xl bg-background-secondary p-3">
                      <summary className="cursor-pointer text-sm font-semibold">بازه قیمت و گزینه‌های قابل انتخاب</summary>
                      <p className="mt-2 text-xs leading-6 text-foreground-muted">اگر مبلغ نهایی از قبل مشخص نیست، حداقل و حداکثر قیمت را وارد کنید. اگر چند مدل خدمت با قیمت مشخص دارید، برای هر مدل یک گزینه بسازید.</p>
                      <div className="mt-3 flex flex-col gap-3">
                        <details className="rounded-xl border border-input-border p-3">
                          <summary className="cursor-pointer text-sm font-medium">قیمت و زمان بر اساس ویژگی‌های مشتری</summary>
                          <p className="my-2 text-xs leading-6 text-foreground-muted">مثلاً برای رنگ مو، ویژگی «بلندی مو» را بسازید و «کوتاه» و «بلند» را به آن اضافه کنید. سپس پایین همین بخش برای هر حالت، قیمت و مدت جداگانه وارد کنید. برای مواردی مثل تعداد ناخن از ویژگی عددی استفاده کنید.</p>
                          <OfferingMatrixAxes serviceTypeId={serviceTypePublicId ||
                            menu.flatMap((category) => category.types).find((type) => !!offering && type.offeringPublicId === offering.publicId)?.id}
                            attributes={pricingAttributes} onChange={(attributes) => {
                              setPricingAttributes(attributes);
                              setOptions((rows) => rows.map((row) => row.attributeChoices ? {
                                ...row,
                                attributeChoices: row.attributeChoices.flatMap((choice) => {
                                  const attribute = attributes.find((axis) => axis.id === choice.attributeId);
                                  if (!attribute) return [];
                                  const optionIds = choice.optionIds.filter((id) => attribute.options.some((entry) => entry.id === id));
                                  return optionIds.length ? [{ ...choice, optionIds }] : [];
                                }),
                              } : row));
                            }} />
                        </details>
                        <MoneyInput aria-label="قیمت شروع" placeholder="قیمت شروع" value={estimateFrom} onValueChange={setEstimateFrom} />
                        <MoneyInput aria-label="سقف بازه" placeholder="سقف بازه (اختیاری)" value={estimateTo} onValueChange={setEstimateTo} />
                        {(estimateFrom != null || directEstimate) && <div className="flex items-center justify-between gap-3">
                          <span id={fieldId + "-directEstimate"}>رزرو با قیمت تخمینی و بیعانه ثابت</span>
                          <Switch aria-labelledby={fieldId + "-directEstimate"} checked={directEstimate} onCheckedChange={setDirectEstimate} />
                        </div>}
                        {options.map((row, index) => (
                          <div key={row.id ?? index} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                            {pricingAttributes.length > 0 && <PricingChoiceFields attributes={pricingAttributes}
                              choices={row.attributeChoices ?? []} onChange={(attributeChoices) => updateOption(index, { attributeChoices })} />}
                            <Input aria-label="نام گزینه" placeholder="نام گزینه" maxLength={100} value={row.name}
                              onChange={(event) => updateOption(index, { name: event.target.value })} />
                            <MoneyInput aria-label="مبلغ گزینه"
                              placeholder={numericAxes.length ? "مبلغ در حداقل مقدار" :
                                row.maxQuantity > 1 && !row.fixedPriceForQuantity ? "مبلغ هر واحد" : "مبلغ کل گزینه"}
                              value={row.price || null}
                              onValueChange={(price) => updateOption(index, { price: price ?? 0 })} />
                            <div role="group" aria-label="مدت گزینه">
                              <DurationPicker label={numericAxes.length ? "مدت در حداقل مقدار" : "مدت گزینه"} value={row.durationMinutes || null}
                                onChange={(durationMinutes) => updateOption(index, { durationMinutes: durationMinutes ?? 0 })} />
                            </div>
                            {numericAxes.length ? numericAxes.map((axis) => {
                              const rates = row.numericRates ?? (row.numericRate ? [row.numericRate] : []);
                              const rate = rates.find((item) => item.attributeId === axis.id) ??
                                { attributeId: axis.id, pricePerStep: 0, minutesPerStep: 0 };
                              const otherRates = rates.filter((item) => item.attributeId !== axis.id);
                              return <fieldset className="grid gap-2" key={axis.id}>
                                <legend className="text-sm font-semibold">{axis.title || "ویژگی عددی"}</legend>
                                <MoneyInput aria-label="افزایش مبلغ در هر گام" placeholder="افزایش مبلغ در هر گام"
                                  value={rate.pricePerStep || null} onValueChange={(value) => updateOption(index, {
                                    numericRates: [...otherRates, { ...rate, pricePerStep: value ?? 0 }],
                                  })} />
                                <DurationPicker label="افزایش مدت در هر گام" optional value={rate.minutesPerStep || null}
                                  onChange={(value) => updateOption(index, {
                                    numericRates: [...otherRates, { ...rate, minutesPerStep: value ?? 0 }],
                                  })} />
                              </fieldset>;
                            }) : <>
                            <Input aria-label="نام واحد" placeholder="نام واحد (مثلاً ناخن)" maxLength={30} value={row.unitName ?? ""}
                              onChange={(event) => updateOption(index, { unitName: event.target.value || null })} />
                            <label className="text-sm">حداکثر تعداد
                              <Input type="number" dir="ltr" inputMode="numeric" min={1} max={1000} value={row.maxQuantity || ""}
                                onChange={(event) => updateOption(index, { maxQuantity: event.target.valueAsNumber || 0 })} />
                            </label>
                            {row.maxQuantity > 1 ? <>
                              <label className="flex items-center justify-between gap-2 text-sm">مبلغ ثابت برای هر تعداد
                                <Switch checked={row.fixedPriceForQuantity === true}
                                  onCheckedChange={(fixedPriceForQuantity) => updateOption(index, { fixedPriceForQuantity })} />
                              </label>
                              <label className="flex items-center justify-between gap-2 text-sm">مدت به ازای هر واحد
                                <Switch checked={row.durationPerUnit} onCheckedChange={(durationPerUnit) => updateOption(index, { durationPerUnit })} />
                              </label>
                            </> : null}
                            </>}
                            <button type="button" className="self-start text-sm text-error"
                              onClick={() => setOptions((rows) => rows.filter((_, i) => i !== index))}>حذف گزینه</button>
                          </div>
                        ))}
                        <button type="button" className="self-start text-sm text-primary"
                          onClick={() => setOptions((rows) => [...rows, {
                            name: "", price: 0, durationMinutes: 0, maxQuantity: 1, durationPerUnit: false,
                          }])}>{pricingAttributes.length ? "تعیین قیمت و زمان برای یک حالت" : "افزودن گزینه"}</button>
                      </div>
                    </details>
                    <details className="rounded-2xl bg-background-secondary p-3">
                      <summary className="cursor-pointer text-sm font-semibold">خدمات اضافه و اجزای بسته</summary>
                      <p className="mt-2 text-xs leading-6 text-foreground-muted">خدمت اضافه همراه یک خدمت اصلی ارائه می‌شود. بسته چند خدمت را با یک قیمت عرضه می‌کند، مثل اصلاح مو و مرتب کردن ریش.</p>
                      <div className="mt-3 flex flex-col gap-3">
                        <DashboardSelect aria-label="افزودن نوع خدمت اصلی" value="" onChange={(event) => {
                          if (event.target.value) setRequired([...required, event.target.value]);
                        }}>
                          <option value="">افزودن نوع خدمت اصلی</option>
                          {menu.map((group) => (
                            <optgroup key={group.id} label={group.name}>
                              {group.types.filter((type) => !required.includes(String(type.id)) && String(type.id) !== serviceTypePublicId && type.name !== offering?.serviceTypeName)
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
                            .map((row) => <option key={row.publicId} value={row.publicId}>{row.displayName || row.serviceTypeName}</option>)}
                        </DashboardSelect>
                        {components.map((id) => (
                          <button key={id} type="button" className="self-start text-sm text-primary"
                            onClick={() => setComponents(components.filter((value) => value !== id))}>
                            حذف {offerings.find((row) => row.publicId === id)?.displayName || offerings.find((row) => row.publicId === id)?.serviceTypeName || "جزء پکیج"}
                          </button>
                        ))}
                      </div>
                    </details>
                    <DepositFields value={policy} onChange={setPolicy} />
                    {offering?.publicId && <SalonPolicySelect key={offering.publicId} offeringId={offering.publicId} />}
                    <label className="flex items-center justify-between gap-3 text-sm text-foreground">
                      رنگ در تقویم
                      <Input type="color" value={color || "#4fa39a"} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 rounded-xl p-1" />
                    </label>
                  </div>
                </details>
                {error ? <p role="alert" className="text-xs text-error">{error}</p> : null}
                <div className="sticky bottom-0 z-10 bg-background pb-[env(safe-area-inset-bottom)] pt-2">
                  <Button type="submit" className="w-full rounded-xl" isLoading={busy}>
                    {editing ? "ذخیره" : "افزودن خدمت"}
                  </Button>
                </div>
              </form>

              {offering ? (
                <>
                  <section className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3">
                    <span className="text-sm font-semibold">{offering.isActive ? "خدمت فعال است" : "خدمت غیرفعال است"}</span>
                    <Button type="button" size="sm" variant="outline" disabled={busy}
                      isLoading={mutations.patchActive.isPending} onClick={() => void toggleActive()}>
                      {offering.isActive ? "غیرفعال کردن" : "فعال کردن"}
                    </Button>
                  </section>
                  <section ref={providersSection} aria-label="پرسنل ارائه‌دهنده" tabIndex={-1} className="flex flex-col gap-2">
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
        </div>
      </DrawerContent>
    </Drawer>
  );
}
