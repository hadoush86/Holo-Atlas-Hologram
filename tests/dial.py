#!/usr/bin/env python3
"""
The sun dial and the postcard at phone size, upright and sideways, with touch.
Run: python3 -u tests/dial.py [webkit|chromium] [screenshot_dir] [1|2|3|4]
Part 1 is the dial, 2 the postcard and sideways, 3 the other looks, 4 hologram, desktop and simple graphics; all without a part.
"""
import http.server, socketserver, threading, os, sys, base64, json, math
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
    print(("  PASS " if ok else "  FAIL ") + m, flush=True)
    if not ok: fails.append(m)
FRAMES = "n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f() })"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if ENGINE == "chromium" else []
def log(name, f):
    if os.environ.get("LOG_SHOTS"): print(f"SHOT {ENGINE}_{name} " + base64.b64encode(open(f, "rb").read()).decode(), flush=True)
def shot(pg, name):
    if not SHOTS: return
    f = os.path.join(SHOTS, f"{ENGINE}_{name}.jpg"); pg.screenshot(path=f, type="jpeg", quality=55, scale="css", timeout=90000); log(name, f)
# what lies under the middle of every button of the panel, whether it is on screen, and what it covers
PANEL = """() => { const P = document.querySelector('#sunP'), r = P.getBoundingClientRect(), bad = [];
  for (const e of P.querySelectorAll('button, #sdA')) { const q = e.getBoundingClientRect(), h = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (!h || !(h === e || e.contains(h))) bad.push(e.id + ' under ' + (h && (h.id || h.className || h.tagName))); if (q.width < 40 || q.height < 40) bad.push(e.id + ' small') }
  const hit = []; for (const e of document.querySelectorAll('#hud .tools .ib, #holoBar.on button, #standC .tm, #standC .pl2')) { const q = e.getBoundingClientRect(), s = getComputedStyle(e); if (q.width && s.visibility != 'hidden' && +s.opacity > .1 && q.x < r.right && q.right > r.x && q.y < r.bottom && q.bottom > r.y) hit.push(e.id || e.className) }
  return { bad, hit, in: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, r: [r.x, r.y, r.width, r.height].map(Math.round) } }"""

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch(args=ARGS)
    errs = []
    def page(qs, w=390, h=844, init="", tod="live", touch=True):
        cx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=touch, has_touch=touch, accept_downloads=True); pg = cx.new_page(); pg.set_default_timeout(120000)
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "404" not in m.text else None)
        pg.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-tod','" + tod + "');localStorage.setItem('atlas-set','{\"rest\":0}');" + init + "}")
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html{qs}", wait_until="domcontentloaded")
        pg.wait_for_function("() => window._atlas && _atlas.ready()"); pg.evaluate(FRAMES, 4); return pg
    def tap(pg, q):
        r = pg.evaluate("q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }", q); pg.touchscreen.tap(*r); pg.wait_for_timeout(700)
    ck = lambda pg: pg.evaluate("() => _atlas.clock()")
    isopen = lambda pg: pg.evaluate("() => document.querySelector('#sunP').classList.contains('on')")
    def settle(pg): pg.evaluate(FRAMES, 5); pg.wait_for_timeout(600); pg.evaluate(FRAMES, 2)
    def drag(pg, a, z, n=8):
        r = pg.evaluate("() => { const r = document.querySelector('#sdA').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }"); y = r[1] + r[3] / 2
        pg.mouse.move(r[0] + r[2] * a, y); pg.mouse.down()
        for i in range(1, n + 1): pg.mouse.move(r[0] + r[2] * (a + (z - a) * i / n), y); pg.wait_for_timeout(30)
        pg.mouse.up(); settle(pg)

    # pressed by the page itself: on a slow machine a finger can land while the sheet is still sliding in
    def shut(pg): pg.evaluate("() => document.querySelector('#postX').click()"); pg.wait_for_function("() => !document.querySelector('#postS').classList.contains('on')")
    def card(pg, name):
        pg.wait_for_function("() => document.querySelector('#postS').classList.contains('on') && document.querySelector('#postI').complete && document.querySelector('#postI').naturalWidth"); pg.wait_for_timeout(700)
        o = pg.evaluate("""async () => { const i = document.querySelector('#postI'), a = document.querySelector('#postSave'), r = document.querySelector('#postS').getBoundingClientRect(), b = await new Promise((ok, no) => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); ok(g.getImageData(40, 40, c.width - 80, c.height - 220).data) });
          let s = 0, q = 0, n = 0; for (let k = 0; k < b.length; k += 404) { const v = b[k] + b[k + 1] + b[k + 2]; s += v; q += v * v; n++ } return { w: i.naturalWidth, h: i.naturalHeight, spread: Math.sqrt(q / n - (s / n) ** 2), file: a.download, alt: i.alt, in: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, focus: document.activeElement.id } }""")
        shot(pg, name + "_sheet")
        if SHOTS:
            with pg.expect_download() as dl: pg.evaluate("() => document.querySelector('#postSave').click()")
            f = os.path.join(SHOTS, f"{ENGINE}_{name}.jpg"); dl.value.save_as(f); log(name, f)
        return o

    if PART in ("", "1"):
        print("=== The dial, upright ==="); pg = page("?debug&fast#downtown")
        tap(pg, "#tod"); settle(pg); o = pg.evaluate(PANEL); check(isopen(pg) and o["in"] and not o["bad"] and not o["hit"], f"Light opens the dial: whole, every button free, nothing covered ({o})")
        check(pg.evaluate("() => document.activeElement.id") == "sdA", "Opened by touch, the dial takes the focus, so VoiceOver goes there")
        c = ck(pg); check(c["mode"] == "live" and pg.get_attribute("#sdLive", "aria-pressed") == "true", f"It opens on Live ({c})"); shot(pg, "dial_live")
        drag(pg, .3, .7); c = ck(pg); lt = pg.evaluate("() => document.querySelector('#lt').textContent + ' | ' + document.querySelector('#sdT').textContent")
        check(c["mode"] == "dial" and abs(c["min"] - 1008) < 12, f"Dragging to 70% of the day gives about 16:48 ({c})")
        t = pg.evaluate("() => document.querySelector('#sdT').textContent"); check("Sun dial" in lt and t in lt.split("|")[0], f"The clock on the main screen follows the dial ({lt})")
        # the real sun over Downtown at that minute, worked out again here from the map's own place
        d = c["dir"]; az = math.degrees(math.atan2(d[0], -d[2])) % 360
        check(abs(az - c["az"]) < .5 and 180 < az < 270 and c["si"] > 0, f"In the afternoon the light comes from the south-west ({az:.1f}, sun {c['el']:.1f} up)")
        for m, n in ((450, "0730"), (750, "1230"), (1045, "1725"), (1290, "2130")):
            pg.evaluate("m => _atlas.dial(m)", m); settle(pg); shot(pg, "downtown_" + n)
        c = ck(pg); check(c["night"] > .95 and c["el"] < -20, f"At 21:30 it is night ({c['night']:.2f})")
        print("=== Play ===")
        pg.evaluate("() => { _atlas.dial(600); const w = _atlas.work; w.shadow = w.sky = w.light = 0; window.__f = []; let l = performance.now(); window.__run = 1; const f = t => { window.__f.push(t - l); l = t; window.__run && requestAnimationFrame(f) }; requestAnimationFrame(f) }"); pg.evaluate(FRAMES, 3)
        a = ck(pg)["min"]; tap(pg, "#sdPlay"); t0 = pg.evaluate("() => performance.now()"); pg.wait_for_timeout(8000); r = pg.evaluate("() => { __run = 0; const f = __f.slice(5).sort((a, b) => a - b); return { c: _atlas.clock(), w: { ..._atlas.work }, n: f.length, med: f[f.length >> 1], p95: f[f.length * .95 | 0], t: performance.now() } }")
        s = (r["t"] - t0) / 1000; print(f"  INFO play: {r['n']} frames in {s:.1f} s, median {r['med']:.0f} ms, 95th {r['p95']:.0f} ms, work {r['w']}", flush=True)
        check(r["c"]["playing"] and r["c"]["min"] > a + 5 * r["n"], f"Play moves the day on ({a:.0f} to {r['c']['min']:.0f} min)"); check(r["w"]["shadow"] <= 10.5 * s + 2 and r["w"]["sky"] <= 4 * s + 2, "Shadows are redrawn 10 times a second at most, reflections 4")
        pg.evaluate("() => { _atlas.dial(1300) }"); settle(pg); pg.evaluate("() => { _atlas.work.shadow = 0 }"); pg.wait_for_timeout(2500); w = pg.evaluate("() => [_atlas.work.shadow, _atlas.clock().el]"); check(w[1] > -4 or w[0] == 0, f"No shadow is redrawn while the sun is down ({w})")
        pg.evaluate("() => { _atlas.dial(1435) }"); pg.wait_for_function("() => _atlas.clock().min < 1000"); check(True, "Play runs on past midnight")
        tap(pg, "#sdPlay"); c1 = ck(pg)["min"]; pg.wait_for_timeout(500); check(not ck(pg)["playing"] and ck(pg)["min"] == c1, "Pause holds the time")
        cost = pg.evaluate("() => { let t = performance.now(), n = 200; for (let i = 0; i < n; i++) { _atlas.dial(400 + i) ; SUNDIAL.sync() } return (performance.now() - t) / n }"); print(f"  INFO moving the panel costs {cost:.3f} ms", flush=True)
        print("=== Keys, saving, closing ===")
        pg.evaluate("() => { _atlas.dial(600); document.querySelector('#sdA').focus() }"); h = pg.evaluate("() => location.hash"); pg.keyboard.press("ArrowRight"); pg.keyboard.press("PageUp"); settle(pg)
        check(abs(ck(pg)["min"] - 670) < 2 and pg.evaluate("() => location.hash") == h, f"Arrow and page keys move the time, not the place ({ck(pg)['min']})")
        for q in ("#sdPlay", "#sdLive", "#sdX"): pg.evaluate("q => document.querySelector(q).focus()", q); pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowLeft"); pg.keyboard.press("ArrowRight")
        settle(pg); check(pg.evaluate("() => location.hash") == h and abs(ck(pg)["min"] - 670) < 2, "Arrow keys on the dial's buttons don't turn to another place"); pg.evaluate("() => document.querySelector('#sdA').focus()")
        v = pg.evaluate("() => { const e = document.querySelector('#sdA'); return [e.getAttribute('role'), e.getAttribute('aria-valuetext')] }"); check(v[0] == "slider" and "Sun" in v[1], f"A screen reader hears the time and the sun ({v[1]})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400); check(not isopen(pg) and ck(pg)["mode"] == "dial", "Escape closes the dial and the light stays"); shot(pg, "closed_dialled")
        pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("() => window._atlas && _atlas.ready()"); c = ck(pg); check(c["mode"] == "dial" and abs(c["min"] - 670) < 2, f"The chosen time is still there after a reload ({c['min']})")
        pg.evaluate("() => _atlas.go('city')"); pg.wait_for_function("() => _atlas.ready() && location.hash === '#city'"); settle(pg); c = ck(pg); check(abs(c["min"] - 670) < 2 and c["az"] < 90, f"Another place keeps the time of day, with its own sun: Cape Town's morning sun is in the north-east ({c['az']:.0f}, {c['el']:.0f} up)")
        tap(pg, "#tod"); check(isopen(pg), "The dial opens again"); tap(pg, "#sdLive"); check(ck(pg)["mode"] == "live" and "Local time" in pg.evaluate("() => document.querySelector('#lt').textContent"), "Live goes back to the real time")
        tap(pg, "#set"); check(not isopen(pg) and pg.evaluate("() => document.querySelector('#setS').classList.contains('on')"), "Settings closes the dial")
        # slow test machines draw a frame every few seconds, so a phone's 60 frames a second are played through by hand
        r = pg.evaluate("""() => { _atlas.dial(630); if (!_atlas.clock().playing) document.querySelector('#sdPlay').click(); const w = _atlas.work, t = performance.now() + 5000; _atlas.step(t, 0); w.shadow = w.sky = w.light = 0;
          for (let i = 1; i <= 360; i++) _atlas.step(t + i * 1000 / 60, 1 / 60); const a = w.sky; document.querySelector('#sdPlay').click(); _atlas.step(t + 9000, 1 / 60); return { ...w, sky: a, after: w.sky, min: _atlas.clock().min } }""")
        check(abs(r["min"] - 810) < 3 and 3 <= r["sky"] <= 10 and r["after"] <= r["sky"] + 1, f"Around midday the reflections are redrawn less often, and brought up to date when play stops ({r})")
        pg.wait_for_timeout(3000)
        r = pg.evaluate("""() => { _atlas.dial(480); if (!_atlas.clock().playing) document.querySelector('#sdPlay').click(); const w = _atlas.work; w.shadow = w.sky = w.light = 0; const a = _atlas.clock().min, t = performance.now() + 20000;
          for (let i = 1; i <= 480; i++) _atlas.step(t + i * 1000 / 60, 1 / 60); const ms = performance.now() - t + 20000; return { ...w, min: _atlas.clock().min - a, ms: Math.round(ms) } }""")
        check(abs(r["min"] - 240) < 2 and r["light"] == 480 and 50 <= r["shadow"] <= 85 and 6 <= r["sky"] <= 18, f"At 60 frames a second, 8 s of play is 4 hours of day, with at most 10 shadow and 2.3 reflection redraws a second ({r})"); pg.context.close()


    if PART in ("", "2"):
        print("=== Postcard, upright ===")
        pg = page("?debug&fast#city"); pg.evaluate("() => _atlas.dial(1130)"); settle(pg); tap(pg, "#tod")
        before = pg.evaluate("() => { const c = document.querySelector('#c'); return [c.width, c.height, c.style.width] }"); pg.evaluate("() => { const c = document.querySelector('#c'), T = HTMLCanvasElement.prototype.toBlob; window.__n = { size: 0, made: 0 }; window.__mo = new MutationObserver(l => l.forEach(m => { if (m.attributeName == 'width') __n.size++ })); __mo.observe(c, { attributes: true }); HTMLCanvasElement.prototype.toBlob = function (...a) { __n.made++; return T.apply(this, a) }; window.__t = performance.now(); SUNDIAL.postcard(); SUNDIAL.postcard() }"); block = pg.evaluate("() => performance.now() - __t")
        o = card(pg, "postcard_city"); print(f"  INFO postcard holds the page for {block:.0f} ms", flush=True)
        check(o["w"] == 1272 and o["h"] == 1558 and o["spread"] > 25 and o["in"], f"The postcard shows the map and fits the screen ({o})"); check(o["file"].startswith("holo-atlas-city-1850"), f"Its file carries the place and the time ({o['file']})")
        n = pg.evaluate("() => { SUNDIAL.postcard(); __mo.disconnect(); return __n }"); check(n == {"size": 2, "made": 1}, f"A double tap makes one postcard, and the map changes size only there and back ({n})")
        check(pg.evaluate("() => { const c = document.querySelector('#c'); return [c.width, c.height, c.style.width] }") == before, "The map is back at its own size")
        tap(pg, "#postX"); check(not pg.evaluate("() => document.querySelector('#postS').classList.contains('on')"), "The postcard closes")
        r = pg.evaluate("() => { const c = document.querySelector('#c'), P = CanvasRenderingContext2D.prototype, d = P.drawImage, a = [c.width, c.height] + ''; P.drawImage = () => { throw new Error('pretended') }; let o = 'threw'; try { o = _atlas.capture() } catch (e) { } P.drawImage = d; return [o, a === [c.width, c.height] + ''] }"); check(r == [None, True], f"A picture that fails leaves the map as it was ({r})")
        pg.evaluate("() => { document.querySelector('#set').focus(); SUNDIAL.postcard(); document.querySelector('#holo').focus() }"); pg.wait_for_function("() => document.querySelector('#postS').classList.contains('on')"); pg.wait_for_function("() => document.querySelector('#postS').contains(document.activeElement)"); shut(pg); f = pg.evaluate("() => document.activeElement.id"); check(f == "set", f"Closing the postcard goes back to where it was asked for ({f})")
        # the light of the picture is that of the time on the dial, also when it is taken before the next frame
        c = pg.evaluate("() => { _atlas.dial(480); _atlas.capture(); return _atlas.clock() }"); az = math.degrees(math.atan2(c["dir"][0], -c["dir"][2])) % 360; check(abs(az - c["az"]) < .5, f"A picture taken in the middle of a drag has the light of its own time ({az:.1f}, {c['az']:.1f})")
        print("=== Postcard, opened from the home screen (pretended) ===")
        FAKE = "s => { const d = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true }); d('standalone', true); d('canShare', () => s); d('share', s ? async () => { throw new Error('no') } : undefined) }"
        SEE = "() => { const v = q => { const e = document.querySelector(q); return e.getClientRects().length ? e.textContent : '' }; return [v('#postShare'), v('#postSave'), v('#postN'), document.activeElement.id] }"
        for s, want in ((True, ["Save or share", "", "", "postShare"]), (False, ["", "", "Press and hold the picture to save it.", "postX"])):
            pg.evaluate(FAKE, s); pg.evaluate("() => SUNDIAL.postcard()"); pg.wait_for_function("() => document.querySelector('#postS').classList.contains('on')")
            try: pg.wait_for_function("() => document.querySelector('#postS').contains(document.activeElement)", timeout=30000)  # slow test machines draw a frame every few seconds
            except Exception: pass
            o = pg.evaluate(SEE); check(o == want, f"Home screen app, sharing {s}: no download that could trap the person ({o})"); shot(pg, f"app_share_{s}")
            if s: pg.evaluate("() => document.querySelector('#postShare').click()"); pg.wait_for_function("() => document.querySelector('#postN').textContent"); o = pg.evaluate(SEE); check("Press and hold" in o[2], f"When sharing fails there, it says how to save ({o[2]})")
            shut(pg)
        pg.context.close()

        print("=== Sideways ==="); pg = page("?debug&fast#marina", 844, 390, tod="sunset"); c = ck(pg); check(c["mode"] == "dial" and 0 < c["el"] < 8, f"An older saved choice of sunset becomes the time just before this place's sunset ({c})")
        tap(pg, "#tod"); settle(pg); o = pg.evaluate(PANEL); check(o["in"] and not o["bad"] and not o["hit"], f"The dial fits in one row ({o})"); shot(pg, "side_dial")
        tap(pg, "#sdPic"); o = card(pg, "postcard_marina"); check(o["w"] == 1572 and o["in"] and o["spread"] > 25, f"A sideways postcard ({o})"); pg.keyboard.press("Escape"); pg.wait_for_timeout(400); check(not pg.evaluate("() => document.querySelector('#postS').classList.contains('on')"), "Escape closes the postcard"); pg.context.close()

    if PART in ("", "3"):
        print("=== The other looks ===")
        for st, n in ((2, "paper"), (3, "fantasy")):
            pg = page("?debug&fast#downtown", init=f"localStorage.setItem('atlas-style','{st}');"); a = pg.evaluate("() => [_atlas.clock(), document.querySelector('#sdE').textContent]"); tap(pg, "#tod"); settle(pg); x = pg.evaluate("() => document.querySelector('#sdE').textContent")
            if st == 3: check("Fantasy" in x, f"Fantasy says that it keeps its own light on Live ({x})")
            if st == 3: v = pg.get_attribute("#sdA", "aria-valuetext"); check("Fantasy light" in v, f"A screen reader hears that too ({v})")
            pg.evaluate("() => _atlas.dial(1020)"); settle(pg); e = ck(pg); shot(pg, n + "_1700"); pg.evaluate("() => _atlas.dial(1320)"); settle(pg); z = ck(pg); shot(pg, n + "_2200"); check(e["si"] > .8 and z["night"] > .95, f"{n}: the light follows the dial ({e['si']:.2f}, night {z['night']:.2f})")
            pg.evaluate("() => _atlas.dial(960)"); settle(pg); tap(pg, "#sdPic"); o = card(pg, "postcard_" + n); check(o["spread"] > 15, f"{n}: the postcard shows the map ({o['spread']:.0f})")
            if st == 2:
                r = pg.evaluate("() => { const w = _atlas.work, t = performance.now() + 20000; w.shadow = 0; for (let i = 1; i <= 480; i++) _atlas.step(t + i * 1000 / 60, 1 / 60); return w.shadow }"); check(20 <= r <= 85, f"paper: drifting clouds and birds redraw the shadows 10 times a second at most ({r} in 8 s)")
                r = pg.evaluate("() => { _atlas.dial(1320); const w = _atlas.work, t = performance.now() + 60000; _atlas.step(t, 0); _atlas.step(t + 200, 1 / 60); w.shadow = 0; for (let i = 1; i <= 480; i++) _atlas.step(t + 200 + i * 1000 / 60, 1 / 60); return [w.shadow, _atlas.clock().si] }"); check(1 <= r[0] <= 9 and r[1] > 0, f"paper: at night the moonlit shadows are redrawn once a second at most ({r} in 8 s)")
            pg.context.close()

    if PART in ("", "4"):
        print("=== With the hologram, on a desktop and in the simple graphics mode ===")
        pg = page("?debug&fast#downtown", tod="day"); tap(pg, "#holo"); pg.wait_for_timeout(1500); 
        if pg.evaluate("() => document.querySelector('#holoP').classList.contains('on')"): pg.evaluate("() => document.querySelector('#holoP').classList.remove('on')")
        on = pg.evaluate("() => document.body.classList.contains('holo')"); print(f"  INFO hologram on: {on}", flush=True); tap(pg, "#tod"); settle(pg); o = pg.evaluate(PANEL); shot(pg, "holo_dial"); check(o["in"] and not o["hit"], f"The dial stands clear of the hologram's bar ({o})")
        PIC = """() => { const c = _atlas.capture(), g = c.getContext('2d'), a = (x, y, w, h) => { const d = g.getImageData(x, y, w, h).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) o[j] += d[i + j]; return o.map(v => Math.round(v / (d.length / 4))) };
          return { glow: HOLO.ok ? HOLO.glow() : 0, top: a(0, 0, 40, 40), low: a(0, c.height - 40, 40, 40), all: a(0, 0, c.width, c.height) } }"""
        def both(pg, what):
            x = pg.evaluate(PIC); pg.emulate_media(reduced_motion="reduce")  # the glow goes at once, also on a slow machine
            pg.evaluate("() => HOLO.set({ on: 0 })"); pg.wait_for_timeout(2500); pg.evaluate(FRAMES, 6); pg.wait_for_function("() => HOLO.glow() === 0"); y = pg.evaluate(PIC)
            df = max(abs(i - j) for k in ("top", "low", "all") for i, j in zip(x[k], y[k])); check(x["glow"] > 0 and df <= 4, f"{what}: the picture is the same with the hologram on and off ({x}, {y})")
        tap(pg, "#sdPic"); o = card(pg, "postcard_holo"); check(o["spread"] > 25, f"A postcard from the hologram shows the plain map ({o['spread']:.0f})"); tap(pg, "#postX"); pg.evaluate(FRAMES, 3); shot(pg, "holo_after"); both(pg, "Real"); pg.context.close()
        pg = page("?debug&fast#downtown", 375, 667, tod="day"); tap(pg, "#holo"); pg.wait_for_timeout(1500); pg.evaluate("() => document.querySelector('#holoP').classList.remove('on')"); tap(pg, "#tod"); settle(pg); o = pg.evaluate(PANEL); LB = "() => { const r = document.querySelector('#sunP').getBoundingClientRect(); return [...document.querySelectorAll('#labels .lb:not(.hid) button')].filter(e => { const q = e.getBoundingClientRect(); return q.right > r.x && q.x < r.right && q.bottom > r.y && q.y < r.bottom }).map(e => e.textContent.trim()) }"; pg.wait_for_timeout(700); pg.evaluate(FRAMES, 3); n = pg.evaluate(LB); check(not n, f"No name lies half behind the open dial ({n})"); shot(pg, "holo_dial_small"); check(o["in"] and not o["bad"] and not o["hit"], f"Small phone with the hologram: the dial fits ({o})"); pg.context.close()
        pg = page("?debug&fast#downtown", 1280, 800, tod="day", touch=False); pg.click("#tod"); settle(pg); o = pg.evaluate(PANEL); shot(pg, "desk_dial"); check(o["in"] and not o["bad"] and not o["hit"], f"Desktop: the dial fits ({o})"); pg.click("#tod"); pg.wait_for_timeout(500); check(not isopen(pg), "Light closes it again"); pg.context.close()
        for w, h, n in ((884, 768, "wide"), (932, 600, "low")):
            pg = page("?debug&fast#downtown", w, h, tod="day"); pg.evaluate("() => _display.set('stand', 'on')"); pg.wait_for_timeout(900); st = pg.evaluate("() => document.body.classList.contains('stand')"); tap(pg, "#tod"); settle(pg)
            if not isopen(pg): pg.evaluate("() => SUNDIAL.open()"); settle(pg)
            o = pg.evaluate(PANEL); shot(pg, "stand_" + n); check(st and o["in"] and not o["bad"] and not o["hit"], f"Half-open screen ({n}, on: {st}): the dial fits ({o})"); pg.context.close()
        pg = page("?debug&fast&safe=1#downtown", tod="day"); tap(pg, "#tod"); pg.evaluate("() => _atlas.dial(1000)"); settle(pg); shot(pg, "safe_dial"); tap(pg, "#sdPic"); o = card(pg, "postcard_safe"); check(o["spread"] > 15, f"Simple graphics: the dial and the postcard work ({o['spread']:.0f})"); tap(pg, "#postX")
        tap(pg, "#holo"); pg.wait_for_timeout(2500); pg.evaluate(FRAMES, 4); pg.evaluate("() => document.querySelector('#holoP').classList.remove('on')"); both(pg, "Simple graphics"); pg.context.close()
    check(not errs, f"No errors on the way ({errs[:4]})"); b.close()
print(f"=== {ENGINE} DIAL SUMMARY: {len(fails)} failures ===")
for f in fails: print("  - " + f)
sys.exit(1 if fails and not os.environ.get("PHONE_DRY") else 0)
