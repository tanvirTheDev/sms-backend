/** @format */

// ─── Payment Session ─────────────────────────────────────────────

export type PaymentSessionStatus =
    | "PENDING"
    | "COMPLETED"
    | "FAILED"
    | "CANCELLED";

export interface InitiatePaymentInput {
    feeCollectionId: string;
    studentId?: string;
}

export interface PaymentSessionResponse {
    id: string;
    tranId: string;
    feeCollectionId: string;
    amount: number;
    status: PaymentSessionStatus;
    createdAt: Date;
}

// ─── SSLCommerz Init ─────────────────────────────────────────────

export interface SSLCommerzInitPayload {
    store_id: string;
    store_passwd: string;
    total_amount: number;
    currency: string;
    tran_id: string;
    success_url: string;
    fail_url: string;
    cancel_url: string;
    ipn_url: string;
    cus_name: string;
    cus_email: string;
    cus_phone: string;
    cus_add1: string;
    cus_city: string;
    cus_country: string;
    shipping_method: string;
    product_name: string;
    product_category: string;
    product_profile: string;
    ship_name: string;
    ship_add1: string;
    ship_city: string;
    ship_country: string;
}

export interface SSLCommerzInitResponse {
    status: string;
    failedreason?: string;
    sessionkey?: string;
    GatewayPageURL?: string;
    storeBanner?: string;
    storeLogo?: string;
    desc?: string[];
}

// ─── SSLCommerz IPN Payload ──────────────────────────────────────
// These are the fields SSLCommerz POSTs to your ipn_url.
// Typed loosely — SSLCommerz can send additional undocumented fields.

export interface SSLCommerzIPNPayload {
    val_id: string;
    tran_id: string;
    amount: string;
    store_amount: string;
    currency: string;
    bank_tran_id: string;
    card_type: string;
    card_brand: string; // "bKash", "Nagad", "VISA", "MASTER" etc.
    card_no: string;
    card_issuer: string;
    card_issuer_country: string;
    status: string; // "VALID" | "VALIDATED" | "FAILED" | "CANCELLED"
    tran_date: string;
    error: string;
    currency_type: string;
    currency_amount: string;
    currency_rate: string;
    base_fair: string;
    value_a?: string;
    value_b?: string;
    value_c?: string;
    value_d?: string;
    risk_level?: string;
    risk_title?: string;
    [key: string]: unknown; // allow extra fields SSLCommerz may add
}

// ─── SSLCommerz Validation Response ─────────────────────────────

export interface SSLCommerzValidationResponse {
    status: string; // "VALID" | "VALIDATED" | "INVALID_TRANSACTION" | "FAILED"
    tran_id: string;
    amount: string;
    store_amount: string;
    bank_tran_id: string;
    card_type: string;
    card_brand: string;
    card_no: string;
    card_issuer: string;
    card_issuer_country: string;
    currency_type: string;
    currency_amount: string;
    currency_rate: string;
    base_fair: string;
    tran_date: string;
    error?: string;
    [key: string]: unknown;
}

// ─── Payment Method Mapping ──────────────────────────────────────

export type AppPaymentMethod =
    | "CASH"
    | "BKASH"
    | "NAGAD"
    | "ROCKET"
    | "UPAY"
    | "BANK"
    | "CHEQUE"
    | "MFS";
