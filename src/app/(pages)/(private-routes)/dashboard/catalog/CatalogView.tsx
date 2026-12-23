"use client";

import { useMemo, useState } from "react";
import { CaretLeftIcon, PlusIcon } from "@phosphor-icons/react";
import { Button } from "@/shared/components/primitives/button/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/primitives/dialog/Dialog";
import {
  useMutateCatalogOfferings,
  useMutatePricingRules,
  useQueryCatalogOfferings,
} from "@/services/domains/catalog/hooks";
import type { IServiceOffering } from "@/services/domains/catalog/types/catalog.type";
import { useQueryServiceMenu } from "@/services/domains/service-type/hooks/useQueryServiceTypes";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { RouteAddress } from "@/shared/data/routeAddress";
import { getServiceTypeIcon } from "@/shared/data/serviceTypeIcons";
import { formatToman } from "@/shared/utils/salonDisplay";
import { depositSummary } from "@/services/domains/catalog/utils/financePolicy";
import { APP_LOCALE } from "@/shared/utils/locale";
import { cn } from "@/shared/utils/className";
import {
  DashboardPage,
  DashboardPageHeader,
  DashboardSkeleton,
  DashboardToast,
  type DashboardToastState,
} from "../_components";
import { dashboardQuietButtonClass } from "../_components/buttonClasses";
import { useSalonStaff } from "../_staff/useSalonStaff";
import { ServiceEditor } from "./ServiceEditor";
import { SalonPolicySelect } from "../_components/SalonPolicySelect";

type Confirm =
  | { kind: "service"; offering: IServiceOffering }
  | { kind: "rule"; id: number; label: string }
  | null;

/** «خدمات» — what the salon offers; a row opens the editor (price, duration, who, special prices). */
export default function CatalogView() {
  const { data, isLoading, isError, refetch } = useQueryCatalogOfferings(true);
  const offerings = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => Number(b.isActive) - Number(a.isActive)),
    [data]
  );
  const { members, branches } = useSalonStaff();
  const offeringMutations = useMutateCatalogOfferings();
  const ruleMutations = useMutatePricingRules();

  const [toast, setToast] = useState<DashboardToastState>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [created, setCreated] = useState<IServiceOffering | null>(null);

  const menu = useQueryServiceMenu(undefined, { enabled: editorOpen });
  const editing = offerings.find((o) => o.id === editingId) ?? (created?.id === editingId ? created : null);
  const online = offerings.filter((item) => item.isActive && item.isOnlineBookable);
  const missingStaff = online.filter((item) => item.bookableStaffCount === 0);

  const openCreate = () => {
    setCreated(null);
    setEditingId(null);
    setEditorOpen(true);
  };

  const doConfirm = async () => {
    if (!confirm) return;
    try {
      if (confirm.kind === "service") {
        await offeringMutations.remove.mutateAsync(confirm.offering.id);
        setEditorOpen(false);
        setToast({ type: "success", message: "خدمت حذف شد." });
      } else {
        await ruleMutations.remove.mutateAsync(confirm.id);
        setToast({ type: "success", message: "قیمت ویژه حذف شد." });
      }
    } catch (err) {
      setToast({ type: "error", message: getApiErrorMessage(err, "حذف ناموفق بود.") });
    }
    setConfirm(null);
  };

  return (
    <DashboardPage className="gap-4">
      <DashboardPageHeader
        title="خدمات"
        backHref={RouteAddress.DASHBOARD.SALON}
        action={
          <Button size="sm" className="gap-1 rounded-[12px]" onClick={openCreate}>
            <PlusIcon size={14} weight="bold" />
            افزودن خدمت
          </Button>
        }
      />

      <SalonPolicySelect />

      {!isLoading && !(isError && !data) ? (
        <section className="space-y-2 rounded-2xl bg-surface-secondary p-4 text-sm leading-6" aria-label="بررسی رزرو آنلاین">
          <h2 className="font-bold">بررسی رزرو آنلاین</h2>
          <p>{online.length ? `${online.length.toLocaleString(APP_LOCALE)} خدمت آنلاین فعال` : "هنوز خدمتی برای رزرو آنلاین فعال نیست."}</p>
          {online.some((item) => item.bookableStaffCount == null) && <p>تعداد متخصصان برخی خدمات در دسترس نیست.</p>}
          {missingStaff.length > 0 && (
            <p className="font-medium">
              خدمات بدون متخصص قابل رزرو — {missingStaff.map((item) => item.displayName || item.serviceTypeName).join("، ")}
            </p>
          )}
          <p className="text-foreground-muted">زمان‌های آزاد به برنامه کاری و نوبت‌های ثبت‌شده هر شعبه بستگی دارند.</p>
        </section>
      ) : null}

      {isLoading ? (
        <DashboardSkeleton cards={1} rows={4} />
      ) : isError && !data ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4 text-sm">
          دریافت خدمات ناموفق بود.
          <Button type="button" variant="ghost" onClick={() => void refetch()}>تلاش دوباره</Button>
        </div>
      ) : offerings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[16px] bg-background-secondary p-8 text-center">
          <p className="text-sm font-bold text-foreground">هنوز خدمتی تعریف نشده</p>
          <p className="text-xs text-foreground-muted">اولین خدمت را اضافه کنید و پرسنل ارائه‌دهنده را مشخص کنید.</p>
          <Button size="sm" className="rounded-[12px]" onClick={openCreate}>
            افزودن خدمت
          </Button>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[16px] bg-background-secondary">
          {offerings.map((o) => {
            const Icon = getServiceTypeIcon(o.serviceTypeName);
            const count = o.bookableStaffCount;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setCreated(null);
                  setEditingId(o.id);
                  setEditorOpen(true);
                }}
                className="flex items-center gap-3 px-4 py-3 text-right transition-colors hover:bg-surface-hover"
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                    o.isActive ? "bg-surface-brand text-content-brand" : "bg-surface-hover text-foreground-muted"
                  )}
                >
                  <Icon size={20} weight="duotone" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block break-words text-[15px] font-bold", o.isActive ? "text-foreground" : "text-foreground-muted")}>
                    {o.displayName || o.serviceTypeName}
                  </span>
                  <span className="mt-1 block whitespace-normal text-xs leading-6 tabular-nums text-foreground-muted">
                    {o.durationMinutes} دقیقه · {formatToman(o.basePrice)} تومان<br />
                    {count == null ? "تعداد متخصصان در دسترس نیست" : count ? `${count.toLocaleString(APP_LOCALE)} نفر` : "بدون متخصص قابل رزرو"}
                    {depositSummary(o) ? ` · ${depositSummary(o)}` : ""}
                    {o.isActive ? (o.isOnlineBookable ? "" : " · رزرو آنلاین خاموش") : " · غیرفعال"}
                  </span>
                  {branches.length > 1 && (
                    <span className="block truncate text-xs text-foreground-muted">
                      {o.branchId == null ? "همه شعبه‌ها" : branches.find((branch) => branch.branchId === o.branchId)?.name ?? "شعبه خدمت"}
                    </span>
                  )}
                </span>
                <CaretLeftIcon size={16} className="shrink-0 text-foreground-muted" />
              </button>
            );
          })}
        </div>
      )}

      <ServiceEditor
        open={editorOpen}
        offering={editing}
        offerings={offerings}
        menu={menu.data?.data ?? []}
        menuLoading={menu.isPending || (!menu.data && menu.isFetching)}
        menuFailed={menu.isError && !menu.data && !menu.isFetching}
        retryMenu={() => void menu.refetch()}
        branches={branches}
        staff={members}
        onOpenChange={setEditorOpen}
        justCreated={!!created}
        onCreated={(offering) => { setCreated(offering); setEditingId(offering.id); }}
        onRequestDelete={(offering) => setConfirm({ kind: "service", offering })}
        onRequestDeleteRule={(id, label) => setConfirm({ kind: "rule", id, label })}
        onToast={setToast}
      />

      <Dialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm?.kind === "service" ? `حذف «${confirm.offering.displayName || confirm.offering.serviceTypeName}»؟` : "حذف قیمت ویژه؟"}
            </DialogTitle>
            <DialogDescription>
              {confirm?.kind === "service"
                ? "خدمت از رزرو خارج می‌شود. اگر سابقه داشته باشد، به‌صورت غیرفعال در فهرست می‌ماند."
                : confirm?.label}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" className={dashboardQuietButtonClass} onClick={() => setConfirm(null)}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-error hover:bg-error-background"
              isLoading={offeringMutations.remove.isPending || ruleMutations.remove.isPending}
              onClick={() => void doConfirm()}
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DashboardToast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardPage>
  );
}
