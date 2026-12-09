import {
  IBranchService,
  IStaffAvailability,
} from "@/services/domains/salons/types/booking-browse.type";
import { v4 as uuid } from "uuid";

// v4: 4-step flow (services → staff → date+time → confirm with the invoice). Older drafts
// used other step orders, so their step numbers would land on the wrong screen — discarded.
const DRAFT_VERSION = 4;
const LAST_STEP = 4;

export interface IBookWizardDraft {
  version: number;
  step: number;
  branchPublicId: string | null;
  branchName: string;
  selectedServices: IBranchService[];
  date: string | null;
  staff: IStaffAvailability | null;
  /** «اولین نوبت» chosen: staff comes from the first-available lookup (or from the picked slot). */
  useFirstAvailable?: boolean;
  /** First-available lookup succeeded and prefilled date/time/staff. */
  firstAvailableResolved?: boolean;
  /** StaffMember.PublicId for create payload */
  resolvedStaffPublicId?: string | null;
  resolvedStaffName?: string | null;
  slotTime: string | null;
  slotEndTime: string | null;
  notes: string;
}

function storageKey(salonPublicId: string) {
  return `salonflow:book-draft:v${DRAFT_VERSION}:${salonPublicId}`;
}

export type BookSubmission = { selection: string; idempotencyKey: string };

function submissionKey(salonPublicId: string) {
  return `salonflow:book-draft:attempt:${salonPublicId}`;
}

export function getBookSubmission(
  salonPublicId: string, selection: string, previous: BookSubmission | null,
): BookSubmission {
  if (previous?.selection === selection) return previous;
  try {
    const stored = JSON.parse(sessionStorage.getItem(submissionKey(salonPublicId)) ?? "null") as BookSubmission | null;
    if (stored?.selection === selection && typeof stored.idempotencyKey === "string") return stored;
  } catch {}

  const next = { selection, idempotencyKey: uuid() };
  try {
    sessionStorage.setItem(submissionKey(salonPublicId), JSON.stringify(next));
  } catch {}
  return next;
}

export function loadBookDraft(
  salonPublicId: string | undefined
): IBookWizardDraft | null {
  if (!salonPublicId || typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey(salonPublicId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IBookWizardDraft;
    if (parsed?.version !== DRAFT_VERSION) return null;
    if (typeof parsed.step !== "number" || parsed.step < 1 || parsed.step > LAST_STEP) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveBookDraft(
  salonPublicId: string | undefined,
  draft: Omit<IBookWizardDraft, "version">
): void {
  if (!salonPublicId || typeof window === "undefined") return;
  try {
    const payload: IBookWizardDraft = { version: DRAFT_VERSION, ...draft };
    sessionStorage.setItem(storageKey(salonPublicId), JSON.stringify(payload));
  } catch {
    // Quota / private mode — ignore
  }
}

export function clearBookDraft(salonPublicId: string | undefined): void {
  if (!salonPublicId || typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(storageKey(salonPublicId));
    sessionStorage.removeItem(submissionKey(salonPublicId));
  } catch {
    // ignore
  }
}

export function clearBookDrafts(): void {
  if (typeof window === "undefined") return;
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index);
      if (key?.startsWith("salonflow:book-draft:")) sessionStorage.removeItem(key);
    }
  } catch {}
}
