import crypto from "node:crypto";

const CDN_URL = "https://cdn.steamstatic.com/apps/730/icons";

const sha1 = (png: Buffer) => crypto.createHash("sha1").update(png).digest("hex");

/** The URL has the SHA1 of the image. */
export const staticCdnUrl = (key: string, png: Buffer) => `${CDN_URL}/${key}.${sha1(png)}.png`;
