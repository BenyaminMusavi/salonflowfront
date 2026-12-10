import { describe, expect, it } from "vitest";
import type { IServiceMenuCategory, IServiceMenuType } from "@/services/domains/service-type/types/service-type.type";
import { searchServiceMenu } from "./searchServiceMenu";

const type = (id: string, name: string, displayOrder: number): IServiceMenuType => ({
  id, name, displayOrder, manageExistingOnly: false, isActive: false, isDeleted: false,
});
const menu: IServiceMenuCategory[] = [
  { id: "hair", name: "مو", sortOrder: 1, types: [
    type("color", "رنگ مو", 2), type("cut", "کوتاهی مو", 1),
  ] },
  { id: "nails", name: "ناخن", sortOrder: 2, types: [
    type("repair", "ترمیم ژل‌ناخن", 2), type("gel", "ژل ناخن", 1),
  ] },
];

describe("searchServiceMenu", () => {
  it("matches Arabic variants of Persian letters and ignores spaces and half-spaces", () => {
    expect(searchServiceMenu(menu, "", "  كوتاهي‌ مو ").map((group) => group.types.map((row) => row.id)))
      .toEqual([["cut"]]);
    expect(searchServiceMenu(menu, "", "ژلناخن")[0].types.map((row) => row.id))
      .toEqual(["gel", "repair"]);
  });

  it("honors the category and backend ordering, and returns no groups when nothing matches", () => {
    expect(searchServiceMenu(menu, "hair", "ناخن")).toEqual([]);
    expect(searchServiceMenu(menu, "hair", "")[0].types.map((row) => row.id)).toEqual(["cut", "color"]);
    expect(menu[0].types.map((row) => row.id)).toEqual(["color", "cut"]);
  });

  it("returns all matching types from a long menu", () => {
    const types = Array.from({ length: 120 }, (_, index) => type(String(index), `خدمت مو ${index}`, index));
    expect(searchServiceMenu([{ ...menu[0], types }], "", "خدمت مو")[0].types).toHaveLength(120);
  });
});
