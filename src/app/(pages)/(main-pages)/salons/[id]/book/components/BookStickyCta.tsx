"use client";

import { BOOK_TOTAL_STEPS } from "./BookProgressHeader";

interface BookStickyCtaProps {
  step: number;
  canContinue: boolean;
  isCreating?: boolean;
  isLoggedIn?: boolean;
  onBack: () => void;
  onContinue: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  summary?: string | null;
}

export default function BookStickyCta({
  step,
  canContinue,
  isCreating = false,
  isLoggedIn = true,
  onBack,
  onContinue,
  onConfirm,
  summary,
  confirmLabel,
}: BookStickyCtaProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 flex justify-center bg-background/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
      <div className="flex w-full max-w-[600px] flex-col gap-2">
        {summary ? (
          <p className="text-center text-xs text-foreground-muted">{summary}</p>
        ) : null}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            disabled={isCreating}
            className="flex-1 rounded-full border border-border bg-transparent py-4 text-sm font-bold text-foreground disabled:opacity-40"
          >
            بازگشت
          </button>
          {step < BOOK_TOTAL_STEPS ? (
            <button
              type="button"
              onClick={onContinue}
              disabled={!canContinue || isCreating}
              className="flex-[2] rounded-full bg-primary py-4 text-sm font-bold text-primary-foreground disabled:opacity-40"
            >
              ادامه
            </button>
          ) : (
            <button
              type="button"
              onClick={onConfirm}
              disabled={!canContinue || isCreating}
              className="flex-[2] rounded-full bg-primary py-4 text-sm font-bold text-primary-foreground disabled:opacity-40"
            >
              {confirmLabel ?? (isCreating
                ? "در حال ثبت…"
                : isLoggedIn
                  ? "ثبت نوبت"
                  : "ورود و ثبت نوبت")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
