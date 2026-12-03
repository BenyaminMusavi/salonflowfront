import { TResponse } from "@/services/common/data-types/SharedDataTypes";

import type { ITimeRange } from "@/services/domains/staff/types/staff.type";

export interface ISpecialSchedule {
  ranges?: ITimeRange[];
  breakStart?: string | null;
  breakEnd?: string | null;
  id: number;
  staffMemberId: number;
  date: string;
  isOffDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
}

export interface ISpecialScheduleRequest {
  ranges?: ITimeRange[];
  staffMemberId: number;
  date: string;
  isOffDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
}

export type TSpecialSchedulesEntity = TResponse<ISpecialSchedule[]>;
export type TSpecialScheduleEntity = TResponse<ISpecialSchedule>;

