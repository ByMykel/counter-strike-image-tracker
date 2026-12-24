import path from "node:path";

export const ROOT = path.join(import.meta.dirname, "..");

export const IGNORED_IMAGES = path.join(ROOT, "data", "ignored-images.json");

export const IMAGES_JSON = path.join(ROOT, "public", "api", "images.json");
export const DEFAULT_GENERATED_JSON = path.join(ROOT, "public", "api", "default_generated.json");

export const STATIC_DIR = path.join(ROOT, "static");
export const MANIFEST_ID = path.join(ROOT, "static", "manifestId.txt");
export const CHECKSUMS = path.join(ROOT, "static", "images-checksums.json");
export const IMAGES_DIR = path.join(ROOT, "static", "panorama", "images");
export const HIGHLIGHTS_DIR = path.join(ROOT, "static", "highlightreels");
