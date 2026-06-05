/** @format */
import { Router } from "express";
import authRouter from "../modules/auth/routes";
import schoolRouter from "../modules/school/routes";

const router = Router();
router.use("/auth", authRouter);
router.use("/schools", schoolRouter);

export default router;
