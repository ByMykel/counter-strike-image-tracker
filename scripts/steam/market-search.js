/**
 * Updates public/api/images.json with the images of the Steam market listings that match
 * a search, with "Search in descriptions" on. The listings show what is attached to each
 * item, so a search like "Train (Gold)" finds souvenir skins with that sticker even when
 * the sticker itself isn't on the market.
 *
 * Usage: node scripts/steam/market-search.js <query> [<query>...] [options]
 *
 * Put quotes in the query to search the exact text: '"(Gold) | Singapore 2026"'
 *
 *   --user <name>   Log in to Steam, logged out searches get 429 much sooner
 *   --password <p>  Password for --user, it asks for the Steam Guard code if needed
 *   --html <file>   Read a saved market page instead of searching (can be used many times)
 *   --delay <ms>    Time between pages (default: 30000)
 *   --start <n>     Start from this listing of the first query (default: 0)
 *   --pages <n>     Stop each query after this many pages
 */
const fs = require('fs');
const { setTimeout: delay } = require('timers/promises');
const { parseArgs } = require('util');
const { cleanupLocalImages, loadImages, saveImages } = require('../../utils/images');
const {
    MAX_ATTEMPTS, RateLimitError, fetchKeysByName, itemsOf, request, toItem, updateImages, waitRetry,
} = require('../../utils/steam-items');

const MARKET_URL = 'https://steamcommunity.com/market/actions';
const BUSY = 10;

const { values: options, positionals: queries } = parseArgs({
    allowPositionals: true,
    options: {
        user: { type: 'string' },
        password: { type: 'string' },
        html: { type: 'string', multiple: true, default: [] },
        delay: { type: 'string', default: '30000' },
        start: { type: 'string', default: '0' },
        pages: { type: 'string', default: '0' },
    },
});

async function fetchPage(query, start, cookies) {
    const search = {
        appid: 730,
        strQuery: query,
        bSearchDescriptions: true,
        filters: {},
        price: { eCurrency: 3 },
        accessoryFilters: {},
        start,
    };
    const params = new URLSearchParams({ q: 'SearchDescriptions', qp: JSON.stringify([search]) });

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const response = await request(`${MARKET_URL}?${params}`, {
            'x-valve-request-type': 'queryAction',
            ...(cookies && { Cookie: cookies }),
        });
        const page = (await response.json())?.data;
        if (page?.eResult === 1) return page;
        if (page?.eResult !== BUSY) throw new Error(`Unexpected response from the market (eResult ${page?.eResult})`);
        await waitRetry(attempt, 'Market busy');
    }
    throw new RateLimitError(`Market busy after ${MAX_ATTEMPTS} attempts`);
}

// Attached items come first, they have economy URLs and the descriptions only cdn ones
function listingItems(listing) {
    const items = [];
    const add = accessories => {
        for (const accessory of accessories ?? []) {
            if (accessory.description) items.push(...itemsOf(accessory.description));
            add(accessory.nested_accessories);
        }
    };
    add(listing.asset?.asset_accessories);
    if (listing.description) items.push(...itemsOf(listing.description));
    return items;
}

// Saved pages have <img alt="Sticker | Name" src="https://...economy/image/...">
function readHtml(file) {
    const html = fs.readFileSync(file, 'utf8');
    const items = [];
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
        const alt = tag.match(/alt="([^"]+)"/)?.[1];
        const src = tag.match(/src="(https?:\/\/[^"]+(?:\/economy\/image\/|\/apps\/730\/icons\/)[^"]+)"/)?.[1];
        if (alt && src) items.push(toItem(alt, src));
    }
    return items;
}

async function main() {
    const wait = Number(options.delay);
    const first = Number(options.start);
    const maxPages = Number(options.pages);
    if (queries.length === 0 && options.html.length === 0) {
        throw new Error('Usage: node scripts/steam/market-search.js <query> [<query>...] [--user <name> --password <p>] [--html <file>] [--delay <ms>] [--start <n>] [--pages <n>]');
    }
    if (!Number.isInteger(wait) || wait < 0) throw new Error('--delay must be a number of milliseconds');
    if (!Number.isInteger(first) || first < 0) throw new Error('--start must be a number from 0');
    if (!Number.isInteger(maxPages) || maxPages < 0) throw new Error('--pages must be a number');

    if (!options.user !== !options.password) throw new Error('Use both --user and --password, or none');

    let cookies = null;
    if (options.user && queries.length > 0) {
        cookies = await require('../../utils/market-page').login(options.user, options.password);
        console.log('Logged in');
    }
    const keysByName = await fetchKeysByName();
    const images = loadImages();
    const checked = new Set();
    let updated = 0;
    let next = null;

    const finish = () => {
        saveImages(images);
        console.log(`${updated} images updated, ${checked.size} different items checked`);
        cleanupLocalImages();
        if (next) console.log(`Continue with: ${next}`);
    };
    process.on('SIGINT', () => {
        finish();
        process.exit(0);
    });

    try {
        for (const file of options.html) {
            const items = readHtml(file);
            console.log(`${file}: ${items.length} images`);
            updated += await updateImages(items, keysByName, images, checked);
        }

        for (const [index, query] of queries.entries()) {
            let start = index === 0 ? first : 0;
            for (let pages = 1; ; pages++) {
                next = `'${queries.slice(index).join("' '")}' --start ${start}`;
                const page = await fetchPage(query, start, cookies);
                const listings = page.listings ?? [];
                const items = listings.flatMap(listingItems);
                console.log(`${query}: ${start + listings.length}/${page.total_count ?? '?'} listings`);

                const found = await updateImages(items, keysByName, images, checked);
                updated += found;
                if (found > 0) saveImages(images);

                start += listings.length;
                if (!page.more || listings.length === 0 || pages === maxPages) break;
                await delay(wait);
            }
            next = null;
            if (index < queries.length - 1) await delay(wait);
        }
    } finally {
        finish();
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
