import fs from "node:fs";
import path from "node:path";
import { IMAGES_DIR, IMAGES_JSON } from "./paths.ts";

/** An image is null when it doesn't have a URL yet. */
export type ImageUrl = string | null | undefined;
export type Images = Record<string, ImageUrl>;
type ImageType = "png" | "svg";

const REPO_URL = "https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main";

// The URLs of this repo have always been tag_png.png, not tag.png
const fileName = (key: string, type: ImageType) => (type === "png" ? `${key}_png.png` : `${key}.svg`);

export const localFile = (key: string, type: ImageType = "png") => path.join(IMAGES_DIR, fileName(key, type));
export const repoUrl = (key: string, type: ImageType = "png") =>
    `${REPO_URL}/static/panorama/images/${fileName(key, type)}`;
export const isRepoUrl = (url: ImageUrl): url is string => Boolean(url) && url!.startsWith(REPO_URL);
export const isSteamUrl = (url: ImageUrl): url is string => Boolean(url) && !url!.startsWith(REPO_URL);

export const loadImages = (): Images => JSON.parse(fs.readFileSync(IMAGES_JSON, "utf8"));

export const saveImages = (images: Images) => {
    const sorted = Object.fromEntries(
        Object.keys(images)
            .sort()
            .map(key => [key, images[key]]),
    );
    fs.writeFileSync(IMAGES_JSON, JSON.stringify(sorted, null, 4));
};

/** Deletes the images that Steam already has. */
export const cleanupLocalImages = (images: Images) => {
    const files = Object.keys(images)
        .filter(key => isSteamUrl(images[key]))
        .flatMap(key => [localFile(key), localFile(key, "svg")])
        .filter(file => fs.existsSync(file));
    for (const file of files) fs.unlinkSync(file);
    console.log(`${files.length} local images deleted`);
};
