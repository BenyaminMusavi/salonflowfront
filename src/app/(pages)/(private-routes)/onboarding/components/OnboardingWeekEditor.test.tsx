import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OnboardingWeekEditor } from "./OnboardingWeekEditor";

it("confirms discarding edited hours and only commits them when applied", async () => {
  const change = vi.fn();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  try {
    render(<OnboardingWeekEditor
      schedule={[{ dayOfWeek: 0, isOffDay: false, startTime: "10:00:00", endTime: "20:00:00" }]}
      onChange={change}
    />);
    const saturday = screen.getByRole("button", { name: /^شنبه/ });
    fireEvent.click(saturday);
    const start = screen.getByLabelText("شروع", { exact: true });
    fireEvent.keyDown(start, { key: "Escape" });
    await waitFor(() => expect(start).not.toBeInTheDocument());
    expect(confirm).not.toHaveBeenCalled();

    fireEvent.click(saturday);
    const editedStart = screen.getByLabelText("شروع", { exact: true });
    fireEvent.change(editedStart, { target: { value: "11:00" } });
    fireEvent.keyDown(editedStart, { key: "Escape" });
    expect(confirm).toHaveBeenCalledOnce();
    expect(editedStart).toHaveValue("11:00");
    expect(change).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "تأیید" }));
    expect(change).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ dayOfWeek: 0, startTime: "11:00:00" }),
    ]));
  } finally {
    confirm.mockRestore();
  }
});
