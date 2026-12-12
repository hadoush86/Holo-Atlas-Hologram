# Holo Atlas

A 3D hologram map app built for foldable phones. It shows glowing 3D terrain and landmarks for three places, with photos and notes for each spot, plus a fantasy layer of original creatures to discover and record in a field journal.

## Places

- **Seychelles:** Mahé, Praslin, La Digue and Victoria
- **Cape Town and the Peninsula:** the City, Constantia, Boulders and Cape Point
- **Winelands:** Stellenbosch and Franschhoek
- **Dubai:** DXB and Downtown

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
- `photos/`: landmark photos (the creature pictures in it are no longer used: creatures are drawn live in 3D)
