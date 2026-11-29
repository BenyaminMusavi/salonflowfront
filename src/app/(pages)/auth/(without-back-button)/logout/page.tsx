"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutateLogout } from "@/services/domains/auth/hooks/useMutateLogout";
import { RouteAddress } from "@/shared/data/routeAddress";

/**
 * `/auth/logout` is a real route (linked from the address map). It ends the session
 * and returns home. The API call is best-effort: the local session is cleared either way.
 */
export default function LogoutPage() {
  const router = useRouter();
  const { mutateAsync } = useMutateLogout();

  useEffect(() => {
    let active = true;
    const goHome = () => {
      if (active) router.replace(RouteAddress.HOME.BASE);
    };
    // The logout request is best-effort. If the API is slow or unreachable, still leave this page.
    const timer = window.setTimeout(goHome, 1500);
    void mutateAsync()
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timer);
        goHome();
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mutateAsync, router]);

  return (
    <p className="text-center text-sm text-foreground-muted" role="status">
      در حال خروج از حساب…
    </p>
  );
}
