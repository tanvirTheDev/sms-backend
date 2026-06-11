/** @format */

import { StaffRole, UserRole } from "../generated/prisma/enums";

function toUserRole(staffRole: StaffRole): UserRole {
    switch (staffRole) {
        case "PRINCIPAL":
        case "HEADMASTER":
        case "VICE_PRINCIPAL":
        case "ASSISTANT_HEADMASTER":
            return "PRINCIPAL";

        case "SENIOR_TEACHER":
        case "TEACHER":
        case "ASSISTANT_TEACHER":
        case "LECTURER":
        case "DEMONSTRATOR":
        case "LAB_ASSISTANT":
            return "TEACHER";

        case "ACCOUNTANT":
            return "ACCOUNTANT";

        case "LIBRARIAN":
            return "LIBRARIAN";

        case "COMPUTER_OPERATOR":
        case "OFFICE_ASSISTANT":
        case "PEON":
        case "GUARD":
            return "OFFICE_STAFF";

        default:
            return "OFFICE_STAFF";
    }
}
