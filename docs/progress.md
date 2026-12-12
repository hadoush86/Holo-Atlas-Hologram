# Holo Atlas upgrade: progress log

Branch `upgrade-v2`, merged to `main` when finished.

## Audit (as a developer)

- Ran every view in every style headless (Chrome, software WebGL) with console and page-error capture.
- Fixed a crash when a view belongs to no group (`G(id)` returned undefined, so the HUD threw for Victoria); Victoria now sits in the Seychelles group and `G` falls back safely.
- Fixed a missing comma in the view list that stopped the whole page from loading once new views were added.
- Vendored three.js r147 and the MediaPipe face model into `lib/` and `face/`, so the app no longer depends on outside CDNs and works offline as a PWA.
- Added `?debug` hooks (`window._atlas`) and `?fast` (skips the intro animation) for testing.
- Known and left as is: the fold stage runs at about 21 fps in software rendering (fine on a phone GPU); a brief hitch the first time the hologram glow compiles.

## Hologram

- New `holo.js`: off-axis (Kooima) projection per physical screen, so the map stays fixed in space behind or in front of the glass as your eye moves. Eye position comes from front-camera face tracking with distance from the iris size (63 mm average IPD); without the camera it uses phone tilt or the mouse.
- Three modes: Window (one screen), Fold stage (folded phone used as a floor plus back wall, or as an open book with two walls, each screen projected for the same eye, so the model stands in the fold), and Pyramid (four mirrored views for a Pepper's-ghost prism).
- Fold detection from viewport segments and device posture, a hinge-angle slider (60–180°) and a "simulate fold" switch for testing on a flat screen.
- Look: Fresnel edge glow, scanlines, drifting dust and a light column. Details in `docs/hologram.md`.

## Fantasy world

- Trading cards removed. In their place, a field journal: 20 original creatures (4 of them new for Abu Dhabi), each a live 3D model with its own animation, habitat and notes written for this app.
- Weakest models still: the Dubai dust devil and the oryx and caracal legs.

## Styles

- Paper: rebuilt as a real papercraft diorama with fibre texture, layered contour terraces, and stronger colour (it was pale before).
- Wine: new style with vineyard rows, cellar-stone buildings and a wine-coloured sea.
- Cocoa: richer chocolate materials, glossy ganache water, cocoa-dust ground.

## Dubai made real

- Cause of the white buildings: the old data had no colour per building, so the shader painted everything one off-white.
- New data pipeline (`/home/claude/pipe/build.py`, not shipped in the app): Sentinel-2 imagery (median of three winter passes, luminance-only tone curve so colours stay true), Copernicus 30 m elevation with buildings removed, Overture buildings and building parts with real heights.
- New building format (v2): every building carries a wall colour, a roof colour and a material (plaster, glass, metal, stone). The shader draws glass curtain walls with mullions and floor slabs, metal, stone and plaster differently, by day and night.
- New and rebuilt Dubai views: Overview (more towers), Downtown, Marina & Palm, Old Dubai & Creek.

## Abu Dhabi (new)

- Views: Overview, Corniche & Al Maryah, Saadiyat, Yas, Grand Mosque.
- Hand models: Sheikh Zayed Grand Mosque (domes, four minarets, arcades, pools on the real footprint), Louvre Abu Dhabi dome, Emirates Palace and Qasr Al Watan domes, the W Abu Dhabi gridshell.
- About 36 new landmark notes; photos from Wikimedia Commons with each photographer and licence shown, and aerial renders from the app where no good free photo exists.
