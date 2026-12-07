/** @format */

// npm install puppeteer handlebars (already installed — shared with renderIdCardPdf)
import puppeteer from "puppeteer";
import Handlebars from "handlebars";
import fs from "fs";

export interface TransferCertificateData {
    schoolName: string;
    schoolNameBn: string | null;
    schoolAddress: string;
    schoolPhone: string;
    establishedYear: number | null;
    serialNo: string;
    issuedDate: string;
    studentName: string;
    studentNameBn: string | null;
    fatherName: string | null;
    motherName: string | null;
    dateOfBirth: string | null;
    rollNo: string | null;
    className: string;
    academicYear: number;
    lastExamResult: string | null;
    conductGrade: string | null;
    reason: string | null;
    characterIssued: boolean;
    headTeacherName: string | null;
    headTeacherPhone: string | null;
}

export async function renderTransferCertificatePdf(
    data: TransferCertificateData,
): Promise<Buffer> {
    const templateHtml = fs.readFileSync(
        "templates/transfer-certificate.html",
        "utf-8",
    );
    const template = Handlebars.compile(templateHtml);
    const html = template(data);

    const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    try {
        const page = await browser.newPage();
        await page.setContent(html, {
            waitUntil: ["load", "domcontentloaded"],
        });

        const pdf = await page.pdf({
            format: "A4",
            landscape: true,
            printBackground: true,
        });

        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}
