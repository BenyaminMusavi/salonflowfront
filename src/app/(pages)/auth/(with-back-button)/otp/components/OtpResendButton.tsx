"use client";
import React from "react";
import { useAuthPhoneStore } from "@/services/authentication-store/useAuthPhoneStore";
import { Button } from "@/shared/components/primitives/button/Button";
import { useMutateSendOtp } from "@/services/domains/auth/hooks/useMutateSendOtp";
import { useMutateForgetPassword } from "@/services/domains/auth/hooks/useMutateForgetPassword";

const RESEND_TIME = 120; // seconds

/**
 * `purpose="reset-password"` resends through forget-password instead of send-otp.
 * Reset-password uses the phone from its own in-memory flow.
 */
export default function OtpResendButton({
  purpose = "login",
  phone: phoneProp,
}: {
  purpose?: "login" | "reset-password";
  phone?: string | null;
}) {
  const [timeLeft, setTimeLeft] = React.useState(RESEND_TIME);
  const [error, setError] = React.useState("");
  const loginPhone = useAuthPhoneStore((state) => state.challengePhone);
  const phone = purpose === "reset-password" ? phoneProp : loginPhone;
  const sendOtp = useMutateSendOtp();
  const forgetPassword = useMutateForgetPassword();
  const { mutateAsync, isPending } =
    purpose === "reset-password" ? forgetPassword : sendOtp;

  React.useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  const handleResend = async () => {
    if (!phone || isPending) return;
    setError("");
    try {
      // The gateway retries with backoff server-side (up to ~10s per attempt), so a
      // legitimate resend can take longer than 10s — stay disabled/spinning for the
      // whole request instead of assuming failure early (BACKEND_UPDATE_REPORT.md §2.3).
      await mutateAsync({ phone });
      setTimeLeft(RESEND_TIME);
    } catch (e) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setError(message || "ارسال مجدد کد ناموفق بود. لطفاً دوباره تلاش کنید.");
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <Button
        type="button"
        className="w-full rounded-full bg-surface-tertiary py-3 text-[14px] text-foreground enabled:hover:bg-border disabled:opacity-50"
        disabled={timeLeft > 0}
        isLoading={isPending}
        onClick={handleResend}
      >
        {timeLeft > 0
          ? `${minutes}:${seconds.toString().padStart(2, "0")} تا ارسال مجدد کد`
          : "ارسال مجدد کد"}
      </Button>
      {error && <p className="text-xs font-medium text-error">{error}</p>}
    </div>
  );
}
