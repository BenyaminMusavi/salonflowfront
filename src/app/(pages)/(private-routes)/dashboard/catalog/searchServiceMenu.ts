import type { IServiceMenuCategory } from "@/services/domains/service-type/types/service-type.type";

const fold = (text: string) =>
  text.replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\s\u200c\u200d]+/g, "");

export function searchServiceMenu(categories: IServiceMenuCategory[], categoryId: string, query: string) {
  const term = fold(query);
  const rank = (name: string) => {
    const title = fold(name);
    if (title === term) return 0;
    return title.startsWith(term) ? 1 : 2;
  };

  return categories
    .filter((category) => !categoryId || category.id === categoryId)
    .map((category) => ({
      ...category,
      types: category.types.filter((type) => fold(type.name).includes(term)).sort(
        (a, b) => rank(a.name) - rank(b.name) || a.displayOrder - b.displayOrder,
      ),
    }))
    .filter((category) => category.types.length > 0)
    .sort((a, b) => (term ? rank(a.types[0].name) - rank(b.types[0].name) : 0) || a.sortOrder - b.sortOrder);
}
