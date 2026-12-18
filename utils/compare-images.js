const { execFileSync } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

// Same image: up to 0.4. Most similar medals: more than 0.8
const MAX_DIFFERENCE = 0.5;

function getPixels(image) {
    const args = ['-v', 'error', '-i', 'pipe:0', '-vf', 'scale=128:96', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'];
    return execFileSync(ffmpegPath, args, { input: image });
}

function isSameImage(imageA, imageB) {
    const a = getPixels(imageA);
    const b = getPixels(imageB);
    let total = 0;
    let visible = 0;

    for (let i = 0; i < a.length; i += 4) {
        const alphaA = a[i + 3];
        const alphaB = b[i + 3];
        if (alphaA === 0 && alphaB === 0) continue;
        visible++;
        for (let c = i; c < i + 3; c++) total += Math.abs(a[c] * alphaA - b[c] * alphaB) / 255;
        total += Math.abs(alphaA - alphaB);
    }

    return visible > 0 && total / visible / 4 <= MAX_DIFFERENCE;
}

module.exports = { isSameImage };
