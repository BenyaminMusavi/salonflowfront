"use client";

import type { PricingAttribute, PricingAttributeSelection } from "@/services/domains/catalog/pricingTemplates.service";

type Props = {
  attributes: PricingAttribute[];
  choices: PricingAttributeSelection[];
  onChange: (choices: PricingAttributeSelection[]) => void;
};

export function PricingChoiceFields({ attributes, choices, onChange }: Props) {
  return <div className="grid gap-3">
    {attributes.filter((attribute) => attribute.isActive && [1, 2, 8].includes(attribute.kind)).map((attribute) => {
      const selected = choices.find((choice) => choice.attributeId === attribute.id)?.optionIds ?? [];
      const choose = (optionIds: string[]) => {
        onChange([...choices.filter((choice) => choice.attributeId !== attribute.id),
          ...(optionIds.length ? [{ attributeId: attribute.id, optionIds }] : [])]);
      };
      return <fieldset key={attribute.id} className="grid min-w-0 gap-2">
        <legend className="text-sm font-medium">{attribute.title}{attribute.required ? " (اجباری)" : ""}</legend>
        {attribute.description && <p className="text-xs text-foreground-muted">{attribute.description}</p>}
        {attribute.imageUrl?.startsWith("https://") && (
          <a href={attribute.imageUrl} target="_blank" rel="noreferrer" className="text-xs text-primary underline">تصویر راهنما</a>
        )}
        {attribute.kind === 2 ? (
          attribute.options.map((option) => <label key={option.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={selected.includes(option.id)}
              onChange={(event) => choose(event.target.checked
                ? [...selected, option.id] : selected.filter((id) => id !== option.id))} />
            {option.title}
          </label>)
        ) : (
          <select className="w-full rounded-xl border border-input-border bg-input p-2 text-foreground"
            aria-label={attribute.title} value={selected[0] ?? ""}
            onChange={(event) => choose(event.target.value ? [event.target.value] : [])}>
            <option value="">{attribute.required ? "انتخاب کنید" : "بدون انتخاب"}</option>
            {attribute.options.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
          </select>
        )}
        {attribute.kind === 8 && attribute.options.find((option) => option.id === selected[0])?.imageUrl?.startsWith("https://") && (
          <a href={attribute.options.find((option) => option.id === selected[0])?.imageUrl ?? undefined}
            target="_blank" rel="noreferrer" className="text-xs text-primary underline">تصویر گزینه</a>
        )}
      </fieldset>;
    })}
  </div>;
}
