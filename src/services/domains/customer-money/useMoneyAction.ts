"use client";

import { useRef, useState } from "react";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";

export function useMoneyAction(audience: "customer" | "owner" = "customer") {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(getApiErrorMessage(err, "نتیجه درخواست مشخص نیست. وضعیت را دوباره بررسی کنید.", { audience }));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { pending, error, run };
}
