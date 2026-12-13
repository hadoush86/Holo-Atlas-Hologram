# Holo Atlas

A 3D hologram map app built for foldable phones. It shows glowing 3D terrain, real-coloured buildings and landmarks for four places, with photos and notes for each spot, plus a fantasy layer of original creatures to discover and record in a field journal.

## Places

- **Seychelles:** Mahé, Praslin, La Digue and Victoria
- **Cape Town and the Peninsula:** the City, Constantia, Boulders and Cape Point
- **Winelands:** Stellenbosch and Franschhoek
- **Dubai:** Overview, Downtown, Marina & Palm, Old Dubai & Creek
- **Abu Dhabi:** Overview, Corniche & Al Maryah, Saadiyat, Yas, Sheikh Zayed Grand Mosque

Styles: Real, Paper, Fantasy, Cocoa and Wine. Hologram modes: 3D Window, Tabletop (flat, or half-folded like a laptop) and Pyramid, made for foldables used folded or unfolded, upright or sideways (see `docs/hologram.md`). The fantasy layer has 100 original creatures, 24 to 26 per region.

## Running it

It's a static web app with no build step. Serve the folder with any static file server and open `index.html`, for example:

```
python3 -m http.server 8000
```

It also installs as a PWA (see `manifest.webmanifest`).

## Layout

- `index.html`: the app page
- `engine.js`, `face.js`, `fantasy.js`, `info.js`: the app's scripts
- `data/`: terrain and landmark data for each area
- `photos/`: ground-level landmark photos (creatures are drawn live in 3D, so they have no pictures)
- `holo.js`: hologram projection and modes
- `lib/`, `face/`: vendored three.js and face-tracking model
- `docs/`: hologram notes and the upgrade log

## Data and credits

- Satellite imagery: contains modified Copernicus Sentinel-2 data (ESA / EU), via Element 84 Earth Search
- Elevation: Copernicus GLO-30 DEM (© DLR / Airbus, provided under COPERNICUS by the EU and ESA)
- Buildings and roads: © Overture Maps Foundation and OpenStreetMap contributors (ODbL)
- Landmark text: short extracts from Wikipedia (CC BY-SA 4.0)
- Landmark photos: Wikimedia Commons; each photographer and licence is shown under the photo in the app
- Victoria aerial: World Bank Drone4Development via OpenAerialMap (CC BY 4.0)
- Fantasy creatures, models and legends: original work made for this app
