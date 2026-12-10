"use client";

import { useState } from "react";
import { PricingChoiceFields } from "@/shared/components/composites/pricing/PricingChoiceFields";
import type { PricingAttribute, PricingAttributeSelection } from "@/services/domains/catalog/pricingTemplates.service";
import type { ServiceOfferingOption } from "@/services/domains/catalog/types/catalog.type";

function matrixKey(choices: PricingAttributeSelection[]) {
  return JSON.stringify(choices.filter((choice) => choice.optionIds.length)
    .map((choice) => [choice.attributeId, [...choice.optionIds].sort()])
    .sort(([left], [right]) => String(left).localeCompare(String(right))));
}

export function BookPricingMatrix({ attributes, options, selectedOptionId, onSelect }: {
  attributes: PricingAttribute[];
  options: ServiceOfferingOption[];
  selectedOptionId?: string;
  onSelect: (optionId: string | undefined) => void;
}) {
  const [choices, setChoices] = useState<PricingAttributeSelection[]>(() =>
    options.find((option) => option.id === selectedOptionId)?.attributeChoices ?? []);
  const required = attributes.filter((attribute) => attribute.isActive && attribute.required && [1, 2, 8].includes(attribute.kind));
  const complete = required.every((attribute) =>
    choices.some((choice) => choice.attributeId === attribute.id && choice.optionIds.length));
  const withoutExtras = required.length === 0 && choices.length === 0
    ? options.find((row) => row.id && matrixKey(row.attributeChoices ?? []) === "[]")
    : undefined;

  return <>
    <PricingChoiceFields attributes={attributes} choices={choices} onChange={(next) => {
      setChoices(next);
      const key = matrixKey(next);
      const option = options.find((row) => row.id && matrixKey(row.attributeChoices ?? []) === key);
      onSelect(option?.id ?? undefined);
    }} />
    {withoutExtras && !selectedOptionId && (
      <button type="button" className="self-start text-sm font-medium text-primary"
        onClick={() => onSelect(withoutExtras.id ?? undefined)}>
        {withoutExtras.numericRate || withoutExtras.numericRates?.length ? "تعیین مقدار خدمت" : "ادامه بدون گزینه اختیاری"}
      </button>
    )}
    {complete && !selectedOptionId && !withoutExtras && (
      <p role="status" className="text-xs text-foreground-muted">این ترکیب قابل رزرو نیست. گزینه‌های دیگری انتخاب کنید.</p>
    )}
  </>;
}
