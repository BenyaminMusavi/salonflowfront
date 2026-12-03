import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import NoShowDialog from "./NoShowDialog";

it("requires a reason when the salon manager waives the penalty", () => {
  const confirm = vi.fn().mockResolvedValue(undefined);
  render(<NoShowDialog appointmentId={1} canWaivePenalty onClose={vi.fn()} onConfirm={confirm} isPending={false} />);

  const submit = screen.getByRole("button", { name: "ثبت «مراجعه نکرد»" });
  fireEvent.click(screen.getByRole("checkbox", { name: "بخشودن جریمه" }));
  expect(submit).toBeDisabled();

  fireEvent.change(screen.getByRole("textbox", { name: "دلیل بخشودگی" }), { target: { value: "  بیماری مشتری  " } });
  fireEvent.click(submit);
  expect(confirm).toHaveBeenCalledWith(false, "بیماری مشتری");
});

it("submits an ordinary no-show without a waiver when the action is unavailable", () => {
  const confirm = vi.fn().mockResolvedValue(undefined);
  render(<NoShowDialog appointmentId={1} onClose={vi.fn()} onConfirm={confirm} isPending={false} />);

  expect(screen.queryByRole("checkbox", { name: "بخشودن جریمه" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "ثبت «مراجعه نکرد»" }));
  expect(confirm).toHaveBeenCalledWith(false, undefined);
});
