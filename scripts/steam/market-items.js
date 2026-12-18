/**
 * Replaces GitHub URLs in public/api/images.json with Steam market URLs
 * (community.akamai.steamstatic.com).
 *
 * Gets the list of items from CSGO-API and asks the Steam market for each one that
 * doesn't have a Steam URL yet, one request per item. Items that aren't in images.json
 * are added with null. Doppler phases are skipped, because all the phases of a skin
 * have the same market name.
 *
 * Local images that get a Steam URL are deleted and added to .gitignore.
 *
 * Run it by hand. It's slow, but it saves every 25 items and on Ctrl+C, so it can be
 * stopped and started again. When Steam answers with 429 (too many requests), it waits
 * and tries again. If it has to stop, it prints the --start to continue from there.
 *
 * With a Steam username and password, it logs in and reads the market page of each item
 * instead. A page can have the images of more items, so it needs fewer requests. It asks
 * for the Steam Guard code if the account has it.
 *
 * Usage: node scripts/steam/market-items.js [username] [password] [options]
 *
 *   --type <type>    Only one CSGO-API type: skins, stickers, agents, crates...
 *   --query <text>   Only items with this text in the market name
 *   --delay <ms>     Time between requests (default: 5000, or 10000 with login)
 *   --start <n>      Start from this position of the list (default: 1)
 *   --all            Fetch every item again, even with a Steam URL
 *   --non-cdn        Only items that don't have a community.akamai.steamstatic.com URL
 */
const { setTimeout: delay } = require('timers/promises');
const { parseArgs } = require('util');
const { cleanupLocalImages, isEconomyUrl, isSteamUrl, loadImages, saveImages } = require('../../utils/images');

const ITEMS_URL = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';
const MARKET_URL = 'https://steamcommunity.com/market/actions';
const IMAGE_URL = 'https://community.akamai.steamstatic.com/economy/image';
const APP_ID = 730;
const MAX_ATTEMPTS = 5;
const RETRY_DELAY = 60 * 1000;
const SAVE_EVERY = 25;

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        type: { type: 'string', default: '' },
        query: { type: 'string', default: '' },
        delay: { type: 'string' },
        start: { type: 'string', default: '1' },
        all: { type: 'boolean', default: false },
        'non-cdn': { type: 'boolean', default: false },
    },
});

async function fetchItems(type) {
    const file = { '': 'all', skins: 'skins_not_grouped' }[type] ?? type;
    const response = await fetch(`${ITEMS_URL}/${file}.json`);
    if (!response.ok) throw new Error(`Failed to get ${file}.json from CSGO-API (HTTP ${response.status})`);

    return Object.values(await response.json())
        .filter(item => item.original?.image_inventory && !item.phase)
        .map(item => ({
            name: item.market_hash_name,
            key: item.original.image_inventory,
            image: item.image,
        }));
}

function needsUrl(url) {
    if (options.all) return true;
    return options['non-cdn'] ? !isEconomyUrl(url) : !isSteamUrl(url);
}

function getNames(items, images) {
    const query = options.query.toLowerCase();
    const names = items
        .filter(({ name }) => name?.toLowerCase().includes(query))
        .filter(({ image }) => !options['non-cdn'] || (image && !isEconomyUrl(image)))
        .filter(({ key }) => needsUrl(images[key]))
        .map(({ name }) => name);
    return [...new Set(names)];
}

function groupKeysByName(items) {
    const keysByName = new Map();
    for (const { name, key } of items) {
        if (!name) continue;
        if (!keysByName.has(name)) keysByName.set(name, new Set());
        keysByName.get(name).add(key);
    }
    return keysByName;
}

// Returns null when the market doesn't know the item
async function fetchIcon(name) {
    const params = new URLSearchParams({ q: 'QueryDescription', qp: JSON.stringify([APP_ID, name]) });
    const response = await fetch(`${MARKET_URL}?${params}`, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'x-valve-action-type': 'queryAction' },
        signal: AbortSignal.timeout(30000),
    });
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`);

    const body = await response.json();
    if (!body || !('data' in body)) throw new Error('Unexpected response');
    return body.data?.icon_url ?? null;
}

async function withRetry(name, request) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            return await request(name);
        } catch (error) {
            const wait = RETRY_DELAY * attempt;
            console.log(`${error.message} for ${name}, waiting ${wait / 1000}s (${attempt}/${MAX_ATTEMPTS})`);
            await delay(wait);
        }
    }

    throw new Error(`Steam didn't answer for ${name} after ${MAX_ATTEMPTS} attempts`);
}

const isPending = (name, keysByName, images) => [...keysByName.get(name)].some(key => needsUrl(images[key]));

// Items with a URL aren't in the list of the next run, so the position changes
function printNextStart(names, keysByName, images, position) {
    const pending = names.slice(0, position).filter(name => isPending(name, keysByName, images));
    console.log(`Continue with --start ${pending.length + 1}`);
}

async function updateImages(names, keysByName, images, fetchIcons, progress) {
    const wait = Number(options.delay ?? (positionals.length > 0 ? 10000 : 5000));
    const notFound = [];
    const done = new Set();

    for (const [index, name] of names.entries()) {
        if (index < progress.position) continue;
        // An earlier request can have its image already
        if (done.has(name) || !isPending(name, keysByName, images)) continue;

        const icons = await withRetry(name, fetchIcons);
        for (const [found, icon] of icons) {
            if (done.has(found)) continue;
            done.add(found);
            for (const key of keysByName.get(found) ?? []) {
                if (needsUrl(images[key])) images[key] = `${IMAGE_URL}/${icon}`;
            }
        }
        if (!icons.has(name)) notFound.push(name);
        progress.position = index + 1;
        console.log(`${index + 1}/${names.length} ${icons.has(name) ? 'Found' : 'Not found'}: ${name}`);

        if ((index + 1) % SAVE_EVERY === 0) saveImages(images);
        if (index < names.length - 1) await delay(wait);
    }

    if (notFound.length > 0) console.log(`Not on the market:\n  ${notFound.join('\n  ')}`);
}

async function getFetcher() {
    if (positionals.length === 0) {
        return async name => {
            const icon = await fetchIcon(name);
            return new Map(icon ? [[name, icon]] : []);
        };
    }

    const { login, fetchPageIcons } = require('../../utils/market-page');
    const cookies = await login(...positionals);
    console.log('Logged in');
    return name => fetchPageIcons(cookies, name);
}

async function main() {
    if (positionals.length !== 0 && positionals.length !== 2) throw new Error('Use both username and password, or none');
    if (options.all && options['non-cdn']) throw new Error('Use --all or --non-cdn, not both');
    const start = Number(options.start);
    if (!Number.isInteger(start) || start < 1) throw new Error('--start must be a number from 1');

    const items = await fetchItems(options.type);
    const allItems = options.type ? await fetchItems('') : items;
    const images = loadImages();

    for (const { key } of items) {
        if (key in images) continue;
        images[key] = null;
        console.log(`New item: ${key}`);
    }

    const names = getNames(items, images);
    const keysByName = groupKeysByName(allItems);
    const progress = { position: start - 1 };
    console.log(`${names.length} items to fetch${start > 1 ? `, starting from ${start}` : ''}`);

    process.on('SIGINT', () => {
        saveImages(images);
        console.log('Stopped, progress saved');
        printNextStart(names, keysByName, images, progress.position);
        process.exit(0);
    });

    const fetchIcons = await getFetcher();

    try {
        await updateImages(names, keysByName, images, fetchIcons, progress);
    } catch (error) {
        printNextStart(names, keysByName, images, progress.position);
        throw error;
    } finally {
        saveImages(images);
        cleanupLocalImages();
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
