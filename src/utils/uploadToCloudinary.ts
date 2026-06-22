/** @format */

import { cloudinary } from "../config/cloudinary";

const uploadToCloudinary = (
    buffer: Buffer,
    fileName: string,
    folderName: string,
): Promise<{ url: string; publicId: string }> => {
    const isPdf = fileName.endsWith(".pdf");

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: folderName,
                public_id: `${Date.now()}-${fileName.replace(/\.[^/.]+$/, "")}`,
                timeout: 60000,
                resource_type: isPdf ? "raw" : "image", // ← PDFs must use "raw"
                ...(isPdf ? {} : { quality: "auto", fetch_format: "auto" }), // ← image-only options
            },
            (error, result) => {
                if (error || !result)
                    return reject(
                        error ?? new Error("Cloudinary upload failed"),
                    );
                resolve({ url: result.secure_url, publicId: result.public_id });
            },
        );
        stream.end(buffer);
    });
};

export default uploadToCloudinary;
