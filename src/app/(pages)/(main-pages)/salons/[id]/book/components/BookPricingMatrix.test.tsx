import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { PricingAttribute } from "@/services/domains/catalog/pricingTemplates.service";
import { BookPricingMatrix } from "./BookPricingMatrix";

it("resolves a sparse row only for the exact combination and clears the previous option on change", () => {
  const attributes: PricingAttribute[] = [
    { id: "length", title: "قد مو", required: true, isActive: true, kind: 1,
      options: [{ id: "short", title: "کوتاه" }, { id: "long", title: "بلند" }] },
    { id: "extras", title: "افزودنی‌ها", required: true, isActive: true, kind: 2,
      options: [{ id: "mask", title: "ماسک" }, { id: "wash", title: "شستشو" }] },
  ];
  const onSelect = vi.fn();
  render(<BookPricingMatrix attributes={attributes} options={[{
    id: "row", name: "تعرفه اول", price: 250_000, durationMinutes: 45, maxQuantity: 1, durationPerUnit: false,
    attributeChoices: [
      { attributeId: "length", optionIds: ["short"] },
      { attributeId: "extras", optionIds: ["wash", "mask"] },
    ],
  }]} onSelect={onSelect} />);

  fireEvent.change(screen.getByRole("combobox", { name: "قد مو" }), { target: { value: "short" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "ماسک" }));
  expect(onSelect).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("status")).toHaveTextContent("این ترکیب قابل رزرو نیست");

  fireEvent.click(screen.getByRole("checkbox", { name: "شستشو" }));
  expect(onSelect).toHaveBeenLastCalledWith("row");

  fireEvent.change(screen.getByRole("combobox", { name: "قد مو" }), { target: { value: "long" } });
  expect(onSelect).toHaveBeenLastCalledWith(undefined);
});
