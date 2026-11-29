import type { ServiceSection } from "@/services/domains/service-type/types/service-type.type";
import { APP_LOCALE } from "./locale";

export function groupByCategory<T extends { categoryName?: string | null; categorySortOrder?: number; displayOrder?: number; section?: ServiceSection | null }>(
  items: T[]
) {
  const groups = new Map<string, { name: string; sort: number; rows: T[] }>();
  for (const item of items) {
    const name = item.categoryName?.trim() || "سایر";
    const sort = item.categorySortOrder ?? 99;
    const group = groups.get(name) ?? { name, sort, rows: [] };
    group.rows.push(item);
    groups.set(name, group);
  }
  return [...groups.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, APP_LOCALE));
}

export function groupServiceTypeOptions<T extends {
  categoryName?: string | null;
  categorySortOrder?: number;
  displayOrder?: number;
  section?: ServiceSection | null;
}>(items: T[]) {
  return groupByCategory(items).flatMap((category) => {
    const sections = new Map<string, { name: string; order: number; rows: T[] }>();
    for (const item of [...category.rows].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))) {
      const key = item.section?.code ?? "";
      const section = sections.get(key) ?? {
        name: item.section ? category.name + " · " + item.section.name : category.name,
        order: item.section?.sortOrder ?? -1,
        rows: [],
      };
      section.rows.push(item);
      sections.set(key, section);
    }
    return [...sections.values()].sort((a, b) => a.order - b.order);
  });
}
