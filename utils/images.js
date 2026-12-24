import fs from "node:fs";
import path from "node:path";
import { IMAGES_DIR, IMAGES_JSON } from "./paths.js";

const REPO_RAW_URL = "https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/";
const IMAGES_RAW_URL = `${REPO_RAW_URL}main/static/panorama/images/`;

const loadImages = () => JSON.parse(fs.readFileSync(IMAGES_JSON, "utf8"));

function saveImages(images) {
    const sorted = Object.fromEntries(
        Object.keys(images)
            .sort()
            .map(key => [key, images[key]]),
    );
    fs.writeFileSync(IMAGES_JSON, JSON.stringify(sorted, null, 4));
}

const localPng = key => path.join(IMAGES_DIR, `${key}_png.png`);

const isGitHubUrl = url => Boolean(url) && url.includes("raw.githubusercontent.com");
const isSteamUrl = url => Boolean(url) && !isGitHubUrl(url);
// Preferred over cdn.steamstatic.com
const isEconomyUrl = url => Boolean(url) && url.includes("/economy/image/");

// Deletes the local images that already have a Steam URL
function cleanupLocalImages() {
    let deleted = 0;

    for (const [key, url] of Object.entries(loadImages())) {
        if (!isSteamUrl(url)) continue;

        for (const file of [localPng(key), path.join(IMAGES_DIR, `${key}.svg`)]) {
            if (!fs.existsSync(file)) continue;
            fs.unlinkSync(file);
            deleted++;
        }
    }

    console.log(`Cleanup: ${deleted} local images deleted`);
}

export {
    REPO_RAW_URL,
    IMAGES_RAW_URL,
    loadImages,
    saveImages,
    localPng,
    isGitHubUrl,
    isSteamUrl,
    isEconomyUrl,
    cleanupLocalImages,
};
