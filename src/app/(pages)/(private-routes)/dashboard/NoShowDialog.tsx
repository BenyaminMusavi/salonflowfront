"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/components/primitives/button/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/primitives/dialog/Dialog";
import { dashboardQuietButtonClass } from "./_components/buttonClasses";
import { NotifyCustomerCheckbox } from "./_components/NotifyCustomerCheckbox";

interface NoShowDialogProps {
  appointmentId: number | null;
  subject?: string;
  onClose: () => void;
  canWaivePenalty?: boolean;
  onConfirm: (notifyCustomer: boolean, waivePenaltyReason?: string) => Promise<void>;
  isPending: boolean;
}

/** Confirms «مراجعه نکرد»; the SMS to the customer is opt-in (off by default, backend contract). */
export default function NoShowDialog({
  appointmentId,
  subject,
  onClose,
  onConfirm,
  isPending,
  canWaivePenalty = false,
}: NoShowDialogProps) {
  const [notifyCustomer, setNotifyCustomer] = useState(false);

  const [waive, setWaive] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    setNotifyCustomer(false);
    setWaive(false);
    setReason("");
  }, [appointmentId]);

  return (
    <Dialog open={appointmentId != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>مشتری مراجعه نکرد؟</DialogTitle>
          <DialogDescription>{subject || "این نوبت به‌عنوان «مراجعه نکرد» ثبت می‌شود."}</DialogDescription>
        </DialogHeader>
        <NotifyCustomerCheckbox checked={notifyCustomer} onChange={setNotifyCustomer} />
        {canWaivePenalty && (
          <div className="grid gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={waive} onChange={(event) => setWaive(event.target.checked)} />
              بخشودن جریمه
            </label>
            {waive && <label className="grid gap-1">دلیل بخشودگی
              <textarea maxLength={480} rows={2} value={reason} onChange={(event) => setReason(event.target.value)}
                className="rounded-xl border border-input-border bg-input p-2" />
            </label>}
          </div>
        )}
        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            className={dashboardQuietButtonClass}
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button type="button" disabled={isPending || (waive && !reason.trim())}
            onClick={() => void onConfirm(notifyCustomer, canWaivePenalty && waive ? reason.trim() : undefined)} isLoading={isPending}>
            ثبت «مراجعه نکرد»
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
