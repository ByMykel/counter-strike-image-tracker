---
title: Quick start
description: A JSON file with all the Counter-Strike 2 item images.
---

```stats
Images: {{total}}
Stickers: {{stickers}}
Skins: {{default_generated}}
On Steam CDN: {{coverage}}
```

## Get the file {#get-the-file}

```txt URL
https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/public/api/images.json
```

The file is around 9 MB, so cache it instead of fetching it on every request.

## Keys {#keys}

Each key is the item's `image_inventory` value from the game files, without a file extension.

```json images.json
{
    "econ/stickers/cologne2014/titan_holo": "https://...",
    "econ/weapon_cases/crate_community_21": "https://...",
    "econ/default_generated/weapon_ak47_aq_ak47_cartel_light": "https://..."
}
```

Skins are under `default_generated`. Some wears share the same image, so each skin has up to three:

| Ending | Wear |
| --- | --- |
| `_light` | Factory New and Minimal Wear |
| `_medium` | Field-Tested and Well-Worn |
| `_heavy` | Battle-Scarred |

Sticker keys ending in `_1355_37` are sticker slabs.

## URLs {#urls}

New images are hosted in this repo first, and their URL is replaced with the Steam one when it's available. The [status page](status.html) lists the ones still on GitHub, and [How it works](how-it-works.html) explains the process.

| Type | What it is | Images |
| --- | --- | ---: |
| Economy CDN | Image used by the Steam Market. Preferred over the other two.<div class="shape">community.akamai.steamstatic.com/economy/image/...</div> | {{economy}} |
| Static CDN | Steam icon URL, built from the hash of the game file.<div class="shape">cdn.steamstatic.com/apps/730/icons/...</div> | {{static}} |
| Raw GitHub | Image hosted in this repo.<div class="shape">raw.githubusercontent.com/ByMykel/...</div> | {{raw}} |

The value is `null` when there is no image available yet.

## Resizing {#resizing}

Add `/{width}x{height}` at the end of an Economy CDN URL to resize the image. You can use any size, it keeps the proportions. Some examples with a 512×384 image:

| Ending | Result | Notes |
| --- | --- | --- |
| `/64x64` | [64×48](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/64x64) |  |
| `/128x128` | [128×96](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/128x128) |  |
| `/256x256` | [256×192](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/256x256) |  |
| `/360x360` | [360×270](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/360x360) |  |
| `/1024x1024` | [512×384](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/1024x1024) | Never gets bigger than the original |
| `/128fx128f` | [128×128](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/128fx128f) | With `f` you get the exact size, with padding around the image |
| `/256fx256f` | [256×256](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/256fx256f) |  |
| `/360fx360f` | [360×360](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/360fx360f) |  |
| `/512fx512f` | [512×512](https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiNK0POlPPNSI_GBGmKc_uJ_t-l9ASuywktwtW3dwt79eX6fZlUiCJJ1RbUPtkW8w4LiZe_i4ATYjN8WmH7gznQeZkk4ehM/512fx512f) |  |

This doesn't work with Static CDN or GitHub URLs.

## Other images {#other-images}

The repo also has some images that aren't part of `images.json`:

- [Highlight thumbnails](highlights.html) for the Souvenir Highlight videos
- [Pet renders](pet-renders.html), because the game has no images for the chickens

For the rest of the item data (names, rarities, collections), see [CSGO-API](https://bymykel.github.io/CSGO-API/), which already includes these images.

## Working with LLMs {#llms}

Everything in these docs is also in [llms.txt](llms.txt), so you can give it to your agent.
