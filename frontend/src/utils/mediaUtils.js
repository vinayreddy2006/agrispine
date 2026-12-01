/**
 * Normalizes media URLs (images, audio, video, documents, avatars) on Web.
 * Rewrites relative `/uploads/...` paths and stale `localhost` / LAN IP URLs
 * to the active `VITE_API_BASE_URL` backend, while preserving Cloudinary HTTPS,
 * data URIs, and blob URLs.
 */
export const resolveMediaUrl = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith("data:") || trimmed.startsWith("blob:") || trimmed.startsWith("file://")) {
        return trimmed;
    }

    const rawBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
    const base = rawBase.replace(/\/api\/?$/, "").replace(/\/+$/, "");

    // Rewrite localhost, 127.0.0.1, or private LAN IP addresses to active backend URL
    if (/^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?/i.test(trimmed)) {
        return trimmed.replace(
            /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?/i,
            base
        );
    }

    // Upgrade insecure http URL pointing to deployed Render backend
    if (trimmed.startsWith("http://agrispine-backend.onrender.com")) {
        return trimmed.replace("http://agrispine-backend.onrender.com", base);
    }

    // Relative paths (/uploads/..., /machines/..., etc.)
    if (trimmed.startsWith("/")) {
        return `${base}${trimmed}`;
    }
    if (trimmed.startsWith("uploads/") || trimmed.startsWith("machines/")) {
        return `${base}/${trimmed}`;
    }

    return trimmed;
};
