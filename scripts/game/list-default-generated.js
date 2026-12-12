/**
 * Adds the skin image names to public/api/default_generated.json.
 *
 * Reads the files in static/panorama/images/econ/default_generated and adds the new
 * names to the list. Names are never removed, because local images get deleted once
 * they have a Steam URL. CSGO-API uses this list.
 *
 * Runs in the workflow on every game update, after the images are extracted.
 *
 * Usage: node scripts/game/list-default-generated.js
 */
const fs = require('fs');
const path = require('path');
const { DEFAULT_GENERATED_JSON, IMAGES_DIR } = require('../../utils/paths');

const dir = path.join(IMAGES_DIR, 'econ', 'default_generated');

const saved = JSON.parse(fs.readFileSync(DEFAULT_GENERATED_JSON, 'utf8'));
const extracted = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
const names = [...new Set([...saved, ...extracted])].sort();

fs.writeFileSync(DEFAULT_GENERATED_JSON, JSON.stringify(names, null, 2));
console.log(`${names.length - saved.length} new names, ${names.length} in total`);
