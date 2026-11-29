import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { GenderType } from "@/services/common/enums/domain-enums";
import {
  IOnboardingBranch,
  IOnboardingService,
  IOnboardingStaff,
  ISaveBasicInfoRequest,
  IScheduleDay,
} from "@/services/domains/salons/types/onboarding.type";

// dayOfWeek: 0=شنبه … 6=جمعه (per commit 8e33909 — no longer .NET's 0=Sunday convention).
const defaultSchedule = (): IScheduleDay[] =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isOffDay: dayOfWeek === 6, // Friday off by default
    startTime: dayOfWeek === 6 ? null : "09:00:00",
    endTime: dayOfWeek === 6 ? null : "18:00:00",
  }));

/** Persisted drafts may lack offeringPublicIds; treat missing as []. */
export function normalizeOnboardingStaff(
  staff: Partial<IOnboardingStaff>[]
): IOnboardingStaff[] {
  return staff.map((s) => ({
    publicId: s.publicId ?? null,
    branchPublicId: s.branchPublicId ?? "",
    isCreator: Boolean(s.isCreator),
    phoneNumber: s.phoneNumber ?? null,
    offeringPublicIds: Array.isArray(s.offeringPublicIds)
      ? s.offeringPublicIds.map(String).filter(Boolean)
      : [],
  }));
}

interface IOnboardingDraftState {
  salonPublicId: string | null;
  step: number;
  /** Highest step the owner has actually opened. Progress cannot jump past it. */
  furthestStep: number;
  submitted: boolean;
  basicInfo: Omit<ISaveBasicInfoRequest, "publicId">;
  branches: IOnboardingBranch[];
  services: IOnboardingService[];
  staff: IOnboardingStaff[];
  schedule: IScheduleDay[];
  setSalonPublicId: (id: string | null) => void;
  setStep: (step: number) => void;
  setSubmitted: (v: boolean) => void;
  setBasicInfo: (info: Partial<Omit<ISaveBasicInfoRequest, "publicId">>) => void;
  setBranches: (branches: IOnboardingBranch[]) => void;
  setServices: (services: IOnboardingService[]) => void;
  setStaff: (staff: IOnboardingStaff[]) => void;
  setSchedule: (days: IScheduleDay[]) => void;
  reset: () => void;
}

const initial = {
  salonPublicId: null as string | null,
  step: 1,
  furthestStep: 1,
  submitted: false,
  basicInfo: {
    name: "",
    username: "",
    description: "",
    instagramHandle: "",
    whatsappNumber: "",
    websiteUrl: "",
    businessTypeCode: "",
  },
  branches: [] as IOnboardingBranch[],
  services: [] as IOnboardingService[],
  staff: [] as IOnboardingStaff[],
  schedule: defaultSchedule(),
};

export const useOnboardingDraftStore = create<IOnboardingDraftState>()(
  persist(
    (set) => ({
      ...initial,
      setSalonPublicId: (salonPublicId) => set({ salonPublicId }),
      setStep: (step) =>
        set((s) => ({
          step,
          furthestStep: Math.max(s.furthestStep ?? 1, step),
        })),
      setSubmitted: (submitted) => set({ submitted }),
      setBasicInfo: (info) =>
        set((s) => ({ basicInfo: { ...s.basicInfo, ...info } })),
      setBranches: (branches) => set({ branches }),
      setServices: (services) => set({ services }),
      setStaff: (staff) => set({ staff: normalizeOnboardingStaff(staff) }),
      setSchedule: (schedule) => set({ schedule }),
      reset: () => set({ ...initial, schedule: defaultSchedule() }),
    }),
    {
      name: "salon_flow_onboarding_draft",
      storage: createJSONStorage(() => localStorage),
      // v1: the wizard went from 7 steps (… 5 media, 6 schedule, 7 submit) to 5
      // (1 salon, 2 branches, 3 services, 4 team + hours, 5 photos + submit).
      version: 1,
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<IOnboardingDraftState>;
        if (version < 1 && typeof p.step === "number") {
          p.step = ([1, 1, 2, 3, 4, 5, 4, 5] as const)[p.step] ?? 1;
        }
        return p as IOnboardingDraftState;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<IOnboardingDraftState>;
        const step = typeof p.step === "number" ? p.step : current.step;
        const furthest = typeof p.furthestStep === "number" ? p.furthestStep : step;
        return {
          ...current,
          ...p,
          step,
          furthestStep: Math.min(5, Math.max(1, furthest, step)),
          staff: normalizeOnboardingStaff(p.staff ?? current.staff ?? []),
        };
      },
    }
  )
);

/** Index = dayOfWeek per commit 8e33909 (0=شنبه … 6=جمعه). */
export const DAY_LABELS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

/** Matches guide §5.4 GenderType: 1 Male, 2 Female, 3 Mixed. */
export const GENDER_TYPE_OPTIONS = [
  { value: GenderType.Male, label: "آقایان" },
  { value: GenderType.Female, label: "بانوان" },
  { value: GenderType.Mixed, label: "هردو" },
] as const;
