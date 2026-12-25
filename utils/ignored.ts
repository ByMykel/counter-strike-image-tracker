import fs from "node:fs";
import { IGNORED_IMAGES } from "./paths.ts";

// Images or folders that aren't used, written like the keys of images.json. A * is any text
export const ignoredImages: string[] = JSON.parse(fs.readFileSync(IGNORED_IMAGES, "utf8"));

const patterns = ignoredImages.map(key => new RegExp(`^${key.split("*").map(RegExp.escape).join(".*")}(/|$)`));

export const isIgnored = (key: string) => patterns.some(pattern => pattern.test(key));
