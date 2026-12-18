const fs = require('fs');
const { setTimeout: delay } = require('timers/promises');
const { isSameImage } = require('./compare-images');
const { isEconomyUrl, localPng } = require('./images');

const ITEMS_URL = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';
const IMAGE_URL = 'https://community.akamai.steamstatic.com/economy/image';
const CDN_URL = 'https://cdn.steamstatic.com/apps/730/icons';
const MARKET_URL = 'https://steamcommunity.com/market/actions';
const CDN_KEY = /\/apps\/730\/icons\/(econ\/.+?)\.[0-9a-f]{40}\.png$/;
const MAX_ATTEMPTS = 5;
const RETRY_DELAY = 60 * 1000;
const BUSY = 10;
const BUSY_DELAY = 15000;

class RateLimitError extends Error {}

async function request(url, headers = {}) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const response = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0', ...headers },
            signal: AbortSignal.timeout(60000),
        });
        if (response.ok) return response;
        if (response.status !== 429) throw new Error(`HTTP ${response.status} for ${url}`);
        await waitRetry(attempt);
    }
    throw new RateLimitError(`Too many requests after ${MAX_ATTEMPTS} attempts`);
}

async function waitRetry(attempt, reason = 'HTTP 429') {
    const wait = RETRY_DELAY * attempt;
    console.log(`${reason}, waiting ${wait / 1000}s (${attempt}/${MAX_ATTEMPTS})`);
    await delay(wait);
}

const fetchJson = async url => (await request(url)).json();

const decodeHtml = text => text
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Economy URLs can end with a size like /64fx48f, cdn URLs have the key in the path
function toItem(name, src) {
    const url = src.replace(/^http:/, 'https:').replace(/(\/economy\/image\/[^/"]+)\/.*$/, '$1')
        .replace('https://community.steamstatic.com/', 'https://community.akamai.steamstatic.com/');
    const key = url.match(CDN_KEY)?.[1];
    return { name: decodeHtml(name), url: key ? `${CDN_URL}/${url.split('/icons/')[1]}` : url, key };
}

// Stickers, charms and patches applied to an item: <img src="..." title="Sticker: Name">
function findAttachments(item) {
    const attachments = [];
    for (const { value } of item.descriptions ?? []) {
        for (const [tag] of value?.matchAll(/<img\b[^>]*>/g) ?? []) {
            const src = tag.match(/src="([^"]+)"/)?.[1];
            const title = tag.match(/title="([^":]+): ([^"]+)"/);
            if (src && title) attachments.push(toItem(`${title[1]} | ${title[2]}`, src));
        }
    }
    return attachments;
}

// The item and everything attached to it
function itemsOf(description) {
    const items = findAttachments(description);
    if (description.icon_url) {
        const name = (description.market_hash_name || description.name).replace(/^Graffiti \|/, 'Sealed Graffiti |');
        items.unshift({ name, url: `${IMAGE_URL}/${description.icon_url}` });
    }
    return items;
}

// Market search with "Search in descriptions" on
async function searchMarket(query, start, cookies) {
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
        console.log(`Market busy, waiting ${BUSY_DELAY / 1000}s (${attempt}/${MAX_ATTEMPTS})`);
        await delay(BUSY_DELAY);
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

async function fetchKeysByName() {
    const items = Object.values(await fetchJson(`${ITEMS_URL}/all.json`));
    const weapons = await fetchJson(`${ITEMS_URL}/base_weapons.json`);
    const keysByName = new Map();
    const add = (name, key) => {
        if (!keysByName.has(name)) keysByName.set(name, new Set());
        keysByName.get(name).add(key);
    };

    for (const { id, name, market_hash_name, original } of items) {
        if (!original?.image_inventory) continue;
        const prefix = id.startsWith('music_kit') ? 'Music Kit | ' : '';
        add(market_hash_name || `${prefix}${name}`, original.image_inventory);
    }
    for (const { id, name } of weapons) add(name, id.replace('base_weapon-', 'econ/weapons/base_weapons/'));

    return keysByName;
}

const imageCache = new Map();

async function fetchImage(url) {
    if (!imageCache.has(url)) imageCache.set(url, Buffer.from(await (await request(url)).arrayBuffer()));
    return imageCache.get(url);
}

async function findSameImages(keys, images, url) {
    const image = await fetchImage(url);
    const same = [];
    for (const key of keys) {
        const hasLocal = fs.existsSync(localPng(key));
        if (!hasLocal && !images[key]) continue;
        const current = hasLocal ? fs.readFileSync(localPng(key)) : await fetchImage(images[key]);
        if (isSameImage(image, current)) same.push(key);
    }
    return same;
}

async function updateImages(items, keysByName, images, checked) {
    let updated = 0;

    for (const { name, url, key: fixedKey } of items) {
        const item = `${name} ${url}`;
        if (checked.has(item)) continue;

        const found = fixedKey ? [fixedKey]
            : keysByName.get(name) ?? keysByName.get(name.replace(/^Prototype /, '')) ?? [];
        const keys = [...found].filter(key => key in images);
        let pending = keys.filter(key => !isEconomyUrl(images[key]) && images[key] !== url);
        if (keys.length === 0) {
            console.log(`  Not found: ${name}`);
        } else if (keys.length > 1 && keys.some(key => images[key] === url)) {
            pending = [];
        } else if (keys.length > 1 && pending.length > 0) {
            pending = await findSameImages(pending, images, url);
            if (pending.length === 0) console.log(`  No image is the same: ${name}`);
        }

        for (const key of pending) {
            images[key] = url;
            updated++;
            console.log(`  Updated ${key}`);
        }
        checked.add(item);
    }

    return updated;
}

module.exports = {
    IMAGE_URL,
    MAX_ATTEMPTS,
    RateLimitError,
    request,
    waitRetry,
    fetchJson,
    toItem,
    findAttachments,
    itemsOf,
    searchMarket,
    listingItems,
    fetchKeysByName,
    updateImages,
};
