/** @format */

const MRAM_API_KEY = process.env.MRAM_API_KEY!;
const MRAM_SENDER_ID = process.env.MRAM_SENDER_ID!;

const sendOtpSms = async (phone: string, otp: string): Promise<boolean> => {
    try {
        const message = `OTP: ${otp}. Valid for 5 minutes. Do not share this code.`;

        // Remove spaces, +, etc.
        let normalizedPhone = phone.replace(/\D/g, "");

        // Convert 01XXXXXXXXX -> 8801XXXXXXXXX
        if (normalizedPhone.startsWith("01")) {
            normalizedPhone = `88${normalizedPhone}`;
        }

        const params = new URLSearchParams({
            api_key: MRAM_API_KEY,
            type: "text",
            contacts: normalizedPhone,
            senderid: MRAM_SENDER_ID,
            msg: message,
            label: "transactional",
        });

        const url = `https://msg.mram.com.bd/smsapi?${params.toString()}`;

        const response = await fetch(url, {
            method: "GET",
        });

        const result = await response.text();

        console.log("[MRAM SMS RESPONSE]:", result);

        // Detect WAF block
        if (
            result.includes("sucuri_cloudproxy_js") ||
            result.includes("<script>")
        ) {
            console.error(
                "Blocked by MRAM/Sucuri firewall. Whitelist your server IP.",
            );

            return false;
        }

        // MRAM usually returns numeric error codes
        // Success normally returns message/shoot id
        if (!response.ok) {
            console.error("HTTP Error:", response.status);

            return false;
        }

        // Example error handling
        if (result.startsWith("10")) {
            console.error("MRAM SMS Error:", result);

            return false;
        }

        console.log("OTP SMS sent successfully.");

        return true;
    } catch (error) {
        console.error("sendOtpSms error:", error);

        return false;
    }
};

export default sendOtpSms;
