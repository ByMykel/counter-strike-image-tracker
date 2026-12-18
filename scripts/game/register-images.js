/**
 * Adds the images extracted from the game to public/api/images.json.
 *
 * New images get a GitHub URL that points to the file in this repo. The scripts in
 * scripts/steam replace it later with a Steam URL.
 *
 * Images in .gitignore are skipped: they aren't in the repo, so a GitHub URL to them
 * would be broken. Existing entries with a broken URL like that are removed.
 *
 * Runs in the workflow on every game update, after the images are extracted.
 *
 * Usage: node scripts/game/register-images.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { IMAGES_RAW_URL, isGitHubUrl, loadImages, saveImages } = require('../../utils/images');
const { IMAGES_DIR } = require('../../utils/paths');

// Takes and returns paths relative to IMAGES_DIR
function findIgnored(files) {
    if (files.length === 0) return new Set();

    try {
        const output = execFileSync('git', ['check-ignore', '--stdin'], {
            cwd: IMAGES_DIR,
            input: files.join('\n'),
            encoding: 'utf8',
            maxBuffer: 1024 ** 3,
        });
        return new Set(output.split('\n'));
    } catch (error) {
        // Exit code 1 means that none of the files are ignored
        if (error.status === 1) return new Set();
        throw error;
    }
}

function removeBrokenEntries(images) {
    const entries = Object.entries(images)
        .filter(([, url]) => isGitHubUrl(url))
        .map(([key, url]) => [key, url.replace(IMAGES_RAW_URL, '')]);
    const ignored = findIgnored(entries.map(([, file]) => file));

    for (const [key, file] of entries) {
        if (!ignored.has(file)) continue;
        delete images[key];
        console.log(`Removed ${key}`);
    }
}

function addNewImages(images) {
    const files = fs
        .readdirSync(path.join(IMAGES_DIR, 'econ'), { recursive: true })
        .map(file => `econ/${file.replaceAll('\\', '/')}`)
        .filter(file => /(_png\.png|\.svg)$/.test(file));
    const ignored = findIgnored(files);

    for (const file of files) {
        const key = file.replace(/(_png\.png|\.svg)$/, '');
        if (ignored.has(file) || images[key]) continue;
        images[key] = `${IMAGES_RAW_URL}${file}`;
        console.log(`Added ${key}`);
    }
}

const images = loadImages();
removeBrokenEntries(images);
addNewImages(images);
saveImages(images);
console.log(`${Object.keys(images).length} images in total`);
