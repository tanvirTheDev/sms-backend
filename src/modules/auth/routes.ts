/** @format */

import { Router } from "express";
import {
    registerController,
    verifyPhoneController,
    loginController,
    refreshTokenController,
    forgotPasswordController,
    resetPasswordController,
    logoutController,
    changePasswordController,
    getMeController,
    resendOTPController,
    logoutAllController,
    studentLogin,
} from "./controller";
import {
    authenticate,
    requireVerified,
    resendOtpRateLimiter,
    searchRateLimiter,
} from "../../middlewares";

const router = Router();

// ─── Public ────────────────────────────────────────────────────
router.post("/register", registerController);
router.post("/verify-phone", verifyPhoneController);
router.post("/login", loginController);
router.post("/refresh", refreshTokenController);
router.post("/forgot-password", forgotPasswordController);
router.post("/resend-otp", resendOtpRateLimiter, resendOTPController);

router.post("/reset-password", resetPasswordController);

// ─── Protected ─────────────────────────────────────────────────
router.post("/logout", authenticate, logoutController);
router.post("/logout-all", authenticate, logoutAllController);
router.post(
    "/change-password",
    authenticate,
    requireVerified,
    changePasswordController,
);
router.get("/me", authenticate, requireVerified, getMeController);

router.post("/student-login", studentLogin);

export default router;
