import axiosInstance from "@/services/common/http/axios-instance";
import { API_ADDRESS } from "@/services/common/apiAddress";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";

export const pricingAttributeKinds = [
  { id: 1, label: "انتخاب تکی" },
  { id: 2, label: "انتخاب چندگانه" },
  { id: 3, label: "عدد" },
  { id: 4, label: "تعداد" },
  { id: 5, label: "وزن" },
  { id: 6, label: "مدت" },
  { id: 7, label: "بله یا خیر" },
  { id: 8, label: "انتخاب تصویری" },
  { id: 9, label: "توضیحات آزاد" },
] as const;

export type PricingAttributeKind = typeof pricingAttributeKinds[number]["id"];
export type PricingAttributeOption = { id: string; title: string; imageUrl?: string | null };
export type PricingAttributeSelection = { attributeId: string; optionIds: string[] };
export type PricingAttribute = {
  id: string;
  title: string;
  kind: PricingAttributeKind;
  required: boolean;
  isActive: boolean;
  description?: string | null;
  imageUrl?: string | null;
  unit?: string | null;
  minimum?: number | null;
  maximum?: number | null;
  step?: number | null;
  options: PricingAttributeOption[];
};

export type PricingTemplateDraft = {
  serviceTypePublicId: string;
  title: string;
  isActive: boolean;
  attributes: PricingAttribute[];
  expectedRevisionId?: string;
};

export type PricingTemplate = Omit<PricingTemplateDraft, "expectedRevisionId"> & {
  templateId: string;
  revisionId: string;
  serviceTypeName: string;
  publishedAtUtc: string;
};

const endpoints = API_ADDRESS.PRICING_TEMPLATES;
export const pricingTemplates = {
  async list(serviceTypeId?: string) {
    const url = serviceTypeId ? endpoints.BY_SERVICE_TYPE(serviceTypeId) : endpoints.ADMIN;
    return (await axiosInstance.get<unknown, TResponse<PricingTemplate[]>>(url)).data;
  },
  async publish(draft: PricingTemplateDraft, templateId?: string) {
    return templateId
      ? axiosInstance.put(endpoints.ADMIN_BY_ID(templateId), draft)
      : axiosInstance.post(endpoints.ADMIN, draft);
  },
};
