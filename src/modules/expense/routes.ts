/** @format */

import { Router } from "express";
import {
    listExpenses,
    getExpense,
    createExpense,
    updateExpense,
    deleteExpense,
    getExpenseSummary,
} from "./controllers";

import { authenticate, authorize } from "../../middlewares/index";

// ══════════════════════════════════════════════════════════════
// EXPENSE ROUTER
// Mounted at: /api/v1/schools/:schoolId/expenses
// ══════════════════════════════════════════════════════════════

const expenseRouter = Router({ mergeParams: true });

expenseRouter.get(
    "/summary",
    authenticate,
    authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
    getExpenseSummary,
);

// GET  /schools/:schoolId/expenses
// POST /schools/:schoolId/expenses
expenseRouter
    .route("/")
    .get(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "ACCOUNTANT"),
        listExpenses,
    )
    .post(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"), //TODO: file upload
        createExpense,
    );

// GET    /schools/:schoolId/expenses/:id
// PATCH  /schools/:schoolId/expenses/:id
// DELETE /schools/:schoolId/expenses/:id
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
        updateExpense,
    )
    .delete(
        authenticate,
        authorize("SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"),
        deleteExpense,
    );

export default expenseRouter;
