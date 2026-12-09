"use client";
import React from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Hydration from "@/shared/components/Hydration";
import { useSmartBack } from "@/shared/hooks";
import { RouteAddress } from "@/shared/data/routeAddress";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const auth = RouteAddress.AUTH;
  const parent = pathname === auth.OTP.BASE || pathname === auth.PASSWORD.BASE
    ? auth.LOGIN.BASE
    : pathname === auth.RESET_PASSWORD.BASE
      ? auth.PASSWORD.BASE
      : pathname === auth.RESET_PASSWORD.VERIFY || pathname === auth.RESET_PASSWORD.NEW_PASSWORD
        ? auth.RESET_PASSWORD.BASE
        : RouteAddress.HOME.BASE;
  const goBack = useSmartBack(parent);

  return (
    <Hydration>
      <div
        className={
          "flex shrink-0 justify-center sm:items-center min-h-full w-full px-safe-area"
        }
      >
        <div
          className={
            "flex flex-col rounded-2xl w-full max-w-[500px]"
          }
        >
          <div className={"flex justify-between items-center mt-4 sm:mt-0 mb-10"}>
            <button
              type="button"
              onClick={goBack}
              aria-label="بازگشت"
              className="grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-tertiary transition-colors"
            >
              <ArrowRightIcon size={20} />
            </button>
            <div />
          </div>
          {children}
        </div>
      </div>
    </Hydration>
  );
};

export default AuthLayout;
