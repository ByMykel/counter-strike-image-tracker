/**
 * Updates the numbers on the Status page of the docs.
 *
 * Counts the images by category and by type of URL, and lists the ones that don't have
 * a Steam URL yet. The result goes to public/docs/status-data.js.
 *
 * Runs in the workflow on every game update. Run it by hand after the scripts in
 * scripts/steam, because they change the numbers too.
 *
 * Usage: npm run update-status
 */
const fs = require('fs');
const path = require('path');
const { REPO_RAW_URL, isEconomyUrl, isSteamUrl, loadImages } = require('../../utils/images');
const { HIGHLIGHTS_DIR, MANIFEST_ID, PETS_DIR, STATUS_DATA } = require('../../utils/paths');

const PREFIX = 'window.STATUS = ';

const countHighlights = language => fs.readdirSync(path.join(HIGHLIGHTS_DIR, language)).length;

function getUrlType(url) {
    if (!url) return 'missing';
    if (isEconomyUrl(url)) return 'economy';
    return isSteamUrl(url) ? 'static' : 'raw';
}

// The date only changes when the manifest does
function getManifest() {
    const manifestId = fs.readFileSync(MANIFEST_ID, 'utf8').trim();
    const previous = JSON.parse(fs.readFileSync(STATUS_DATA, 'utf8').slice(PREFIX.length).replace(/;\s*$/, ''));
    const manifestDate =
        previous.manifestId === manifestId ? previous.manifestDate : new Date().toISOString().slice(0, 10);
    return { manifestId, manifestDate };
}

const images = Object.entries(loadImages());
const categories = {};
const waiting = {};

for (const [key, url] of images) {
    const [, category] = key.split('/');
    categories[category] ??= { economy: 0, static: 0, raw: 0, missing: 0 };
    categories[category][getUrlType(url)]++;

    if (!isSteamUrl(url)) {
        const folder = path.posix.dirname(key).replace('econ/', '');
        waiting[folder] ??= [];
        waiting[folder].push([path.posix.basename(key), url ? url.replace(REPO_RAW_URL, '') : null]);
    }
}

const status = {
    ...getManifest(),
    rawBase: REPO_RAW_URL,
    categories,
    waiting,
    highlights: countHighlights('ww') + countHighlights('cn'),
    pets: fs.readdirSync(PETS_DIR).sort(),
};

fs.writeFileSync(STATUS_DATA, `${PREFIX}${JSON.stringify(status)};\n`);
console.log(`${images.length} images, ${Object.values(waiting).flat().length} waiting for a Steam URL`);
