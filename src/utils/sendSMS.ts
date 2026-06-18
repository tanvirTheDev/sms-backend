/** @format */

const MRAM_API_KEY = process.env.MRAM_API_KEY!;
const MRAM_SENDER_ID = process.env.MRAM_SENDER_ID!;

const sendSms = async (phone: string, message: string): Promise<void> => {
    try {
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

        if (
            result.includes("sucuri_cloudproxy_js") ||
            result.includes("<script>")
        ) {
            console.error("[sendSms] Blocked by Sucuri WAF.");
            return;
        }

        if (result.startsWith("10")) {
            console.error("[sendSms] SMS gateway error:", result);
            return;
        }

        console.log("[sendSms] SMS sent, shoot ID:", result);
    } catch (err) {
        console.error("[sendSms] Unexpected error:", err);
    }
};

export default sendSms;
