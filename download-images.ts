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
 * Usage: node download-images.ts
 */
import fs from "node:fs";
import path from "node:path";
import { downloadImages } from "steam-game-files";
import {
    cleanupLocalImages,
    isRepoUrl,
    loadImages,
    localFile,
    repoUrl,
    saveImages,
    type Images,
} from "./utils/images.ts";
import { ignoredImages, isIgnored } from "./utils/ignored.ts";
import { CHECKSUMS, DEFAULT_GENERATED_JSON, IMAGES_DIR, MANIFEST_ID, STATIC_DIR } from "./utils/paths.ts";

const GAME_DIR = "panorama/images/";

const getKey = (file: string) => file.replace(/\.(png|svg)$/, "");
const getType = (file: string) => (file.endsWith(".svg") ? "svg" : "png");

// The library saves tag.png, and in this repo it's tag_png.png
function renameImages(files: string[]) {
    for (const file of files) {
        fs.renameSync(path.join(IMAGES_DIR, file), localFile(getKey(file), getType(file)));
    }
}

function removeIgnored(images: Images) {
    for (const [key, url] of Object.entries(images)) {
        if (!isRepoUrl(url) || !isIgnored(key)) continue;
        delete images[key];
        fs.rmSync(localFile(key, getType(url)), { force: true });
        console.log(`Removed ${key}`);
    }
}

// Some sets have an SVG and a PNG with the same key, and the SVG is the one used
function addNewImages(images: Images, files: string[]) {
    const isPng = (file: string) => file.endsWith(".png");
    for (const file of files.toSorted((a, b) => Number(isPng(a)) - Number(isPng(b)))) {
        const key = getKey(file);
        if (images[key]) continue;
        images[key] = repoUrl(key, getType(file));
        console.log(`Added ${key}`);
    }
}

// CSGO-API uses this list. Names are never removed
function updateDefaultGenerated() {
    const saved: string[] = JSON.parse(fs.readFileSync(DEFAULT_GENERATED_JSON, "utf8"));
    const folder = `${GAME_DIR}econ/default_generated/`;
    const inGame = Object.keys(JSON.parse(fs.readFileSync(CHECKSUMS, "utf8")).images)
        .filter(file => file.startsWith(folder))
        .map(file => file.slice(folder.length).replace(/\.png$/, "_png.png"));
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
    cleanupLocalImages(images);
    updateDefaultGenerated();
    console.log(`${Object.keys(images).length} images in total`);
}

await main();
process.exit();
