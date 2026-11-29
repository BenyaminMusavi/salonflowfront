"use client";

import { useId, type ComponentProps } from "react";
import { formatToman } from "@/shared/utils/salonDisplay";
import { MoneyInput } from "@/shared/components/primitives/input/MoneyInput";

export const rialLabel = (amount: number) => `${formatToman(amount / 10)} تومان`;

export function MoneyActionButton({ className = "", ...props }: ComponentProps<"button">) {
  return <button type="button" className={`rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50 ${className}`} {...props} />;
}

export function MoneyError({ children }: { children: string }) {
  return children ? <p role="alert" className="text-sm text-error">{children}</p> : null;
}

export const moneyInputClass = "w-full rounded-lg border border-input-border bg-input p-2 text-sm text-foreground";

export function RialMoneyInput({
  label, value, onChange,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
    <div>
      <label htmlFor={id}>{label}</label>
      <MoneyInput id={id} value={value == null ? null : Math.floor(value / 10)}
        onValueChange={(toman) => onChange(toman == null ? null : toman * 10 + (value ?? 0) % 10)} />
    </div>
    <label>ریال اضافه
      <select className={moneyInputClass} disabled={value == null} value={(value ?? 0) % 10}
        onChange={(event) => onChange(Math.floor((value ?? 0) / 10) * 10 + Number(event.target.value))}>
        {Array.from({ length: 10 }, (_, digit) => <option key={digit} value={digit}>{digit}</option>)}
      </select>
    </label>
  </div>;
}
