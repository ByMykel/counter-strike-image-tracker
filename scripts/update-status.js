const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { isRawGitHubUrl, isCommunityCdnUrl } = require('./utils');

const ROOT = path.join(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT, 'public', 'docs', 'status-data.js');
const PREFIX = 'window.STATUS = ';
const RAW_BASE = 'https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/';

const git = (...args) =>
    execFileSync('git', args, { cwd: ROOT, maxBuffer: 1024 ** 3 }).toString().trim();

const countFiles = dir => fs.readdirSync(path.join(ROOT, 'static', dir)).length;

const today = () => new Date().toISOString().slice(0, 10);

function urlType(url) {
    if (!url) return 'missing';
    if (isCommunityCdnUrl(url)) return 'economy';
    return isRawGitHubUrl(url) ? 'raw' : 'static';
}

function countByType(urls) {
    const counts = { economy: 0, static: 0, raw: 0, missing: 0 };
    for (const url of urls) counts[urlType(url)]++;
    return counts;
}

function readPrevious() {
    if (!fs.existsSync(OUTPUT_PATH)) return null;
    const text = fs.readFileSync(OUTPUT_PATH, 'utf8');
    return JSON.parse(text.slice(PREFIX.length).replace(/;\s*$/, ''));
}

function buildStatus() {
    const images = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'api', 'images.json'), 'utf8'));
    const previous = readPrevious();
    const manifestId = fs.readFileSync(path.join(ROOT, 'data', 'manifestId.txt'), 'utf8').trim();

    let manifestDate = today();
    if (!previous) manifestDate = git('log', '-1', '--format=%cs', '--', 'data/manifestId.txt');
    else if (previous.manifestId === manifestId) manifestDate = previous.manifestDate;

    const urlsByCategory = {};
    const waiting = {};
    for (const [key, url] of Object.entries(images)) {
        const parts = key.split('/');
        (urlsByCategory[parts[1]] ??= []).push(url);
        if (!url || isRawGitHubUrl(url)) {
            (waiting[parts.slice(1, -1).join('/')] ??= []).push([parts.at(-1), url ? url.replace(RAW_BASE, '') : null]);
        }
    }

    const status = {
        manifestId,
        manifestDate,
        rawBase: RAW_BASE,
        categories: Object.fromEntries(
            Object.entries(urlsByCategory).map(([name, urls]) => [name, countByType(urls)])
        ),
        waiting,
        highlights: countFiles('highlightreels/ww') + countFiles('highlightreels/cn'),
        pets: fs.readdirSync(path.join(ROOT, 'static', 'pets')),
    };
    fs.writeFileSync(OUTPUT_PATH, `${PREFIX}${JSON.stringify(status)};\n`);
    console.log(`[STATUS] ${Object.keys(images).length} images, ${Object.values(waiting).flat().length} waiting for a Steam URL`);
}

buildStatus();
