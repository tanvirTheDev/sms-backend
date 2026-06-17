/** @format */

// src/types/express.d.ts
import { User, Student } from "../generated/prisma";

declare global {
    namespace Express {
        interface Request {
            user?: {
                userId: string;
                schoolId: string;
                role: UserRole;
            };
            student?: Student; // attached for student routes
        }
    }
}
