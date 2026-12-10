"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { v4 as uuid } from "uuid";
import { Button } from "@/shared/components/primitives/button/Button";
import { getApiErrorMessage } from "@/services/domains/booking/utils/booking-mappers";
import { useQueryServiceTypes } from "@/services/domains/service-type/hooks/useQueryServiceTypes";
import {
  pricingAttributeKinds, pricingTemplates, type PricingAttribute, type PricingAttributeKind,
  type PricingTemplateDraft,
} from "@/services/domains/catalog/pricingTemplates.service";

const queryKey = ["admin-pricing-templates"];
const input = "w-full rounded-xl border border-input-border bg-input p-2 text-foreground";
const newOption = () => ({ id: uuid(), title: "" });
const isChoice = (kind: PricingAttributeKind) => kind === 1 || kind === 2 || kind === 8;
const isNumeric = (kind: PricingAttributeKind) => kind >= 3 && kind <= 6;
const optionalNumber = (value: number) => Number.isFinite(value) ? value : null;

export default function AdminPricingTemplatesView() {
  const client = useQueryClient();
  const templates = useQuery({ queryKey, queryFn: () => pricingTemplates.list() });
  const types = useQueryServiceTypes();
  const [editor, setEditor] = useState<{ id?: string; draft: PricingTemplateDraft } | null>(null);
  const save = useMutation({
    mutationFn: (entry: NonNullable<typeof editor>) => pricingTemplates.publish(entry.draft, entry.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      setEditor(null);
    },
  });
  const open = (entry: typeof editor) => {
    save.reset();
    setEditor(entry);
  };
  const edit = (patch: Partial<PricingTemplateDraft>) =>
    setEditor((entry) => entry && { ...entry, draft: { ...entry.draft, ...patch } });
  const updateAttribute = (id: string, patch: Partial<PricingAttribute>) =>
    setEditor((entry) => entry && {
      ...entry,
      draft: {
        ...entry.draft,
        attributes: entry.draft.attributes.map((attribute) => attribute.id === id ? { ...attribute, ...patch } : attribute),
      },
    });
  const draft = editor?.draft;

  return (
    <main className="grid gap-4 p-4">
      <h1 className="text-xl font-bold">قالب‌های تعرفه</h1>
      <Button type="button" className="justify-self-start" disabled={save.isPending}
        onClick={() => open({ draft: { title: "", serviceTypePublicId: "", isActive: true, attributes: [] } })}>
        افزودن قالب
      </Button>
      {editor && draft && (
        <form className="grid gap-4 rounded-2xl bg-surface p-4" onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) save.mutate(editor);
        }}>
          <h2 className="font-bold">{editor.id ? "ویرایش قالب" : "قالب جدید"}</h2>
          <fieldset className="grid gap-4" disabled={save.isPending}>
            <label className="grid gap-1 text-sm">عنوان قالب
              <input className={input} required maxLength={100} value={draft.title}
                onChange={(event) => edit({ title: event.target.value })} />
            </label>
            <label className="grid gap-1 text-sm">نوع استاندارد خدمت
              <select className={input} required disabled={!!editor.id} value={draft.serviceTypePublicId}
                onChange={(event) => edit({ serviceTypePublicId: event.target.value })}>
                <option value="">انتخاب نوع خدمت</option>
                {types.data?.data.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </label>
            {types.isError && <Button type="button" variant="outline" onClick={() => void types.refetch()}>دریافت دوباره انواع خدمت</Button>}
            <label className="flex gap-2 text-sm">
              <input type="checkbox" checked={draft.isActive} onChange={(event) => edit({ isActive: event.target.checked })} />
              قالب برای سالن‌ها فعال باشد
            </label>
            {draft.attributes.map((attribute, index) => (
              <fieldset key={attribute.id} className="grid min-w-0 gap-3 rounded-xl border border-input-border p-3">
                <legend className="px-1 text-sm font-semibold">{attribute.title || "ویژگی جدید"}</legend>
                <label className="grid gap-1 text-sm">عنوان ویژگی
                  <input className={input} required maxLength={100} value={attribute.title}
                    onChange={(event) => updateAttribute(attribute.id, { title: event.target.value })} />
                </label>
                <label className="grid gap-1 text-sm">نوع ورودی
                  <select className={input} value={attribute.kind} onChange={(event) => {
                    const kind = Number(event.target.value) as PricingAttributeKind;
                    updateAttribute(attribute.id, {
                      kind,
                      options: isChoice(kind) ? attribute.options.length ? attribute.options : [newOption()] : [],
                      unit: isNumeric(kind) ? attribute.unit : null,
                      minimum: isNumeric(kind) ? attribute.minimum : null,
                      maximum: isNumeric(kind) ? attribute.maximum : null,
                      step: isNumeric(kind) ? attribute.step : null,
                    });
                  }}>
                    {pricingAttributeKinds.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">توضیحات ویژگی
                  <textarea className={input} maxLength={500} value={attribute.description ?? ""}
                    onChange={(event) => updateAttribute(attribute.id, { description: event.target.value })} />
                </label>
                <label className="grid gap-1 text-sm">نشانی تصویر راهنما
                  <input className={input} type="url" dir="ltr" maxLength={500} value={attribute.imageUrl ?? ""}
                    onChange={(event) => updateAttribute(attribute.id, { imageUrl: event.target.value })} />
                </label>
                {isNumeric(attribute.kind) && (
                  <div className="grid gap-2 sm:grid-cols-4">
                    <label className="grid gap-1 text-sm">واحد
                      <input className={input} maxLength={30} value={attribute.unit ?? ""}
                        onChange={(event) => updateAttribute(attribute.id, { unit: event.target.value })} />
                    </label>
                    <label className="grid gap-1 text-sm">حداقل
                      <input className={input} type="number" step="any" min={0} max={1_000_000} dir="ltr" value={attribute.minimum ?? ""}
                        onChange={(event) => updateAttribute(attribute.id, { minimum: optionalNumber(event.target.valueAsNumber) })} />
                    </label>
                    <label className="grid gap-1 text-sm">حداکثر
                      <input className={input} type="number" step="any" min={0} max={1_000_000} dir="ltr" value={attribute.maximum ?? ""}
                        onChange={(event) => updateAttribute(attribute.id, { maximum: optionalNumber(event.target.valueAsNumber) })} />
                    </label>
                    <label className="grid gap-1 text-sm">گام مقدار
                      <input className={input} type="number" dir="ltr" min={0.001} max={1_000_000} step="any"
                        value={attribute.step ?? ""} onChange={(event) => updateAttribute(attribute.id, { step: optionalNumber(event.target.valueAsNumber) })} />
                    </label>
                  </div>
                )}
                <div className="flex flex-wrap gap-4">
                  <label className="flex gap-2 text-sm">
                    <input type="checkbox" checked={attribute.required}
                      onChange={(event) => updateAttribute(attribute.id, { required: event.target.checked })} /> اجباری
                  </label>
                  <label className="flex gap-2 text-sm">
                    <input type="checkbox" checked={attribute.isActive}
                      onChange={(event) => updateAttribute(attribute.id, { isActive: event.target.checked })} /> فعال
                  </label>
                </div>
                {attribute.options.map((option) => (
                  <div key={option.id} className="grid gap-2 rounded-xl border border-input-border p-2">
                    <label className="grid gap-1 text-sm">عنوان گزینه
                      <input className={input} required maxLength={100} value={option.title}
                        onChange={(event) => updateAttribute(attribute.id, {
                          options: attribute.options.map((item) => item.id === option.id ? { ...item, title: event.target.value } : item),
                        })} />
                    </label>
                    {attribute.kind === 8 && <label className="grid gap-1 text-sm">نشانی تصویر گزینه
                      <input className={input} type="url" dir="ltr" maxLength={500} value={option.imageUrl ?? ""}
                        onChange={(event) => updateAttribute(attribute.id, {
                          options: attribute.options.map((item) => item.id === option.id ? { ...item, imageUrl: event.target.value } : item),
                        })} />
                    </label>}
                    <Button type="button" variant="outline" disabled={attribute.options.length <= 1} className="justify-self-start"
                      onClick={() => updateAttribute(attribute.id, { options: attribute.options.filter((item) => item.id !== option.id) })}>
                      حذف گزینه
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  {isChoice(attribute.kind) && <Button type="button" variant="outline" disabled={attribute.options.length >= 30}
                    onClick={() => updateAttribute(attribute.id, { options: [...attribute.options, newOption()] })}>افزودن گزینه</Button>}
                  <Button type="button" variant="outline" disabled={index === 0}
                    onClick={() => {
                      const ordered = [...draft.attributes];
                      [ordered[index - 1], ordered[index]] = [ordered[index], ordered[index - 1]];
                      edit({ attributes: ordered });
                    }}>انتقال به بالا</Button>
                  <Button type="button" variant="outline"
                    onClick={() => edit({ attributes: draft.attributes.filter((item) => item.id !== attribute.id) })}>حذف ویژگی</Button>
                </div>
              </fieldset>
            ))}
            <Button type="button" variant="outline" className="justify-self-start" disabled={draft.attributes.length >= 12}
              onClick={() => edit({ attributes: [...draft.attributes, {
                id: uuid(), title: "", kind: 1, required: true, isActive: true, options: [newOption()],
              }] })}>افزودن ویژگی</Button>
          </fieldset>
          {save.isError && <p role="alert" className="text-sm text-error">
            {getApiErrorMessage(save.error, "انتشار قالب ممکن نشد.")}
          </p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" isLoading={save.isPending} disabled={!draft.attributes.length}>انتشار قالب</Button>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => open(null)}>انصراف</Button>
          </div>
        </form>
      )}
      {templates.isPending && <p role="status">در حال دریافت قالب‌ها…</p>}
      {templates.isError && <Button type="button" variant="outline" onClick={() => void templates.refetch()}>دریافت دوباره قالب‌ها</Button>}
      {templates.data?.length === 0 && <p>هنوز قالبی ثبت نشده است.</p>}
      {templates.data?.map(({ templateId, revisionId, title, serviceTypeName, serviceTypePublicId, attributes, isActive }) => (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface p-4" key={templateId}>
          <div>
            <p className="font-semibold">{title}</p>
            <p className="text-xs text-foreground-muted">{serviceTypeName} · {isActive ? "فعال" : "غیرفعال"}</p>
          </div>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => open({
            id: templateId, draft: { title, serviceTypePublicId, isActive, attributes, expectedRevisionId: revisionId },
          })}>ویرایش</Button>
        </div>
      ))}
    </main>
  );
}
