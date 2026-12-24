/**
 * Makes a thumbnail for each Souvenir Highlight video.
 *
 * Gets the videos from CSGO-API, in English (ww) and Chinese (cn), takes one frame from
 * each one and saves it to static/highlightreels/{ww,cn}/<def_index>.webp. Thumbnails
 * that already exist are skipped.
 *
 * Run it by hand when a new Major adds highlights. Check if the frame looks good, and if
 * it doesn't, add the Major to FRAME_SECONDS, delete its thumbnails and run it again.
 *
 * Usage: node scripts/highlight-thumbnails.js
 */
import ffmpegPath from "ffmpeg-static";
import ffmpeg from "fluent-ffmpeg";
import fs from "node:fs";
import path from "node:path";
import { HIGHLIGHTS_DIR } from "../utils/paths.js";

const API_URL = "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api";
const VIDEO_TIMEOUT = 30000;

const LANGUAGES = [
    { folder: "ww", code: "en", skip: [] },
    // Budapest 2025 has the same videos in both languages
    { folder: "cn", code: "zh-CN", skip: ["2025年布达佩斯"] },
];

const DEFAULT_SECOND = 3;
const FRAME_SECONDS = {
    "Budapest 2025": 2,
    "Cologne 2026": 3.5,
};

ffmpeg.setFfmpegPath(ffmpegPath);

function saveFrame(video, second, output) {
    return new Promise((resolve, reject) => {
        const command = ffmpeg(video)
            .seekInput(second)
            .frames(1)
            .output(output)
            .outputOptions([
                "-c:v",
                "libwebp",
                "-vf",
                "scale=960:-1",
                "-quality",
                "72",
                "-compression_level",
                "6",
                "-t",
                "1",
                "-threads",
                "2",
            ]);

        const timer = setTimeout(() => {
            command.kill("SIGTERM");
            reject(new Error("Timeout"));
        }, VIDEO_TIMEOUT);

        command
            .on("end", () => {
                clearTimeout(timer);
                resolve();
            })
            .on("error", error => {
                clearTimeout(timer);
                reject(error);
            })
            .run();
    });
}

async function makeThumbnails({ folder, code, skip }) {
    const dir = path.join(HIGHLIGHTS_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });

    const highlights = await (await fetch(`${API_URL}/${code}/highlights.json`)).json();
    const missing = highlights
        .map(highlight => ({ ...highlight, output: path.join(dir, `${highlight.def_index}.webp`) }))
        .filter(({ output, tournament_event }) => !skip.includes(tournament_event) && !fs.existsSync(output));
    console.log(`${folder}: ${highlights.length} highlights, ${missing.length} without a thumbnail`);

    for (const { name, video, tournament_event, output } of missing) {
        try {
            await saveFrame(video, FRAME_SECONDS[tournament_event] ?? DEFAULT_SECOND, output);
            console.log(`Saved ${name}`);
        } catch (error) {
            console.error(`Failed ${name}: ${error.message}`);
        }
    }
}

async function main() {
    for (const language of LANGUAGES) await makeThumbnails(language);
}

main();
