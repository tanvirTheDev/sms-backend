/** @format */

// npm install puppeteer handlebars
import puppeteer from "puppeteer";
import Handlebars from "handlebars";
import fs from "fs";
import { IdCardData } from "../modules/students/types";

export async function renderIdCardPdf(data: IdCardData): Promise<Buffer> {
    const templateHtml = fs.readFileSync("templates/id-card.html", "utf-8");
    const template = Handlebars.compile(templateHtml);
    const html = template(data);

    const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"], // required on Linux/Docker
    });

    try {
        const page = await browser.newPage();
        await page.setContent(html, {
            waitUntil: ["load", "domcontentloaded"],
        });

        const pdf = await page.pdf({
            width: "85.6mm", // standard ID card width (CR80)
            height: "54mm", // standard ID card height
            printBackground: true,
        });

        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}
