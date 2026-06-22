/** @format */

const MRAM_API_KEY = process.env.MRAM_API_KEY!;
const MRAM_SENDER_ID = process.env.MRAM_SENDER_ID!;

/**
 * Returns true  → SMS accepted by the gateway
 * Returns false → any failure (network, WAF block, gateway error, exception)
 */
const sendSms = async (phone: string, message: string): Promise<boolean> => {
    try {
        // Normalise to BD international format (88XXXXXXXXXXX)
        const digits = phone.replace(/^\+/, "");
        const normalizedPhone = digits.startsWith("88")
            ? digits
            : `88${digits}`;

        const params = new URLSearchParams({
            api_key: MRAM_API_KEY,
            type: "text",
            contacts: normalizedPhone,
            senderid: MRAM_SENDER_ID,
            msg: message,
            label: "transactional",
        });

        const response = await fetch(
            `https://msg.mram.com.bd/smsapi?${params.toString()}`,
        );

        const result = await response.text();

        // Sucuri WAF intercept — gateway not reachable
        if (
            result.includes("sucuri_cloudproxy_js") ||
            result.includes("<script>")
        ) {
            console.error("[sendSms] Blocked by Sucuri WAF.");
            return false;
        }

        // MRAM gateway error codes start with "10"
        // e.g. "1002" = invalid API key, "1003" = insufficient balance
        if (result.startsWith("10")) {
            console.error("[sendSms] SMS gateway error:", result);
            return false;
        }

        // Success — gateway returns a numeric shoot ID
        console.log("[sendSms] SMS sent, shoot ID:", result.trim());
        return true;
    } catch (err) {
        console.error("[sendSms] Unexpected error:", err);
        return false;
    }
};

export default sendSms;
