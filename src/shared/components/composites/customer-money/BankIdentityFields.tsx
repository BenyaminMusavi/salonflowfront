"use client";

import { DateField } from "@/shared/components/composites/date-picker/DateField";
import { addDaysYmd, salonTodayYmd } from "@/shared/utils/salonTime";
import { normalizePhoneInput } from "@/shared/utils/phoneInput";
import { moneyInputClass } from "./MoneyControls";

export const emptyBankIdentity = { iban: "", nationalCode: "", birthDate: "" };
export type BankIdentity = typeof emptyBankIdentity;

export function validBankIdentity(value: BankIdentity) {
  return value.iban.length === 24 && value.nationalCode.length === 10 && Boolean(value.birthDate);
}

export function BankIdentityFields({ value, onChange }: { value: BankIdentity; onChange: (value: BankIdentity) => void }) {
  return <>
    <label>شماره شبا (24 رقم بعد از <bdi>IR</bdi>)
      <input dir="ltr" inputMode="numeric" autoComplete="off" className={moneyInputClass} value={value.iban}
        onChange={(event) => onChange({ ...value, iban: normalizePhoneInput(event.target.value, 24) })} />
    </label>
    <label>کد ملی
      <input dir="ltr" inputMode="numeric" autoComplete="off" className={moneyInputClass} value={value.nationalCode}
        onChange={(event) => onChange({ ...value, nationalCode: normalizePhoneInput(event.target.value, 10) })} />
    </label>
    <DateField label="تاریخ تولد" placeholder="انتخاب تاریخ تولد" value={value.birthDate} onChange={(birthDate) => onChange({ ...value, birthDate })}
      min="1900-01-01" max={addDaysYmd(salonTodayYmd(), -1)} selectYear />
  </>;
}
