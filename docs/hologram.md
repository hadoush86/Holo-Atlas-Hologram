# Hologram modes

Holo Atlas fakes a hologram with **head-coupled perspective** (also called "fish-tank VR"): the map is
redrawn every frame from where your eye actually is, so the screen behaves like a window or a glass
box with a solid model inside. It is the technique behind the dual-screen prototypes (Duo-Gram,
HoloFold and similar demos). The code is in `holo.js`; face tracking is in `face.js`.

Open it with the hologram button (the cube icon). The first tap turns it on and opens the panel; later
taps open and close the panel.

## Modes

| Mode | What it does | Best for |
| --- | --- | --- |
| **Window** | The whole screen is a window into a box. The map sits just behind the glass inside a faint grid room, so the room's walls slide against the frame as you move. | Any phone, tablet or laptop |
| **Fold stage** | Two screens, two projections. Half-open like a small laptop: the bottom half is the **floor** (the map stands on it), the top half is the **back wall**, and the grid floor carries on behind the hinge. In book posture (screens side by side) the two halves are two walls in a V and the map sits in the corner behind them. | Surface Duo, Galaxy Z Fold, other foldables |
| **Pyramid** | Four views around the screen centre, each rotated and mirrored for a clear plastic Pepper's-ghost pyramid laid point-down on the screen. Black background, no labels. | Phone lying flat, dark room |

Panel options: hinge angle (60° to 180°, default 100°), **simulate fold** (splits any screen top/bottom
or side by side so the fold stage can be tried on a normal phone or desktop), **head tracking** (asks
for the front camera only when you tick it), hologram light effects, **Recenter**, distance calibration
("I'm 35 cm away") and screen size (pixels per millimetre with an on-screen 5 cm ruler). Choices are
saved on the device under `<key>-holo*` in localStorage.

## The maths

### Eye position

`face.js` runs MediaPipe's BlazeFace detector on the front camera and takes the two eye keypoints.

- **Distance.** The eyes' separation in the image, `s` (as a fraction of the image width), is turned
  into a distance with the pinhole model: `D = IPD / (2·tan(FOV/2)·s)`, using the adult average
  interpupillary distance (63 mm) and an assumed camera field of view (64° across the long side of the
  image, scaled for portrait video). "I'm 35 cm away" rescales this for your face and camera.
- **Direction.** The midpoint between the eyes gives the head's angle from the camera axis,
  `tan θx = 2·tan(FOV/2)·(x − x0)`, relative to a baseline that settles in the first 1.5 s
  (Recenter resets it) and drifts slowly afterwards.
- **Smoothing.** Each signal goes through a One Euro filter: heavy smoothing when the head is still,
  little lag when it moves.

The eye is then placed at distance `D` from the screen (or from the stage centre) along the measured
direction. Without a camera, device tilt or the mouse moves the eye instead, at an assumed 33 cm
(touch screens) or 55 cm (desktop).

### Physical screens

Each screen segment is a rectangle in millimetres, using CSS pixels ÷ pixels-per-mm (6.3 px/mm on
phones, 3.78 on desktops, adjustable). For the laptop posture, with the hinge as the x axis and hinge
angle θ:

- floor point at screen position (u, d): `(u, 0, d)`
- wall point at height a above the hinge: `(u, a·sin θ, a·cos θ)`

For book posture each wall is rotated by ±θ/2 about the vertical hinge. Segment rectangles come from
`window.viewport.segments`, the older `getWindowSegments()`, or the CSS `env(viewport-segment-*)`
variables (read with a hidden probe element), and the posture from the Device Posture API
(`navigator.devicePosture`, `(device-posture: folded)`). Turning the phone half-open while hologram
mode is on switches to the fold stage automatically. Browsers don't expose the hinge angle itself, so
the angle comes from the slider (180° when the posture reports "continuous").

The stage is then scaled into the world so the map fills the floor segment, and turned by the map's
compass heading, so dragging still rotates the map and pinching still zooms.

### Kooima's generalised perspective projection

For each screen, with corners `pa` (lower left), `pb` (lower right), `pc` (upper left) and eye `pe`:

```
vr = normalize(pb − pa)     vu = normalize(pc − pa)     vn = normalize(vr × vu)
va = pa − pe   vb = pb − pe   vc = pc − pe   d = −(va · vn)
left = (vr·va)·n/d   right = (vr·vb)·n/d   bottom = (vu·va)·n/d   top = (vu·vc)·n/d
```

The camera sits at the eye, is rotated into the screen's basis (vr, vu, vn), and gets the asymmetric
frustum `(left, right, bottom, top, near, far)`. Points on the screen surface stay put whatever the eye
does; points behind it move against the frame, and points in front of it move with you. In the fold
stage the floor and wall use the same eye, so the map looks continuous across the hinge.

Both segments are drawn into the post-processing target with a scissor per segment, so bloom and the
colour grade still apply. Map labels are projected through whichever segment shows them.

### Pyramid

Four square cells sit around the centre (a 3 × 3 grid with an empty middle). Each is the map seen
from one side (0°, 90°, 180°, 270°) at a low elevation, rotated so its "up" points away from the
centre. Because a reflection flips the image, each view is rendered mirrored (the scene is drawn with
x scaled by −1 and the camera mirrored to match, so face culling stays correct), and the plastic
pyramid flips it back.

## The hologram look

When "Hologram light" is on: a cyan light wash and Fresnel edge glow on buildings and terrain
(appended to the standard materials' shaders), a light column rising from the table rim, dust drifting
in the light, and a post pass with fine scanlines, interference shimmer, a slow scan band, slight
chromatic fringe and an occasional flicker. It is turned down for the Paper and Cocoa styles so their
colours still read, and the moving parts stop when the system asks for reduced motion (the idle
camera sway stops too).

## Limits

- It is **motion parallax for one viewer**, not a light field. Only the tracked eye (the midpoint
  between both eyes) sees correct perspective; anyone else sees a skewed image. There is no stereo, so
  depth comes from movement, not from each eye seeing a different picture.
- Distance relies on an average IPD and an assumed camera field of view, so it can be off by 10 to 20 %
  until calibrated. Screen size is an estimate until set with the ruler.
- The hinge angle can't be read on the web, so it is set by hand.
- The camera's position relative to the screen isn't known; Recenter treats your current head position
  as straight ahead.
- The Claude app's viewer blocks the camera, so face tracking needs the page opened on its own
  (Safari or Chrome over HTTPS). Tilt and mouse still work everywhere.
- Fold stage and pyramid render the scene two or four times per frame; the adaptive resolution drops
  the pixel ratio on slower phones to keep it smooth.
