/** @format */
import { prisma } from "../../lib/prisma";
import { Prisma } from "../../generated/prisma/client";
import {
    CreateVehicleInput,
    UpdateVehicleInput,
    ListVehiclesQuery,
    CreateTransportRouteInput,
    UpdateTransportRouteInput,
    ListTransportRoutesQuery,
    CreateTransportAssignmentInput,
    ListTransportAssignmentsQuery,
} from "./types";

// ─── Shared selects ──────────────────────────────────────────────

const vehicleSelect = {
    id: true,
    schoolId: true,
    registrationNo: true,
    type: true,
    capacity: true,
    driverName: true,
    driverPhone: true,
    helperName: true,
    helperPhone: true,
    isActive: true,
    createdAt: true,
} as const;

const routeSelect = {
    id: true,
    schoolId: true,
    vehicleId: true,
    name: true,
    stops: true,
    fare: true,
    isActive: true,
    createdAt: true,
} as const;

const assignmentSelect = {
    id: true,
    studentId: true,
    routeId: true,
    academicYearId: true,
    stopName: true,
    createdAt: true,
} as const;

// ─── Transport settings ──────────────────────────────────────────
// Same pattern as attendance/library: one settings read per call,
// fallback matches the Prisma @default so a missing SchoolSettings
// row never breaks the flow.

async function getTransportSettings(schoolId: string) {
    const settings = await prisma.schoolSettings.findUnique({
        where: { schoolId },
        select: { transportEnabled: true },
    });

    return {
        transportEnabled: settings?.transportEnabled ?? false,
    };
}

// ══════════════════════════════════════════════════════════════
// VEHICLE SERVICE
// ══════════════════════════════════════════════════════════════
// Not gated by transportEnabled — admins need to be able to set up
// the fleet before flipping the module on, same reasoning as
// libraryBookService not being gated by libraryEnabled.

export const vehicleService = {
    async list(schoolId: string, query: ListVehiclesQuery) {
        const { page = 1, limit = 20, isActive, search } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.VehicleWhereInput = { schoolId };

        if (isActive !== undefined) where.isActive = isActive;
        if (search) {
            where.OR = [
                { registrationNo: { contains: search, mode: "insensitive" } },
                { driverName: { contains: search, mode: "insensitive" } },
                { type: { contains: search, mode: "insensitive" } },
            ];
        }

        const [vehicles, total] = await Promise.all([
            prisma.vehicle.findMany({
                where,
                skip,
                take: limit,
                select: vehicleSelect,
                orderBy: { createdAt: "desc" },
            }),
            prisma.vehicle.count({ where }),
        ]);

        return {
            data: vehicles,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const vehicle = await prisma.vehicle.findFirst({
            where: { id, schoolId },
            select: {
                ...vehicleSelect,
                routes: {
                    select: { id: true, name: true, isActive: true },
                },
            },
        });

        if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");
        return vehicle;
    },

    async create(schoolId: string, input: CreateVehicleInput) {
        const existing = await prisma.vehicle.findUnique({
            where: {
                schoolId_registrationNo: {
                    schoolId,
                    registrationNo: input.registrationNo,
                },
            },
        });
        if (existing) throw new Error("REGISTRATION_NO_CONFLICT");

        return prisma.vehicle.create({
            data: { schoolId, ...input },
            select: vehicleSelect,
        });
    },

    async update(schoolId: string, id: string, input: UpdateVehicleInput) {
        const vehicle = await prisma.vehicle.findFirst({
            where: { id, schoolId },
        });
        if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");

        if (
            input.registrationNo &&
            input.registrationNo !== vehicle.registrationNo
        ) {
            const existing = await prisma.vehicle.findUnique({
                where: {
                    schoolId_registrationNo: {
                        schoolId,
                        registrationNo: input.registrationNo,
                    },
                },
            });
            if (existing) throw new Error("REGISTRATION_NO_CONFLICT");
        }

        return prisma.vehicle.update({
            where: { id },
            data: input,
            select: vehicleSelect,
        });
    },

    async deactivate(schoolId: string, id: string) {
        const vehicle = await prisma.vehicle.findFirst({
            where: { id, schoolId },
        });
        if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");
        if (!vehicle.isActive) throw new Error("VEHICLE_ALREADY_INACTIVE");

        await prisma.vehicle.update({
            where: { id },
            data: { isActive: false },
        });
    },
};

// ══════════════════════════════════════════════════════════════
// TRANSPORT ROUTE SERVICE
// ══════════════════════════════════════════════════════════════
// Also not gated — same reasoning as vehicleService above.

export const transportRouteService = {
    async list(schoolId: string, query: ListTransportRoutesQuery) {
        const { page = 1, limit = 20, vehicleId, isActive, search } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.TransportRouteWhereInput = { schoolId };

        if (vehicleId) where.vehicleId = vehicleId;
        if (isActive !== undefined) where.isActive = isActive;
        if (search) where.name = { contains: search, mode: "insensitive" };

        const [routes, total] = await Promise.all([
            prisma.transportRoute.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...routeSelect,
                    vehicle: {
                        select: {
                            id: true,
                            registrationNo: true,
                            type: true,
                            capacity: true,
                        },
                    },
                    _count: { select: { assignments: true } },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.transportRoute.count({ where }),
        ]);

        return {
            data: routes.map((r) => ({ ...r, fare: Number(r.fare) })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async getById(schoolId: string, id: string) {
        const route = await prisma.transportRoute.findFirst({
            where: { id, schoolId },
            select: {
                ...routeSelect,
                vehicle: {
                    select: {
                        id: true,
                        registrationNo: true,
                        type: true,
                        capacity: true,
                        driverName: true,
                        driverPhone: true,
                    },
                },
                _count: { select: { assignments: true } },
            },
        });

        if (!route) throw new Error("ROUTE_NOT_FOUND");
        return { ...route, fare: Number(route.fare) };
    },

    async create(schoolId: string, input: CreateTransportRouteInput) {
        const vehicle = await prisma.vehicle.findFirst({
            where: { id: input.vehicleId, schoolId },
        });
        if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");

        const existing = await prisma.transportRoute.findUnique({
            where: { schoolId_name: { schoolId, name: input.name } },
        });
        if (existing) throw new Error("ROUTE_NAME_CONFLICT");

        const route = await prisma.transportRoute.create({
            data: { schoolId, ...input },
            select: routeSelect,
        });

        return { ...route, fare: Number(route.fare) };
    },

    async update(
        schoolId: string,
        id: string,
        input: UpdateTransportRouteInput,
    ) {
        const route = await prisma.transportRoute.findFirst({
            where: { id, schoolId },
        });
        if (!route) throw new Error("ROUTE_NOT_FOUND");

        if (input.vehicleId && input.vehicleId !== route.vehicleId) {
            const vehicle = await prisma.vehicle.findFirst({
                where: { id: input.vehicleId, schoolId },
            });
            if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");
        }

        if (input.name && input.name !== route.name) {
            const existing = await prisma.transportRoute.findUnique({
                where: { schoolId_name: { schoolId, name: input.name } },
            });
            if (existing) throw new Error("ROUTE_NAME_CONFLICT");
        }

        const updated = await prisma.transportRoute.update({
            where: { id },
            data: input,
            select: routeSelect,
        });

        return { ...updated, fare: Number(updated.fare) };
    },

    async delete(schoolId: string, id: string) {
        const route = await prisma.transportRoute.findFirst({
            where: { id, schoolId },
        });
        if (!route) throw new Error("ROUTE_NOT_FOUND");

        const assignmentCount = await prisma.transportAssignment.count({
            where: { routeId: id },
        });
        if (assignmentCount > 0) throw new Error("ROUTE_HAS_ASSIGNMENTS");

        await prisma.transportRoute.delete({ where: { id } });
    },
};

// ══════════════════════════════════════════════════════════════
// TRANSPORT ASSIGNMENT SERVICE
// ══════════════════════════════════════════════════════════════
// ── 13. Transport enabled ───────────────────────────────────────
// This is the actual "use" of the transport module — assigning a
// student to a route/vehicle. Gated here: a school that has
// transportEnabled = false can still keep its fleet/route data
// around (e.g. seasonal suspension) without losing it, it just
// can't create new assignments while disabled.

export const transportAssignmentService = {
    async list(schoolId: string, query: ListTransportAssignmentsQuery) {
        const {
            page = 1,
            limit = 20,
            routeId,
            academicYearId,
            studentId,
        } = query;
        const skip = (page - 1) * limit;

        const where: Prisma.TransportAssignmentWhereInput = {
            route: { schoolId },
        };

        if (routeId) where.routeId = routeId;
        if (academicYearId) where.academicYearId = academicYearId;
        if (studentId) where.studentId = studentId;

        const [assignments, total] = await Promise.all([
            prisma.transportAssignment.findMany({
                where,
                skip,
                take: limit,
                select: {
                    ...assignmentSelect,
                    student: {
                        select: { id: true, name: true, studentId: true },
                    },
                    route: {
                        select: { id: true, name: true, fare: true },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            prisma.transportAssignment.count({ where }),
        ]);

        return {
            data: assignments.map((a: any) => ({
                ...a,
                route: { ...a.route, fare: Number(a.route.fare) },
            })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    },

    async create(schoolId: string, input: CreateTransportAssignmentInput) {
        const { studentId, routeId, academicYearId, stopName } = input;

        const settings = await getTransportSettings(schoolId);
        if (!settings.transportEnabled) throw new Error("TRANSPORT_DISABLED");

        const student = await prisma.student.findFirst({
            where: { id: studentId, schoolId },
        });
        if (!student) throw new Error("STUDENT_NOT_FOUND");

        const route = await prisma.transportRoute.findFirst({
            where: { id: routeId, schoolId },
        });
        if (!route) throw new Error("ROUTE_NOT_FOUND");

        if (!route.isActive) throw new Error("ROUTE_INACTIVE");

        const academicYear = await prisma.academicYear.findFirst({
            where: { id: academicYearId, schoolId },
        });
        if (!academicYear) throw new Error("ACADEMIC_YEAR_NOT_FOUND");

        if (!route.stops.includes(stopName)) {
            throw new Error("INVALID_STOP_NAME");
        }

        const existing = await prisma.transportAssignment.findUnique({
            where: { studentId },
        });
        if (existing) throw new Error("ASSIGNMENT_CONFLICT");

        const assignment = await prisma.transportAssignment.create({
            data: { studentId, routeId, academicYearId, stopName },
            select: assignmentSelect,
        });

        return assignment;
    },

    async delete(schoolId: string, id: string) {
        // Deletion (unassigning) is intentionally NOT gated by
        // transportEnabled — if a school disables transport mid-year,
        // admins must still be able to remove stale assignments.
        const assignment = await prisma.transportAssignment.findFirst({
            where: { id, route: { schoolId } },
        });
        if (!assignment) throw new Error("ASSIGNMENT_NOT_FOUND");

        await prisma.transportAssignment.delete({ where: { id } });
    },
};
