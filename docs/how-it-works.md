---
title: How it works
description: How an image gets from the game files to images.json.
subtitle: How an image gets from the game files to `images.json`.
---

## Game updates {#game-updates}

[counter-strike-file-tracker](https://github.com/ByMykel/counter-strike-file-tracker) checks Steam for new versions of the game a few times a day. Each version has a manifest ID, and when it changes it starts the [workflow](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/.github/workflows/update.yml) in this repo.

## Saving the images {#extracting-the-images}

The images are compiled, so they can't be opened as they are. [`steam-game-files`](https://bymykel.com/steam-game-files/images.html) downloads them from Steam and converts them to PNG or SVG.

The game has a checksum of each image, and the ones of the last version are in [`images-checksums.json`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/static/images-checksums.json). So only the images that are new or changed are downloaded.

Some images of the game aren't used by any item. They are in [`ignored-images.json`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/data/ignored-images.json), and they aren't downloaded.

## Adding them to images.json {#adding-them}

The key is the path of the file without `panorama/images/` and the ending. New images get a GitHub URL:

```sh Example
# Game file
panorama/images/econ/stickers/cologne2014/titan_holo_png.vtex_c

# Saved image
static/panorama/images/econ/stickers/cologne2014/titan_holo_png.png

# Key
econ/stickers/cologne2014/titan_holo
```

After that, the workflow [looks for the Steam URLs](#steam-urls), commits the changes and starts the [CSGO-API](https://bymykel.com/CSGO-API/) update.

## Finding the Steam URLs {#steam-urls}

Static CDN URLs contain the SHA1 of the image. [`hash-lookup.ts`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/scripts/hash-lookup.ts) builds the URL from the local file, checks if it exists, and replaces the GitHub URL with it.

```txt Static CDN URL
https://cdn.steamstatic.com/apps/730/icons/{key}.{sha1}.png
```

Economy CDN URLs are added later. New items can take a while to get a Steam URL, and some images never get one.

## Deleting local images {#local-images}

Once an image has a Steam URL, its file is deleted, so the repo only keeps the images that Steam doesn't have yet. If the image changes later, it keeps its Steam URL.
