"use client";

import { useQuery } from "@tanstack/react-query";
import { v4 as uuid } from "uuid";
import { Button } from "@/shared/components/primitives/button/Button";
import { pricingTemplates, type PricingAttribute } from "@/services/domains/catalog/pricingTemplates.service";

const inputClass = "w-full rounded-xl border border-input-border bg-input p-2 text-foreground";
const isNumeric = (axis: PricingAttribute) => axis.kind >= 3 && axis.kind <= 6;
const isChoice = (axis: PricingAttribute) => axis.kind === 1 || axis.kind === 2 || axis.kind === 8;

export function OfferingMatrixAxes({ serviceTypeId, attributes, onChange }: {
  serviceTypeId?: string;
  attributes: PricingAttribute[];
  onChange: (attributes: PricingAttribute[]) => void;
}) {
  const templates = useQuery({
    queryKey: ["offering-pricing-templates", serviceTypeId],
    queryFn: () => pricingTemplates.list(serviceTypeId!),
    enabled: !!serviceTypeId,
  });
  const update = (id: string, patch: Partial<PricingAttribute>) => {
    onChange(attributes.map((attribute) => attribute.id === id ? { ...attribute, ...patch } : attribute));
  };

  return <div className="grid gap-3 border-b border-input-border pb-3">
    {templates.data?.length ? (
      <label className="grid gap-1 text-sm">کپی ویژگی‌ها از قالب صفا
        <select className={inputClass} value="" onChange={(event) => {
          const template = templates.data.find((item) => item.templateId === event.target.value);
          if (!template) return;
          const active = template.attributes.filter((axis) => axis.isActive);
          const numeric = active.find(isNumeric);
          const choices = active.filter(isChoice);
          if (numeric) choices.push({ ...numeric, required: true });
          if (choices.length) onChange(choices);
        }}>
          <option value="">انتخاب قالب</option>
          {templates.data.filter((template) => template.attributes.some((axis) => axis.isActive &&
            (isChoice(axis) || isNumeric(axis)))).map((template) => <option key={template.templateId}
            value={template.templateId}>{template.title}</option>)}
        </select>
      </label>
    ) : null}
    {templates.isError && <Button type="button" variant="outline" onClick={() => void templates.refetch()}>دریافت دوباره قالب‌ها</Button>}
    {attributes.map((attribute) => (
      <fieldset key={attribute.id} className="grid min-w-0 gap-2 rounded-xl border border-input-border p-2">
        <legend className="px-1 text-xs">{attribute.title || "ویژگی جدید"}</legend>
        <label className="grid gap-1 text-sm">نام ویژگی، مثلاً بلندی مو
          <input className={inputClass} maxLength={100} value={attribute.title}
            onChange={(event) => update(attribute.id, { title: event.target.value })} />
        </label>
        {isNumeric(attribute) ? <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">نوع مقدار
            <select className={inputClass} value={attribute.kind} onChange={(event) => update(attribute.id, {
              kind: Number(event.target.value) as 3 | 4 | 5 | 6,
            })}>
              <option value={3}>عدد</option><option value={4}>تعداد</option>
              <option value={5}>وزن</option><option value={6}>زمان</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">واحد
            <input className={inputClass} maxLength={30} value={attribute.unit ?? ""}
              onChange={(event) => update(attribute.id, { unit: event.target.value })} />
          </label>
          {([{ key: "minimum", title: "حداقل" }, { key: "maximum", title: "حداکثر" }, { key: "step", title: "گام مقدار" }] as const)
            .map(({ key, title }) => <label className="grid gap-1 text-sm" key={key}>{title}
              <input className={inputClass} type="number" min={key === "step" ? 0.001 : 0} max={1_000_000}
                step="any" dir="ltr" value={attribute[key] ?? ""}
                onChange={(event) => update(attribute.id, { [key]: Number.isFinite(event.target.valueAsNumber) ? event.target.valueAsNumber : null })} />
            </label>)}
        </div> : <label className="flex gap-2 text-sm">
          <input type="checkbox" checked={attribute.required}
            onChange={(event) => update(attribute.id, { required: event.target.checked })} /> انتخاب اجباری
        </label>}
        {attribute.options.map((option) => (
          <div key={option.id} className="flex items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">نام حالت، مثلاً کوتاه
              <input className={inputClass} maxLength={100} value={option.title} onChange={(event) => update(attribute.id, {
                options: attribute.options.map((item) => item.id === option.id ? { ...item, title: event.target.value } : item),
              })} />
            </label>
            <Button type="button" variant="outline" disabled={attribute.options.length <= 1}
              onClick={() => update(attribute.id, { options: attribute.options.filter((item) => item.id !== option.id) })}>حذف مقدار</Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {!isNumeric(attribute) && <Button type="button" variant="outline" disabled={attribute.options.length >= 30}
            onClick={() => update(attribute.id, { options: [...attribute.options, { id: uuid(), title: "" }] })}>افزودن حالت</Button>}
          <Button type="button" variant="outline"
            onClick={() => onChange(attributes.filter((item) => item.id !== attribute.id))}>حذف این ویژگی</Button>
        </div>
      </fieldset>
    ))}
    <Button type="button" variant="outline" className="justify-self-start" disabled={attributes.length >= 12}
      onClick={() => onChange([...attributes, {
        id: uuid(), title: "", kind: 1, required: true, isActive: true, options: [{ id: uuid(), title: "" }],
      }])}>افزودن ویژگی انتخابی</Button>
    <Button type="button" variant="outline" className="justify-self-start" disabled={attributes.filter(isNumeric).length >= 3 || attributes.length >= 12}
      onClick={() => onChange([...attributes, {
        id: uuid(), title: "", kind: 3, required: true, isActive: true, options: [], step: 1,
      }])}>افزودن ویژگی عددی</Button>
  </div>;
}
