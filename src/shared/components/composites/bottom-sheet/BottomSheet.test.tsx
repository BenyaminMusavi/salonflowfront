import { fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { expect, it, vi } from "vitest";
import BottomSheet from "./BottomSheet";

it("leaves Escape and Tab to a dialog portaled above a sheet", () => {
  const closeSheet = vi.fn();
  render(
    <>
      <BottomSheet open onClose={closeSheet}><button>گزینه فرم</button></BottomSheet>
      {createPortal(
        <div role="dialog"><button>گزینه تأیید</button></div>,
        document.body,
      )}
    </>,
  );
  const confirmation = screen.getByRole("button", { name: "گزینه تأیید" });
  confirmation.focus();
  expect(fireEvent.keyDown(confirmation, { key: "Tab" })).toBe(true);
  expect(fireEvent.keyDown(confirmation, { key: "Escape" })).toBe(true);
  expect(closeSheet).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("button", { name: "گزینه فرم" }), { key: "Escape" });
  expect(closeSheet).toHaveBeenCalledOnce();
});
