"use client";

import { useEffect, useRef } from "react";

/**
 * روی موبایل، اسکرول افقی با لمس ذاتاً کار می‌کند. روی دسکتاپ اما، چون اسکرول‌بار
 * عمداً مخفی است (کلاس `no-scrollbar`)، بدون این هوک هیچ راهی برای اسکرول کردن با
 * ماوس نبود — این هوک با گرفتن و کشیدن (drag) توسط ماوس، همون تجربه رو شبیه‌سازی می‌کند.
 * برای touch/pen دخالتی نمی‌کند تا رفتار بومی اسکرول لمسی مرورگر دست‌نخورده بماند.
 */
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let isDragging = false;
    let moved = false;
    let startX = 0;
    let startScrollLeft = 0;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      isDragging = true;
      moved = false;
      startX = e.clientX;
      startScrollLeft = el.scrollLeft;
      el.style.cursor = "grabbing";
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 3) moved = true;
      if (moved) el.scrollLeft = startScrollLeft - dx;
    };

    // یک درگ واقعی نباید کلیک زیر انگشت/ماوس را هم شلیک کند (وگرنه انتخاب دسته‌بندی
    // اشتباه هنگام رها کردن دراگ تریگر می‌شود)، برای همین یک کلیک ساختگی روی خودِ
    // فرزندِ هدف را در فاز capture خنثی می‌کنیم — فقط وقتی واقعاً جابه‌جایی رخ داده باشد.
    const onClickCapture = (e: MouseEvent) => {
      if (moved && e.detail !== 0) {
        moved = false;
        e.stopPropagation();
        e.preventDefault();
      }
    };

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      el.style.cursor = "grab";
    };

    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.shiftKey || e.deltaX || !e.deltaY) return;
      const before = el.scrollLeft;
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      el.scrollLeft += (getComputedStyle(el).direction === "rtl" ? -1 : 1) * e.deltaY * scale;
      if (before !== el.scrollLeft) e.preventDefault();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("blur", endDrag);
    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", endDrag);
    el.addEventListener("click", onClickCapture, true);
    el.style.cursor = "grab";

    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("blur", endDrag);
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", endDrag);
      el.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  return ref;
}
