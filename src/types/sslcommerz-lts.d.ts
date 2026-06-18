/** @format */

declare module "sslcommerz-lts" {
    interface SSLCommerzInitResult {
        status: string;
        failedreason?: string;
        sessionkey?: string;
        GatewayPageURL?: string;
        storeBanner?: string;
        storeLogo?: string;
        desc?: string[];
        [key: string]: unknown;
    }

    interface SSLCommerzValidationResult {
        status: string;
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

    class SSLCommerzPayment {
        constructor(storeId: string, storePassword: string, isLive: boolean);
        init(data: object): Promise<SSLCommerzInitResult>;
        validate(data: { val_id: string }): Promise<SSLCommerzValidationResult>;
        [key: string]: any;
    }

    export default SSLCommerzPayment;
}

/** @format */

// declare module "sslcommerz-lts" {
//     interface PaymentData {
//         total_amount: number;
//         currency: string;
//         tran_id: string;
//         success_url: string;
//         fail_url: string;
//         cancel_url: string;
//         ipn_url: string;
//         shipping_method: string;
//         product_name: string;
//         product_category: string;
//         product_profile: string;
//         cus_name: string;
//         cus_email: string;
//         cus_add1: string;
//         cus_phone: string;
//         ship_name: string;
//         ship_add1: string;
//         ship_country: string;
//     }

//     class SSLCommerzPayment {
//         constructor(storeId: string, storePass: string, isLive: boolean);
//         init(data: PaymentData): Promise<{ GatewayPageURL: string }>;
//     }

//     export = SSLCommerzPayment;
// }
