"use client";

import { createContext, ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  otpFormSchema,
  TOtpFormSchema,
} from "./otpFormSchema";
import { useMutateVerifyOtp } from "@/services/domains/auth/hooks/useMutateVerifyOtp";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { handleFormError } from "@/shared/utils/handleFormError";
import { FormLoadingProvider } from "@/shared/contexts/FormLoadingContext";
import { resolvePostLoginRedirect } from "@/shared/utils/authRedirect";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useAuthPhoneStore } from "@/services/authentication-store/useAuthPhoneStore";
import authService from "@/services/domains/auth/auth.service";

// ---------- PROVIDER ----------
interface IProps {
  children: ReactNode;
}

export const TermsPromptContext = createContext(false);

const OtpFormProvider = ({ children }: IProps) => {
  const [needsConsent, setNeedsConsent] = useState(false);
  const methods = useForm<TOtpFormSchema>({
    resolver: zodResolver(otpFormSchema(needsConsent)),
    mode: "onChange",
    defaultValues: {
      otp: "",
      acceptedTerms: false,
    }
  });

  const { setError, handleSubmit } = methods;
  const [generalError, setGeneralError] = useState("");
  const router = useRouter();
  const phone = useAuthPhoneStore((state) => state.challengePhone);
  const [verified, setVerified] = useState(false);
  const { mutateAsync, isPending } = useMutateVerifyOtp();
  const setToken = useTokenStore((s) => s.setToken);
  const clearSalon = useSalonContextStore((s) => s.clearAll);

  useEffect(() => {
    if (!phone && !verified) router.replace(RouteAddress.AUTH.LOGIN.BASE);
  }, [phone, verified, router]);

  const onSubmit = async (data: TOtpFormSchema) => {
    if (!phone) {
      setGeneralError("شماره موبایل یافت نشد");
      return;
    }
    setGeneralError("");
    try {
      const res = await mutateAsync({
        phone,
        code: data.otp,
        supportsTermsPrompt: true,
        acceptedTerms: needsConsent && data.acceptedTerms,
      });
      setVerified(true);
      useAuthPhoneStore.getState().setChallengePhone("");
      clearSalon();
      setToken(res.data, true);
      // The SMS code is the normal way in now, so a password is optional. The only thing asked
      // once is the name: «تکمیل حساب» opens only while first or last name is missing.
      let needsName = false;
      try {
        const me = (await authService.me()).data;
        needsName = !me?.firstName?.trim() || !me?.lastName?.trim();
      } catch {
        // Logged in either way; don't block on a failed profile read.
      }
      router.replace(needsName ? RouteAddress.AUTH.SET_PASSWORD.BASE : resolvePostLoginRedirect());
    } catch (e) {
      const errors = (e as { response?: { data?: { errors?: { field?: string }[] } } })?.response?.data?.errors;
      if (Array.isArray(errors) && errors.some((error) => error.field?.toLowerCase() === "acceptedterms")) {
        setNeedsConsent(true);
        setError("acceptedTerms", { message: "برای ادامه، پذیرش قوانین صفا لازم است." });
        return;
      }
      handleFormError(setError, setGeneralError, {
        acceptedterms: "acceptedTerms",
      })(e);
    }
  };

  if (!phone || verified) return null;

  return (
    <FormLoadingProvider isLoading={isPending}>
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {generalError && (
            <p className="px-4 text-xs font-medium text-error">{generalError}</p>
          )}
          <TermsPromptContext.Provider value={needsConsent}>{children}</TermsPromptContext.Provider>
        </form>
      </FormProvider>
    </FormLoadingProvider>
  );
};

export default OtpFormProvider;
