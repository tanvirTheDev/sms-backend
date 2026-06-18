/** @format */

/**
 * Thin wrapper around the SSLCommerz API.
 * All HTTP calls to SSLCommerz live here — nothing else in the
 * codebase should import from sslcommerz-lts directly.
 * Swap this file to switch payment gateways. sslcommerz-lts
 */

// import SSLCommerzPayment from "sslcommerz-lts";
import SSLCommerzPayment from "sslcommerz-lts";

import {
    SSLCommerzInitPayload,
    SSLCommerzInitResponse,
    SSLCommerzValidationResponse,
} from "./types";

// ─── Env validation ──────────────────────────────────────────────

function requireEnv(key: string): string {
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

function getSSLInstance(): SSLCommerzPayment {
    return new SSLCommerzPayment(STORE_ID, STORE_PASSWORD, IS_LIVE);
}

// ─── Callback URLs ───────────────────────────────────────────────

export const PAYMENT_URLS = {
    success: `${BASE_URL}/api/v1/payments/success`,
    fail: `${BASE_URL}/api/v1/payments/fail`,
    cancel: `${BASE_URL}/api/v1/payments/cancel`,
    ipn: `${BASE_URL}/api/v1/payments/ipn`,
} as const;

// ─── Public API ──────────────────────────────────────────────────

/**
 * Initiates a payment session with SSLCommerz.
 * Returns the GatewayPageURL to redirect the user to.
 */
export async function initPaymentSession(
    payload: SSLCommerzInitPayload,
): Promise<SSLCommerzInitResponse> {
    const ssl = getSSLInstance();
    const response = (await ssl.init(payload)) as SSLCommerzInitResponse;

    if (!response || response.status === "FAILED") {
        throw new Error(
            `SSLCommerz init failed: ${response?.failedreason ?? "Unknown error"}`,
        );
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
export async function validatePayment(
    valId: string,
): Promise<SSLCommerzValidationResponse> {
    const ssl = getSSLInstance();
    const response = (await ssl.validate({
        val_id: valId,
    })) as SSLCommerzValidationResponse;
    return response;
}

/**
 * Returns true when SSLCommerz confirms the payment is genuine.
 */
export function isPaymentValid(
    response: SSLCommerzValidationResponse,
): boolean {
    return response.status === "VALID" || response.status === "VALIDATED";
}

/**
 * Maps SSLCommerz card_brand to your PaymentMethod enum.
 */
export function mapCardBrandToPaymentMethod(cardBrand: string): string {
    const brand = (cardBrand ?? "").toLowerCase();

    if (brand.includes("bkash")) return "BKASH";
    if (brand.includes("nagad")) return "NAGAD";
    if (brand.includes("dbbl") || brand.includes("rocket")) return "ROCKET";
    if (brand.includes("upay")) return "UPAY";
    if (
        brand.includes("visa") ||
        brand.includes("master") ||
        brand.includes("amex")
    )
        return "BANK";
    if (brand.includes("internet banking")) return "BANK";
    return "MFS";
}

/**
 * Builds the full SSLCommerz init payload from your domain objects.
 */
export function buildSSLPayload(params: {
    tranId: string;
    amount: number;
    productName: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    schoolName: string;
    schoolAddress: string;
    schoolDistrict: string;
}): SSLCommerzInitPayload {
    return {
        store_id: STORE_ID,
        store_passwd: STORE_PASSWORD,
        total_amount: params.amount,
        currency: "BDT",
        tran_id: params.tranId,
        success_url: PAYMENT_URLS.success,
        fail_url: PAYMENT_URLS.fail,
        cancel_url: PAYMENT_URLS.cancel,
        ipn_url: PAYMENT_URLS.ipn,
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
