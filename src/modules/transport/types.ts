/** @format */

// ─── Vehicle ─────────────────────────────────────────────────────

export interface CreateVehicleInput {
    registrationNo: string;
    type: string;
    capacity: number;
    driverName: string;
    driverPhone: string;
    helperName?: string;
    helperPhone?: string;
}

export interface UpdateVehicleInput {
    registrationNo?: string;
    type?: string;
    capacity?: number;
    driverName?: string;
    driverPhone?: string;
    helperName?: string;
    helperPhone?: string;
    isActive?: boolean;
}

export interface ListVehiclesQuery {
    page?: number;
    limit?: number;
    isActive?: boolean;
    search?: string;
}

export interface VehicleResponse {
    id: string;
    schoolId: string;
    registrationNo: string;
    type: string;
    capacity: number;
    driverName: string;
    driverPhone: string;
    helperName: string | null;
    helperPhone: string | null;
    isActive: boolean;
    createdAt: Date;
}

// ─── Transport Route ─────────────────────────────────────────────

export interface CreateTransportRouteInput {
    vehicleId: string;
    name: string;
    stops: string[];
    fare: number;
    isActive?: boolean;
}

export interface UpdateTransportRouteInput {
    vehicleId?: string;
    name?: string;
    stops?: string[];
    fare?: number;
    isActive?: boolean;
}

export interface ListTransportRoutesQuery {
    page?: number;
    limit?: number;
    vehicleId?: string;
    isActive?: boolean;
    search?: string;
}

export interface TransportRouteResponse {
    id: string;
    schoolId: string;
    vehicleId: string;
    name: string;
    stops: string[];
    fare: number;
    isActive: boolean;
    createdAt: Date;
}

// ─── Transport Assignment ────────────────────────────────────────

export interface CreateTransportAssignmentInput {
    studentId: string;
    routeId: string;
    academicYearId: string;
    stopName: string;
}

export interface ListTransportAssignmentsQuery {
    page?: number;
    limit?: number;
    routeId?: string;
    academicYearId?: string;
    studentId?: string;
}

export interface TransportAssignmentResponse {
    id: string;
    studentId: string;
    routeId: string;
    academicYearId: string;
    stopName: string;
    createdAt: Date;
}

// ─── Pagination ──────────────────────────────────────────────────

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
