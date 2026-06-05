/** @format */

import { Request, Response, NextFunction } from "express";
import { authService } from "../modules/auth/service";
import { UserRole } from "../generated/prisma/enums";
// import { ZodSchema, ZodError } from "zod";

// ─── Authenticate ──────────────────────────────────────────────

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({ success: false, message: "No token provided" });
        return;
    }

    const token = authHeader.split(" ")[1];

    try {
        const payload = authService.verifyAccessToken(token);
        req.user = payload;
        next();
    } catch {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
}

// ─── Authorize by Role ─────────────────────────────────────────

export function authorize(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (!roles.includes(req.user.role)) {
            res.status(403).json({ success: false, message: "Forbidden" });
            return;
        }

        next();
    };
}

// ─── Authorize School Access ───────────────────────────────────
// Ensures the user belongs to the school in the route param
// SUPER_ADMIN bypasses this check

export function authorizeSchool(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    if (!req.user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
    }

    // Super admin can access any school
    if (req.user.role === UserRole.SUPER_ADMIN) {
        next();
        return;
    }

    const schoolId = req.params.schoolId;

    if (!schoolId) {
        next();
        return;
    }

    if (req.user.schoolId !== schoolId) {
        res.status(403).json({ success: false, message: "Forbidden" });
        return;
    }

    next();
}
// TODO:
// export function validate(schema: ZodSchema) {
//     return (req: Request, res: Response, next: NextFunction): void => {
//         const result = schema.safeParse({
//             body: req.body,
//             query: req.query,
//             params: req.params,
//         });

//         if (!result.success) {
//             const errors = (result.error as ZodError).errors.map((e) => ({
//                 field: e.path.slice(1).join("."), // strip "body"/"query"/"params" prefix
//                 message: e.message,
//             }));

//             res.status(400).json({
//                 success: false,
//                 message: "Validation error",
//                 errors,
//             });
//             return;
//         }

//         // Attach parsed+coerced data back onto req
//         if (result.data.body) req.body = result.data.body;
//         if (result.data.query) req.query = result.data.query;
//         if (result.data.params) req.params = result.data.params;

//         next();
//     };
// }
