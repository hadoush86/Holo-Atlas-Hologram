#!/usr/bin/env python3
"""
Holo Atlas End-to-End QA Suite (Playwright WebKit) — R1 + R2 + R3 Gates.
Run via: npm run test:e2e  (or: python3 -u tests/e2e.py [screenshot_dir])
"""
import http.server, socketserver, threading, os, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT_DIR = sys.argv[1] if len(sys.argv) > 1 else None
if SHOT_DIR:
    os.makedirs(SHOT_DIR, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=ROOT, **kw)
    def log_message(self, *a): pass

srv = socketserver.TCPServer(("127.0.0.1", 0), Quiet)
threading.Thread(target=srv.serve_forever, daemon=True).start()
port = srv.server_address[1]

HOOK = r"""
(() => {
  window.__DIAG = { shaderErrs: [], programErrs: [], fboBad: [], cspViolations: [] };
  document.addEventListener('securitypolicyviolation', e => {
    window.__DIAG.cspViolations.push(e.violatedDirective + ': ' + e.blockedURI);
  });
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, attrs) {
    if (window.__FORCE_WGL1 && type === 'webgl2') return null;
    if (type.includes('webgl')) attrs = Object.assign({}, attrs, { preserveDrawingBuffer: true });
    const gl = orig.call(this, type, attrs);
    if (!gl || !type.includes('webgl') || gl.__h) return gl;
    gl.__h = true;
    const origExt = gl.getExtension.bind(gl);
    if (window.__BLOCK_FLOAT) gl.getExtension = n => /float/i.test(n) ? null : origExt(n);
    const oc = gl.compileShader.bind(gl);
    gl.compileShader = s => { oc(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) window.__DIAG.shaderErrs.push((gl.getShaderInfoLog(s)||'').slice(0,200)); };
    const ol = gl.linkProgram.bind(gl);
    gl.linkProgram = p => { ol(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) window.__DIAG.programErrs.push((gl.getProgramInfoLog(p)||'').slice(0,200)); };
    if (this.id === 'c') window.__GL = gl;
    return gl;
  };
})();
"""

failures = []
def check(cond, msg):
    print(f"  [{'PASS' if cond else 'FAIL'}] {msg}")
    if not cond:
        failures.append(msg)

def sample_pixels(pg):
    return pg.evaluate(r"""() => {
      const gl = window.__GL;
      if (!gl) return { noGl: true, lit: 0, litNonVoid: 0 };
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const buf = new Uint8Array(4);
      let lit = 0, litNonVoid = 0, total = 0, sR = 0, sG = 0, sB = 0;
      for (let gy = 1; gy <= 5; gy++) for (let gx = 1; gx <= 5; gx++) {
        gl.readPixels((w * gx / 6)|0, (h * gy / 6)|0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        total++; sR += buf[0]; sG += buf[1]; sB += buf[2];
        if (buf[0] > 8 || buf[1] > 8 || buf[2] > 8) lit++;
        if ((buf[0] - 2) > 14 || (buf[1] - 6) > 14 || (buf[2] - 13) > 14) litNonVoid++;
      }
      return {
        lit, litNonVoid, avgRGB: [+(sR/total).toFixed(1), +(sG/total).toFixed(1), +(sB/total).toFixed(1)],
        diag: window.__DIAG,
        info: window._atlas && _atlas.renderInfo ? _atlas.renderInfo() : null,
        checkTxt: window.HOLO && HOLO.check ? HOLO.check() : ''
      };
    }""")

# controls stay visible in tests: by design they rest after 7 quiet seconds, which a slow runner reaches between steps
def open_page(p, qs="?debug&fast", init="", vp=None, dpr=2):
    vp = vp or {"width": 390, "height": 844}
    b = p.webkit.launch()
    ctx = b.new_context(viewport=vp, device_scale_factor=dpr, is_mobile=(min(vp["width"], vp["height"]) < 600), has_touch=(min(vp["width"], vp["height"]) < 600))
    pg = ctx.new_page()
    pg.add_init_script("localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-set','{\"rest\":0}');\n" + init + "\n" + HOOK)
    errs, reqs = [], []
    pg.on("pageerror", lambda e: errs.append("PAGEERR: " + str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("request", lambda r: reqs.append(r.url))
    pg.goto(f"http://127.0.0.1:{port}/index.html{qs}", wait_until="domcontentloaded")
    pg.wait_for_function("() => window._atlas && _atlas.ready()", timeout=25000)
    pg.wait_for_timeout(400)
    return b, pg, errs, reqs

with sync_playwright() as p:
    # 1. Binary .bin + Worker + CSP + Self-Hosted Fonts + SW + WebGL1 + No-Float Guards
    print("=== E2E GATE 1: Binary .bin, Worker, Self-Hosted Fonts, CSP & WebGL Guards ===")
    b, pg, errs, reqs = open_page(p, "?debug&fast#sey", dpr=3)
    r = sample_pixels(pg)
    bin_reqs = [u for u in reqs if u.endswith(".bin")]
    b64_reqs = [u for u in reqs if ".b64.txt" in u]
    ext_reqs = [u for u in reqs if not u.startswith(f"http://127.0.0.1:{port}/") and not u.startswith("data:") and not u.startswith("blob:")]
    check(len(bin_reqs) >= 1 and len(b64_reqs) == 0, f"Binary .bin loaded cleanly ({len(bin_reqs)} .bin, {len(b64_reqs)} .b64.txt)")
    check(len(ext_reqs) == 0, f"Zero external network requests (self-hosted fonts & libs; ext={ext_reqs})")
    check(len(r["diag"]["cspViolations"]) == 0, f"Zero CSP violations (got {r['diag']['cspViolations']})")
    check(len(errs) == 0 and r["lit"] >= 15, f"Initial Seychelles render healthy ({r['lit']}/25, errs={errs[:2]})")
    sw_ok = pg.evaluate("() => 'serviceWorker' in navigator ? navigator.serviceWorker.getRegistrations().then(r => r.length) : -1")
    check(sw_ok != 0, f"Service Worker API checked cleanly (registrations={sw_ok})")
    b.close()

    # Forced WebGL1 & No-Float FBO
    b, pg, errs, _ = open_page(p, "?debug&fast#sey", "window.__FORCE_WGL1=true;")
    r = sample_pixels(pg)
    check(len(r["diag"]["shaderErrs"]) == 0 and len(r["diag"]["programErrs"]) == 0 and r["lit"] >= 15,
          f"WebGL1 compiles & renders non-black ({r['lit']}/25)")
    b.close()

    b, pg, errs, _ = open_page(p, "?debug&fast&bloom#sey", "window.__BLOCK_FLOAT=true;")
    r = sample_pixels(pg)
    fbo_e = [e for e in errs if "Framebuffer is incomplete" in e or "INVALID_" in e]
    check(len(fbo_e) == 0 and r["lit"] >= 15, f"No-float WebGL2 + ?bloom falls back cleanly ({r['lit']}/25, fboErrs={len(fbo_e)})")
    b.close()

    # 2. Safe Mode Watchdog + Retry UI
    print("\n=== E2E GATE 2: Safe-Render Watchdog & Load Retry Alert ===")
    sim_black = r"""
    (() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(t, a) {
        const gl = orig.call(this, t, a);
        if (gl && this.id === 'c' && !gl.__sb) {
          gl.__sb = true;
          const rp = gl.readPixels.bind(gl);
          gl.readPixels = function(x,y,w,h,f,ty,buf){ rp(x,y,w,h,f,ty,buf); if (!window.__SIM_OFF && buf && buf.fill) buf.fill(0); };
        }
        return gl;
      };
    })();
    """
    # fixed daylight: by design the check is off at night, so with the real sky this only passed before sunset in Seychelles
    b, pg, _, _ = open_page(p, "?debug&fast#sey", sim_black)
    pg.evaluate("() => _atlas.tod('day')")
    # a slow runner draws few frames, so wait for the watchdog itself instead of a fixed time
    try: pg.wait_for_function("() => _atlas.renderInfo().safe", timeout=10000)
    except Exception: pass
    pg.evaluate("() => { window.__SIM_OFF = true; }")
    wd = pg.evaluate("() => _atlas.renderInfo()")
    check(wd["safe"] is True and wd["safeReason"] == "black-frame" and wd["pr"] == 1,
          f"Watchdog detects black frame and escalates to Safe Mode ({wd})")
    b.close()

    # 3. 3 Styles, 5 Destinations, Memory Bounds, Single-Tap Card, Compass, Field Journal, Persistence, Penguins
    print("\n=== E2E GATE 3: Styles, Regions, Taps, Compass, Field Journal, Persistence & Penguins ===")
    b, pg, errs, _ = open_page(p, "?debug&fast#sey", dpr=3)
    style_ids = pg.evaluate("() => [...document.querySelectorAll('#style button[data-s]')].map(b => b.dataset.s)")
    check(style_ids == ["0", "2", "3"], f"#style shows only Real/Paper/Fantasy (got {style_ids})")
    for st, nm in [(2, "paper"), (3, "fantasy"), (0, "real")]:
        pg.evaluate(f"_atlas.style({st})")
        pg.wait_for_timeout(300)
        rs = sample_pixels(pg)
        check(rs["lit"] >= 12, f"Style {nm} renders non-black ({rs['lit']}/25)")

    # Rapid style-switch mid-collapse must land on final clicked style (Fantasy)
    pg.click("#style button[data-s='2']")
    pg.wait_for_timeout(80)
    pg.click("#style button[data-s='3']")
    pg.wait_for_timeout(1100)
    final_st = pg.evaluate("() => document.querySelector('#style button[aria-pressed=\"true\"]')?.dataset.s")
    check(final_st == "3", f"Rapid Paper->Fantasy switch lands cleanly on Fantasy (got data-s={final_st})")
    pg.evaluate("_atlas.style(0)")
    pg.wait_for_timeout(250)

    # Gesture hint retains .gl Liquid Glass class when shown
    hint_gl = pg.evaluate("() => document.querySelector('#hint').classList.contains('gl')")
    check(hint_gl, "#hint retains .gl Liquid Glass class")

    # Single-tap landmark (wait for labels to project after Fantasy->Real switch)
    pg.wait_for_function("""() => [...document.querySelectorAll('#labels .lb:not(.hid):not(.area) button')].some(b => {
      const r = b.getBoundingClientRect();
      return r.width > 10 && r.left > 20 && r.right < innerWidth - 60 && r.top > 180 && r.bottom < innerHeight - 180;
    })""", timeout=5000)
    lbl_t = pg.evaluate("""() => {
      for (const b of document.querySelectorAll('#labels .lb:not(.hid):not(.area) button')) {
        const r = b.getBoundingClientRect();
        if (r.width > 10 && r.left > 20 && r.right < innerWidth - 60 && r.top > 180 && r.bottom < innerHeight - 180)
          return { text: b.textContent.replace('›','').trim(), x: r.left + r.width/2, y: r.top + r.height/2 };
      }
      return null;
    }""")
    check(lbl_t is not None, f"Visible landmark label found ({lbl_t})")
    if lbl_t:
        pg.touchscreen.tap(lbl_t["x"], lbl_t["y"])
        pg.wait_for_timeout(400)
        cs = pg.evaluate("() => ({ on: document.querySelector('#card').classList.contains('on'), title: document.querySelector('#cn').textContent.trim() })")
        check(cs["on"] and cs["title"] == lbl_t["text"], f"Single tap opened exact card ({lbl_t['text']} -> {cs})")
        pg.click("#x")
        pg.wait_for_timeout(250)

    # Compass rotation
    pg.evaluate("_atlas.cam.az = 1.57")
    pg.wait_for_timeout(550)
    ctf = pg.evaluate("() => document.querySelector('#compass svg').style.transform")
    check("rotate(" in ctf and ctf != "rotate(0deg)", f"Compass rotates with camera ({ctf})")

    # Field Journal 100 creatures
    pg.click("#hunt")
    pg.wait_for_timeout(300)
    ji = pg.evaluate("() => ({ on: document.querySelector('#jourS').classList.contains('on'), n: document.querySelectorAll('#jourGrid .jitem').length })")
    check(ji["on"] and ji["n"] == 100, f"Field Journal opens from Real mode with 100 creatures ({ji})")
    pg.click("#jourX")
    pg.wait_for_timeout(200)

    # View switches + Dubai Marina Paper reclaimed-land check + Boulders penguins + persistence
    for vid in ["dxb", "marina", "abu", "capetown", "winelands", "boulders"]:
        pg.evaluate(f"_atlas.go('{vid}')")
        pg.wait_for_function("() => window._atlas && _atlas.ready()", timeout=25000)
        if vid == "marina":
            pg.evaluate("_atlas.style(2)")
        pg.wait_for_timeout(300)
        rv = sample_pixels(pg)
        check(rv["lit"] >= 12, f"View {vid}{' (Paper)' if vid == 'marina' else ''} renders non-black ({rv['lit']}/25)")
        if vid == "marina":
            pg.evaluate("_atlas.style(0)")
    ls_p = pg.evaluate("() => ({ ls: localStorage.getItem('atlas-place'), hash: location.hash })")
    check(ls_p["ls"] == "boulders" and ls_p["hash"] == "#boulders", f"Place persisted ({ls_p})")
    check(len(errs) == 0, f"0 console/page errors across Gate 3 (errs={errs[:2]})")
    b.close()

    # 4. Hologram 2.0 (Window & Tabletop only; no Pyramid) + Extreme Tilt, Close Zoom & 360-deg Rotation Stress Test
    print("\n=== E2E GATE 4: Hologram 2.0 & Extreme Tilt/Rotation Stress Test ===")
    b, pg, errs, _ = open_page(p, "?debug&fast#sey", "localStorage.setItem('atlas-style','5');localStorage.setItem('atlas-holom3','pyramid');localStorage.setItem('atlas-tod','day');", dpr=3)
    mig_st = pg.evaluate("() => document.querySelector('#style button[aria-pressed=\"true\"]')?.dataset.s")
    check(mig_st == "0", f"Saved Wine style ('5') migrates cleanly to Real ('0') (got {mig_st})")
    pg.click("#holo")
    pg.wait_for_timeout(600)
    holo_modes = pg.evaluate("""() => ({
      bar: [...document.querySelectorAll('#holoBar button[data-m]')].map(b => b.dataset.m),
      panel: [...document.querySelectorAll('#holoP .mc button[data-m]')].map(b => b.dataset.m),
      active: document.querySelector('#holoBar button[aria-pressed="true"]')?.dataset.m
    })""")
    check(holo_modes["bar"] == ["window", "table"] and holo_modes["panel"] == ["window", "table"] and holo_modes["active"] == "window",
          f"Hologram has Window & Tabletop only and migrates saved 'pyramid'->'window' ({holo_modes})")
    rh1 = sample_pixels(pg)
    check(rh1["litNonVoid"] >= 4, f"Hologram 3D Window renders non-VOID ({rh1['litNonVoid']}/25)")
    pg.click("#holoBar button[data-m='table']")
    pg.wait_for_timeout(450)
    bad_t = []
    for dx, dy, az in [(0, -0.5, 0.8), (0, -1.5, 3.1), (-1.5, -1.2, 4.7), (1.5, 1.4, 5.5)]:
        pg.evaluate(f"() => {{ _atlas.cam.az = {az}; _atlas.head({dx}, {dy}, 380); }}")
        pg.wait_for_timeout(220)
        rt = sample_pixels(pg)
        si = pg.evaluate("() => window.HOLO && HOLO.stageInfo ? HOLO.stageInfo : null")
        if rt["litNonVoid"] < 4 or not si or si["eyeMm"][1] < 80:
            bad_t.append((dx, dy, az, rt["litNonVoid"], si))
    check(len(bad_t) == 0, f"Tabletop extreme tilt & rotation sweep has 0 black frames (bad={bad_t})")
    pg.click("#holoBar button[data-m='window']")
    pg.wait_for_timeout(350)
    pg.evaluate("() => { _atlas.cam.dist = 0.35; _atlas.head(1.5, -1.5, 380); }")
    pg.wait_for_timeout(260)
    rw = sample_pixels(pg)
    check(rw["litNonVoid"] >= 4, f"3D Window close-zoom (d=0.35) extreme tilt renders non-VOID ({rw['litNonVoid']}/25)")
    # Change lighting while in hologram, then exit -> background restores cleanly without error
    pg.click("#tod")
    pg.evaluate("() => _atlas.dial(1080)")
    pg.wait_for_timeout(150)
    pg.click("#holoBar .off")
    pg.wait_for_timeout(300)
    rx = sample_pixels(pg)
    check(rx["lit"] >= 15 and len(errs) == 0, f"Exiting Hologram after TOD change restores sky cleanly ({rx['lit']}/25, errs={errs[:2]})")
    b.close()

    # 5. WCAG 2.2 AA (Keyboard 3D Controls, Modal Focus Trap, Layered Escape & Return Focus) + Landscape/Foldable
    print("\n=== E2E GATE 5: WCAG 2.2 AA (Keyboard, Focus Trap, Layered Escape) & Landscape/Foldable ===")
    b, pg, errs, _ = open_page(p, "?debug&fast#sey", vp={"width": 1280, "height": 800}, dpr=1)
    # Keyboard orbit & zoom on focused canvas
    pg.focus("#c")
    c0 = pg.evaluate("() => ({ az: _atlas.cam.az, dist: _atlas.cam.dist })")
    pg.keyboard.press("ArrowRight")
    pg.keyboard.press("+")
    pg.wait_for_timeout(200)
    c1 = pg.evaluate("() => ({ az: _atlas.cam.az, dist: _atlas.cam.dist })")
    check(c1["az"] != c0["az"] and c1["dist"] < c0["dist"], f"Keyboard ArrowRight/+ orbits & zooms canvas ({c0} -> {c1})")
    pg.keyboard.press("r")
    try: pg.wait_for_function("() => /north/i.test(document.querySelector('#srLive').textContent)", timeout=5000)
    except Exception: pass
    sr = pg.evaluate("() => document.querySelector('#srLive').textContent")
    check("north" in sr.lower(), f"Keyboard 'R' resets north & announces via #srLive ({sr!r})")

    # Layered Escape: open landmark card, then open Settings; 1st Escape closes Settings only, 2nd closes card
    pg.evaluate("() => { const b = document.querySelector('#labels .lb:not(.hid):not(.area) button'); b && b.click(); }")
    pg.wait_for_timeout(300)
    pg.focus("#set")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(250)
    in_set = pg.evaluate("() => document.querySelector('#setS').contains(document.activeElement)")
    check(in_set, "Opening Settings moves focus inside #setS")
    # Press Shift+Tab on first focusable -> must wrap to last focusable inside #setS!
    pg.keyboard.press("Shift+Tab")
    pg.wait_for_timeout(100)
    still_in = pg.evaluate("() => document.querySelector('#setS').contains(document.activeElement)")
    check(still_in, "Shift+Tab focus trap stays inside #setS")
    # Share button exists inside Settings
    check(pg.locator("#setShare").is_visible(), "Share place button is visible in Settings")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    esc1 = pg.evaluate("() => ({ set: document.querySelector('#setS').classList.contains('on'), card: document.querySelector('#card').classList.contains('on'), focusId: document.activeElement && document.activeElement.id })")
    check(not esc1["set"] and esc1["card"] and esc1["focusId"] == "set", f"1st Escape closes Settings only, restores focus to #set, keeps card ({esc1})")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    card_after = pg.evaluate("() => document.querySelector('#card').classList.contains('on')")
    check(not card_after, "2nd Escape closes underlying landmark card")
    b.close()

    # Landscape 844x390 & Unfolded 768x884
    b, pg, _, _ = open_page(p, "?debug&fast#sey", vp={"width": 844, "height": 390}, dpr=2)
    ls = pg.evaluate("""() => {
      const s = document.querySelector('#style').getBoundingClientRect();
      const h = document.querySelector('#hunt').getBoundingClientRect();
      return { folded: document.body.classList.contains('folded'), short: document.body.classList.contains('short'),
               overlap: !(h.right <= s.left || h.left >= s.right || h.bottom <= s.top || h.top >= s.bottom) };
    }""")
    check(ls["folded"] and ls["short"] and not ls["overlap"], f"Landscape 844x390 folded+short with 0 overlap ({ls})")
    b.close()

    b, pg, _, _ = open_page(p, "?debug&fast#sey", vp={"width": 768, "height": 884}, dpr=2)
    check(not pg.evaluate("() => document.body.classList.contains('folded')"), "Unfolded 768x884 detected as unfolded")
    b.close()

    # R3.3: sharpness recovers, every map can be saved, saved maps open with the server gone
    print("=== E2E GATE R3.3: Sharpness recovery & offline maps ===")
    b, pg, errs, _ = open_page(p, "?debug&fast#sey")
    sh = pg.evaluate("""() => {
      const run = (f, n) => { const s = { good: 0, wait: 3, hold: 0, from: 0, raised: 99 }; let p = 1.5; for (let k = 0; k < n; k++) p = _atlas.nextSharp(s, p, 1.5, f(k)); return p; };
      return { slowThenFast: run(k => k < 5 ? 25 : 60, 30), capped30: run(() => 30, 10), dropped: run(() => 25, 1) };
    }""")
    check(sh["slowThenFast"] == 1.5 and sh["capped30"] == 1.5 and sh["dropped"] == 1.25, f"Sharpness drops when slow and comes back ({sh})")
    pg.wait_for_function("() => navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000)
    pg.evaluate("() => document.querySelector('#set').click()")
    pg.wait_for_timeout(400)
    check(pg.locator("#setOffline").is_visible(), "Save all maps button is visible in Settings")
    if SHOT_DIR: pg.screenshot(path=os.path.join(SHOT_DIR, "r33_settings.png"))
    pg.evaluate("() => document.querySelector('#setOffline').click()")
    pg.wait_for_function("() => document.querySelector('#setOffline').textContent === 'All maps saved offline'", timeout=120000)
    srv.shutdown(); srv.server_close()
    pg.goto(f"http://127.0.0.1:{port}/index.html?debug&fast#mosque", wait_until="domcontentloaded")
    pg.reload(wait_until="domcontentloaded")
    pg.wait_for_function("() => window._atlas && _atlas.ready()", timeout=30000)
    pg.wait_for_timeout(400)
    r = sample_pixels(pg)
    check(r["lit"] >= 15 and "Sheikh Zayed Grand Mosque" in pg.evaluate("() => _atlas.marks().join()"), f"A place never opened before draws with the server gone ({r['lit']}/25)")
    b.close()

try: srv.shutdown()
except Exception: pass
print(f"\n=== E2E SUMMARY: {len(failures)} failures ===")
for f in failures:
    print("  - " + f)
sys.exit(1 if failures else 0)
