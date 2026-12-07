"use strict";
/** @format */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const morgan_1 = __importDefault(require("morgan"));
const routes_1 = __importDefault(require("./routes"));
const app = (0, express_1.default)();
// ─── Core Middleware ──────────────────────────────────────────────────────────
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
app.use((0, morgan_1.default)("dev"));
// ─── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = new Set([process.env.CORS_ORIGINS, process.env.CLIENT_URL]
    .flatMap((v) => (v ?? "").split(","))
    .map((s) => s.trim())
    .filter(Boolean));
if (allowedOrigins.size === 0)
    allowedOrigins.add("http://localhost:5173");
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin))
            return callback(null, true);
        return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
};
app.use((0, cors_1.default)(corsOptions));
// ─── Health Check ─────────────────────────────────────────────────────────────
app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});
// ─── API Routes ───────────────────────────────────────────────────────────────
app.use("/api/v1", routes_1.default);
// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
});
// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
    console.error("[GlobalErrorHandler]", err);
    res.status(500).json({
        success: false,
        message: err.message ?? "Internal server error",
    });
});
exports.default = app;
//# sourceMappingURL=app.js.map