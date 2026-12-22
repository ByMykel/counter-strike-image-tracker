<div align="center">

# Counter-Strike Image Tracker

A JSON file with all the Counter-Strike 2 item images.

[Docs](https://bymykel.github.io/counter-strike-image-tracker/) · [Status](https://bymykel.github.io/counter-strike-image-tracker/status.html) · [Report an issue](https://github.com/ByMykel/counter-strike-image-tracker/issues)

<img src="static/pets/chicken_polish_blue_yellow.png" width="120" alt=""> <img src="static/pets/chicken_silkie_leopard.png" width="120" alt=""> <img src="static/pets/chicken_catalan_yellow_red_gradient.png" width="120" alt=""> <img src="static/pets/chicken_polish_green_with_red_head.png" width="120" alt=""> <img src="static/pets/chicken_silkie_splash.png" width="120" alt="">

</div>

## Get the file

```
https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/public/api/images.json
```

```js
const res = await fetch("https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/public/api/images.json");
const images = await res.json();

const url = images["econ/stickers/cologne2014/titan_holo"];
```

```python
import requests

images = requests.get("https://raw.githubusercontent.com/ByMykel/counter-strike-image-tracker/main/public/api/images.json").json()

url = images["econ/stickers/cologne2014/titan_holo"]
```

The file is around 9 MB, so cache it instead of fetching it on every request.

## Keys

Each key is the item's `image_inventory` value from the game files, without a file extension.

```json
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

## URLs

New images are hosted in this repo first, and their URL is replaced with the Steam one when it's available. The [status page](https://bymykel.github.io/counter-strike-image-tracker/status.html) lists the ones still on GitHub, and [How it works](https://bymykel.github.io/counter-strike-image-tracker/how-it-works.html) explains the process.

| Type | Host | What it is |
| --- | --- | --- |
| Economy CDN | `community.akamai.steamstatic.com` | Image used by the Steam Market. Preferred over the other two |
| Static CDN | `cdn.steamstatic.com` | Steam icon URL, built from the hash of the game file |
| Raw GitHub | `raw.githubusercontent.com` | Image hosted in this repo |

The value is `null` when there is no image available yet.

Economy CDN images can be [resized](https://bymykel.github.io/counter-strike-image-tracker/#resizing) by adding a size at the end of the URL, for example `/360x360`.

## Other images

The repo also has some images that aren't part of `images.json`:

- [Highlight thumbnails](https://bymykel.github.io/counter-strike-image-tracker/highlights.html) for the Souvenir Highlight videos
- [Pet renders](https://bymykel.github.io/counter-strike-image-tracker/pet-renders.html), because the game has no images for the chickens

For the rest of the item data (names, rarities, collections), see [CSGO-API](https://bymykel.github.io/CSGO-API/), which already includes these images.

## License

[MIT](LICENSE). Not affiliated with Valve. Counter-Strike is a trademark of Valve Corporation. All game content, including names, images and data, belongs to Valve or its respective owners.
