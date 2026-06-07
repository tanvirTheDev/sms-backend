/** @format */

import { CalendarDayType } from "../../generated/prisma/enums";

// ─── School Calendar ───────────────────────────────────────────

export interface CreateCalendarEntryBody {
    date: string; // ISO date string
    title: string;
    type: CalendarDayType;
}

export type UpdateCalendarEntryBody = Partial<CreateCalendarEntryBody>;

export interface CalendarQuery {
    month?: number;
    year?: number;
}
