"use client";

import { motion, AnimatePresence } from "motion/react";
import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface IProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Open sheets, newest last: Escape closes only the top one (a picker opened over a form sheet, not both). */
const openSheets: symbol[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function BottomSheet({ open, onClose, children }: IProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Latest onClose without re-subscribing: a parent re-render must not move this sheet in the stack.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || !mounted) return;
    const id = Symbol("sheet");
    openSheets.push(id);
    const panel = panelRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusable = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1
      );

    (focusable()[0] ?? panel)?.focus();

    const handler = (e: KeyboardEvent) => {
      if (openSheets[openSheets.length - 1] !== id) return;
      if (e.defaultPrevented) return;
      if (e.target instanceof Element && !panel?.contains(e.target) && e.target.closest('[role="dialog"]')) return;
      if (e.key === "Escape") {
        if (e.target instanceof Node && e.target !== document.body && !panel?.contains(e.target)) return;
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const nodes = focusable();
      if (nodes.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      openSheets.splice(openSheets.indexOf(id), 1);
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open, mounted]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-overlay/60"
            onClick={onClose}
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            // Never taller than the screen: long content scrolls inside instead of running off it.
            className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex max-h-[88dvh] max-w-[600px] flex-col rounded-t-[24px] bg-surface outline-none"
          >
            <div className="flex shrink-0 justify-center pt-3">
              <div className="h-1 w-10 rounded-full bg-foreground-muted/30" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-safe-area pb-[max(2rem,env(safe-area-inset-bottom))] pt-4">
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
