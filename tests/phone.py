#!/usr/bin/env python3
"""
Holo Atlas on a phone held upright, with touch: the names under the place photos stay apart, every pin can be tapped,
nothing covers Settings or the hologram panel, hidden controls keep taps, and a browser that can't draw or save says so.
Run: python3 -u tests/phone.py [webkit|chromium] [screenshot_dir] [1|2]
Part 2 is the pins of the other maps, part 1 is the rest; both without a part.
"""
import http.server, socketserver, threading, os, sys, base64
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = sys.argv[1] if len(sys.argv) > 1 else "webkit"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
PART = sys.argv[3] if len(sys.argv) > 3 else ""
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): daemon_threads = True
srv = S(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(ok, m):
    print(("  PASS " if ok else "  FAIL ") + m)
    if not ok: fails.append(m)
def end():
    print(f"=== {ENGINE} PHONE SUMMARY: {len(fails)} failures ===")
    for f in fails: print("  - " + f)
    sys.exit(1 if fails and not os.environ.get("PHONE_DRY") else 0)
FRAMES = "n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f() })"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if ENGINE == "chromium" else []
# names in the strip: the drawn text of neighbours, and whether any name is cut off
STRIP = """() => { const b = [...document.querySelectorAll('#places button')], T = b.map(e => { const s = e.querySelector('span'), g = document.createRange(); g.selectNodeContents(s);
    const r = [...g.getClientRects()]; return { t: s.textContent, l: Math.min(...r.map(q => q.left)), r: Math.max(...r.map(q => q.right)), cut: s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1 } });
  let gap = 99, at = ''; for (let i = 1; i < T.length; i++) { const g = T[i].l - T[i - 1].r; if (g < gap) { gap = g; at = T[i - 1].t + ' | ' + T[i].t } }
  const on = document.querySelector('#places [aria-current=true] span'); return { gap: +gap.toFixed(1), at, cut: T.filter(q => q.cut).map(q => q.t), on: on && getComputedStyle(on).color } }"""
PINS = """() => [...document.querySelectorAll('#labels .lb')].map((e, i) => { const m = _atlas.pins()[i], q = new DOMMatrix(getComputedStyle(e).transform); return { i, t: m.t, k: m.k, x: q.m41, y: q.m42, named: !e.classList.contains('hid'), dot: e.classList.contains('dot'), op: +getComputedStyle(e).opacity } })"""
BLACK = """(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, a) { const g = o.call(this, t, a);
  if (g && this.id === 'c' && !g.__b) { g.__b = 1; const rp = g.readPixels.bind(g); g.readPixels = (...p) => { rp(...p); if (p[6] && p[6].fill) p[6].fill(0) } } return g } })();"""
NOSW = "delete Navigator.prototype.serviceWorker;"

def shot(pg, name):
    if not SHOTS: return
    f = os.path.join(SHOTS, f"{ENGINE}_{name}.jpg"); pg.screenshot(path=f, type="jpeg", quality=45, scale="css", timeout=60000)
    if os.environ.get("LOG_SHOTS"): print(f"SHOT {ENGINE}_{name} " + base64.b64encode(open(f, "rb").read()).decode())

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch(args=ARGS)
    def page(qs, rest=0, init="", w=390, h=844):
        cx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=True, has_touch=True); pg = cx.new_page(); pg.set_default_timeout(120000)
        pg.add_init_script("localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-tod','day');" + ("" if rest else "localStorage.setItem('atlas-set','{\"rest\":0}');") + init)
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html{qs}", wait_until="domcontentloaded")
        pg.wait_for_function("() => window._atlas && _atlas.ready()"); pg.evaluate(FRAMES, 4); return pg
    on = lambda pg, q: pg.evaluate("q => { const e = document.querySelector(q); return !!e && e.classList.contains('on') }", q)
    def tap(pg, q):
        r = pg.evaluate("q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }", q); pg.touchscreen.tap(*r); pg.wait_for_timeout(700)

    print("=== Names under the place photos ===")
    pg = page("?debug&fast#marina")
    shot(pg, "marina")
    for w, h in ((390, 844), (430, 932), (360, 780)) if PART != "2" else ():
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(300)
        for id in ("marina", "abu", "city", "winelands", "sey"):
            pg.evaluate("id => _atlas.go(id)", id); pg.wait_for_function("id => _atlas.ready() && location.hash === '#' + id", arg=id); pg.wait_for_timeout(500)
            s = pg.evaluate(STRIP)
            check(s["gap"] >= 6 and not s["cut"] and s["on"] == "rgb(255, 255, 255)", f"{w} wide, {id}: names stay apart and whole ({s})")

    print("=== Every pin on screen can be tapped ===")
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
    for id, must in (("marina", "Dubai Marina"), ("city", None), ("creek", "Dubai Creek"), ("corniche", "Corniche"), ("saadiyat", "Saadiyat Beach")):
        if PART and (id == "marina") != (PART == "1"): continue
        pg.evaluate("id => _atlas.go(id)", id); pg.wait_for_function("id => _atlas.ready() && location.hash === '#' + id", arg=id)
        home = "() => { const d = _atlas.cam; return { az: d.az, el: d.el, dist: d.dist, t: d.tgt.toArray() } }"; H = pg.evaluate(home)
        back = "h => { _atlas.unfocus(); const d = _atlas.cam; d.az = h.az; d.el = h.el; d.dist = h.dist; d.tgt.fromArray(h.t); _atlas.jump() }"
        pg.evaluate(back, H); pg.evaluate(FRAMES, 4); pg.wait_for_timeout(600); P = [q for q in pg.evaluate(PINS) if q["k"] != "area"]
        shot(pg, "pins_" + id)
        seen = [q for q in P if (q["named"] or q["dot"]) and q["op"] > .5]
        print(f"    {id}: {len([q for q in P if q['named']])} names, {len([q for q in P if q['dot']])} dots, not on screen: {[q['t'] for q in P if q not in seen]}")
        if must: check(any(q["t"] == must for q in seen), f"{id}: {must} shows its name or its dot")
        # every pin in the two crowded maps, the named one in the others
        for q in [k for k in seen if id in ("marina", "city") or k["t"] == must]:
            # the map slides back after a card closes: tap once the pin has come to rest
            pg.evaluate(back, H); r = {"x": 1e9, "y": 0}
            for _ in range(60):
                pg.wait_for_timeout(120); pg.evaluate(FRAMES, 2); n = [k for k in pg.evaluate(PINS) if k["i"] == q["i"]][0]
                still = abs(n["x"] - r["x"]) + abs(n["y"] - r["y"]) < .5; r = n
                if still: break
            pg.touchscreen.tap(r["x"], r["y"]); pg.wait_for_timeout(500)
            got = pg.evaluate("() => document.querySelector('#card').classList.contains('on') ? document.querySelector('#cn').textContent.trim() : ''")
            check(got == q["t"], f"{id}: a tap on the pin of {q['t']} ({'name' if q['named'] else 'dot'}) opens it ({got!r})" + ("" if got == q["t"] else f", at {r['x']:.0f},{r['y']:.0f} on {pg.evaluate('([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.id || e.textContent.slice(0, 40)) }', [r['x'], r['y']])}"))
        pg.evaluate(back, H)
        if id == "marina":
            # the map moves under the finger, and the browser's click lands on another pin's name
            got = pg.evaluate("""() => { const c = document.querySelector('#c'), b = document.querySelector('#labels .lb:not(.area) button'), n = () => document.querySelector('#card').classList.contains('on'), o = { bubbles: true, detail: 1 };
              c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 77, pointerType: 'touch' })); c.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 77, pointerType: 'touch' }));
              b.dispatchEvent(new MouseEvent('click', o)); const late = n(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 78, pointerType: 'mouse' })); b.dispatchEvent(new MouseEvent('click', o)); return [late, n()] }""")
            check(got == [False, True], f"A late click after a tap on the map opens no other pin, a click on a name still does ({got})"); pg.evaluate(back, H)
    pg.context.close()
    if PART == "2": b.close(); end()

    print("=== Nothing covers Settings or the hologram panel ===")
    pg = page("?debug&fast&check#sey")
    vis = "() => getComputedStyle(document.querySelector('#holoDg')).display != 'none'"
    apart = """() => { const a = document.querySelector('#holoDg').getBoundingClientRect(), c = document.querySelector('#places').getBoundingClientRect(); return a.bottom <= c.top || a.top >= c.bottom }"""
    check(pg.evaluate(vis) and pg.evaluate(apart), "The check panel shows, clear of the row of places")
    shot(pg, "check")
    # a closed panel is invisible, and must not catch taps
    GHOST = """() => { const bad = new Set(); for (let x = 5; x < innerWidth; x += 12) for (let y = 5; y < innerHeight; y += 12) { const e = document.elementFromPoint(x, y), p = e && e.closest('#holoP:not(.on),.sheet:not(.on),#card:not(.on)'); if (p) bad.add((p.id || p.className) + ' ' + (e.id || e.className || e.tagName)) } return [...bad] }"""
    g = pg.evaluate(GHOST); check(not g, f"No closed panel catches taps ({g})")
    # every point of the panel must belong to the panel itself
    COVER = """q => { const p = document.querySelector(q), r = p.getBoundingClientRect(), bad = new Set(); for (let i = 1; i < 12; i++) for (let j = 1; j < 24; j++) {
      const x = r.x + r.width * i / 12, y = r.y + r.height * j / 24; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue; const e = document.elementFromPoint(x, y); if (e && !p.contains(e)) bad.add(e.id || e.className || e.tagName) } return [...bad] }"""
    tap(pg, "#set"); pg.wait_for_function("() => +getComputedStyle(document.querySelector('#setS')).opacity > .99"); pg.wait_for_timeout(600)
    check(on(pg, "#setS") and not pg.evaluate(vis) and not pg.evaluate(COVER, "#setS"), f"Settings opens with nothing over it ({pg.evaluate(COVER, '#setS')})")
    v = pg.evaluate("""() => { const e = document.querySelector('#setVer'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + 20, r.y + r.height / 2); return h === e ? e.textContent : 'covered by ' + (h && (h.id || h.className)) }""")
    check(v.startswith("Holo Atlas R"), f"The version line can be read ({v})")
    shot(pg, "settings"); tap(pg, "#setX"); check(pg.evaluate(vis), "The check panel comes back when Settings closes")
    tap(pg, "#holo"); pg.wait_for_timeout(800); tap(pg, "#holoBar .opt"); pg.wait_for_timeout(800)
    check(on(pg, "#holoP") and not pg.evaluate(vis) and not pg.evaluate(COVER, "#holoP"), f"The hologram panel opens with nothing over it ({pg.evaluate(COVER, '#holoP')})")
    shot(pg, "holo"); pg.evaluate("() => { document.querySelector('#holoP details.more').open = true; document.querySelector('#holoP').scrollTop = 9999 }"); pg.wait_for_timeout(300); shot(pg, "holo_more")
    pg.context.close()

    print("=== Hidden controls and taps ===")
    pg = page("?debug&fast&rest=fast#sey", rest=1)
    pg.touchscreen.tap(195, 640); pg.wait_for_function("() => document.body.classList.contains('asleep')")
    pg.evaluate("() => { window.__woke = 0; new MutationObserver(() => { if (!document.body.classList.contains('idle')) window.__woke = 1 }).observe(document.body, { attributes: true, attributeFilter: ['class'] }) }")
    tap(pg, "#set"); pg.wait_for_timeout(500); st = [on(pg, "#setS"), pg.evaluate("() => window.__woke")]
    check(st == [False, 1], f"Once the controls are gone, the first tap brings them back and presses nothing (settings open, controls back: {st})")
    pg.evaluate("() => _display.set('rest', 0)")
    tap(pg, "#set"); check(on(pg, "#setS"), "The next tap works"); tap(pg, "#setX")
    pg.wait_for_timeout(1300); pg.evaluate("() => { document.body.classList.remove('asleep'); document.body.classList.add('idle') }"); tap(pg, "#set")
    check(on(pg, "#setS"), "A tap that lands while the controls are fading still works")
    pg.context.close()

    print("=== A browser that can't save or draw says so ===")
    pg = page("?debug&fast#sey", init=NOSW); tap(pg, "#set")
    o = pg.evaluate("() => ({ btn: document.querySelector('#setOffline').hidden, note: !document.querySelector('#setOffN').hidden && document.querySelector('#setOffN').textContent })")
    check(o["btn"] and o["note"] and "Safari" in o["note"], f"Settings says why maps can't be saved ({o})"); shot(pg, "nosave")
    pg.context.close()
    pg = page("?debug&fast#sey"); check(pg.evaluate("() => document.querySelector('#setOffN').hidden && document.querySelector('#nodraw').hidden"), "A browser that can do both shows neither note"); pg.context.close()
    pg = page("?debug&fast#sey", init=BLACK)
    try: pg.wait_for_function("() => !document.querySelector('#nodraw').hidden", timeout=60000); nd = pg.evaluate("() => document.querySelector('#nodraw').textContent")
    except Exception: nd = None
    check(bool(nd), f"A map that stays black is explained ({nd})"); shot(pg, "nodraw")
    b.close()
end()
