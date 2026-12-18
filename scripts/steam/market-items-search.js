/**
 * Like market-search.js, but the queries are the items from CSGO-API that don't have a
 * Steam URL yet. Each item is searched with "Search in descriptions" on and only the
 * first page is read, so it finds items that are only on the market attached to others.
 *
 * When Steam is busy or answers 429 too many times, it waits 5 minutes and tries again,
 * it never gives up. Saves every 25 items and on Ctrl+C. If it has to stop, it prints
 * the --start to continue from there.
 *
 * Usage: node scripts/steam/market-items-search.js [options]
 *
 *   --type <type>    Only one CSGO-API type: skins, stickers, agents, crates...
 *   --query <text>   Only items with this text in the market name
 *   --delay <ms>     Time between searches (default: 30000)
 *   --start <n>      Start from this position of the list (default: 1)
 *   --non-cdn        Also items that only have a cdn.steamstatic.com URL
 *
 * Uses STEAM_COOKIE like market-search.js, logged out searches get 429 much sooner
 */
const { setTimeout: delay } = require('timers/promises');
const { parseArgs } = require('util');
const { cleanupLocalImages, isEconomyUrl, isSteamUrl, loadImages, saveImages } = require('../../utils/images');
const {
    RateLimitError, fetchJson, fetchKeysByName, listingItems, searchMarket, updateImages,
} = require('../../utils/steam-items');

const ITEMS_URL = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';
const SAVE_EVERY = 25;
const PAUSE = 5 * 60 * 1000;

const { values: options } = parseArgs({
    options: {
        type: { type: 'string', default: '' },
        query: { type: 'string', default: '' },
        delay: { type: 'string', default: '30000' },
        start: { type: 'string', default: '1' },
        'non-cdn': { type: 'boolean', default: false },
    },
});

const needsUrl = url => (options['non-cdn'] ? !isEconomyUrl(url) : !isSteamUrl(url));

async function getNames(keysByName) {
    const file = { '': 'all', skins: 'skins_not_grouped' }[options.type] ?? options.type;
    const items = Object.values(await fetchJson(`${ITEMS_URL}/${file}.json`));
    const marketable = new Set(items.map(item => item.market_hash_name).filter(Boolean));
    const query = options.query.toLowerCase();
    return [...keysByName.keys()].filter(name => marketable.has(name) && name.toLowerCase().includes(query));
}

async function search(name) {
    for (;;) {
        try {
            return await searchMarket(`"${name}"`, 0, process.env.STEAM_COOKIE || null);
        } catch (error) {
            if (!(error instanceof RateLimitError)) throw error;
            console.log(`${error.message}, waiting ${PAUSE / 60000} minutes`);
            await delay(PAUSE);
        }
    }
}

async function main() {
    const wait = Number(options.delay);
    const start = Number(options.start);
    if (!Number.isInteger(wait) || wait < 0) throw new Error('--delay must be a number of milliseconds');
    if (!Number.isInteger(start) || start < 1) throw new Error('--start must be a number from 1');

    const keysByName = await fetchKeysByName();
    const images = loadImages();
    const isPending = name => [...keysByName.get(name)].some(key => key in images && needsUrl(images[key]));
    const names = (await getNames(keysByName)).filter(isPending);
    const checked = new Set();
    let position = start - 1;
    let updated = 0;
    console.log(`${names.length} items to search${start > 1 ? `, starting from ${start}` : ''}`);

    // Items with a URL aren't in the list of the next run, so the position changes
    const finish = () => {
        saveImages(images);
        cleanupLocalImages();
        console.log(`${updated} images updated`);
        const pending = names.slice(0, position).filter(isPending);
        if (position < names.length) console.log(`Continue with --start ${pending.length + 1}`);
    };
    process.on('SIGINT', () => {
        finish();
        process.exit(0);
    });

    try {
        for (; position < names.length; position++) {
            const name = names[position];
            if (!isPending(name)) continue;

            const page = await search(name);
            const items = (page.listings ?? []).flatMap(listingItems);
            updated += await updateImages(items, keysByName, images, checked);
            console.log(`${position + 1}/${names.length} ${isPending(name) ? 'Not found' : 'Found'}: ${name}`);

            if ((position + 1) % SAVE_EVERY === 0) saveImages(images);
            if (position < names.length - 1) await delay(wait);
        }
    } finally {
        finish();
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
