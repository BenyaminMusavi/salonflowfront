import { API_ADDRESS } from "@/services/common/apiAddress";
import axiosInstance from "@/services/common/http/axios-instance";
import type { TResponse } from "@/services/common/data-types/SharedDataTypes";

export type GuideDraft = {
  title: string;
  description: string;
  body: string;
  author: string;
  category: string;
  indexable: boolean;
};

export type GuideRevision = GuideDraft & {
  slug: string;
  revision: number;
  state: 1 | 2 | 3;
  changedAt: string;
};

class SeoGuidesService {
  async list() {
    const response = await axiosInstance.get<unknown, TResponse<Pick<GuideRevision, "slug" | "title" | "state">[]>>(API_ADDRESS.SEO_GUIDES.ADMIN);
    return response.data;
  }

  async history(slug: string) {
    const response = await axiosInstance.get<unknown, TResponse<GuideRevision[]>>(API_ADDRESS.SEO_GUIDES.HISTORY(slug));
    return response.data;
  }

  async saveDraft(slug: string, draft: GuideDraft, expectedRevision: number) {
    const response = await axiosInstance.put<unknown, TResponse<GuideRevision>>(API_ADDRESS.SEO_GUIDES.DRAFT(slug), {
      ...draft, expectedRevision,
    });
    return response.data;
  }

  async publish(slug: string, expectedRevision: number, sourceRevision: number, publish: boolean) {
    const response = await axiosInstance.post<unknown, TResponse<GuideRevision>>(API_ADDRESS.SEO_GUIDES.PUBLICATION(slug), {
      expectedRevision, sourceRevision, publish,
    });
    return response.data;
  }
}

export default new SeoGuidesService();
