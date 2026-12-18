const path = require('path');

const ROOT = path.join(__dirname, '..');

module.exports = {
    ROOT,
    GITIGNORE: path.join(ROOT, '.gitignore'),
    TEMP_DIR: path.join(ROOT, 'temp'),

    IMAGES_JSON: path.join(ROOT, 'public', 'api', 'images.json'),
    DEFAULT_GENERATED_JSON: path.join(ROOT, 'public', 'api', 'default_generated.json'),
    STATUS_DATA: path.join(ROOT, 'public', 'docs', 'status-data.js'),

    MANIFEST_ID: path.join(ROOT, 'data', 'manifestId.txt'),
    FILE_SHA: path.join(ROOT, 'data', 'fileSha.json'),

    IMAGES_DIR: path.join(ROOT, 'static', 'panorama', 'images'),
    HIGHLIGHTS_DIR: path.join(ROOT, 'static', 'highlightreels'),
    PETS_DIR: path.join(ROOT, 'static', 'pets'),
};
