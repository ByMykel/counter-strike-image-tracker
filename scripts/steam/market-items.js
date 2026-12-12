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
 * and tries again.
 *
 * Usage: node scripts/steam/market-items.js [options]
 *
 *   --type <type>    Only one CSGO-API type: skins, stickers, agents, crates...
 *   --query <text>   Only items with this text in the market name
 *   --delay <ms>     Time between requests (default: 5000)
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

const { values: options } = parseArgs({
    options: {
        type: { type: 'string', default: '' },
        query: { type: 'string', default: '' },
        delay: { type: 'string', default: '5000' },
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

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let problem;
        try {
            const response = await fetch(`${MARKET_URL}?${params}`, {
                headers: { 'User-Agent': 'Mozilla/5.0', 'x-valve-action-type': 'queryAction' },
                signal: AbortSignal.timeout(30000),
            });
            problem = `HTTP ${response.status}`;
            if (response.status === 200) {
                const body = await response.json();
                if (body && 'data' in body) return body.data?.icon_url ?? null;
            }
        } catch (error) {
            problem = error.message;
        }

        const wait = RETRY_DELAY * attempt;
        console.log(`${problem} for ${name}, waiting ${wait / 1000}s (${attempt}/${MAX_ATTEMPTS})`);
        await delay(wait);
    }

    throw new Error(`Steam didn't answer for ${name} after ${MAX_ATTEMPTS} attempts`);
}

async function updateImages(names, keysByName, images) {
    const notFound = [];

    for (const [index, name] of names.entries()) {
        // An earlier item can share the same image
        const keys = [...keysByName.get(name)].filter(key => needsUrl(images[key]));
        if (keys.length === 0) continue;

        const icon = await fetchIcon(name);
        if (icon) {
            for (const key of keys) images[key] = `${IMAGE_URL}/${icon}`;
        } else {
            notFound.push(name);
        }
        console.log(`${index + 1}/${names.length} ${icon ? 'Found' : 'Not found'}: ${name}`);

        if ((index + 1) % SAVE_EVERY === 0) saveImages(images);
        if (index < names.length - 1) await delay(Number(options.delay));
    }

    if (notFound.length > 0) console.log(`Not on the market:\n  ${notFound.join('\n  ')}`);
}

async function main() {
    if (options.all && options['non-cdn']) throw new Error('Use --all or --non-cdn, not both');

    const items = await fetchItems(options.type);
    const allItems = options.type ? await fetchItems('') : items;
    const images = loadImages();

    for (const { key } of items) {
        if (key in images) continue;
        images[key] = null;
        console.log(`New item: ${key}`);
    }

    process.on('SIGINT', () => {
        saveImages(images);
        console.log('Stopped, progress saved');
        process.exit(0);
    });

    const names = getNames(items, images);
    console.log(`${names.length} items to fetch`);

    try {
        await updateImages(names, groupKeysByName(allItems), images);
    } finally {
        saveImages(images);
        cleanupLocalImages();
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
