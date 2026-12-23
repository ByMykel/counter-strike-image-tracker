---
title: How it works
description: How an image gets from the game files to images.json.
subtitle: How an image gets from the game files to `images.json`.
---

## Game updates {#game-updates}

[counter-strike-file-tracker](https://github.com/ByMykel/counter-strike-file-tracker) checks Steam for new versions of the game a few times a day. Each version has a manifest ID, and when it changes it starts the [workflow](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/.github/workflows/download-and-extract-game-images.yml) in this repo.

## Extracting the images {#extracting-the-images}

The game files are split into hundreds of `pak01_XXX.vpk` archives. `pak01_dir.vpk` is the index that says which archive has each file.

The workflow reads the index to find the archives with item images, and compares their hashes with the ones in [`fileSha.json`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/data/fileSha.json). It only downloads the ones that changed, and [Source2Viewer](https://github.com/ValveResourceFormat/ValveResourceFormat) converts the textures inside to PNG or SVG.

## Adding them to images.json {#adding-them}

The key is the path of the file without `panorama/images/` and the ending. New images get a GitHub URL:

```sh Example
# Game file
panorama/images/econ/stickers/cologne2014/titan_holo_png.vtex_c

# Extracted image
static/panorama/images/econ/stickers/cologne2014/titan_holo_png.png

# Key
econ/stickers/cologne2014/titan_holo
```

After that, the workflow commits the changes and starts the [CSGO-API](https://bymykel.github.io/CSGO-API/) update.

## Finding the Steam URLs {#steam-urls}

Three scripts replace the GitHub URLs with Steam ones. They're run by hand, because Steam limits the requests from GitHub Actions.

| Script | How it finds the URL |
| --- | --- |
| [`market-items.js`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/scripts/steam/market-items.js) | Asks the Steam Market for each item by its `market_hash_name`. The response has the Economy CDN image. |
| [`inventory.js`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/scripts/steam/inventory.js) | Reads a public Steam inventory and uses the images of its items. It can also have coins, medals and default weapons, which aren't on the market. If a name has more than one image, it compares them with the current ones. It also replaces Static CDN URLs. With `--friends` it checks the inventories of the friends too. |
| [`hash-lookup.js`](https://github.com/ByMykel/counter-strike-image-tracker/blob/main/scripts/steam/hash-lookup.js) | Static CDN URLs contain the SHA1 of the image, so it builds the URL from the local file and checks if it exists. It also works for images that aren't market items. |

```txt Static CDN URL
https://cdn.steamstatic.com/apps/730/icons/{key}.{sha1}.png
```

New items can take a while to get a Steam URL, and some images never get one. The [status page](status.html) lists the ones that are still missing.

## Deleting local images {#local-images}

Once an image has a Steam URL, the local file is deleted and added to `.gitignore`, so the workflow doesn't add it again the next time that archive changes. The repo only keeps the images that Steam doesn't have yet.
