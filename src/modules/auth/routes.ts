/** @format */

import { Router } from "express";
import { login, refresh, logout, getMe } from "./controller";
import { authenticate } from "../../middlewares";

const router = Router();

// Public routes
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);

// Protected routes
router.get("/me", authenticate, getMe);

export default router;
