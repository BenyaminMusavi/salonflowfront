"use client";

import { useState } from "react";
import type { ServiceOfferingOption } from "@/services/domains/catalog/types/catalog.type";

import type { PricingAttribute } from "@/services/domains/catalog/pricingTemplates.service";

type NumericRate = NonNullable<ServiceOfferingOption["numericRate"]>;

function numericGrid(rates: NumericRate[], quantity: number) {
  let position = Math.max(0, quantity - 1);
  return rates.map((rate) => {
    const minimum = rate.minimum ?? 0;
    const maximum = rate.maximum ?? minimum;
    const step = rate.step ?? 1;
    const count = 1 + Math.round((maximum - minimum) / step);
    const index = position % count;
    position = Math.floor(position / count);
    return { rate, minimum, maximum, step, count, index };
  });
}

export function previewOption(option: ServiceOfferingOption, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > option.maxQuantity) return null;
  if (option.numericRates?.length) {
    return numericGrid(option.numericRates, quantity).reduce((total, { rate, index }) => ({
      price: total.price + rate.pricePerStep * index,
      duration: total.duration + rate.minutesPerStep * index,
    }), { price: option.price, duration: option.durationMinutes });
  }
  const rate = option.numericRate;
  return rate
    ? { price: option.price + rate.pricePerStep * (quantity - 1), duration: option.durationMinutes + rate.minutesPerStep * (quantity - 1) }
    : { price: option.price * (option.fixedPriceForQuantity ? 1 : quantity),
        duration: option.durationMinutes * (option.durationPerUnit ? quantity : 1) };
}

type QuantityProps = {
  option: ServiceOfferingOption;
  quantity: number;
  label?: string;
  axes?: PricingAttribute[] | null;
  onChange: (quantity: number) => void;
};

export function OptionQuantityField(props: QuantityProps) {
  return props.option.numericRates?.length
    ? <MultiAxisQuantityField {...props} rates={props.option.numericRates} />
    : <SingleQuantityField {...props} />;
}

function MultiAxisQuantityField({ quantity, axes, rates, onChange }: QuantityProps & { rates: NumericRate[] }) {
  const grid = numericGrid(rates, quantity);
  const [values, setValues] = useState(() => grid.map(({ minimum, step, index }) =>
    String(Math.round((minimum + step * index) * 1000) / 1000)));

  return <div className="grid gap-2">
    {grid.map(({ rate, minimum, maximum, step }, axisIndex) => {
      const axis = axes?.find((attribute) => attribute.id === rate.attributeId);
      return <label className="grid gap-1 text-sm sm:w-56" key={rate.attributeId}>
        {axis?.title ?? "مقدار خدمت"}{axis?.unit ? ` (${axis.unit})` : ""}
        <input className="w-full rounded-xl border border-input-border bg-input p-2"
          dir="ltr" inputMode="decimal" type="number" min={minimum} max={maximum} step={step}
          value={values[axisIndex]}
          onChange={(event) => {
            const next = values.map((value, index) => index === axisIndex ? event.target.value : value);
            setValues(next);
            let position = 0;
            let stride = 1;
            for (const [index, bounds] of grid.entries()) {
              const value = Number(next[index]);
              const ticks = Math.round(value * 1000);
              const offset = (ticks - Math.round(bounds.minimum * 1000)) / Math.round(bounds.step * 1000);
              if (!next[index].trim() || !Number.isFinite(value) || Math.abs(value * 1000 - ticks) > 1e-6 ||
                !Number.isInteger(offset) || offset < 0 || offset >= bounds.count) {
                onChange(0);
                return;
              }
              position += stride * offset;
              stride *= bounds.count;
            }
            onChange(position + 1);
          }} />
      </label>;
    })}
    {quantity === 0 && <p role="alert" className="text-xs text-error">مقدار هر ویژگی را در بازه و با گام مجاز وارد کنید.</p>}
  </div>;
}

function SingleQuantityField({ option, quantity, label, onChange }: {
  option: ServiceOfferingOption;
  quantity: number;
  label?: string;
  onChange: (quantity: number) => void;
}) {
  const minimum = option.numericRate?.minimum ?? 1;
  const step = option.numericRate?.step ?? 1;
  const maximum = option.numericRate?.maximum ?? option.maxQuantity;
  const [value, setValue] = useState(() => quantity > 0 ? String(Math.round((minimum + (quantity - 1) * step) * 1000) / 1000) : "");

  return <label className="grid gap-1 text-sm sm:w-56">
    {label ?? "تعداد"}{option.unitName ? ` (${option.unitName})` : ""}
    <input className="w-full rounded-xl border border-input-border bg-input p-2"
      dir="ltr" inputMode={step % 1 === 0 && minimum % 1 === 0 ? "numeric" : "decimal"} type="number"
      min={minimum} max={maximum} step={step} value={value}
      aria-invalid={quantity === 0}
      onChange={(event) => {
        setValue(event.target.value);
        const entered = event.target.valueAsNumber;
        const scaled = entered * 1000;
        const ticks = Math.round(scaled);
        const stepTicks = Math.round(step * 1000);
        const index = (ticks - Math.round(minimum * 1000)) / stepTicks;
        const valid = Math.abs(scaled - ticks) < 1e-6 && entered >= minimum && entered <= maximum
          && Number.isInteger(index) && index >= 0 && index < option.maxQuantity;
        onChange(valid ? index + 1 : 0);
      }} />
    {quantity === 0 && <span className="text-xs text-error">
      مقدار را بین {minimum} تا {maximum} با گام {step} وارد کنید.
    </span>}
  </label>;
}
