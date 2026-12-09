"use client";

import { useEffect } from "react";

let dirtyForms = 0;

export function confirmNavigation(dirty = dirtyForms > 0) {
  return !dirty || window.confirm("تغییرات شما ذخیره نشده‌اند. از این صفحه خارج می‌شوید؟");
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = "";
}

function onLinkClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
  const destination = new URL(link.href);
  // Full document navigation is handled by beforeunload.
  if (destination.origin !== location.origin || destination.pathname === location.pathname) return;
  if (!confirmNavigation()) {
    event.preventDefault();
    event.stopPropagation();
  }
}

export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    dirtyForms += 1;
    if (dirtyForms === 1) {
      window.addEventListener("beforeunload", onBeforeUnload);
      document.addEventListener("click", onLinkClick, true);
    }
    return () => {
      dirtyForms -= 1;
      if (dirtyForms === 0) {
        window.removeEventListener("beforeunload", onBeforeUnload);
        document.removeEventListener("click", onLinkClick, true);
      }
    };
  }, [dirty]);
}
