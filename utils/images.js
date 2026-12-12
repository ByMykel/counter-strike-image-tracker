const fs = require('fs');
const path = require('path');
const { GITIGNORE, IMAGES_DIR, IMAGES_JSON } = require('./paths');

const REPO_RAW_URL = 'https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/';
const IMAGES_RAW_URL = `${REPO_RAW_URL}main/static/panorama/images/`;

const loadImages = () => JSON.parse(fs.readFileSync(IMAGES_JSON, 'utf8'));

function saveImages(images) {
    const sorted = Object.fromEntries(Object.keys(images).sort().map(key => [key, images[key]]));
    fs.writeFileSync(IMAGES_JSON, JSON.stringify(sorted, null, 4));
}

const localPng = key => path.join(IMAGES_DIR, `${key}_png.png`);

const isGitHubUrl = url => Boolean(url) && url.includes('raw.githubusercontent.com');
const isSteamUrl = url => Boolean(url) && !isGitHubUrl(url);
// Preferred over cdn.steamstatic.com
const isEconomyUrl = url => Boolean(url) && url.includes('/economy/image/');

// Deletes the local PNGs that already have a Steam URL and adds them to .gitignore
function cleanupLocalImages() {
    const ignored = new Set(fs.readFileSync(GITIGNORE, 'utf8').split(/\r?\n/));
    const newLines = [];
    let deleted = 0;

    for (const [key, url] of Object.entries(loadImages())) {
        if (!isSteamUrl(url)) continue;

        const line = `static/panorama/images/${key}_png.png`;
        if (!ignored.has(line)) newLines.push(line);

        if (fs.existsSync(localPng(key))) {
            fs.unlinkSync(localPng(key));
            deleted++;
        }
    }

    if (newLines.length > 0) fs.appendFileSync(GITIGNORE, `\n${newLines.join('\n')}`);
    console.log(`Cleanup: ${deleted} local images deleted, ${newLines.length} added to .gitignore`);
}

module.exports = {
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
