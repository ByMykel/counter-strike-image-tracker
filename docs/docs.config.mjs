import fs from "node:fs";

// Written by scripts/extras/docs-status.js
const data = fs.readFileSync(new URL("status-data.js", import.meta.url), "utf8");
const { categories, highlights, pets } = JSON.parse(data.replace(/^window\.STATUS = |;\s*$/g, ""));

const TYPES = ["economy", "static", "raw", "missing"];
const count = n => n.toLocaleString("en-US");
const sizeOf = category => TYPES.reduce((n, type) => n + category[type], 0);
const sum = types => Object.values(categories).reduce((n, c) => n + types.reduce((m, type) => m + c[type], 0), 0);

const total = sum(TYPES);
const coverage = `${(Math.floor((sum(["economy", "static"]) / total) * 1000) / 10).toFixed(1)}%`;

export default {
    group: "Counter-Strike",
    name: "Image Tracker",
    title: "Counter-Strike Image Tracker",
    url: "https://bymykel.com/counter-strike-image-tracker/",
    repo: "https://github.com/ByMykel/counter-strike-image-tracker",
    assets: [
        "favicon.ico",
        "favicon.svg",
        "apple-touch-icon.png",
        "llms.txt",
        "status-data.js",
        "status.css",
        "status.js",
        "pet-renders.js",
    ],
    nav: [
        { title: "Overview", pages: ["index", "how-it-works", "status"] },
        { title: "Other files", pages: ["highlights", "pet-renders"] },
    ],
    badges: { status: coverage, highlights: count(highlights), "pet-renders": count(pets.length) },
    vars: {
        total: count(total),
        stickers: count(sizeOf(categories.stickers)),
        default_generated: count(sizeOf(categories.default_generated)),
        coverage,
        economy: count(sum(["economy"])),
        static: count(sum(["static"])),
        raw: count(sum(["raw"])),
    },
    sites: [
        { group: "Counter-Strike", name: "API", url: "https://bymykel.com/CSGO-API/" },
        { group: "Counter-Strike", name: "File Tracker", url: "https://bymykel.com/counter-strike-file-tracker/" },
        { group: "Counter-Strike", name: "Image Tracker", url: "https://bymykel.com/counter-strike-image-tracker/" },
        { name: "Browse items", url: "https://bymykel.com/counter-strike-items/", external: true },
    ],
    links: [{ label: "Privacy", url: "https://bymykel.com/privacy/", icon: "privacy-policy", sameTab: true }],
    footer: 'Not affiliated with Valve. Counter-Strike is a trademark of Valve Corporation. All game content, including names, images and data, belongs to Valve or its respective owners. Source on <a href="https://github.com/ByMykel/counter-strike-image-tracker">GitHub</a>.',
};
