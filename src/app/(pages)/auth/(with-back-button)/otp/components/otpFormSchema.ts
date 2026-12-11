import { z } from "zod";

export const otpFormSchema = (needsConsent = false) =>
  z.object({
    otp: z
      .string({ message: "لطفاً کد تأیید را وارد کنید" })
      .min(1, "لطفاً کد تأیید را وارد کنید"),
    acceptedTerms: z.boolean().refine((v) => !needsConsent || v, {
      message: "برای ادامه باید قوانین و مقررات و حریم خصوصی را بپذیرید",
    }),
  });

export type TOtpFormSchema = z.infer<
  ReturnType<typeof otpFormSchema>
>;
