/**
 * Replaces the URLs of this repo in images.json with cdn.steamstatic.com ones.
 *
 * Those URLs have the SHA1 of the image, so they can be built from the local file and only
 * need a check. It doesn't use the market, so it can also find images that aren't market items.
 *
 * Usage: node scripts/hash-lookup.ts
 */
import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { cleanupLocalImages, isRepoUrl, loadImages, localFile, saveImages } from "../utils/images.ts";
import { staticCdnUrl } from "../utils/staticCdn.ts";

const WORKERS = 20;
const ATTEMPTS = 3;

const exists = async (url: string, attempt = 1): Promise<boolean> => {
    try {
        const { status } = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) });
        if (status === 200 || status === 404) return status === 200;
        throw new Error(`HTTP ${status}`);
    } catch (error) {
        if (attempt === ATTEMPTS) throw error;
        await delay(1000 * attempt);
        return exists(url, attempt + 1);
    }
};

const images = loadImages();
// Without the SVGs, because the URLs are for PNGs
const pending = Object.keys(images).filter(key => isRepoUrl(images[key]) && fs.existsSync(localFile(key)));
const total = pending.length;
console.log(`${total} images without a Steam URL`);

let found = 0;
let failed = 0;
const worker = async () => {
    while (pending.length) {
        const key = pending.pop()!;
        try {
            const url = staticCdnUrl(key, fs.readFileSync(localFile(key)));
            if (!(await exists(url))) continue;
            images[key] = url;
            found++;
        } catch (error) {
            failed++;
            console.log(`${(error as Error).message} for ${key}`);
        }
    }
};
await Promise.all(Array.from({ length: WORKERS }, worker));

saveImages(images);
console.log(`${found} of ${total} found, ${failed} failed`);
cleanupLocalImages(images);
