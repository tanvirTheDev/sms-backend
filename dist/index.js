"use strict";
/** @format */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/index.ts  (your Express entry point)
const app_1 = __importDefault(require("./app"));
const superAdmin_1 = require("./bootstarp/superAdmin");
// import { validateEnv } from "./bootstrap/validateEnv";
const PORT = process.env.PORT || 5000;
async function startServer() {
    // ── Run bootstrap BEFORE accepting requests ───────────────
    // validateEnv();
    await (0, superAdmin_1.bootstrapSuperAdmin)();
    app_1.default.listen(PORT, () => {
        console.log(`[server] Running on http://localhost:${PORT}`);
    });
}
startServer();
//# sourceMappingURL=index.js.map