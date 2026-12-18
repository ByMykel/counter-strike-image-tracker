const readline = require('readline/promises');
const SteamCommunity = require('steamcommunity');

const LISTING_URL = 'https://steamcommunity.com/market/listings';
const CLASS_URL = 'https://steamcommunity.com/economy/itemclasshover';
const APP_ID = 730;

async function askSteamGuardCode() {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    const code = await prompt.question('Steam Guard code: ');
    prompt.close();
    return code.trim();
}

async function login(accountName, password) {
    const community = new SteamCommunity();
    const tryLogin = details =>
        new Promise((resolve, reject) => {
            community.login({ accountName, password, ...details }, error => (error ? reject(error) : resolve()));
        });

    try {
        await tryLogin();
    } catch (error) {
        if (!['SteamGuard', 'SteamGuardMobile'].includes(error.message)) throw error;
        await tryLogin({ authCode: await askSteamGuardCode() });
    }
    return community._jar.getCookieString('https://steamcommunity.com');
}

// Steam answers 429 to the requests made with steamcommunity, so it's only used to log in
async function getPage(cookies, url) {
    const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Cookie: cookies },
        signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
}

const unescapeName = name =>
    name.replace(/\\+u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replace(/\\+\//g, '/');

// The page has the image of every variant it shows, so one request can return many items
async function fetchPageIcons(cookies, name) {
    const html = await getPage(cookies, `${LISTING_URL}/${APP_ID}/${encodeURIComponent(name)}`);
    const icons = new Map();

    for (const [, icon, found] of html.matchAll(/icon_url\\*":\\*"([A-Za-z0-9_-]+)[\s\S]*?market_hash_name\\*":\\*"([\s\S]*?)\\*"/g)) {
        if (!icons.has(unescapeName(found))) icons.set(unescapeName(found), icon);
    }
    if (icons.has(name)) return icons;

    // Items without listings only have their classid
    for (const [, found, classid] of html.matchAll(/bucket_id\\*":\\*"([\s\S]*?)\\*"[\s\S]*?classid\\*":\\*"(\d+)/g)) {
        if (unescapeName(found) !== name) continue;
        const info = await getPage(cookies, `${CLASS_URL}/${APP_ID}/${classid}?content_only=1&l=english`);
        const icon = info.match(/"icon_url":"([A-Za-z0-9_-]+)"/)?.[1];
        if (icon) icons.set(name, icon);
        break;
    }
    return icons;
}

module.exports = { login, fetchPageIcons };
