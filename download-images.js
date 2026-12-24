/**
 * Saves the images of the CS2 items and adds them to public/api/images.json.
 *
 * steam-game-files downloads the images that are new or changed. It keeps the version of the
 * game in static/manifestId.txt and a checksum of each image in static/images-checksums.json.
 *
 * New images get a GitHub URL that points to the file in this repo. It is replaced later with a
 * Steam URL, and the images that already have one aren't saved.
 *
 * The images in data/ignored-images.json are left out. If one of them had a GitHub URL, it's removed.
 *
 * Runs in the workflow on every game update.
 *
 * Usage: node download-images.js
 */
import fs from "node:fs";
import path from "node:path";
import { downloadImages } from "steam-game-files";
import { IMAGES_RAW_URL, cleanupLocalImages, isGitHubUrl, loadImages, saveImages } from "./utils/images.js";
import { ignoredImages, isIgnored } from "./utils/ignored.js";
import { CHECKSUMS, DEFAULT_GENERATED_JSON, IMAGES_DIR, MANIFEST_ID, STATIC_DIR } from "./utils/paths.js";

const GAME_DIR = "panorama/images/";

// The library saves tag.png, but the URLs of this repo have always been tag_png.png
const getRepoName = file => file.replace(/\.png$/, "_png.png");
const getKey = file => file.replace(/\.(png|svg)$/, "");

function renameImages(files) {
    for (const file of files) {
        fs.renameSync(path.join(IMAGES_DIR, file), path.join(IMAGES_DIR, getRepoName(file)));
    }
}

function removeIgnored(images) {
    for (const [key, url] of Object.entries(images)) {
        if (!isGitHubUrl(url) || !isIgnored(key)) continue;
        delete images[key];
        fs.rmSync(path.join(IMAGES_DIR, url.replace(IMAGES_RAW_URL, "")), { force: true });
        console.log(`Removed ${key}`);
    }
}

// Some sets have an SVG and a PNG with the same key, and the SVG is the one used
function addNewImages(images, files) {
    const isPng = file => file.endsWith(".png");
    for (const file of files.toSorted((a, b) => isPng(a) - isPng(b))) {
        const key = getKey(file);
        if (images[key]) continue;
        images[key] = `${IMAGES_RAW_URL}${getRepoName(file)}`;
        console.log(`Added ${key}`);
    }
}

// CSGO-API uses this list. Names are never removed
function updateDefaultGenerated() {
    const saved = JSON.parse(fs.readFileSync(DEFAULT_GENERATED_JSON, "utf8"));
    const folder = `${GAME_DIR}econ/default_generated/`;
    const inGame = Object.keys(JSON.parse(fs.readFileSync(CHECKSUMS, "utf8")).images)
        .filter(file => file.startsWith(folder))
        .map(file => getRepoName(file.slice(folder.length)));
    const names = [...new Set([...saved, ...inGame])].sort();

    fs.writeFileSync(DEFAULT_GENERATED_JSON, JSON.stringify(names, null, 2));
    console.log(`${names.length - saved.length} new skin images, ${names.length} in total`);
}

async function main() {
    const { updated, changed } = await downloadImages({
        game: "counter-strike",
        images: [`${GAME_DIR}econ`],
        ignore: ignoredImages.flatMap(key => ["", ".png", ".svg"].map(ending => `${GAME_DIR}${key}${ending}`)),
        output: STATIC_DIR,
        versionFile: path.basename(MANIFEST_ID),
        checksumsFile: path.basename(CHECKSUMS),
    });
    if (!updated) return;

    const files = changed.map(file => file.replace(GAME_DIR, ""));
    renameImages(files);

    const images = loadImages();
    removeIgnored(images);
    addNewImages(images, files);
    saveImages(images);
    cleanupLocalImages();
    updateDefaultGenerated();
    console.log(`${Object.keys(images).length} images in total`);
}

await main();
process.exit();
