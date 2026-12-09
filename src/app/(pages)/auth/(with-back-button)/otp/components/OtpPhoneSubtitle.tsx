"use client";

import { useAuthPhoneStore } from "@/services/authentication-store/useAuthPhoneStore";

export default function OtpPhoneSubtitle() {
  const phone = useAuthPhoneStore((state) => state.challengePhone) || "شماره موبایل";

  return (
    <span className="text-foreground/60 text-[14px]">
      کد تأیید به شماره {phone} ارسال شد.
    </span>
  );
}
