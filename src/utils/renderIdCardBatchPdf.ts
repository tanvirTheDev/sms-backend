/** @format */

import puppeteer from "puppeteer";
import Handlebars from "handlebars";
import fs from "fs";
import { IdCardData } from "../modules/students/types";

export interface IdCardBatchData {
    primaryColor: string;
    cards: IdCardData[];
}

export async function renderIdCardBatchPdf(
    data: IdCardBatchData,
): Promise<Buffer> {
    const templateHtml = fs.readFileSync(
        "templates/id-card-batch.html",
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
            width: "85.6mm",
            height: "54mm",
            printBackground: true,
        });

        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}
