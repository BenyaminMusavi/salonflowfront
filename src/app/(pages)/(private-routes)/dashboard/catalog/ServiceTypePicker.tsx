"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { CaretDownIcon, CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Button } from "@/shared/components/primitives/button/Button";
import { Input } from "@/shared/components/primitives/input/Input";
import { cn } from "@/shared/utils/className";
import { SUPPORT_PHONE_NUMBER } from "@/shared/data/supportContact";
import { getServiceTypeIcon } from "@/shared/data/serviceTypeIcons";
import type { IServiceMenuCategory, IServiceMenuType } from "@/services/domains/service-type/types/service-type.type";
import { searchServiceMenu } from "./searchServiceMenu";

type Props = {
  categories: IServiceMenuCategory[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
  desktop: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onChange: (id: string) => void;
  unavailable: (type: IServiceMenuType) => boolean;
  error?: string;
  disabled?: boolean;
};

export function ServiceTypePicker({
  categories, loading, failed, retry, desktop, open, onOpenChange, value, onChange,
  unavailable, error, disabled,
}: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState("");
  const [anchor, setAnchor] = useState<{ host: Element; top: number; right: number; width: number; above: boolean; height: number } | null>(null);
  const groups = useMemo(() => searchServiceMenu(categories, category, query), [categories, category, query]);
  const choices = groups.flatMap((group) => group.types).filter((type) => !unavailable(type));
  const active = choices.find((type) => type.id === highlighted);
  const selectedGroup = categories.find((group) => group.types.some((type) => type.id === value));
  const selected = selectedGroup?.types.find((type) => type.id === value);

  useLayoutEffect(() => {
    if (!open || !desktop) return;
    const button = trigger.current;
    const host = button?.closest('[data-slot="drawer-content"]');
    if (!button || !host) return;
    const position = () => {
      const bounds = host.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      const below = bounds.bottom - rect.bottom - 16;
      const above = rect.top - bounds.top - 16;
      const flip = below < 360 && above > below;
      setAnchor({
        host: host!, right: bounds.right - rect.right, width: rect.width,
        top: (flip ? rect.top - 6 : rect.bottom + 6) - bounds.top,
        above: flip, height: Math.min(480, Math.max(180, flip ? above : below)),
      });
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(host);
    observer.observe(button);
    window.addEventListener("resize", position);
    const scroller = button.closest("[data-service-editor-scroll]");
    scroller?.addEventListener("scroll", position, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      scroller?.removeEventListener("scroll", position);
    };
  }, [open, desktop]);

  const positioned = !!anchor;
  useEffect(() => {
    if (open && (!desktop || positioned)) {
      wasOpen.current = true;
      (desktop ? search.current : panel.current)?.focus({ preventScroll: true });
    } else if (!open && wasOpen.current) {
      wasOpen.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [open, desktop, positioned]);

  useEffect(() => {
    if (!open || !desktop) return;
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !panel.current?.contains(target) && !trigger.current?.contains(target)) {
        onOpenChange(false);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, desktop, onOpenChange]);

  const choose = (type: IServiceMenuType) => {
    onChange(type.id);
    onOpenChange(false);
  };

  const onKeys = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
    }
  };

  const onSearchKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      const choice = active ?? choices[0];
      if (choice) choose(choice);
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!choices.length) return;
    const index = active ? choices.indexOf(active) : -1;
    const next = choices[index < 0 && event.key === "ArrowUp"
      ? choices.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length];
    setHighlighted(next.id);
    document.getElementById(`${id}-${next.id}`)?.scrollIntoView({ block: "nearest" });
  };

  const picker = open && (
    <div
      id={`${id}-panel`}
      ref={panel}
      tabIndex={-1}
      role="region"
      aria-labelledby={`${id}-title`}
      onKeyDown={onKeys}
      data-vaul-no-drag
      className={cn(
        "flex min-h-0 flex-1 flex-col bg-surface outline-none",
        desktop ? "absolute z-20 overflow-hidden rounded-2xl border border-border shadow-xl" : "pb-[max(12px,env(safe-area-inset-bottom))]",
      )}
      style={desktop && anchor ? {
        top: anchor.top, right: anchor.right, width: anchor.width, maxHeight: anchor.height,
        transform: anchor.above ? "translateY(-100%)" : undefined,
      } : undefined}
    >
      <div className="flex shrink-0 flex-col gap-2 px-3 pb-2 pt-2">
        <div className="flex items-center justify-between gap-2">
          <h3 id={`${id}-title`} className="text-sm font-bold">انتخاب نوع استاندارد خدمت</h3>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => onOpenChange(false)}>بستن</Button>
        </div>
        <Input
          ref={search}
          role="combobox"
          aria-label="جستجوی نام خدمت"
          aria-expanded
          aria-autocomplete="list"
          aria-controls={`${id}-results`}
          aria-activedescendant={active ? `${id}-${active.id}` : undefined}
          autoComplete="off"
          placeholder="نام خدمت را جستجو کنید"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setHighlighted(""); }}
          onKeyDown={onSearchKeys}
          startIcon={<MagnifyingGlassIcon size={18} />}
        />
        {categories.length > 1 && (
          <div role="group" aria-label="دسته‌بندی خدمات" className="flex gap-2 overflow-x-auto py-1">
            {[{ id: "", name: "همه دسته‌ها" }, ...categories].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={category === item.id}
                className={cn(
                  "min-h-11 shrink-0 rounded-full border px-3 text-xs font-semibold",
                  category === item.id ? "border-primary bg-accent text-foreground" : "border-border bg-input text-foreground-muted",
                )}
                onClick={() => { setCategory(item.id); setHighlighted(""); }}
              >{item.name}</button>
            ))}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {loading && <p role="status" className="py-4 text-sm text-foreground-muted">در حال دریافت انواع خدمت…</p>}
        {failed && <div role="status" className="flex items-center justify-between gap-2 text-sm">
          دریافت انواع خدمت ناموفق بود.
          <Button type="button" variant="ghost" onClick={retry}>تلاش دوباره</Button>
        </div>}
        {!loading && !failed && !groups.length && (
          <div className="py-3 text-sm text-foreground-muted">
            <p role="status">{query.trim() ? "خدمتی با این نام پیدا نشد. نام دیگری جستجو کنید یا همه دسته‌ها را ببینید." : "نوع خدمتی برای نمایش در این بخش وجود ندارد."}</p>
            <a href={"tel:" + SUPPORT_PHONE_NUMBER} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">
              تماس با پشتیبانی برای پیشنهاد خدمت
            </a>
          </div>
        )}
        <div id={`${id}-results`} role="listbox" aria-label="انواع خدمت" aria-busy={loading}>
          {groups.map((group) => (
            <div key={group.id} role="group" aria-label={group.name} className="border-b border-border py-1 last:border-b-0">
              <div aria-hidden className="px-2 py-1 text-xs font-semibold text-foreground-muted">{group.name}</div>
              {group.types.map((type) => {
                const Icon = getServiceTypeIcon(type.name);
                const blocked = unavailable(type);
                return (
                  <button
                    key={type.id}
                    id={`${id}-${type.id}`}
                    type="button"
                    role="option"
                    aria-selected={value === type.id}
                    disabled={blocked}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(type)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start text-sm hover:bg-surface-hover disabled:opacity-60",
                      (active?.id === type.id || value === type.id) && "bg-accent",
                    )}
                  >
                    <Icon aria-hidden size={19} weight="duotone" className="shrink-0 text-content-brand" />
                    <span className="min-w-0 flex-1 break-words">{type.name}</span>
                    {blocked ? <span className="shrink-0 text-xs text-foreground-muted">ثبت شده</span> : null}
                    {value === type.id && <CheckIcon aria-hidden size={16} className="shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div hidden={open && !desktop}>
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-controls={open ? `${id}-panel` : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          disabled={disabled}
          className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-input-border bg-input px-3 py-2 text-start text-sm"
          onClick={() => {
            if (!open) {
              setCategory(selectedGroup?.id ?? "");
              setQuery("");
              setHighlighted(value);
            }
            onOpenChange(!open);
          }}
        >
          <span className="min-w-0 break-words">
            <span className="block text-xs text-foreground-muted">نوع استاندارد خدمت</span>
            {selected ? `${selectedGroup?.name} · ${selected.name}` : "انتخاب نوع خدمت"}
          </span>
          <CaretDownIcon size={16} className="shrink-0" />
        </button>
        {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-error">{error}</p>}
      </div>
      {desktop ? anchor && createPortal(picker, anchor.host) : picker}
    </>
  );
}
