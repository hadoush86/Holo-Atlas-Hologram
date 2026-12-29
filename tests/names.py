#!/usr/bin/env python3
"""
Holo Atlas pin names: a name may wait when it would overlap another, but every one must show once its pin is chosen or the map
is zoomed in on it, and none may sit under the hint. Also checks that each place's heading matches its button.
Run: python3 -u tests/names.py [webkit|chromium] [screenshot_dir]
NAMES_PART=1/3 checks every third place, so the parts can run side by side.
"""
import http.server, socketserver, threading, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = sys.argv[1] if len(sys.argv) > 1 else "webkit"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): daemon_threads = True
srv = S(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
PART, OF = map(int, os.environ.get("NAMES_PART", "1/1").split("/"))
def check(ok, m):
    print(("  PASS " if ok else "  FAIL ") + m)
    if not ok: fails.append(m)
FRAMES = "n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f() })"
SHOWN = "() => [...document.querySelectorAll('#labels .lb')].map(e => !e.classList.contains('hid'))"
ZOOM = """([i, d]) => { const a = _atlas, m = a.pins()[i], g = m.k == 'area'; if (!g) { a.focus(i); a.jump() } const t = a.cam.tgt.clone(), el = a.cam.el;
  if (!g) a.unfocus(); else t.set(m.p[0], a.cam.tgt.y, m.p[2]); a.cam.tgt.copy(t); a.cam.el = el; a.cam.dist = d; a.jump() }"""
OVER = """() => { const h = document.querySelector('#hint.on:not(.wait)'); if (!h) return []; const q = h.getBoundingClientRect(); return [...document.querySelectorAll('#labels .lb:not(.hid) button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top }).map(e => e.textContent) }"""
HINT = """() => { const h = document.querySelector('#hint'); return !h.classList.contains('on') ? 'off' : h.classList.contains('wait') ? 'waiting' : 'shown, moved ' + (h.style.getPropertyValue('--hx') || '0px') }"""
with sync_playwright() as p:
    b = getattr(p, ENGINE).launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if ENGINE == "chromium" else [])
    pg = b.new_context(viewport={"width": 1400, "height": 800}).new_page(); pg.set_default_timeout(120000)
    pg.add_init_script("localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-tod','day')")
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html?debug&fast#sey", wait_until="domcontentloaded")
    pg.wait_for_function("() => window._atlas && _atlas.ready()")
    for v in pg.evaluate("() => ATLAS.views.map(v => [v.id, v.nav, v.name])")[PART - 1::OF]:
        id, nav, name = v
        words = lambda t: set(t.lower().replace("&", " ").split())
        check(words(nav) <= words(name) or id == "sey", f"{id}: button '{nav}', heading '{name}'")
        pg.evaluate("id => _atlas.go(id)", id); pg.wait_for_function("id => _atlas.ready() && location.hash === '#' + id", arg=id)
        pg.evaluate("() => _atlas.jump()"); pg.evaluate(FRAMES, 3)
        o = pg.evaluate(SHOWN); T = pg.evaluate("() => _atlas.pins().map(m => [m.t, m.k])"); D = pg.evaluate("() => _atlas.cam.dist")
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, f"{ENGINE}_{id}.jpg"), type="jpeg", quality=70, timeout=60000)
        # the hint slides to a clear spot (0.3 s) or waits; it never sits on a name, and names never wait for it
        try: pg.wait_for_function(f"() => !({OVER})().length", timeout=15000); over = []
        except Exception: over = pg.evaluate(OVER)
        check(not over, f"{id}: no name under the hint ({over}), hint {pg.evaluate(HINT)}")
        for i, (t, k) in enumerate(T):
            if o[i]: continue
            got = None
            for f in (.6, .4, .25, .15):
                pg.evaluate(ZOOM, [i, D * f]); pg.evaluate(FRAMES, 2)
                if pg.evaluate(SHOWN)[i]: got = f; break
            pick = None
            if k != "area":
                pg.evaluate("i => { _atlas.focus(i); _atlas.jump() }", i); pg.evaluate(FRAMES, 2); pick = pg.evaluate(SHOWN)[i]; pg.evaluate("() => _atlas.unfocus()")
            check(bool(got) and pick is not False, f"{id}: '{t}' ({k}) waits in the opening view, shows at {got} of the distance, when chosen: {pick}")
    b.close()
print(f"=== {ENGINE} NAMES SUMMARY: {len(fails)} failures ===")
for f in fails: print("  - " + f)
sys.exit(1 if fails else 0)
