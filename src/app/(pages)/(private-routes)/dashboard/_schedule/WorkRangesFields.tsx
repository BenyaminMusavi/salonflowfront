"use client";

import { Input } from "@/shared/components/primitives/input/Input";
import { Button } from "@/shared/components/primitives/button/Button";
import type { ITimeRange } from "@/services/domains/staff/types/staff.type";

export function WorkRangesFields({ ranges, onChange }: {
  ranges: ITimeRange[];
  onChange: (ranges: ITimeRange[]) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {ranges.map((range, index) => (
        <div key={index} className="grid grid-cols-2 gap-2">
          <label className="text-xs text-foreground-muted">
            شروع
            <Input type="time" value={range.start}
              onChange={(event) => onChange(ranges.map((item, i) => i === index ? { ...item, start: event.target.value } : item))} />
          </label>
          <label className="text-xs text-foreground-muted">
            پایان
            <Input type="time" value={range.end}
              onChange={(event) => onChange(ranges.map((item, i) => i === index ? { ...item, end: event.target.value } : item))} />
          </label>
          <label className="col-span-2 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={range.endsNextDay === true}
              onChange={(event) => onChange(ranges.map((item, i) => i === index
                ? { ...item, endsNextDay: event.target.checked }
                : item))} />
            پایان در روز بعد
          </label>
          {ranges.length > 1 && (
            <button type="button" className="col-span-2 text-right text-xs text-error"
              onClick={() => onChange(ranges.filter((_, i) => i !== index))}>حذف این بازه</button>
          )}
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...ranges, { start: "", end: "" }])}>افزودن بازه کاری</Button>
    </div>
  );
}