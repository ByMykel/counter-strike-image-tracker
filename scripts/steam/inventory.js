/**
 * Updates public/api/images.json with the images of the items in public Steam inventories.
 *
 * Usage: node scripts/steam/inventory.js <steamid64> [<steamid64>...] [options]
 *
 * The ids can be separated by spaces or commas.
 *
 *   --friends      Check the inventories of the friends too
 *   --delay <ms>   Time between inventories (default: 10000)
 *   --start <n>    Start from this position of the list (default: 1)
 */
const { setTimeout: delay } = require('timers/promises');
const { parseArgs } = require('util');
const { cleanupLocalImages, loadImages, saveImages } = require('../../utils/images');
const {
    IMAGE_URL, RateLimitError, fetchJson, fetchKeysByName, findAttachments, request, updateImages,
} = require('../../utils/steam-items');

const PROFILE_URL = 'https://steamcommunity.com/profiles';
const INVENTORY_URL = 'https://steamcommunity.com/inventory';
const PAGE_SIZE = 2000;
const PAGE_DELAY = 5000;

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        friends: { type: 'boolean', default: false },
        delay: { type: 'string', default: '10000' },
        start: { type: 'string', default: '1' },
    },
});

async function fetchFriends(steamId) {
    const html = await (await request(`${PROFILE_URL}/${steamId}/friends/`)).text();
    const friends = new Set([...html.matchAll(/data-steamid="(\d{17})"/g)].map(match => match[1]));
    friends.delete(steamId);
    return [...friends].sort();
}

async function fetchInventory(steamId) {
    const items = new Map();
    let attached = 0;
    let start = null;

    do {
        const params = new URLSearchParams({ l: 'english', count: PAGE_SIZE });
        if (start) {
            params.set('start_assetid', start);
            await delay(PAGE_DELAY);
        }

        const page = await fetchJson(`${INVENTORY_URL}/${steamId}/730/2?${params}`).catch(error => {
            throw error.message.startsWith('HTTP 403') ? new Error('Private inventory') : error;
        });
        if (!page?.success) throw new Error('Unexpected response from the inventory');

        for (const item of page.descriptions ?? []) {
            const name = (item.market_hash_name || item.name)
                .replace(/^Graffiti \|/, 'Sealed Graffiti |');
            if (item.icon_url) {
                const url = `${IMAGE_URL}/${item.icon_url}`;
                items.set(`${name} ${url}`, { name, url });
            }
            for (const attachment of findAttachments(item)) {
                const id = `${attachment.name} ${attachment.url}`;
                if (!items.has(id)) attached++;
                items.set(id, attachment);
            }
        }
        start = page.more_items ? page.last_assetid : null;
    } while (start);

    return { items: [...items.values()], attached };
}

async function main() {
    const ids = [...new Set(positionals.flatMap(arg => arg.split(',')).filter(Boolean))];
    const start = Number(options.start);
    const wait = Number(options.delay);
    if (ids.length === 0 || !ids.every(id => /^\d{17}$/.test(id))) {
        throw new Error('Usage: node scripts/steam/inventory.js <steamid64> [<steamid64>...] [--friends] [--delay <ms>] [--start <n>]');
    }
    if (!Number.isInteger(start) || start < 1) throw new Error('--start must be a number from 1');
    if (!Number.isInteger(wait) || wait < 0) throw new Error('--delay must be a number of milliseconds');

    const steamIds = [...ids];
    if (options.friends) {
        for (const id of ids) {
            const friends = await fetchFriends(id);
            console.log(`${id}: ${friends.length > 0 ? `${friends.length} friends` : 'no friends found, the list can be private'}`);
            for (const friend of friends) if (!steamIds.includes(friend)) steamIds.push(friend);
        }
    }
    const keysByName = await fetchKeysByName();
    const images = loadImages();
    const checked = new Set();
    let updated = 0;
    let position = start;

    const finish = () => {
        saveImages(images);
        console.log(`${updated} images updated, ${checked.size} different items checked`);
        cleanupLocalImages();
        if (position <= steamIds.length) console.log(`Continue with --start ${position}`);
    };
    process.on('SIGINT', () => {
        finish();
        process.exit(0);
    });

    try {
        for (; position <= steamIds.length; position++) {
            const id = steamIds[position - 1];
            const label = `${position}/${steamIds.length} ${id}`;
            try {
                const { items, attached } = await fetchInventory(id);
                const extra = attached > 0 ? ` (${attached} attached)` : '';
                console.log(`${label}: ${items.length > 0 ? `${items.length} different items${extra}` : 'no CS2 items'}`);
                const found = await updateImages(items, keysByName, images, checked);
                updated += found;
                if (found > 0) saveImages(images);
            } catch (error) {
                if (error instanceof RateLimitError) throw error;
                console.log(`${label}: ${error.message}`);
            }
            if (position < steamIds.length) await delay(wait);
        }
    } finally {
        finish();
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
