"use strict";
/** @format */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PAYMENT_URLS = void 0;
exports.initPaymentSession = initPaymentSession;
exports.validatePayment = validatePayment;
exports.isPaymentValid = isPaymentValid;
exports.mapCardBrandToPaymentMethod = mapCardBrandToPaymentMethod;
exports.buildSSLPayload = buildSSLPayload;
/**
 * Thin wrapper around the SSLCommerz API.
 * All HTTP calls to SSLCommerz live here — nothing else in the
 * codebase should import from sslcommerz-lts directly.
 * Swap this file to switch payment gateways. sslcommerz-lts
 */
// import SSLCommerzPayment from "sslcommerz-lts";
const sslcommerz_lts_1 = __importDefault(require("sslcommerz-lts"));
// ─── Env validation ──────────────────────────────────────────────
function requireEnv(key) {
    const value = process.env[key];
    if (!value)
        throw new Error(`Missing required environment variable: ${key}`);
    return value;
}
const STORE_ID = requireEnv("SSLCZ_STORE_ID");
const STORE_PASSWORD = requireEnv("SSLCZ_STORE_PASSWORD");
const IS_LIVE = process.env.SSLCZ_IS_LIVE === "true";
const BASE_URL = requireEnv("APP_BASE_URL"); // e.g. https://api.yourschool.com
// ─── SSLCommerz Instance ─────────────────────────────────────────
function getSSLInstance() {
    return new sslcommerz_lts_1.default(STORE_ID, STORE_PASSWORD, IS_LIVE);
}
// ─── Callback URLs ───────────────────────────────────────────────
exports.PAYMENT_URLS = {
    success: `${BASE_URL}/api/v1/payments/success`,
    fail: `${BASE_URL}/api/v1/payments/fail`,
    cancel: `${BASE_URL}/api/v1/payments/cancel`,
    ipn: `${BASE_URL}/api/v1/payments/ipn`,
};
// ─── Public API ──────────────────────────────────────────────────
/**
 * Initiates a payment session with SSLCommerz.
 * Returns the GatewayPageURL to redirect the user to.
 */
async function initPaymentSession(payload) {
    const ssl = getSSLInstance();
    const response = (await ssl.init(payload));
    if (!response || response.status === "FAILED") {
        throw new Error(`SSLCommerz init failed: ${response?.failedreason ?? "Unknown error"}`);
    }
    if (!response.GatewayPageURL) {
        throw new Error("SSLCommerz did not return a GatewayPageURL");
    }
    return response;
}
/**
 * Validates an IPN callback with SSLCommerz servers.
 * This is the only reliable way to confirm a payment — never skip it.
 */
async function validatePayment(valId) {
    const ssl = getSSLInstance();
    const response = (await ssl.validate({
        val_id: valId,
    }));
    return response;
}
/**
 * Returns true when SSLCommerz confirms the payment is genuine.
 */
function isPaymentValid(response) {
    return response.status === "VALID" || response.status === "VALIDATED";
}
/**
 * Maps SSLCommerz card_brand to your PaymentMethod enum.
 */
function mapCardBrandToPaymentMethod(cardBrand) {
    const brand = (cardBrand ?? "").toLowerCase();
    if (brand.includes("bkash"))
        return "BKASH";
    if (brand.includes("nagad"))
        return "NAGAD";
    if (brand.includes("dbbl") || brand.includes("rocket"))
        return "ROCKET";
    if (brand.includes("upay"))
        return "UPAY";
    if (brand.includes("visa") ||
        brand.includes("master") ||
        brand.includes("amex"))
        return "BANK";
    if (brand.includes("internet banking"))
        return "BANK";
    return "MFS";
}
/**
 * Builds the full SSLCommerz init payload from your domain objects.
 */
function buildSSLPayload(params) {
    return {
        store_id: STORE_ID,
        store_passwd: STORE_PASSWORD,
        total_amount: params.amount,
        currency: "BDT",
        tran_id: params.tranId,
        success_url: exports.PAYMENT_URLS.success,
        fail_url: exports.PAYMENT_URLS.fail,
        cancel_url: exports.PAYMENT_URLS.cancel,
        ipn_url: exports.PAYMENT_URLS.ipn,
        // Customer info
        cus_name: params.customerName,
        cus_email: params.customerEmail || `${params.tranId}@noemail.com`,
        cus_phone: params.customerPhone,
        cus_add1: params.schoolAddress,
        cus_city: params.schoolDistrict,
        cus_country: "Bangladesh",
        // Product info
        product_name: params.productName,
        product_category: "Education",
        product_profile: "general",
        // Shipping — required by SSLCommerz even for digital products
        shipping_method: "NO",
        ship_name: params.schoolName,
        ship_add1: params.schoolAddress,
        ship_city: params.schoolDistrict,
        ship_country: "Bangladesh",
    };
}
//# sourceMappingURL=sslcommerz.js.map