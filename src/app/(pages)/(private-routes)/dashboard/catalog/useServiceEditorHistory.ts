import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { confirmNavigation } from "@/shared/hooks/useUnsavedChanges";

const KEY = "saffaCatalogLayer";
type Layer = "editor" | "picker";

function pushLayer(layer: Layer) {
  window.history.pushState({ [KEY]: layer }, "");
}

type Options = {
  open: boolean;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  dirty: boolean;
  busy: boolean;
  onClose: () => void;
};

export function useServiceEditorHistory(options: Options) {
  const latest = useRef(options);
  useLayoutEffect(() => { latest.current = options; }, [options]);
  const { open } = options;

  useEffect(() => {
    if (!open) {
      const layer = window.history.state?.[KEY];
      if (layer === "picker") window.history.go(-2);
      else if (layer === "editor") window.history.back();
      return;
    }

    if (!window.history.state?.[KEY]) pushLayer("editor");
    const onPop = (event: PopStateEvent) => {
      const { pickerOpen, setPickerOpen, busy, dirty, onClose } = latest.current;
      const layer = event.state?.[KEY];
      if (layer === "picker") {
        if (!busy) setPickerOpen(true);
        return;
      }
      if (layer === "editor") {
        if (pickerOpen) setPickerOpen(false);
        return;
      }
      if (busy || !confirmNavigation(dirty)) {
        pushLayer("editor");
        if (pickerOpen) pushLayer("picker");
        return;
      }
      setPickerOpen(false);
      onClose();
    };

    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);

  return useCallback((next: boolean) => {
    const layer = window.history.state?.[KEY];
    latest.current.setPickerOpen(next);
    if (next && layer === "editor") pushLayer("picker");
    if (!next && layer === "picker") window.history.back();
  }, []);
}
