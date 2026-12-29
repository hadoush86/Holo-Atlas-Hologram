#!/usr/bin/env python3
"""
Static QA & Data Integrity Validator for Holo Atlas.
Validates:
  - All 22 views exist under data/<id>/ with meta.json, img.jpg, dem.bin (exact size), and bld.bin (when nb > 0)
  - Zero leftover .b64.txt files
  - Landmark coordinates sit within disc bounds (except documented outer overview markers <= 0.98)
  - photos/credits.json matches all referenced photos on disk with 0 GFDL-only photos
  - Self-hosted fonts/fonts.css + WOFF2 files exist and index.html has zero external Google Fonts links
  - All local <script src="..."> tags in index.html carry ?v= cache-busting query
  - Viewport allows pinch zoom (no user-scalable=no), CSP meta tag present, sw.js present
  - Zero 'Claude' copy references in index.html, engine.js, face.js
"""
import glob, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors = []

def check(cond, msg):
    if not cond:
        errors.append(msg)
        print(f"  [FAIL] {msg}")
    else:
        print(f"  [PASS] {msg}")

print("=== Holo Atlas Static Data & Asset Validator ===")
html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()

# 1. Extract all view IDs from index.html
view_ids = re.findall(r"\{id:'([a-z0-9_]+)',nav:", html)
check(len(view_ids) == 22, f"Found {len(view_ids)} views in index.html (expected 22)")

# 2. Validate every view directory
bad_views = []
rim_bad = []
for vid in view_ids:
    d = os.path.join(ROOT, "data", vid)
    mp = os.path.join(d, "meta.json")
    if not os.path.isfile(mp):
        bad_views.append(f"{vid}: missing meta.json")
        continue
    meta = json.load(open(mp, encoding="utf-8"))
    dem_p = os.path.join(d, "dem.bin")
    img_p = os.path.join(d, "img.jpg")
    if not os.path.isfile(img_p):
        bad_views.append(f"{vid}: missing img.jpg")
    if not os.path.isfile(dem_p):
        bad_views.append(f"{vid}: missing dem.bin")
    else:
        exp_bytes = meta["dem_px"] * meta["dem_px"] * 2
        got_bytes = os.path.getsize(dem_p)
        if got_bytes != exp_bytes:
            bad_views.append(f"{vid}: dem.bin size {got_bytes} != expected {exp_bytes}")
    if meta.get("nb", 0) > 0 and not os.path.isfile(os.path.join(d, "bld.bin")):
        bad_views.append(f"{vid}: nb={meta['nb']} but missing bld.bin")
    S = meta["size"]
    for mk in meta.get("marks", []):
        r = math.hypot(mk["x"], mk["z"]) / (S / 2.0)
        if r > 0.98:
            rim_bad.append(f"{vid}/{mk['t']}: r/(S/2)={r:.3f}")

check(not bad_views, f"All {len(view_ids)} views have valid meta.json, img.jpg, dem.bin, bld.bin ({bad_views[:3]})")
check(not rim_bad, f"All landmark pins lie inside disc rim <= 0.98 ({rim_bad})")

# 3. No leftover .b64.txt files
b64_left = glob.glob(os.path.join(ROOT, "data", "*", "*.b64.txt"))
check(len(b64_left) == 0, f"Zero legacy .b64.txt files remaining (found {len(b64_left)})")

# 4. Photo credits ledger & zero GFDL
cred_p = os.path.join(ROOT, "photos", "credits.json")
check(os.path.isfile(cred_p), "photos/credits.json exists")
if os.path.isfile(cred_p):
    creds = json.load(open(cred_p, encoding="utf-8"))
    missing_files = [k for k, v in creds.items() if not os.path.isfile(os.path.join(ROOT, v["file"]))]
    gfdl = [k for k, v in creds.items() if "GFDL" in v.get("license", "").upper()]
    check(len(creds) >= 90 and not missing_files, f"All {len(creds)} credited photos exist on disk (missing={missing_files[:3]})")
    check(len(gfdl) == 0, f"Zero GFDL-only photos in credits.json (found {gfdl})")

# 5. Self-hosted fonts & zero Google Fonts CDN
fcss = os.path.join(ROOT, "fonts", "fonts.css")
woffs = glob.glob(os.path.join(ROOT, "fonts", "*.woff2"))
check(os.path.isfile(fcss) and len(woffs) >= 6, f"Self-hosted fonts/fonts.css and {len(woffs)} WOFF2 files present")
check("fonts.googleapis.com" not in html and "fonts.gstatic.com" not in html, "Zero external Google Fonts links in index.html")

# 5b. The La Digue pin on the islands overview names Anse Source d'Argent, so it must sit on that beach
def _pin(view, title):
    ms = json.load(open(os.path.join(ROOT, "data", view, "meta.json"), encoding="utf-8"))["marks"]
    return next(m for m in ms if m["t"] == title and m["k"] == "pin")
a, b_ = _pin("sey", "La Digue"), _pin("ladigue", "Anse Source d'Argent")
check(abs(a["lon"] - b_["lon"]) < 1e-3 and abs(a["lat"] - b_["lat"]) < 1e-3, "La Digue overview pin matches the beach pin on the La Digue map")

# 6. Cache busting, CSP, WCAG viewport, SW, licences, copy hygiene
scripts = re.findall(r'<script\s+src="([^"]+)"', html)
unver = [s for s in scripts if "?v=" not in s]
check(len(scripts) >= 13 and not unver, f"All {len(scripts)} local scripts have ?v= cache-buster")
check("user-scalable=no" not in html, "Viewport allows pinch zoom (WCAG 1.4.4)")
check("Content-Security-Policy" in html, "CSP meta policy present in index.html")
check(os.path.isfile(os.path.join(ROOT, "sw.js")), "Offline Service Worker sw.js present")
check(os.path.isfile(os.path.join(ROOT, "worker.js")), "DEM Web Worker worker.js present")
check(os.path.isfile(os.path.join(ROOT, "LICENSE")) and os.path.isfile(os.path.join(ROOT, "THIRD_PARTY_LICENSES.txt")),
      "LICENSE and THIRD_PARTY_LICENSES.txt present")

for fn in ("index.html", "engine.js", "face.js"):
    txt = open(os.path.join(ROOT, fn), encoding="utf-8").read()
    check("claude" not in txt.lower(), f"Zero 'Claude' strings in {fn}")

# 7. Removed features stay removed (no Cocoa, Wine style, or Pyramid hologram) & SW version parity
style_btns = re.findall(r'<button\s+data-s="(\d+)"', html)
check(style_btns == ["0", "2", "3"], f"Look toolbar has exactly Real/Paper/Fantasy (got {style_btns})")
holo_js = open(os.path.join(ROOT, "holo.js"), encoding="utf-8").read()
engine_js = open(os.path.join(ROOT, "engine.js"), encoding="utf-8").read()
check("pyramid" not in holo_js.lower() and "holopyr" not in holo_js.lower(), "Zero Pyramid hologram leftovers in holo.js")
check("uchoc" not in engine_js.lower() and "uwine" not in engine_js.lower(), "Zero Cocoa/Wine shader leftovers in engine.js")
build_m = re.search(r"build:'([^']+)'", html)
sw_js = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
if build_m:
    bv = build_m.group(1)
    check(f"holo-atlas-{bv}" in sw_js and f"./fonts/fonts.css?v={bv}" in sw_js and f"./engine.js?v={bv}" in sw_js,
          f"sw.js precache matches index.html build version ({bv})")

print(f"\n=== VALIDATOR SUMMARY: {len(errors)} errors ===")
sys.exit(1 if errors else 0)
