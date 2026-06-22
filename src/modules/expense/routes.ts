/** @format */

import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/index";
import {
    listExpenses,
    getExpense,
    createExpense,
    updateExpense,
    deleteExpense,
    getExpenseSummary,
} from "./controllers";
import dynamicUpload from "../../middlewares/multer";

// import dynamicUpload from "../../middleware/upload.middleware";

// remove: const upload = multer({ ... })

// router.post(
//     "/",
//     requireRoles("SCHOOL_ADMIN", "PRINCIPAL", "SUPER_ADMIN"),

//     controller.createCircular,
// );

// ══════════════════════════════════════════════════════════════
// ROUTER
// Mounted at: /api/v1/schools/:schoolId/expenses
// ══════════════════════════════════════════════════════════════

const expenseRouter = Router({ mergeParams: true });

// ── GET /summary — must be before /:id to avoid "summary" being
//    treated as a cuid param
expenseRouter.get(
    "/summary",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
    getExpenseSummary,
);

// ── GET  / — list expenses
// ── POST / — create expense (with optional receipt upload)
expenseRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
        listExpenses,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        dynamicUpload({ method: "single", fieldName: "file" }),
        createExpense,
    );

// ── GET    /:id
// ── PATCH  /:id — update (with optional new receipt)
// ── DELETE /:id
expenseRouter
    .route("/:id")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
        getExpense,
    )
    .patch(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        dynamicUpload({ method: "single", fieldName: "file" }),
        updateExpense,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        deleteExpense,
    );

export default expenseRouter;
