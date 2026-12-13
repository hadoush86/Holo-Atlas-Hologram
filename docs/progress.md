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

# Round 3: fixes, real photos and 100 creatures

Branch `upgrade-v3`, merged to `main` when finished. Asked for: debug everything, make the hologram
work on the iPhone Duo folded and unfolded, upright and sideways, real ground-level photos of the
landmarks in place of the aerial renders, and 100 creatures.

## What was broken, and why

- **Hologram, every mode.** The map was sized twice (an extra 1.32 factor on top of the stage fit), so
  in the window it shrank to a speck when you moved; the flat tabletop map was too small to read.
- **Tilt.** Two listeners read the phone's tilt at once (the map's own orbit and the hologram), so they
  fought. The hologram read raw beta/gamma angles, which flip when the phone is turned sideways, so
  the image swung the wrong way in landscape. It never re-centred after the phone was put down.
- **Face tracking.** Head movement was measured relative to a baseline that kept drifting, so the
  picture slid back to the middle while you were still leaning. Detection ran on every frame and
  slowed the page.
- **Half-folded "book" layout.** Standing the phone up like a book put the map on two vertical walls;
  on a narrow screen it showed a sliver of map and a black half with labels floating in it.
- **Pyramid.** The four views were too far away and too small to fill their cells.
- **Overlaps.** "Drag to turn the model" sat on top of the hologram views.

## What changed

- `holo.js` rebuilt: 3D Window, Tabletop (flat on a table, or half-folded like a laptop) and Pyramid.
  One eye source at a time, in order: finger drag, face, tilt (from the device's full orientation
  turned into the screen's frame, so upright and sideways both work), mouse, idle sway. Tilt
  re-centres after 5 s without motion events. The map's own tilt orbit is paused while the hologram
  is on.
- Half-folded is laptop-only: unfolded and held sideways. Held upright it falls back to flat and the
  panel says to turn the phone.
- `face.js`: head angle from absolute tangents with a 10-frame calibration, detection capped near
  20 per second, camera preview hidden.
- Window and flat maps sized once, larger; pyramid views pulled in to fill their cells.

## Creatures: 20 to 100

- 80 new creatures, 20 per region, each with a home view, a real place, a field-journal entry, a
  sigil, a time of day and a true fact. They come from nine body plans in `fantasy.js` (four-legged,
  two-legged, bird, serpent, fish/ray/whale, jelly/octopus, crab, moth/dragonfly, spirit), with
  horns, crests, back plants, tails and glow patterns mixed per creature, so no two look alike.
- Placement by longitude and latitude for every area. A new creature appears in its home view, and
  in any close-up view (9 km across or less) that contains its spot.
