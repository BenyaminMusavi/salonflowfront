"use client";

import { useQueryAuthMe } from "@/services/domains/auth/hooks/useQueryAuthMe";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { SalonApprovalStatus, SalonRoleName } from "@/services/common/enums/domain-enums";
import Link from "next/link";
import { ArrowLeftIcon, StorefrontIcon } from "@phosphor-icons/react";
import { useOnboardingDraftStore } from "@/services/domains/salons/store/useOnboardingDraftStore";
import { RouteAddress } from "@/shared/data/routeAddress";

/** Shown when this browser has an in-progress (not yet submitted) salon onboarding draft. */
export default function IncompleteDraftBanner() {
  const salonPublicId = useOnboardingDraftStore((s) => s.salonPublicId);
  const submitted = useOnboardingDraftStore((s) => s.submitted);

  const owner = useQueryAuthMe().data?.data?.memberships?.find((m) => m.roleName === SalonRoleName.SalonOwner);
  const salon = useQuerySalonById(owner?.salonPublicId);
  if (!owner || salon.data?.data?.approvalStatus !== SalonApprovalStatus.Draft ||
    (submitted && salonPublicId === owner.salonPublicId)) return null;

  return (
    <div className="px-safe-area">
      <Link
        href={RouteAddress.ONBOARDING.BASE}
        className="flex items-center gap-3 rounded-[16px] bg-primary/10 p-4 text-right"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
          <StorefrontIcon size={20} className="text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-[14px] font-bold text-foreground">
            ثبت سالن شما کامل نشده است
          </p>
          <p className="text-[12px] text-foreground-muted">
            برای تکمیل ثبت‌نام سالن ضربه بزنید
          </p>
        </div>
        <ArrowLeftIcon size={18} className="text-foreground-muted" />
      </Link>
    </div>
  );
}
