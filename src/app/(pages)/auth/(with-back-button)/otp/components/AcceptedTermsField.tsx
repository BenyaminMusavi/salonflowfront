"use client";

import React from "react";
import { Control } from "react-hook-form";
import { CheckboxReactHookForm } from "@/shared/components/primitives/checkbox/CheckboxReactHookForm";
import { TOtpFormSchema } from "./otpFormSchema";

export default function AcceptedTermsField({
  control,
}: {
  control: Control<TOtpFormSchema>;
}) {
  const termsUrl = process.env.NEXT_PUBLIC_TERMS_URL;
  const privacyUrl = process.env.NEXT_PUBLIC_PRIVACY_URL;
  return (
    <CheckboxReactHookForm
      control={control}
      name="acceptedTerms"
      label={
        <>
          با {termsUrl ? <a className="text-primary underline" href={termsUrl} target="_blank" rel="noopener noreferrer">قوانین و مقررات</a> : "قوانین و مقررات"} و{" "}
          {privacyUrl ? <a className="text-primary underline" href={privacyUrl} target="_blank" rel="noopener noreferrer">سیاست حفظ حریم خصوصی</a> : "سیاست حفظ حریم خصوصی"} صفا موافقم.
        </>
      }
    />
  );
}
