"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BankIcon,
  CalendarDotsIcon,
  ChatCircleDotsIcon,
  CheckIcon,
  CreditCardIcon,
  CrownIcon,
  EyeIcon,
  ImagesIcon,
  MapPinIcon,
  PackageIcon,
  QrCodeIcon,
  ScissorsIcon,
  ShareNetworkIcon,
  StorefrontIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import BottomSheet from "@/shared/components/composites/bottom-sheet/BottomSheet";
import SalonLinkCard from "@/shared/components/composites/salon-share/SalonLinkCard";
import { shareOrCopyLink, useSalonShareLink } from "@/shared/utils/salonShareLink";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { useQueryStaffRoster } from "@/services/domains/salons/hooks/useQueryStaffRoster";
import { useQueryCatalogOfferings } from "@/services/domains/catalog/hooks";
import { useQuerySalonProducts } from "@/services/domains/salon-products/hooks";
import { SalonApprovalStatus } from "@/services/common/enums/domain-enums";
import { RouteAddress } from "@/shared/data/routeAddress";
import { APP_LOCALE } from "@/shared/utils/locale";
import { DashboardPage, DashboardPageHeader } from "../_components";
import { PanelListGroup, PanelListRow } from "../_components/PanelList";

/** Compact salon card: name, public link, copy/share — the full QR card opens in a sheet. */
function SalonIdentity({
  username,
  salonName,
  isApproved,
}: {
  username: string | null | undefined;
  salonName: string;
  isApproved: boolean;
}) {
  const { url, display } = useSalonShareLink(username);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const onShare = async () => {
    try {
      const outcome = await shareOrCopyLink({
        url,
        title: salonName,
        text: `${salonName} را در صفا ببینید و آنلاین نوبت بگیرید:`,
      });
      if (outcome === "copied") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* clipboard blocked — the QR sheet still offers the link */
    }
  };

  const iconButton =
    "flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-foreground";

  return (
    <div className="flex items-center gap-3 rounded-[16px] bg-background-secondary p-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-brand text-lg font-bold text-content-brand">
        {salonName.charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold text-foreground">{salonName}</p>
        <p className="truncate text-xs text-foreground-muted" dir="ltr">
          {display || (isApproved ? "" : "بعد از تأیید سالن فعال می‌شود")}
        </p>
      </div>
      {url ? (
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => void onShare()} className={iconButton} aria-label="اشتراک یا کپی لینک">
            {copied ? <CheckIcon size={18} className="text-primary" /> : <ShareNetworkIcon size={18} />}
          </button>
          <button type="button" onClick={() => setQrOpen(true)} className={iconButton} aria-label="کد QR سالن">
            <QrCodeIcon size={18} />
          </button>
        </div>
      ) : null}
      <BottomSheet open={qrOpen} onClose={() => setQrOpen(false)}>
        <SalonLinkCard username={username} salonName={salonName} isApproved={isApproved} />
      </BottomSheet>
    </div>
  );
}

function countHint(count: number | undefined, unit: string): string | undefined {
  return count == null ? undefined : `${count.toLocaleString(APP_LOCALE)} ${unit}`;
}

/** «سالن» hub — every setup page of the salon in one short list, so the bottom nav stays about daily work. */
export default function SalonHubView() {
  const router = useRouter();
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);
  const salon = useQuerySalonById(salonPublicId || undefined).data?.data;
  const rosterQuery = useQueryStaffRoster(salonPublicId || undefined);
  const catalogQuery = useQueryCatalogOfferings(true);
  const productsQuery = useQuerySalonProducts({ includeInactive: true, page: 1, pageSize: 1 });
  const roster = rosterQuery.data?.data;
  const offerings = catalogQuery.data?.data;
  const productCount = productsQuery.data?.data?.totalCount;
  const D = RouteAddress.DASHBOARD;
  const isApproved = salon?.approvalStatus === SalonApprovalStatus.Approved;

  // Gateway return still lands on `/dashboard/salon?smsPurchase=…`; send it to the SMS page.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("smsPurchase")) return;
    router.replace(`${D.SALON_SMS}?${params.toString()}`);
  }, [D.SALON_SMS, router]);

  return (
    <DashboardPage className="gap-6">
      <DashboardPageHeader title="سالن" />

      {salon ? (
        <SalonIdentity username={salon.username} salonName={salon.name} isApproved={isApproved} />
      ) : null}

      <PanelListGroup title="کسب‌وکار">
        <PanelListRow
          href={D.STAFF}
          icon={UsersIcon}
          label="پرسنل"
          hint={countHint(roster?.length, "نفر")}
        />
        <PanelListRow
          href={D.CATALOG}
          icon={ScissorsIcon}
          label="خدمات"
          hint={countHint(offerings?.length, "خدمت")}
        />
        <PanelListRow
          href={D.PRODUCTS}
          icon={PackageIcon}
          label="محصولات"
          hint={countHint(productCount, "محصول")}
        />
        <PanelListRow href={D.SCHEDULES} icon={CalendarDotsIcon} label="برنامه کاری کارکنان" />
      </PanelListGroup>

      <PanelListGroup title="صفحه‌ی سالن">
        <PanelListRow href={D.SALON_PROFILE} icon={StorefrontIcon} label="اطلاعات و تماس" />
        <PanelListRow href={D.SALON_PHOTOS} icon={ImagesIcon} label="عکس‌ها" />
        <PanelListRow
          href={D.SALON_BRANCHES}
          icon={MapPinIcon}
          label="شعبه‌ها"
          hint={countHint(salon?.branches?.length, "شعبه")}
        />
        {isApproved && salon?.username ? (
          <PanelListRow
            href={RouteAddress.SALONS.BY_USERNAME(salon.username)}
            icon={EyeIcon}
            label="پیش‌نمایش صفحه سالن"
            external
          />
        ) : null}
      </PanelListGroup>

      <PanelListGroup title="حساب سالن">
        <PanelListRow href={D.SALON_SMS} icon={ChatCircleDotsIcon} label="اعتبار پیامک" />
        <PanelListRow href={D.SALON_DIGIPAY} icon={CreditCardIcon} label="اعتبار چندقسطه دیجی‌پی" />
        {isApproved ? (
          <PanelListRow href={D.SALON_PAYOUT} icon={BankIcon} label="شبای تسویهٔ سالن" />
        ) : null}
        <PanelListRow href={RouteAddress.SUBSCRIPTIONS.BASE} icon={CrownIcon} label="اشتراک" />
      </PanelListGroup>
    </DashboardPage>
  );
}
