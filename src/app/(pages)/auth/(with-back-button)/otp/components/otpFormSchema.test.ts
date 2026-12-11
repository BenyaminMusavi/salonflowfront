import { expect, it } from "vitest";
import { otpFormSchema } from "./otpFormSchema";

it("does not force returning users to accept terms on every OTP login", () => {
  const input = { otp: "123456", acceptedTerms: false };
  expect(otpFormSchema().safeParse(input).success).toBe(true);
  expect(otpFormSchema(true).safeParse(input).success).toBe(false);
  expect(otpFormSchema(true).safeParse({ ...input, acceptedTerms: true }).success).toBe(true);
});
