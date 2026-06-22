/** @format */

import { cloudinary } from "../config/cloudinary";

const uploadToCloudinary = (
    buffer: Buffer,
    fileName: string,
    foldeName: string,
): Promise<{ url: string; publicId: string }> => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: foldeName,
                public_id: `${Date.now()}-${fileName.replace(/\.[^/.]+$/, "")}`,
                timeout: 60000,
                quality: "auto",
                fetch_format: "auto",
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
