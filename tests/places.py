#!/usr/bin/env python3
"""
Holo Atlas desktop place test: opens every place at desktop size with the rise-up animation running,
the way a visitor sees it, and checks that each one finishes, shows its pins and clears its loading message.
Run: python3 -u tests/places.py [chromium|webkit] [screenshot_dir] [place,place,...]
"""
import http.server, socketserver, threading, os, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = sys.argv[1] if len(sys.argv) > 1 else "chromium"
SHOT_DIR = sys.argv[2] if len(sys.argv) > 2 else None
ONLY = sys.argv[3].split(",") if len(sys.argv) > 3 else None
if SHOT_DIR: os.makedirs(SHOT_DIR, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=ROOT, **kw)
    def log_message(self, *a): pass
class Srv(socketserver.ThreadingTCPServer):
    daemon_threads = True
srv = Srv(("127.0.0.1", 0), Quiet)
threading.Thread(target=srv.serve_forever, daemon=True).start()
port = srv.server_address[1]

ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if ENGINE == "chromium" else []
failures = []
def check(cond, msg):
    print(("  PASS " if cond else "  FAIL ") + msg)
    if not cond: failures.append(msg)

INIT = """localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-tod','day');
(()=>{const f=window.fetch;window.fetch=(u,o)=>{const n=String(u&&u.url||u),t=performance.now();return f(u,o).then(r=>{if(/data\\//.test(n))console.log('[load] '+n+' '+Math.round(performance.now()-t)+' ms');return r})}})();"""

STATE = """() => { const v = e => { const c = getComputedStyle(e); return +c.opacity > .5 && !e.classList.contains('hid') };
  const l = [...document.querySelectorAll('#labels .lb:not(.area)')];
  return { live: _atlas.ready(), mode: _atlas.P.mode, t: +(_atlas.P.t||0).toFixed(2), marks: l.length, shown: l.filter(v).length,
    hid: l.filter(e => e.classList.contains('hid')).length, load: document.querySelector('#load').textContent, on: document.querySelector('#load').classList.contains('on'),
    boot: document.querySelector('#boot').classList.contains('gone'), sr: document.querySelector('#srLive').textContent, fps: +(_atlas.fps()||0).toFixed(1) } }"""

def session(p, place, qs="?debug", init="", size=(1920, 959)):
    b = getattr(p, ENGINE).launch(args=ARGS)
    pg = b.new_context(viewport={"width": size[0], "height": size[1]}).new_page()
    pg.add_init_script(INIT + init)
    log = []
    pg.on("pageerror", lambda e: (log.append("PAGEERR " + str(e)), print("    PAGEERR " + str(e)[:600])))
    pg.on("console", lambda m: log.append(m.type + " " + m.text) if m.type in ("error", "warning") or "[load]" in m.text else None)
    pg.on("requestfailed", lambda r: print("    request failed " + r.url + " " + str(r.failure)))
    pg.on("crash", lambda *a: print("    PAGE CRASHED"))
    pg.set_default_timeout(240000)
    pg.goto(f"http://127.0.0.1:{port}/index.html{qs}#{place}", wait_until="domcontentloaded")
    return b, pg, log

def wait_live(pg, place, limit=240):
    """seconds until the place is up, or None; GitHub's machines draw 3D in software, where one place can take over 100 s"""
    t0 = time.time()
    try:
        pg.wait_for_function("id => window._atlas && _atlas.ready() && location.hash === '#' + id", arg=place, timeout=limit * 1000)
        return round(time.time() - t0, 1)
    except Exception as e:
        print("    " + str(e).split("\n")[0][:200])
        return None

# In these places the two pins are so close on screen that one name waits for the other: Victoria's are 70 m apart on a 5 km map, and
# at 1920 px the Grand Mosque's names clear each other by 2 px. One name must show, and each must show when its pin is chosen.
ONE_FITS = {"victoria", "mosque"}
def need(id, st): return max(1, min(1 if id in ONE_FITS else 2, st["marks"]))

# the map turns slowly by itself and glides in from the last place, so names come and go: read them at rest, in the opening view
REST = "() => { const v = ATLAS.views.find(v => '#' + v.id === location.hash); _atlas.cam.az = v.az === undefined ? Math.PI : v.az; _atlas.jump() }"
FRAMES = "n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f() })"
def settle(pg, id, rounds=8):
    """names are placed as frames are drawn, and software drawing can take seconds a frame: count frames, not seconds"""
    t0 = time.time()
    for _ in range(rounds):
        pg.evaluate(REST); pg.evaluate(FRAMES, 3); pg.wait_for_timeout(700)  # the names fade in over 0.45 s
        st = pg.evaluate(STATE); st["after"] = round(time.time() - t0, 1)
        if st["shown"] >= need(id, st): break
    return st

def main():
    with sync_playwright() as p:
        print(f"=== {ENGINE}: Marina & Palm opened from a link ===")
        b, pg, log = session(p, "marina")
        s = wait_live(pg, "marina")
        check(s is not None, f"Marina & Palm opens from its own link ({s} s)")
        try: print("   ", pg.evaluate(STATE))
        except Exception as e: print("    state failed", str(e)[:200])
        if s is None: print("\n".join(log[-20:]))
        try:
            if SHOT_DIR: pg.screenshot(path=os.path.join(SHOT_DIR, f"{ENGINE}_marina_link.png"), timeout=30000)
        except Exception as e: print("    no picture", str(e)[:100])
        b.close()
        for sty, nm in (("3", "Fantasy"), ("2", "Paper")):
            b, pg, log = session(p, "marina", init=f"localStorage.setItem('atlas-style','{sty}');")
            s = wait_live(pg, "marina"); check(s is not None, f"Marina & Palm opens in {nm} ({s} s)"); b.close()

        print(f"=== {ENGINE}: a request that never answers ===")
        b = getattr(p, ENGINE).launch(args=ARGS); cx = b.new_context(viewport={"width": 900, "height": 700}, service_workers="block"); pg = cx.new_page(); pg.add_init_script(INIT)
        pg.route("**/data/marina/img.jpg", lambda rt: None)  # left hanging on purpose
        pg.goto(f"http://127.0.0.1:{port}/index.html?debug&fast#marina", wait_until="domcontentloaded")
        s = wait_live(pg, "marina"); check(s is not None, f"Marina & Palm still opens when its photo's first request hangs ({s} s)"); b.close()

        print(f"=== {ENGINE}: every place at desktop size ===")
        b, pg, log = session(p, "sey")
        print("    first place", wait_live(pg, "sey"))
        ids = ONLY or pg.evaluate("() => ATLAS.views.map(v => v.id)")
        n, of = map(int, os.environ.get("PLACES_PART", "1/1").split("/")); ids = ids[n - 1::of]  # parts run side by side
        for id in ids:
            pg.evaluate("id => { _atlas.go(id) }", id)
            s = wait_live(pg, id)
            if s is None:
                check(False, f"{id} finished"); print("\n".join(log[-12:])); b.close(); b, pg, log = session(p, "sey"); wait_live(pg, "sey"); continue
            st = settle(pg, id)
            check(st["shown"] >= need(id, st), f"{id}: up in {s} s, {st['shown']} of {st['marks']} pin labels showing after {st['after']} s more, {st['hid']} held back, fps {st['fps']}")
            check(not st["on"] and st["load"] == "" and "Loading" not in st["sr"], f"{id}: loading message cleared (text {st['load']!r}, spoken {st['sr']!r})")
            if id in ONE_FITS:
                for i in range(st["marks"]):
                    pg.evaluate("i => { _atlas.focus(i); _atlas.jump() }", i); pg.evaluate(FRAMES, 3)
                    try: pg.wait_for_function("i => { const e = document.querySelectorAll('#labels .lb:not(.area)')[i]; return !e.classList.contains('hid') && +getComputedStyle(e).opacity > .5 }", arg=i, timeout=40000); ok = True
                    except Exception: ok = False
                    check(ok, f"{id}: pin {i + 1} shows its name when chosen")
                pg.evaluate("() => _atlas.unfocus()")
            if SHOT_DIR:
                try: pg.screenshot(path=os.path.join(SHOT_DIR, f"{ENGINE}_{id}.png"), timeout=6000)
                except Exception as e: print("    no picture", str(e)[:100])
        print(f"=== {ENGINE}: looks, creatures and controls ===")
        boot = pg.evaluate("() => { const b = document.querySelector('#boot'); return [b.textContent, getComputedStyle(b).display, /Loading satellite/.test(document.body.innerText)] }")
        check(boot == ["", "none", False], f"The opening message is gone from the page ({boot})")
        # a look picked just before changing place is kept (it used to be lost, leaving Fantasy behind)
        pg.evaluate("() => _atlas.go('sey')"); wait_live(pg, "sey")
        pg.evaluate("() => document.querySelector('#style [data-s=\"3\"]').click()"); pg.wait_for_timeout(1500); wait_live(pg, "sey")
        pg.evaluate("() => { document.querySelector('#style [data-s=\"0\"]').click(); _atlas.go('ladigue') }"); wait_live(pg, "ladigue"); pg.wait_for_timeout(1000)
        k = pg.evaluate("() => ({ fan: _atlas.U.uFan.value, cre: document.querySelectorAll('#labels .cre').length, marks: _atlas.marks() })")
        check(k["fan"] == 0 and k["cre"] == 0 and "Anse Source d'Argent" in k["marks"], f"Fantasy to Real then La Digue shows the real map ({k})")
        # Anse Source d'Argent is on the south-west coast: nearer the viewer than La Passe now that the view opens from there
        # creatures: names showing, and tapping one records it
        pg.evaluate("() => document.querySelector('#style [data-s=\"3\"]').click()"); pg.wait_for_timeout(1500); wait_live(pg, "ladigue"); pg.wait_for_timeout(1500)
        # on a slow machine the names can still be fading in: wait for the first one, and fail below if none comes
        try: pg.wait_for_function("() => [...document.querySelectorAll('#labels .cre:not(.hid)')].some(e => +getComputedStyle(e).opacity > .5)", timeout=30000)
        except Exception: pass
        c = pg.evaluate("""() => { const v = [...document.querySelectorAll('#labels .cre:not(.hid) button')].filter(b => +getComputedStyle(b.parentNode).opacity > .5); const all = document.querySelectorAll('#labels .cre').length;
          if (v[0]) v[0].click(); return { all, shown: v.length, found: document.querySelector('#hunt b').textContent } }""")
        check(c["shown"] >= 1 and c["found"] == "1", f"Creature names show and tapping one records it ({c})")
        pg.keyboard.press("Escape")
        # controls: hidden ones come back for the mouse and an arrow key, and stay while the mouse is on them
        idle = "() => document.body.classList.contains('idle')"
        cur = "() => location.hash"
        pg.mouse.move(900, 500); pg.evaluate("() => document.body.classList.add('idle')"); h0 = pg.evaluate(cur)
        pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(300)
        check(not pg.evaluate(idle) and pg.evaluate(cur) == h0 and not pg.evaluate("() => document.body.classList.contains('switching')"), "First arrow key wakes hidden controls without changing place")
        pg.evaluate("() => document.body.classList.add('idle')"); pg.mouse.move(700, 400); pg.wait_for_timeout(200)
        check(not pg.evaluate(idle), "Moving the mouse wakes hidden controls")
        pg.evaluate("() => document.body.classList.add('idle')"); pg.wait_for_timeout(300)
        hit = pg.evaluate("() => { const r = document.querySelector('#set').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && !!e.closest('#set') }")
        check(hit, "Nothing covers a hidden control when a mouse is used")
        pg.evaluate("() => { document.body.classList.add('idle'); document.querySelector('#hunt').dispatchEvent(new MouseEvent('click', { bubbles: false })) }"); pg.wait_for_timeout(200)
        check(not pg.evaluate(idle), "A click sent straight to a hidden control brings the controls back"); pg.keyboard.press("Escape")
        pg.evaluate("() => document.body.classList.add('idle')"); pg.locator("#set").click(); pg.wait_for_timeout(300)
        ver = pg.evaluate("() => document.querySelector('#setVer') && document.querySelector('#setVer').textContent + '|' + ATLAS.build")
        check(pg.evaluate("() => document.querySelector('#setS').classList.contains('on')"), "A mouse click on a hidden control works the first time")
        check(ver and ver.split("|")[0].endswith(ver.split("|")[1].upper()), f"Settings shows the version ({ver})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        bx = pg.locator("#style").bounding_box(); pg.mouse.move(bx["x"] + bx["width"] / 2, bx["y"] + bx["height"] / 2); pg.wait_for_timeout(9500)
        check(not pg.evaluate(idle), "Controls stay while the mouse rests on them")
        pg.mouse.move(960, 480); pg.wait_for_timeout(12000)
        check(pg.evaluate(idle), "Controls still rest after 7 quiet seconds")
        errs = [l for l in log if l.startswith(("PAGEERR", "error"))]
        check(not errs, f"No errors while visiting every place ({errs[:3]})")
        b.close()

main()
print(f"\n=== {ENGINE} PLACES SUMMARY: {len(failures)} failures ===")
for f in failures: print("  - " + f)
sys.exit(1 if failures else 0)
