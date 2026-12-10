import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ServiceOfferingOption } from "@/services/domains/catalog/types/catalog.type";
import { OptionQuantityField, previewOption } from "./OptionQuantityField";

it("sends a bounded step index for a measured value and previews amount and duration independently", () => {
  const option: ServiceOfferingOption = {
    name: "ترکیب", price: 30_000, durationMinutes: 30, maxQuantity: 5, unitName: "کیلوگرم", durationPerUnit: false,
    numericRate: { attributeId: "weight", minimum: 0.5, maximum: 1.5, step: 0.25, pricePerStep: 2_500, minutesPerStep: 15 },
  };
  const onChange = vi.fn();
  render(<OptionQuantityField option={option} quantity={1} label="وزن" onChange={onChange} />);
  const field = screen.getByRole("spinbutton", { name: "وزن (کیلوگرم)" });
  fireEvent.change(field, { target: { value: "0.75" } });
  expect(onChange).toHaveBeenLastCalledWith(2);
  expect(previewOption(option, 2)).toEqual({ price: 32_500, duration: 45 });
  fireEvent.change(field, { target: { value: "0.8" } });
  expect(onChange).toHaveBeenLastCalledWith(0);
  expect(previewOption(option, 0)).toBeNull();
  fireEvent.change(field, { target: { value: "2" } });
  expect(onChange).toHaveBeenLastCalledWith(0);
});

it("combines weight and time axes in the same quote and blocks off-grid values", () => {
  const option: ServiceOfferingOption = {
    name: "ترکیب", price: 30_000, durationMinutes: 30, maxQuantity: 15, durationPerUnit: false,
    numericRates: [
      { attributeId: "weight", minimum: 0.5, maximum: 1.5, step: 0.25, pricePerStep: 2_500, minutesPerStep: 15 },
      { attributeId: "time", minimum: 15, maximum: 45, step: 15, pricePerStep: 1_000, minutesPerStep: 15 },
    ],
  };
  const onChange = vi.fn();
  render(<OptionQuantityField option={option} quantity={1} onChange={onChange} />);
  const [weight, time] = screen.getAllByRole("spinbutton");
  fireEvent.change(weight, { target: { value: "1" } });
  fireEvent.change(time, { target: { value: "30" } });
  expect(onChange).toHaveBeenLastCalledWith(8);
  expect(previewOption(option, 8)).toEqual({ price: 36_000, duration: 75 });
  fireEvent.change(weight, { target: { value: "1.1" } });
  expect(onChange).toHaveBeenLastCalledWith(0);
});
