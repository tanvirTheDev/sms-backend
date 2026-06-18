/** @format */

import { CalendarDayType } from "../../generated/prisma/enums";

// ─── School Calendar ───────────────────────────────────────────

export type CreateCalendarEntryBody = {
    date: Date; // matches z.coerce.date() output
    title: string;
    type: CalendarDayType;
};

export type UpdateCalendarEntryBody = Partial<CreateCalendarEntryBody>;

export interface CalendarQuery {
    month?: number;
    year?: number;
}
