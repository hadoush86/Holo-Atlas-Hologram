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

## Bugs found in the full audit

- **UAE photo script.** One extra closing brace in the line that adds the Dubai and Abu Dhabi photos
  stopped that whole script, so none of those landmark cards would have shown a picture. Fixed and
  every inline script is now syntax-checked.
- **Title hard to read on the gold desert sky** (Fantasy style in Dubai and Abu Dhabi). A soft shade
  now sits behind the title, subtitle and buttons in every style.
- **Two camera messages at once.** When the front camera was refused, the map showed its own toast on
  top of the hologram panel's camera note. The hologram panel now owns that message.
- **One creature never appeared.** Its spot sat on the edge of the Constantia map; it was moved inside.
  A placement check now builds every view and confirms all 100 creatures appear somewhere.

## Landmark photos

- The aerial renders are gone. 22 ground-level photos from Wikimedia Commons replace them, each with
  photographer and licence on the card (CC BY, CC BY-SA or CC0).
- Etihad Arena has no card photo: every free picture of it on Commons is taken from the air.
- Guggenheim Abu Dhabi opened on 11 December 2026 (see round 4); no free photo of the finished building yet, so its card still shows the architect's model and says so.

## Results by layout (iPhone Duo sizes, emulated)

Tested in headless Chromium with software graphics, Downtown Dubai, each mode centred and with the
eye moved. No page errors in any run.

| Layout | 3D Window | Tabletop flat | Tabletop half-folded | Pyramid |
|---|---|---|---|---|
| Folded, upright (402×874) | works | works | falls back to flat, with a hint | works |
| Folded, sideways (874×402) | works | works | falls back to flat, with a hint | works |
| Unfolded, upright (760×980) | works | works | falls back to flat, with a hint | works |
| Unfolded, sideways (980×760) | works | works | works as a laptop | works |

Not testable without the phone: how the tilt and face tracking feel in the hand, Safari's camera
permission on the iPhone Duo, the real fold and hinge sensors, and frame rate on the real GPU.

## Still to watch

- The flat tabletop map deliberately fills the screen, so the round edge is cut off on big screens.
- Fold and hinge detection relies on the screen size and the browser's viewport-segment support;
  if Safari on the Duo reports neither, half-folded stays flat.

# Round 4: labels, hologram on the real phone, easier controls

Reported from the iPhone Duo (Safari, unfolded, sideways): labels floating off the map, a black strip down the right,
half-folded refused, the pyramid running off the screen, tabletop zoomed right in, face tracking stuck on
"Looking for your face", and a panel that covered a third of the screen.

## What was broken, and why
- **Map stuck at an old size.** Safari can fire `resize` before the new size is known (rotating, unfolding, the
  address bar moving). The renderer kept the old size and, because `setSize` also wrote the canvas's CSS size, the
  map shrank and left a black strip. Labels are placed from `innerWidth`, so they no longer matched the drawn map.
  Fix: the canvas's CSS size is always 100%, `setSize(w,h,false)`, and the real size is checked every frame, on
  `orientationchange` (at 60, 250, 600 and 1200 ms) and on `visualViewport` resize. Every hologram mode lays out its
  views from the page size, so this also broke all of them.
- **Labels.** Each label is now placed above its pin, or hung below it, only where it stays inside the map's
  outline on screen and clear of other labels, stems, pins and the buttons; otherwise it is hidden. Stems are
  shorter on small maps.
- **Half-folded refused.** It needed the page to be at least 560 px tall; sideways in Safari the page is about
  484 px. It is now judged on the whole screen (an unfolded book-style foldable is nearly square).
- **Pyramid.** The cross filled the full height and the hint sat on top of the bottom view. The cross is now 94% of
  the short side, each view shows the whole map, and the hint sits beside the cross (sideways) or above it (upright).
- **Tabletop.** The map was 1.4 times the screen on purpose; it now fits on the screen.
- **Face tracking.** The detector read the camera video directly, which can give empty frames on iPhone. Frames are
  now copied into a small canvas first, and if no face is found after about four seconds on the GPU the detector
  switches to the CPU once. The camera is asked for after the motion prompt is answered, not in the same tap.
- **Motion prompt.** It was also asked on the first touch anywhere, with no reason shown. Now only the Hologram
  button asks, and a refusal is explained.

## Easier to use
- Hologram panel: three big mode cards with one line each, a short tip, Recenter and Turn off. Face tracking,
  depth, light, screen size and the check panel are under **More settings**. The panel closes itself a second
  after a mode is picked (Tabletop: after Flat or Half-folded); the Hologram button opens it again.
- The round buttons say what they are for five seconds when the app opens, on long press, hover and keyboard focus.
- Place rows that are wider than the screen fade at the edge and scroll the chosen place into view.

## Check panel
More settings, **Show check panel**, or add `?check` to the address. It shows the page and map sizes (and flags a
mismatch), rotation, fold, hologram mode, frame rate, where the eye position comes from, motion permission and
events, tilt angles, camera state with detector type, video size, frames and faces found, and the last errors.
**Copy** puts the text on the clipboard.

## Guggenheim Abu Dhabi
Opened to the public on Friday 11 December 2026 (Abu Dhabi Media Office and Department of Culture and Tourism
announcement; PBS NewsHour). Designed by Frank Gehry, in the Saadiyat Cultural District; 11,600 m² of indoor
galleries, the largest Guggenheim. Card, map subtitle and the Makhrut creature's notes updated. No freely licensed
photo of the finished building was found, so the card keeps the architect's model and says so.

## Testing limits
Playwright's WebKit build could not be downloaded here (its download hosts are blocked), so tests ran in Chromium
with an iPhone user agent, touch and the phone's sizes. Not testable without the phone: Safari itself, the motion
and camera prompts, real tilt and face tracking, the fold sensor and GPU frame rate. The check panel is for that.

# Round 5 (13 Dec 2026): calm glass look and fold features

Asked for: a calmer, more beautiful interface like a sleep-and-sounds app he showed in a screen video, and that
app's iPhone Duo fold features, researched and applied. Only the design ideas were taken; no name, text, images,
icons or layouts were copied.

## Research (what the fold app does)
- Its App Store notes say version 4.1.0 added iPhone Duo support and redesigned its screens for poses "closed,
  unfolded, seated, or standing"; 4.1.1 added a new transition when the phone is opened; 4.0.0 brought a glass
  design and a mode that follows the local time of day (apps.apple.com, Portal: Immersive Escapes).
- Stills from his video show: settings as a grid of large tiles under small headings (hinge transition, clear
  glass, hide controls automatically, keep the screen on, clock), a round photo with a serif title, a slim glass
  bar, and a thin icon rail on the edge.
- Apple's iPhone Duo developer stories (apple.com/newsroom, Oct 2026) and launch reviews (BGR) describe the same
  pattern: when half-open, content on the upright half and controls on the flat half, nothing on the fold.

## What changed
- **Type and glass.** Cormorant Garamond serif titles (SIL Open Font License, Google Fonts) with small spaced
  capitals above them ("Holo Atlas · Dubai"); a dimmed background behind open sheets.
- **Tool rail.** One glass capsule on the right edge; names show to its left. A new Settings button.
- **Places as round photos.** Each place in the bottom bar is a round photo with its name; the chosen one glows.
  Photos are square crops of the Wikimedia Commons photos already credited in About (photos/th 176 px,
  photos/hero 640 px); the credits there cover them.
- **Settings sheet.** Tiles under Screen and Fold: Hide controls (after 7 quiet seconds, any touch brings them
  back), Keep screen on (Wake Lock; always on in hologram), Clear glass, Local time (the city's own time under the
  title), Stand view (Auto when half-open, On, Off) and Unfold reveal. Saved on the phone.
- **Stand view.** Half-open like a laptop: the map lives on the upright half; the flat half shows the city's local
  time in large serif type with the date, and the style, place and region bars. The rail lies flat along the top.
- **Unfold reveal.** Opening the phone from folded shows the place's photo opening in a circle with its name for
  about two seconds, then the map.
- **Hologram panel.** Same tile style, serif heading, small section labels.
- Fixes found while testing: small labels in sheets were drawn at body size; the "drag to turn" hint could sit on
  the style bar; a sound start error when the phone refuses audio is now caught.

## Testing
Playwright's WebKit (the engine inside Safari) now installs here, so every layout was tested in it at his phone's
sizes: unfolded sideways (859 x 484 page), unfolded upright (604 x 760), folded upright (402 x 874) and folded
sideways (874 x 402): rail, place photos, bars, hologram panel, settings, card, auto-hide and wake, stand view,
unfold reveal and clear glass, with no overlaps and no page errors. Hologram modes and map labels were rechecked in
Chromium. Limits of this WebKit build on Linux: it has no camera (asking for one stops the page, so hologram tests
ran with face tracking off) and it doesn't draw glass blur, which Safari does. Still only on the phone: the fold
sensor, the camera, motion and real frame rate.

# Round 6 (15 Dec 2026): places by country, whole-city maps, fixes from the simulator tests

He tested round 5 in an iPhone Duo simulator (open, half-open and closed, both ways round) and then on iPhone 18
Pro, iPad Pro 13" and a MacBook (Chromium in-app browser), and asked for countries with a whole-city overview
that opens to its landmarks.

## Places: country, then city overview, then landmarks
- The top bar now lists countries: **Seychelles, South Africa, UAE**.
- The photo strip shows each city's overview with a small count badge. Tap the current overview to open or close
  its landmark views, which slide out in a tinted band beside it.
  - Seychelles: one overview, **Islands** (the whole group), opening to Mahé, Victoria, Praslin and La Digue.
    The city level is skipped because the country is the place.
  - South Africa: **Cape Town** (new 64 km map from Robben Island to Cape Point: City Bowl, Cape Point, Boulders,
    Constantia) and **Cape Winelands** (new 40 km map: Stellenbosch, Franschhoek, Paarl). These replace the old
    "Peninsula" view; the old Cape Town city view is now called City Bowl / Table Mountain.
  - UAE: **Dubai** (rebuilt as a 30 km whole-city map from Dubai Marina to Deira, with Downtown, Marina & Palm
    and Old Dubai under it) and **Abu Dhabi** (Corniche, Saadiyat, Yas, Grand Mosque).
- New maps use the same open data as before: Copernicus Sentinel-2 L2A (several cloud-free winter scenes
  blended per pixel so tile edges don't show), Copernicus DEM GLO-30, and Overture Maps buildings (Dubai only;
  Cape Town and the Winelands are mountain maps without buildings). Credits in About cover them.
- Overview photos are square crops of photos already credited (Table Mountain, False Bay, Simonsberg).

## Fixes from the iPhone Duo simulator (1 to 13)
1. City highlight stayed in the old place after rotating or folding: re-placed after every size change.
2. View strip jumped when Relief appeared: Relief now floats above the strip.
3. Open portrait: map fits in the width left of the tool rail, and tooltips no longer pop up on touch.
4. Cape Town labels crowded: labels keep clear of other pins.
5. Landscape: the map moves aside for the hologram panel.
6. Half-folded: bars hide, the tabletop fits the lower half, clearer hinge text.
7. Fifth Seychelles view cut off in portrait: narrower photo chips.
8. Relief text was pale: brighter and bolder.
9. Hologram status lines now agree and line up.
10. Hinge slider is labelled "Set hinge" so it doesn't read as a measurement.
11. Leaving Pyramid goes back to the mode used before it.
12. Green water in Dubai and Abu Dhabi: not a data problem (the Gulf is turquoise in the satellite image); a low
    evening sun tinted it. The water now takes less of the sun's colour, and the UAE water colours are bluer.
13. Long place names wrap onto two lines inside the strip.

## Fixes from iPhone 18 Pro, iPad Pro and MacBook (14 to 24)
14. Rail buttons did nothing after closing the guide or a card on touch. The controls were hiding themselves
    within a second or two of the guide or card closing, so the tap landed on the map. They now wait the full
    7 seconds after anything closes, and a tap on any button is finished by hand if the phone drops the click.
15. City names gone after leaving Pyramid: the bars are no longer set to invisible in Pyramid (only faded), and
    Safari is made to redraw them on the way out.
16. Old map under the new title while the next one loads: title and labels fade out until the new map rises.
17. iPhone sideways: the map uses the height between the style bar and the bottom bars and is about twice as big.
18. iPad sideways and Mac: the map fits between the top and bottom bars instead of running under them.
19. iPhone upright: all five Seychelles photos fit; the small heading never wraps; tooltips never show together
    on touch screens.
20. iPhone upright: the hologram panel is a sheet at the bottom and the map moves up above it.
21. Labels on iPad and Mac are larger; labels keep clear of other pins (Victoria / Morne Seychellois, Praslin /
    Vallée de Mai).
22. After the first touch the model stops turning by itself, so labels stay put under the finger.
23. Hologram text names the device: phone, tablet or, on a computer, mouse and camera wording; no motion-access
    message on a computer.
24. Mac Pyramid hint sits next to the pyramid, right-aligned, instead of at the far left edge.

# Round 7 (15 Dec 2026): simulator report fixes, geography audit, real colours

## Fixes from the round 6 simulator report (1 to 14)
1. False Bay looked like it floated: the glass pill had lost its pin and showed as an empty ring, over a sea that
   live mode lit as dusk. Bay, island and district names are now printed on the map itself in italic serif, with
   no pill, stem or pin; they are placed last and only where they sit wholly on the map. Live light now follows
   the real sun for each place (date, latitude, longitude, equation of time), so Cape Town is in daylight until
   its own sunset.
2. iPhone sideways: the looks become an icon rail on the left, countries sit top right beside the tools, relief
   sits in the bottom-right corner and the place strip runs alone along the bottom, so the map gets the middle.
   Labels may use any free part of the screen, not only the band around the map.
3. Labels after folding: tested open sideways, open upright, closed upright and back; labels stay on each time.
4. Duo open sideways: the map fills the width between the rails.
5. Duo closed sideways: relief moved off the map, countries moved to the top, the strip no longer covers the map.
6. Hologram panel in landscape: the map and strip keep to the left of it.
7. Hinge starts at 110°, the angle of a Duo standing half-open. Safari does not report the real angle.
8. Stand view on Auto now says when the browser cannot sense the fold and suggests On.
9. Pyramid hint sits right next to the pyramid, right-aligned.
10. Hologram sheet: Recenter and Turn off come straight after the title; the sheet is taller and paints as one
    layer, so scrolling leaves no ghost outline.
11. Island names (Praslin) are placed after pins and keep clear of stems.
12. Strip names stay on one line ("Grand Mosque", "Marina & Palm"); the current one scrolls into view.
13. Relief chip space is reserved, so the map rim and pins never sit under it or the strip.
14. Rail keeps clear of the map in portrait; the title stays while a new place loads; tablets get tablet wording.

## Geography audit
Every place pin (130 across 22 maps) was checked: pin against its source coordinates, map frame against the
projection (all maps within 0.1 m except peaks, which are moved to their true summit in the elevation model),
summit heights against the stated heights, and whether each pin sits inside its map.
Sources: Wikipedia coordinates for each place, Copernicus DEM GLO-30 for summits, Waymarking (Huguenot
Monument), Mapcarta / OpenStreetMap (Britannia Rock, Paarl).
Corrections:
- Huguenot Monument on the Winelands overview was 1.3 km east of the monument; moved to S 33°54.871 E 19°07.367.
- Simonsberg peak pin sat on the lower slope (730 m); moved to the summit (1,326 m in the 78 m grid, 1,390 m real).
- Paarl Rock pin sat 3 km south of the granite domes (263 m); moved to the domes on Paarl Mountain.
- Dubai overview: Ain Dubai fell outside the map and Dubai Marina sat on the rim. The map is rebuilt 34 km
  wide, centred on Al Quoz, so the city fills the map instead of The World islands, and the whole city from Bluewaters to the Gold Souk is inside.
Checked and correct: heights and dates on the cards (Burj Khalifa 828 m, Burj Al Arab 321 m, Princess Tower
413 m, Table Mountain 1,086 m, Morne Seychellois 905 m, Cape Point lighthouses 238 m and 87 m, and the rest).
Kept by design: relief is exaggerated on the big overviews (Seychelles ×3, Cape Town ×2, Winelands ×1.8) and
the Relief chip switches to true relief.

## Buildings in real colours
UAE maps already take facade colours and materials from Overture where mapped. Round 7 adds a landmark table
(meta.json `lm`) that every map applies, with each colour checked against a named source:
- Emirates Palace: red-sand stone (The National, "stone reflects the deep red sand of Al Ain").
- Atlantis The Palm: pink (WATG, "distinctive pink arched facade").
- Museum of the Future: stainless steel (Gulf News, "stainless steel and glass").
- Zayed National Museum: warm white (designboom, "warm-white exterior ... Saadiyat Island's sand").
- Burj Al Arab: white PTFE-coated fibreglass sail (e-architect).
- Castle of Good Hope: yellow walls (Cape Town Tourism, "yellow paint was originally chosen").
- Green Point Lighthouse: red and white (BYU Stowaway, "red and white candy stripes"); stripes are too fine for
  the model, so it shows white with a red top.
- Cape Town Stadium: pale glass and translucent mesh roof (Birdair).
- Groot Constantia: lime-plastered walls, thatch roof (The Heritage Portal).
- Victoria Clock Tower: silver (Atlas Obscura, "re-colored silver in 1935").
- Etihad Towers, Jumeirah Beach Hotel, Emirates Towers: glass and aluminium, location-matched as well as by name.
Guggenheim Abu Dhabi: no published description of the finished facade yet, so it keeps the neutral colour.

Later checks in round 7: the hologram panel in landscape no longer sits on the country switch or the places strip,
and the Pyramid hint sits beside the square on a sideways phone.

# R3.3 (29 Dec 2026): sharpness, offline maps, La Digue pin
- Sharpness: it dropped when the map ran slowly and never came back until a reload. It now returns once the map runs
  smoothly, and stays full when a softer picture would be no faster (Low Power Mode caps the frame rate).
- Offline: Settings has "Save all maps offline (75 MB)". Saved maps and photos survive new versions, the first place opened
  is saved too, and an update that arrives with a broken file no longer replaces a working copy.
  Clearing old versions now leaves other apps on the same address alone.
- La Digue pin on the islands overview moved about 1 km, onto Anse Source d'Argent (same coordinates as the La Digue map).

# R3.4 (29 Dec 2026): fixes from a desktop test of R3.3

Ten findings from a tester using a browser that draws 3D in software, at 1920x959. The new `tests/places.py` opens all 22 places at that size in Chromium and WebKit with the rise-up running, and reproduced the slow ones.

1. Marina & Palm stuck on the opening message: not reproduced (its files are sound and it opens in both engines, in every look). The app could wait for ever when one request, or the elevation worker, never answered. It now asks again after 30 s past every cache, does the elevation work itself after 15 s, and shows Retry after 2 minutes.
2. Anse Source d'Argent looked as if it was on the north coast: the pin was right, but La Digue opened looking from the north-east. It now opens from the south-west.
3. Pin names missing: the rise-up used at most 0.05 s of animation per frame, so at one frame every few seconds 3.6 s took minutes, and names only appear at its end. It now runs on real time.
4. Slow changes of look and place: same cause. Shadows are also redrawn less while frames are slow.
5. Fantasy left behind in Real: opening a place while the look was changing dropped the new look. The chosen look is now applied when the place arrives.
6. Pyramid hologram: removed on purpose in R3.1 (commit cef570c). Not brought back.
7. Journal: creatures are recorded by tapping them on the map. Names now appear on time, and tapping the creature or a pin's dot works too. The journal says so.
8. Loading words stayed in the page: cleared once the place is up, and the spoken message names the right place.
9. Hidden controls: moving the mouse brings them back, they stay while the mouse or keyboard is on them, and the first arrow key only wakes them.
10. Dark ellipse while loading: the empty table before the land rises. Shorter now that the rise-up keeps time.

Settings now shows the version.

# R3.5 (30 Dec 2026): four leftovers from the R3.4 retest

1. Names missing in City Bowl and Marina: names wait when they would overlap another. `tests/names.py` checks that every waiting name shows once its pin is chosen or the map is zoomed in. The hint pill used to cover names: it now slides to a clear spot, or waits when there is none.
2. City Bowl's heading was "Table Mountain". It is now "City Bowl & Table Mountain".
3. The opening "Loading satellite…" message was only faded out. It is now removed from the page.
4. Hidden controls let clicks through to the map until the mouse had moved. With a mouse they now stay clickable while hidden; on touch the first tap still only brings them back.

# R3.6 (30 Dec 2026): six points from a phone-size test of R3.5

The test ran in an in-app browser. In Safari on the real iPhone the maps draw. The new `tests/phone.py` uses a touch screen 390 px wide (360 and 430 too).

1. Black map in the in-app browser: that browser, not the app. If the map stays black after the simpler graphics mode has been tried, the app now says so and names a browser that works.
2. "Save all maps offline" missing: the button only shows where the browser can do it. Where it can't, Settings now says so.
3. Names under the place photos ran together: wider spacing, and a darker strip so they stay readable over a pale map.
4. Covered panels: the closed, invisible hologram panel still caught taps low on the screen, over the foot of Settings and the place photos. It no longer does. The check panel floated over everything too; it now hides while Settings or another panel is open, and on a phone it stands above the row of places. The hologram panel's light effect scrolled along with the rows as a pale patch; panels that scroll no longer have it.
5. Dubai Marina couldn't be tapped in Marina & Palm: it was only a name printed on the map, though it has its own card. It is now a pin, and so are Dubai Creek, Corniche and Saadiyat Beach in their own maps. A pin whose name waits for room now keeps its dot, so it can be seen and tapped. After a tap on a dot the map moves, and on a slow screen the browser's click could land on a neighbour's name and open that instead; such a late click is now ignored.
6. Hidden controls: a tap that lands while they fade (1.5 s) still works. After that the first touch only brings them back, so nothing is pressed unseen. Touch or mouse goes by the last one used.

# R3.7 (30 Dec 2026): two points from a phone-size test of R3.6

1. Dubai Marina still couldn't be tapped in a browser that doesn't draw the map: R3.6's own message, "This browser isn't drawing the 3D map", stood in the middle of the screen, right on top of that pin, and caught the taps. It now stands between the map and the controls and lets taps through. The unseen button of a waiting pin also sits on its dot now, so VoiceOver and anything else that taps the middle of a button hits the pin, and a finger whose lift was never reported no longer blocks later taps on dots.
2. The shade behind an opened group's places had such round corners that they cut through the last name ("Old Dubai"). It is squarer, with more room at the end.

# R4: a sun dial and a postcard

1. The Light button opens the sun dial: today's real path of the sun over the place, from midnight to midnight, with sunrise and sunset. Drag along it, use the arrow keys, play 24 hours in 48 seconds, or go back to Live. The chosen time is kept, also from place to place, and the clock on the main screen shows it with the words "Sun dial".
2. `sun.js` works out the sun's height and bearing for any place and moment. `tests/sun.js` holds it against PyEphem: within 0.05 degrees, and sunrise and sunset within 40 seconds. Before, Live kept the sun between 20 and 62 degrees up and its bearing was approximate; now it stands where it really is.
3. The light has no presets any more: colour and strength are blended from the sun's height, so nothing jumps. After dusk the sun fades out before a soft moonlight fades in from a fixed side. The moon is not the real moon. Older saved choices of day, sunset and night become 10:30, 25 minutes before that place's sunset, and 22:00.
4. Work while the dial moves: light and sky every frame, shadows at most about 10 times a second and never with the sun down, reflections 2 to 3 times a second and fewer around midday, when only the sun's place changes. Paper's drifting clouds and birds share the shadow limit (they went past it before); by moonlight their shadows move once a second. What is left over is done when the dial rests.
5. Fantasy keeps its own fixed light on Live and follows the sun once the dial is moved.
6. The postcard (in the dial and in Settings) draws the map once more without controls, names or hologram, 1200x1350 or 1500x1000, and stamps the place, coordinates, time, date and the map's sources. It is made on the device and goes nowhere until it is saved or shared.
7. `tests/dial.py` checks both at phone size, upright and sideways, in the three looks, with the hologram, half-open, on a desktop and in the simple graphics mode.
8. Fixed after an outside review (by Gemini, on 6f36ccb): a postcard always has the light and shadows of its own moment, shows no hologram glow or black sky, changes the canvas size only there and back, and a double tap makes one. In the app opened from an iPhone's home screen the download link is replaced by the share sheet, or by "Press and hold the picture to save it". Arrow keys on the dial's buttons no longer turn to another place, a screen reader hears "Fantasy light", the stamp uses Fantasy's own sky, and the first moonlight is no longer orange. Left as it was on purpose: Fantasy goes from its own fixed light to the real sun when the dial is first moved. A second look (on 8addc02) found four small things, also fixed: Paper redrew its faint moonlit shadows 10 times a second all night, names could stay half behind the open dial, the note about a map that can't draw reached into the dial when the hologram lifts it, and a picture that fails now always cleans up after itself.
9. Only a real iPhone or iPad can settle: speed while the day plays, the share sheet, saving from Safari and from the home screen app, VoiceOver, opening offline, a real fold.

# R4.1: a travel passport with backup

1. The landmark card now has Stamp visited (sets today's local date, which can be changed or cleared; removing the stamp keeps any note), Dream trip (a place can be both visited and a dream trip), and Add note (plain text, up to 500 characters, saved as you type). Creature cards hide these controls. Photo, description, credits and the Open in 3D button stay as before.
2. The journal pill keeps its creature count and opens the same sheet, now with two tabs: Field Journal (always shown first) and Travel Passport. The passport lists entries by country with All / Visited / Dream filters and an empty state. Tapping an entry opens that landmark on the map, switching from Fantasy to Real first. Back up and Restore live inside the tab with no new buttons on the main screen.
3. `passport.js` stores everything in one `localStorage` key (`atlas-passport`, version 1) keyed by landmark title so places like Burj Khalifa share one entry across both Dubai maps, along with view id, coordinates and last-changed time. It never uses Cache Storage (Terroir Atlas shares this origin) and never puts passport data in the web address.
4. Safety: missing or renamed landmarks stay listed with their saved name and no map link. Unreadable or newer-version stored data is never overwritten and is copied to `atlas-passport-raw` with a visible warning. Every write re-reads storage first and listens for the `storage` event so two tabs do not wipe each other. Storage-full failures are shown on screen without marking the change saved. After the first saved entry, `navigator.storage.persist()` is called and any refusal is ignored.
5. Backup offers a JSON file (`holo-atlas-passport-YYYY-MM-DD.json`) and a copyable UTF-8 safe base64url code (`HOLO1:<data>:<crc32>`), preserving Arabic, accents and emoji. In the iPhone home screen app it builds the `File` first, checks `navigator.canShare`, shares `.json`, falls back to `.txt`, and then to the copy code rather than a download link. Closing the share sheet is not an error and does not update Last backup. The tab notes plainly that clearing Safari's website data deletes the passport.
6. Restore accepts a `.json`/`.txt` file or a pasted code (ignoring whitespace), validates size (1 MB limit), format, version, checksum and every field before writing, rejects damaged, cut-off or newer-version backups without changing anything, warns on partly bad backups without silently shortening notes, previews new / unchanged / different counts, merges without deleting, defaults conflicts to keeping this device's version, offers Undo right after restoring, and renders every string with `textContent` and null-prototype maps (safe against HTML and `__proto__`).
7. Fixes for existing sheet behaviour: `textarea` is included in the modal Tab focus trap, `bindSwipe` ignores form fields and selectable notes/codes, text selection and at least 16 px font size are enabled on passport inputs, and `#card.editing` collapses the card photo and tracks `visualViewport` so notes remain visible above the phone keyboard.
8. Fixed after review (on `22cd8fb`):
   - **Fresh backup code & timestamps:** Copy code always re-reads storage, rebuilds the payload, updates the box and copies that fresh code (showing the lock message if locked); closing/resetting the tab hides the code panel, download confirmation, preview and reset confirmation. `backupFile()` re-reads storage first, and `markBackedUp(payload)` records `payload.exported` rather than the time when the share sheet closes, so edits made while sharing report changes since the last backup.
   - **Browser download confirmation:** A normal browser download no longer marks the passport backed up automatically. It shows "Download started. Check that the file is saved." with an "I have the file" button, and keeps the Blob URL alive until the next backup.
   - **Safe Undo & stale previews:** Restore snapshots record the resulting `updated` timestamp; Undo re-reads storage and refuses if anything changed since (clearing Undo without overwriting), and a successful Undo advances `updated` so a backup taken between Restore and Undo is flagged as out of date. Each preview stores its backup text and base `updated`; if storage changed before Restore, nothing is written and the preview rebuilds with a notice.
   - **Verified quarantine & recovery:** After writing `atlas-passport-raw`, the app reads it back and says "copied" only when it matches (otherwise reports failure). When only some stored entries are invalid, the valid entries render read-only while counting the unreadable ones and leaving storage untouched. Locked states show "Save the original text" (same share, download or copy routes) and "Start again" (disabled unless the raw copy is verified, requires a second confirmation, and never deletes `atlas-passport-raw`).
   - **Unsaved note safety & sync:** A failed note save keeps a dirty flag so redraws, `pageshow`, `visibilitychange` (when visible) and `storage` events never wipe typed text; the flag clears on a successful save or when opening another card. `syncFromStorage()` also runs on `pageshow` and `visibilitychange` to catch missed storage events.
   - **Accessibility, focus, dates, navigation & keyboard:** `#cpass` sets `aria-live="off"` and `#cpStat` has no live role and only updates text when changed (keeping `#srLive` spoken confirmations). Focus moves explicitly to Undo after Restore, to a visible restore button after Cancel or Undo, to `#cpStamp` after Remove stamp, to `#cpDate` after Clear date, and to `#passBakFile` after "I have the file". Dates before 1900 are refused (`min="1900-01-01"` and `validYmd`), half-typed/invalid years stay untouched while focused and revert on blur. `goToLandmark` waits for active/pending map loads and does not report "is not on this map" when a load fails. `visualViewport` now listens for `scroll` as well as `resize`. Per-place conflict cards in the restore preview show each version's visited status/date, dream trip flag and plain-text note with its own radio choice (defaulting to this device's version).
   - **Last small fixes (on `2985d0c`):** Open cards now redraw (`renderCard(false)`) whenever the passport is reloaded or restored (`setTab`, `backupFile`, `backupCode`, `previewRestore`, `applyRestore`, and stale `undoRestore`), keeping unsaved text via `noteDirty`. `onCard(m)` also preserves dirty unsaved text when re-opening the same landmark card. `resetGo` re-reads `atlas-passport` right before clearing and aborts with a notice if it no longer equals `lockRaw`. `#passResetConf` now reminds the user to save the original text first and clarifies that `atlas-passport-raw` cannot be opened by the app; the preview button reads "Restore" when no entries were skipped and "Restore valid entries" only when some were.
9. `tests/passport.py` checks all of the above in WebKit and Chromium at 390×844 and 844×390 (including fresh re-copy, stale Undo, restore→backup→Undo, share-in-flight edit, download-only vs confirm, storage full while typing and re-opening the same card, open-card redraw on restore, missed storage event + `pageshow`, stale preview, one invalid stored entry, failed raw copy, Start again + stale-lock guard + restore from saved raw text, share failure after `canShare`, focus landing, paste-box Escape/swipe, offline use, XSS, `__proto__`, and the home screen share path).
10. Only a real iPhone or iPad can settle: how the soft keyboard pushes the note field in Safari and the home screen app, native date-picker clearing, sharing a `.json` or `.txt` file through the iOS share sheet, clipboard permissions and long-press copying of the backup code, VoiceOver reading order across tabs and live announcements, and `navigator.storage.persist()` retention across days.
