/**
 * Downloads the CS2 game files that contain the item images.
 *
 * The game files are split into hundreds of archives (pak01_000.vpk, pak01_001.vpk...),
 * and pak01_dir.vpk says which archive has each image. This script only downloads the
 * archives that have item images and changed since the last run, and saves them to temp/.
 * The workflow then extracts the images with Source2Viewer.
 *
 * To know what changed, it keeps two files:
 *   data/manifestId.txt   The last game version that was downloaded
 *   data/fileSha.json     The hash of each archive in that version
 *
 * They're only updated when everything was downloaded. If an archive fails, the script
 * stops with an error so the workflow fails, and the next run downloads it again.
 *
 * Runs in the workflow on every game update.
 *
 * Usage: node scripts/game/download-files.js <username> <password> [--recheck | --force]
 *
 *   --recheck   Look for changed archives even if the game version is the same
 *   --force     Download all the archives with item images again
 *
 * Based on https://github.com/csfloat/cs-files
 */
const fs = require('fs');
const path = require('path');
const SteamUser = require('steam-user');
const { setTimeout: delay } = require('timers/promises');
const vpk = require('vpk');
const { FILE_SHA, MANIFEST_ID, TEMP_DIR } = require('../../utils/paths');

const APP_ID = 730;
const DEPOT_ID = 2347770;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY = 60 * 1000;
const DOWNLOAD_DELAY = 5000;

const IMAGE_FOLDERS = [
    'characters',
    'default_generated',
    'music_kits',
    'patches',
    'pets',
    'premier_seasons',
    'season_icons',
    'set_icons',
    'status_icons',
    'stickers',
    'tools',
    'tournaments',
    'weapon_cases',
    'weapons',
].map(folder => `panorama/images/econ/${folder}`);

const [username, password, flag] = process.argv.slice(2);
const user = new SteamUser();

const readIfExists = (file, fallback) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : fallback);

const errorText = error => (error.errors ?? [error]).map(({ message }) => message).join(', ');

async function getLatestManifestId() {
    const { apps } = await user.getProductInfo([APP_ID], [], true);
    return apps[APP_ID].appinfo.depots[DEPOT_ID].manifests.public.gid;
}

function getArchiveHashes(files) {
    const hashes = {};
    for (const { filename, sha_content } of files) {
        const archive = filename.match(/^game\\csgo\\pak01_(.+)\.vpk$/)?.[1];
        if (archive && archive !== 'dir') hashes[archive] = sha_content;
    }
    return hashes;
}

async function download(files, name) {
    const file = files.find(({ filename }) => filename.endsWith(`csgo\\${name}`));
    await user.downloadFile(APP_ID, DEPOT_ID, file, path.join(TEMP_DIR, name));
}

async function downloadWithRetry(files, name) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await download(files, name);
        } catch (error) {
            if (attempt === MAX_ATTEMPTS) throw new Error(`Failed ${name}: ${errorText(error)}`);
            const wait = RETRY_DELAY * 2 ** (attempt - 1);
            console.log(`Failed ${name}, waiting ${wait / 1000}s (${attempt}/${MAX_ATTEMPTS})`);
            await delay(wait);
        }
    }
}

function getImageArchives() {
    const dir = new vpk(path.join(TEMP_DIR, 'pak01_dir.vpk'));
    dir.load();

    const archives = dir.files
        .filter(file => IMAGE_FOLDERS.some(folder => file.startsWith(folder)))
        .map(file => String(dir.tree[file].archiveIndex).padStart(3, '0'));
    return [...new Set(archives)].sort();
}

async function downloadArchives(files, hasChanged) {
    await downloadWithRetry(files, 'pak01_dir.vpk');
    const archives = getImageArchives().filter(hasChanged);
    console.log(`${archives.length} archives to download`);

    for (const archive of archives) {
        const name = `pak01_${archive}.vpk`;
        await downloadWithRetry(files, name);
        console.log(`Downloaded ${name}`);
        await delay(DOWNLOAD_DELAY);
    }
}

async function main() {
    const manifestId = await getLatestManifestId();
    console.log(`Latest manifest: ${manifestId}`);

    if (manifestId === readIfExists(MANIFEST_ID, '').trim() && !flag) {
        console.log('Already downloaded');
        return;
    }

    const { manifest } = await user.getManifest(APP_ID, DEPOT_ID, manifestId, 'public');
    const savedHashes = JSON.parse(readIfExists(FILE_SHA, '{}'));
    const hashes = { ...savedHashes, ...getArchiveHashes(manifest.files) };

    fs.mkdirSync(TEMP_DIR, { recursive: true });
    await downloadArchives(manifest.files, archive => flag === '--force' || hashes[archive] !== savedHashes[archive]);

    fs.writeFileSync(MANIFEST_ID, manifestId);
    fs.writeFileSync(FILE_SHA, JSON.stringify(hashes, null, 2));
    console.log('Done');
}

if (!username || !password || (flag && !['--recheck', '--force'].includes(flag))) {
    console.error('Usage: node scripts/game/download-files.js <username> <password> [--recheck | --force]');
    process.exit(1);
}

user.logOn({ accountName: username, password, rememberPassword: true, logonID: 2121 });

user.once('loggedOn', async () => {
    try {
        await main();
        process.exit(0);
    } catch (error) {
        console.error(errorText(error));
        process.exit(1);
    }
});
