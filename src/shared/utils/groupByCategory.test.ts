import { describe, expect, it } from "vitest";
import { groupServiceTypeOptions } from "./groupByCategory";

describe("groupServiceTypeOptions", () => {
  it("orders categories, sections, and services without changing their identifiers", () => {
    const category = { categoryName: "ناخن", categorySortOrder: 2 };
    const feet = { code: "feet", name: "خدمات پا", sortOrder: 30 };
    const hands = { code: "hands", name: "خدمات دست", sortOrder: 10 };
    const groups = groupServiceTypeOptions([
      { ...category, id: "feet-2", section: feet, displayOrder: 2 },
      { ...category, id: "hands-1", section: hands, displayOrder: 1 },
      { ...category, id: "plain", displayOrder: 5 },
      { ...category, id: "feet-1", section: feet, displayOrder: 1 },
      { categoryName: "مو", categorySortOrder: 1, id: "hair", section: null },
    ]);

    expect(groups.map((group) => [group.name, group.rows.map((row) => row.id)])).toEqual([
      ["مو", ["hair"]],
      ["ناخن", ["plain"]],
      ["ناخن · خدمات دست", ["hands-1"]],
      ["ناخن · خدمات پا", ["feet-1", "feet-2"]],
    ]);
  });
});
