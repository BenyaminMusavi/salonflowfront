"use client";

import Link from "next/link";
import { RouteAddress } from "@/shared/data/routeAddress";
import { reportFunnelEvent } from "@/shared/seo/telemetry";

interface SalonsDetailStickyCtaProps {
  salonId: string;
}

export default function SalonsDetailStickyCta({
  salonId,
}: SalonsDetailStickyCtaProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 flex justify-center bg-background/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
      <Link
        href={RouteAddress.SALONS.BOOK(salonId)}
        onClick={() => reportFunnelEvent("booking_start", salonId)}
        className="block w-full max-w-[600px] rounded-[30px] bg-primary py-4 text-center text-base font-bold text-primary-foreground"
      >
        رزرو نوبت
      </Link>
    </div>
  );
}
