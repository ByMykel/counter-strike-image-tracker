/**
 * Replaces GitHub URLs in public/api/images.json with cdn.steamstatic.com URLs.
 *
 * Those URLs contain the SHA1 of the image, so they can be built from the local file.
 * The script builds the URL of each image without a Steam URL and saves it if it exists.
 * It doesn't use the market, so it can also find images that aren't market items.
 *
 * Local images that get a Steam URL are deleted and added to .gitignore.
 *
 * Run it by hand.
 *
 * Usage: node scripts/steam/hash-lookup.js
 */
const crypto = require('crypto');
const fs = require('fs');
const { setTimeout: delay } = require('timers/promises');
const { cleanupLocalImages, isSteamUrl, loadImages, localPng, saveImages } = require('../../utils/images');

const CDN_URL = 'https://cdn.steamstatic.com/apps/730/icons';
const BATCH_SIZE = 5;
const BATCH_DELAY = 100;

async function urlExists(url) {
    try {
        const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
        return response.status === 200;
    } catch {
        return false;
    }
}

async function findUrl(key) {
    if (!fs.existsSync(localPng(key))) return null;

    const sha1 = crypto.createHash('sha1').update(fs.readFileSync(localPng(key))).digest('hex');
    const url = `${CDN_URL}/${key}.${sha1}.png`;
    return (await urlExists(url)) ? url : null;
}

async function main() {
    const images = loadImages();
    const keys = Object.keys(images).filter(key => !isSteamUrl(images[key]));
    let found = 0;
    console.log(`${keys.length} images without a Steam URL`);

    for (let i = 0; i < keys.length; i += BATCH_SIZE) {
        await Promise.all(
            keys.slice(i, i + BATCH_SIZE).map(async key => {
                const url = await findUrl(key);
                if (!url) return;
                images[key] = url;
                found++;
                console.log(`Found ${key}`);
            })
        );
        await delay(BATCH_DELAY);
    }

    saveImages(images);
    console.log(`${found} of ${keys.length} found`);
    cleanupLocalImages();
}

main();
