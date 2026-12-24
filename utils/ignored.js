import fs from "node:fs";
import { IGNORED_IMAGES } from "./paths.js";

// Images or folders that aren't used, written like the keys of images.json. A * is any text
const ignoredImages = JSON.parse(fs.readFileSync(IGNORED_IMAGES, "utf8"));

const patterns = ignoredImages.map(key => new RegExp(`^${key.split("*").map(RegExp.escape).join(".*")}(/|$)`));

const isIgnored = key => patterns.some(pattern => pattern.test(key));

export { ignoredImages, isIgnored };
