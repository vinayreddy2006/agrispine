import fs from "fs";
import crypto from "crypto";
import axios from "axios";
import FormData from "form-data";

/**
 * Uploads a local multer file to Cloudinary (signed if API key/secret are set,
 * otherwise unsigned using the configured upload preset).
 * Returns the secure HTTPS URL on success, or null if upload fails so callers
 * can fall back to local /uploads/<filename>.
 */
export const uploadToCloudinary = async (filePath, mimeType = "", folder = "agrispine") => {
    if (!filePath || !fs.existsSync(filePath)) return null;

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dv2ex5war";
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET || "agrispine_upload";

    let resourceType = "auto";
    if (mimeType.startsWith("image/")) resourceType = "image";
    else if (mimeType.startsWith("video/") || mimeType.startsWith("audio/")) resourceType = "video";

    try {
        const form = new FormData();
        form.append("file", fs.createReadStream(filePath));

        if (apiKey && apiSecret) {
            const timestamp = Math.round(Date.now() / 1000);
            const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
            const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");
            form.append("api_key", apiKey);
            form.append("timestamp", String(timestamp));
            form.append("folder", folder);
            form.append("signature", signature);
        } else {
            form.append("upload_preset", uploadPreset);
            if (folder) form.append("folder", folder);
        }

        const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
        const response = await axios.post(endpoint, form, {
            headers: form.getHeaders(),
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            timeout: 30000,
        });

        if (response.data?.secure_url) {
            fs.unlink(filePath, () => {});
            return response.data.secure_url;
        }
        return null;
    } catch (error) {
        console.warn("Cloudinary upload failed, falling back to local /uploads:", error?.response?.data || error.message);
        return null;
    }
};

/**
 * Builds a protocol-aware local /uploads URL when Cloudinary is unavailable.
 */
export const getLocalFallbackUrl = (req, filename) => {
    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = forwardedProto ? forwardedProto.split(",")[0].trim() : req.protocol;
    return `${protocol}://${req.get("host")}/uploads/${filename}`;
};
