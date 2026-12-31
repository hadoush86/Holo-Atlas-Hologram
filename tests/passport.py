#!/usr/bin/env python3
"""
Travel passport, tabs, notes, backup and restore checks at phone size (upright and sideways).
Run: python3 -u tests/passport.py [webkit|chromium] [screenshot_dir] [1|2]
Part 1: card controls, cross-map entries, creature cards, tabs, filters, navigation, pitfalls, sideways.
Part 2: file and code backup/restore, validation, conflict merge, undo, XSS, __proto__, storage errors,
        two tabs, home screen app share path, and offline use. Runs both without a part.
"""
import base64, datetime, http.server, json, os, socketserver, sys, tempfile, threading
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

srv = S(("127.0.0.1", 0), Q)
threading.Thread(target=srv.serve_forever, daemon=True).start()
PORT = srv.server_address[1]
BASE = f"http://127.0.0.1:{PORT}/index.html"

fails = []
def check(ok, msg):
    print(("  PASS " if ok else "  FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if ENGINE == "chromium" else []
FRAMES = "n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f() })"

def log(name, f):
    if os.environ.get("LOG_SHOTS"):
        print(f"SHOT {ENGINE}_{name} " + base64.b64encode(open(f, "rb").read()).decode(), flush=True)
def shot(pg, name):
    if not SHOTS: return
    f = os.path.join(SHOTS, f"{ENGINE}_{name}.jpg")
    pg.screenshot(path=f, type="jpeg", quality=55, scale="css", timeout=90000)
    log(name, f)

def open_ctx(browser, w=390, h=844, init="", base_url=BASE, qs="?debug&fast#dxb"):
    cx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=True, has_touch=True, accept_downloads=True)
    cx.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-set','{\"rest\":0}');" + init + "}")
    pg = cx.new_page()
    pg.set_default_timeout(120000)
    errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERR: " + str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "404" not in m.text else None)
    pg.goto(base_url + qs, wait_until="domcontentloaded")
    pg.wait_for_function("() => window._atlas && _atlas.ready()")
    pg.evaluate(FRAMES, 4)
    return cx, pg, errs

def open_mark(pg, title):
    idx = pg.evaluate("t => _atlas.marks().indexOf(t)", title)
    if idx < 0: raise AssertionError(f"Mark not found: {title} in {pg.evaluate('() => _atlas.marks()')}")
    pg.evaluate("i => _atlas.focus(i)", idx)
    pg.wait_for_function("t => document.querySelector('#card').classList.contains('on') && document.querySelector('#cn').textContent === t", arg=title)
    pg.wait_for_timeout(200)

def open_passport_tab(pg):
    pg.evaluate("() => document.querySelector('#hunt').click()")
    pg.wait_for_function("() => document.querySelector('#jourS').classList.contains('on')")
    pg.evaluate("() => document.querySelector('#tabPass').click()")
    pg.wait_for_function("() => !document.querySelector('#passPane').hidden")
    pg.wait_for_timeout(150)

def read_store(pg):
    return pg.evaluate("() => { const r = localStorage.getItem('atlas-passport'); return r ? JSON.parse(r) : null }")

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch(args=ARGS)
    all_errs = []

    if PART in ("", "1"):
        print("=== Part 1: Card, cross-map, creatures, tabs, filters, pitfalls, sideways ===")
        cx, pg, errs = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
        url0 = pg.evaluate("() => location.href")
        today = pg.evaluate("() => PASSPORT.localYmd()")

        # 1. Stamp, date, note, dream, remove stamp keeps note, persistence across reload
        open_mark(pg, "Burj Khalifa")
        check(pg.locator("#cpass").is_visible(), "Passport controls visible on landmark card")
        check(pg.locator("#cimg").count() == 1 and pg.locator("#cw").is_visible(), "Photo container and text remain intact")
        check(pg.locator("#cgo").is_visible() and "Open" in pg.locator("#cgo").inner_text(), "Open in 3D button remains visible and intact")

        pg.click("#cpStamp")
        pg.wait_for_timeout(120)
        check(pg.get_attribute("#cpStamp", "aria-pressed") == "true", "Stamp visited sets aria-pressed=true")
        check(pg.input_value("#cpDate") == today, f"Stamping sets today's local date ({today})")
        pg.fill("#cpDate", "2025-11-15")
        pg.dispatch_event("#cpDate", "change")
        pg.wait_for_timeout(120)
        check(read_store(pg)["entries"]["Burj Khalifa"]["date"] == "2025-11-15", "Changing date persists immediately")
        # Check aria-live="off" on #cpass and quiet #cpStat updates (Fix 9)
        check(pg.get_attribute("#cpass", "aria-live") == "off" and pg.get_attribute("#cpStat", "role") is None,
              "#cpass sets aria-live=off and #cpStat has no live-region role")
        # Clearing date moves focus back to #cpDate (Fix 10)
        pg.click("#cpClearDate")
        pg.wait_for_timeout(120)
        check(read_store(pg)["entries"]["Burj Khalifa"]["date"] == "", "Clearing date keeps visited stamp with empty date")
        check(pg.evaluate("() => document.activeElement && document.activeElement.id") == "cpDate",
              "Clear date moves focus back to #cpDate")
        # Pre-1900 date rejected; half-typed/invalid date not reset while focused, restored on blur (Fix 11)
        check(not pg.evaluate("() => PASSPORT.validYmd('1899-12-31')") and pg.evaluate("() => PASSPORT.validYmd('1900-01-01')"),
              "validYmd rejects years before 1900 and accepts 1900-01-01")
        pg.fill("#cpDate", "2026-01-05")
        pg.dispatch_event("#cpDate", "change")
        pg.wait_for_timeout(80)
        pg.evaluate("""() => {
            const d = document.querySelector('#cpDate');
            d.focus();
            d.value = '1899-05-01';
            d.dispatchEvent(new Event('change', { bubbles: true }));
            window.__dateDuringFocus = d.value;
            d.blur();
            window.__dateAfterBlur = d.value;
        }""")
        date_chk = pg.evaluate("() => ({ during: window.__dateDuringFocus, after: window.__dateAfterBlur, stored: JSON.parse(localStorage.getItem('atlas-passport')).entries['Burj Khalifa'].date })")
        check(date_chk["during"] == "1899-05-01" and date_chk["after"] == "2026-01-05" and date_chk["stored"] == "2026-01-05",
              f"Pre-1900 date kept while focused, rejected from storage, restored on blur ({date_chk})")

        pg.click("#cpNoteBtn")
        pg.fill("#cpNote", "View at dusk from the deck.")
        pg.wait_for_timeout(120)
        check(pg.text_content("#cpStat") == "Saved", "Note auto-saves while typing")
        check(pg.text_content("#cpCount") == "27 / 500", "Note counter updates")
        # Typing again when already Saved does not mutate #cpStat text node (Fix 9)
        pg.evaluate("""() => {
            window.__statMuts = 0;
            const s = document.querySelector('#cpStat');
            window.__statObs = new MutationObserver(() => { window.__statMuts++; });
            window.__statObs.observe(s, { childList: true, characterData: true, subtree: true });
        }""")
        pg.fill("#cpNote", "View at dusk from the deck!")
        pg.wait_for_timeout(80)
        stat_muts = pg.evaluate("() => { window.__statObs.disconnect(); return window.__statMuts; }")
        check(stat_muts == 0, f"#cpStat text does not rewrite when already 'Saved' (muts={stat_muts})")

        # Check font-size >= 16px and user-select enabled on card fields
        styles_card = pg.evaluate("""() => ['cpNote','cpDate'].map(id => {
            const s = getComputedStyle(document.getElementById(id));
            return { id, fs: parseFloat(s.fontSize), us: s.userSelect || s.webkitUserSelect };
        })""")
        check(all(x["fs"] >= 16 and x["us"] in ("text", "auto") for x in styles_card), f"Card inputs >= 16px and selectable ({styles_card})")

        # Swipe downward starting inside #cpNote must NOT move or close #card
        nr = pg.evaluate("() => { const r = document.querySelector('#cpNote').getBoundingClientRect(); return [r.x + 30, r.y + 20] }")
        pg.evaluate("""([x, y]) => {
            const n = document.querySelector('#cpNote');
            n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 91, pointerType: 'touch', clientX: x, clientY: y }));
            n.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 91, pointerType: 'touch', clientX: x, clientY: y + 140 }));
            window.__swiping = document.querySelector('#card').classList.contains('swiping');
            n.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 91, pointerType: 'touch', clientX: x, clientY: y + 140 }));
        }""", nr)
        pg.wait_for_timeout(150)
        check(not pg.evaluate("() => window.__swiping") and pg.evaluate("() => document.querySelector('#card').classList.contains('on')"),
              "Swiping inside #cpNote does not drag or close #card")

        # Escape inside #cpNote closes card AND keeps already-saved note
        pg.focus("#cpNote")
        pg.fill("#cpNote", "Saved before Escape.")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(200)
        check(not pg.evaluate("() => document.querySelector('#card').classList.contains('on')"), "Escape inside #cpNote closes #card")
        check(read_store(pg)["entries"]["Burj Khalifa"]["note"] == "Saved before Escape.", "Note typed before Escape is saved")

        # Re-open, toggle dream, remove stamp keeps note & dream and focuses #cpStamp (Fix 10)
        open_mark(pg, "Burj Khalifa")
        pg.click("#cpDream")
        pg.wait_for_timeout(100)
        pg.click("#cpRemoveStamp")
        pg.wait_for_timeout(120)
        ent = read_store(pg)["entries"]["Burj Khalifa"]
        check(ent["visited"] is False and ent["date"] == "" and ent["dream"] is True and ent["note"] == "Saved before Escape.",
              f"Removing stamp keeps note and dream ({ent})")
        check(pg.evaluate("() => document.activeElement && document.activeElement.id") == "cpStamp",
              "Remove stamp moves focus back to #cpStamp")

        # Put stamp back for cross-map test, check URL never changed
        pg.click("#cpStamp")
        pg.wait_for_timeout(150)
        shot(pg, "passport_card")
        check(pg.evaluate("() => location.href") == url0, "Web address never changes from passport actions")

        # Reload persistence
        pg.reload(wait_until="domcontentloaded")
        pg.wait_for_function("() => window._atlas && _atlas.ready()")
        open_mark(pg, "Burj Khalifa")
        ent_rel = read_store(pg)["entries"]["Burj Khalifa"]
        check(ent_rel["visited"] and ent_rel["dream"] and ent_rel["note"] == "Saved before Escape.", "Passport persists across reload")

        # 2. Cross-map identity: Burj Khalifa in #downtown shows same entry
        pg.evaluate("() => _atlas.go('downtown')")
        pg.wait_for_function("() => window._atlas && _atlas.ready()")
        open_mark(pg, "Burj Khalifa")
        check(pg.get_attribute("#cpStamp", "aria-pressed") == "true" and pg.input_value("#cpNote") == "Saved before Escape.",
              "Same landmark on second map (#downtown) shares one entry")

        # Paper mode also shows passport controls on landmark card
        pg.evaluate("() => _atlas.style(2)")
        pg.wait_for_timeout(200)
        open_mark(pg, "Museum of the Future")
        check(pg.locator("#cpass").is_visible(), "Passport controls work in Paper look")
        pg.evaluate("() => document.querySelector('#cpDream').click()")
        pg.wait_for_timeout(100)
        pg.evaluate("() => document.querySelector('#x').click()")

        # Add a missing/renamed landmark directly into localStorage to verify it's never dropped
        pg.evaluate("""() => {
            const d = JSON.parse(localStorage.getItem('atlas-passport'));
            d.entries['Old Renamed Lighthouse'] = { visited: true, date: '2024-05-01', dream: false, note: 'Still kept here.', view: 'removed-map', lon: null, lat: null, updated: new Date().toISOString() };
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")

        # 3. Creature card in Fantasy hides #cpass
        pg.evaluate("() => _atlas.style(3)")
        pg.wait_for_timeout(300)
        cre_idx = pg.evaluate("() => _atlas.pins().findIndex(m => !!m.cre)")
        check(cre_idx >= 0, f"Found creature mark in Fantasy (idx={cre_idx})")
        if cre_idx >= 0:
            pg.evaluate("i => _atlas.focus(i)", cre_idx)
            pg.wait_for_timeout(250)
            check(pg.evaluate("() => document.querySelector('#cpass').hidden"), "Creature card hides passport controls")
            pg.click("#x")
            pg.wait_for_timeout(150)

        # 4. #hunt pill count, Field Journal opens first (100 .jitem), Passport tab & filters & orphan
        hunt_txt = pg.text_content("#hunt b").strip()
        check(hunt_txt.isdigit(), f"#hunt pill keeps showing creature count ({hunt_txt!r})")
        pg.click("#hunt")
        pg.wait_for_function("() => document.querySelector('#jourS').classList.contains('on')")
        pg.wait_for_timeout(200)
        check(pg.get_attribute("#tabJour", "aria-selected") == "true" and pg.locator("#jourGrid .jitem").count() == 100,
              "Journal opens on Field Journal first with 100 .jitem entries")
        shot(pg, "passport_journal")
        pg.click("#tabPass")
        pg.wait_for_function("() => !document.querySelector('#passPane').hidden")
        check(pg.locator("#passPane .jitem").count() == 0, "Passport entries do not use .jitem class")
        check(pg.locator("#passList .pgrp").count() == 2, "Entries grouped by country (UAE + Other places)")
        shot(pg, "passport_tab")

        # Missing/renamed landmark has no map link (<button>)
        orphan = pg.locator("#passList .pitem-orphan")
        check(orphan.count() == 1 and "Old Renamed Lighthouse" in orphan.inner_text(), "Missing/renamed landmark is kept in passport")
        check(orphan.evaluate("el => el.tagName !== 'BUTTON' && !el.querySelector('button,a')"), "Missing/renamed landmark has no map link")

        # Filter Visited vs Dream (Burj Khalifa is BOTH)
        pg.click("#passFilter button[data-f='visited']")
        vis_txt = pg.locator("#passList").inner_text()
        check("Burj Khalifa" in vis_txt and "Old Renamed Lighthouse" in vis_txt and "Museum of the Future" not in vis_txt,
              "Visited filter shows visited entries including both-tagged place")
        pg.click("#passFilter button[data-f='dream']")
        drm_txt = pg.locator("#passList").inner_text()
        check("Burj Khalifa" in drm_txt and "Museum of the Future" in drm_txt and "Old Renamed Lighthouse" not in drm_txt,
              "Dream filter shows dream entries including both-tagged place")
        pg.click("#passFilter button[data-f='all']")

        # Tab trap reaches #passPasteIn textarea, swipe inside paste box does not close, Escape closes #jourS
        pg.click("#passRestToggle")
        pg.wait_for_timeout(120)
        styles_pass = pg.evaluate("""() => ['passPasteIn','passCodeTxt'].map(id => {
            const el = document.getElementById(id);
            const s = getComputedStyle(el);
            return { id, fs: parseFloat(s.fontSize), us: s.userSelect || s.webkitUserSelect };
        })""")
        check(all(x["fs"] >= 16 and x["us"] in ("text", "auto") for x in styles_pass), f"Passport textareas >= 16px and selectable ({styles_pass})")
        pg.focus("#passPasteIn")
        pg.keyboard.press("Tab")
        still_trapped = pg.evaluate("() => document.querySelector('#jourS').contains(document.activeElement)")
        pg.focus("#jourX")
        pg.keyboard.press("Shift+Tab")
        wrapped_in = pg.evaluate("() => document.querySelector('#jourS').contains(document.activeElement)")
        check(still_trapped and wrapped_in, "Tab / Shift+Tab focus trap works with #passPasteIn textarea inside #jourS")

        pg.locator("#passPasteIn").scroll_into_view_if_needed()
        pr_pos = pg.evaluate("() => { const r = document.querySelector('#passPasteIn').getBoundingClientRect(); return [r.x + 30, r.y + 20] }")
        pg.evaluate("""([x, y]) => {
            const n = document.querySelector('#passPasteIn');
            n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 92, pointerType: 'touch', clientX: x, clientY: y }));
            n.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 92, pointerType: 'touch', clientX: x, clientY: y + 140 }));
            window.__pasteSwiping = document.querySelector('#jourS').classList.contains('swiping');
            n.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 92, pointerType: 'touch', clientX: x, clientY: y + 140 }));
        }""", pr_pos)
        pg.wait_for_timeout(120)
        check(not pg.evaluate("() => window.__pasteSwiping") and pg.evaluate("() => document.querySelector('#jourS').classList.contains('on')"),
              "Swiping inside #passPasteIn paste box does not drag or close #jourS")
        pg.focus("#passPasteIn")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(180)
        check(not pg.evaluate("() => document.querySelector('#jourS').classList.contains('on')"),
              "Escape with #passPasteIn paste box focused closes #jourS")

        # Re-open passport tab (verify Escape didn't break re-opening) and tap entry from Fantasy -> Real
        open_passport_tab(pg)
        pg.locator("#passList button.pitem", has_text="Burj Khalifa").click()
        pg.wait_for_function("() => document.querySelector('#card').classList.contains('on') && document.querySelector('#cn').textContent === 'Burj Khalifa'")
        check(pg.evaluate("() => document.body.dataset.style === 'real'"), "Tapping passport entry from Fantasy switches to Real first")
        pg.click("#x")

        # Re-opening #hunt always starts on Field Journal again
        pg.click("#hunt")
        pg.wait_for_function("() => document.querySelector('#jourS').classList.contains('on')")
        check(pg.get_attribute("#tabJour", "aria-selected") == "true", "Re-opening #hunt resets to Field Journal tab")
        pg.click("#jourX")
        # Close sun dial closes when card/passport opens, keeping chosen light
        pg.evaluate("() => { _atlas.dial(600); SUNDIAL.open(); }")
        pg.wait_for_timeout(150)
        open_mark(pg, "Burj Khalifa")
        pg.wait_for_timeout(200)
        check(pg.evaluate("() => !SUNDIAL.isOpen() && _atlas.clock().mode === 'dial' && Math.round(_atlas.clock().min) === 600"),
              "Opening landmark card closes sun dial and keeps chosen light")
        all_errs.extend(errs)
        cx.close()

        # goToLandmark when target map fails to load must not falsely say "is not on this map" (Fix 12)
        cx_fail = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, service_workers="block")
        cx_fail.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-set','{\"rest\":0}');localStorage.setItem('atlas-passport', JSON.stringify({ v: 1, updated: '2026-02-01T10:00:00.000Z', lastBackup: null, entries: { 'Sheikh Zayed Grand Mosque': { visited: true, date: '2026-02-01', dream: false, note: 'Load fail check.', view: 'abu', lon: 54.475, lat: 24.4128, updated: '2026-02-01T10:00:00.000Z' } } }));}")
        pg_fail = cx_fail.new_page()
        pg_fail.set_default_timeout(120000)
        errs_fail = []
        pg_fail.on("pageerror", lambda e: errs_fail.append("PAGEERR: " + str(e)))
        pg_fail.route("**/data/abu/**", lambda r: r.abort())
        pg_fail.goto(BASE + "?debug&fast#dxb", wait_until="domcontentloaded")
        pg_fail.wait_for_function("() => window._atlas && _atlas.ready()")
        pg_fail.evaluate(FRAMES, 4)
        open_passport_tab(pg_fail)
        pg_fail.locator("#passList button.pitem", has_text="Sheikh Zayed Grand Mosque").click()
        pg_fail.wait_for_function("() => document.querySelector('#load').classList.contains('err')", timeout=15000)
        pg_fail.wait_for_timeout(200)
        fail_nav = pg_fail.evaluate("() => ({ loadErr: document.querySelector('#load').classList.contains('err'), toast: (document.querySelector('#toast') && document.querySelector('#toast').textContent) || '', cardOn: document.querySelector('#card').classList.contains('on') })")
        page_errs_fail = [e for e in errs_fail if e.startswith("PAGEERR:")]
        check(fail_nav["loadErr"] and "is not on this map" not in fail_nav["toast"] and not fail_nav["cardOn"] and len(page_errs_fail) == 0,
              f"goToLandmark shows load error without falsely saying not on this map ({fail_nav}, pageErrs={page_errs_fail})")
        cx_fail.close()

        # Sideways 844x390 layout check + screenshots
        cx, pg, errs = open_ctx(b, 844, 390, qs="?debug&fast#dxb")
        open_mark(pg, "Burj Khalifa")
        pg.click("#cpStamp")
        pg.click("#cpNoteBtn")
        pg.fill("#cpNote", "Sideways note check.")
        pg.wait_for_timeout(200)
        cr = pg.evaluate("() => { const r = document.querySelector('#card').getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, in: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight } }")
        check(cr["in"], f"Sideways 844x390 card fits on screen ({cr})")
        shot(pg, "passport_side_card")
        pg.click("#x")
        pg.evaluate("() => document.querySelector('#hunt').click()")
        pg.wait_for_function("() => document.querySelector('#jourS').classList.contains('on')")
        pg.wait_for_function("() => { const r = document.querySelector('#jourS').getBoundingClientRect(); return Math.abs(r.top - 8) < 2 && r.bottom <= innerHeight; }", timeout=10000)
        pg.wait_for_timeout(150)
        shot(pg, "passport_side_journal")
        pg.evaluate("() => document.querySelector('#tabPass').click()")
        pg.wait_for_function("() => !document.querySelector('#passPane').hidden")
        pg.wait_for_timeout(150)
        jr = pg.evaluate("() => { const r = document.querySelector('#jourS').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.right), b: Math.round(r.bottom), in: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, w: Math.round(r.width), h: Math.round(r.height) } }")
        check(jr["in"], f"Sideways 844x390 passport sheet fits on screen ({jr})")
        shot(pg, "passport_side_tab")
        all_errs.extend(errs)
        cx.close()

    if PART in ("", "2"):
        print("=== Part 2: Backup, restore, validation, conflicts, XSS, errors, multi-tab, standalone, offline ===")
        # 5. Create rich passport with Arabic, accents, emoji, XSS payload and __proto__
        cx, pg, errs = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
        open_mark(pg, "Burj Khalifa")
        pg.click("#cpStamp")
        pg.click("#cpDream")
        pg.click("#cpNoteBtn")
        rich_note = "برج خليفة · Vallée de Mai 🌴🕌✨ <img src=x onerror=\"window.__xss=1\"><b>bold</b>"
        pg.fill("#cpNote", rich_note)
        pg.click("#x")

        open_passport_tab(pg)
        check("Not backed up yet" in pg.text_content("#passBakInfo"), "Initially shows Not backed up yet")

        # Download JSON backup file — download alone must NOT update Last backup (Fix 4)
        with pg.expect_download() as dl_info:
            pg.click("#passBakFile")
        dl = dl_info.value
        check(dl.suggested_filename.startswith("holo-atlas-passport-") and dl.suggested_filename.endswith(".json"),
              f"Backup file name matches expected pattern ({dl.suggested_filename})")
        tmp_json = os.path.join(tempfile.gettempdir(), f"passport_test_{ENGINE}.json")
        dl.save_as(tmp_json)
        pg.wait_for_timeout(150)
        check("Not backed up yet" in pg.text_content("#passBakInfo")
              and "Download started" in pg.text_content("#passBakMsg")
              and pg.locator("#passBakDone").is_visible(),
              "File download alone does not update Last backup and shows I have the file")
        # Confirming "I have the file" marks THAT payload backed up and moves focus to #passBakFile
        pg.click("#passBakDone")
        pg.wait_for_timeout(120)
        check("Last backup:" in pg.text_content("#passBakInfo") and "Up to date" in pg.text_content("#passBakInfo"),
              "Last backup updates to Up to date after pressing I have the file")
        check(pg.evaluate("() => document.activeElement && document.activeElement.id") == "passBakFile",
              "Pressing I have the file moves focus to #passBakFile")

        # Edit after backup -> Changes since last backup
        pg.evaluate("""() => new Promise(r => setTimeout(r, 25))""")
        pg.click("#jourX")
        open_mark(pg, "Museum of the Future")
        pg.click("#cpDream")
        pg.click("#x")
        open_passport_tab(pg)
        check("Changes since last backup" in pg.text_content("#passBakInfo"), "Detects changes made after last backup")

        # Backup code (mock clipboard success so Last backup updates)
        pg.evaluate("() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } }, configurable: true })")
        pg.click("#passBakCode")
        pg.wait_for_timeout(200)
        code = pg.evaluate("() => window.__copied || document.querySelector('#passCodeTxt').value")
        check(code.startswith("HOLO1:") and code.count(":") == 2, f"Backup code uses HOLO1 prefix + checksum ({code[:24]}...)")
        check("Up to date" in pg.text_content("#passBakInfo"), "Last backup updates after code copy succeeds")

        # Show code, add a stamp directly in storage, click Copy code again -> copied code holds new stamp (Fix 1)
        pg.evaluate("""() => {
            const d = JSON.parse(localStorage.getItem('atlas-passport'));
            d.entries['Dubai Opera'] = { visited: true, date: '2026-04-02', dream: false, note: 'New stamp after code shown.', view: 'downtown', lon: 55.278, lat: 25.193, updated: new Date(Date.now() + 50).toISOString() };
            d.updated = new Date(Date.now() + 50).toISOString();
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")
        pg.click("#passCodeCopy")
        pg.wait_for_timeout(150)
        code_fresh = pg.evaluate("() => window.__copied")
        decoded_fresh = pg.evaluate("c => PASSPORT.parseBackupText(c)", code_fresh)
        check(decoded_fresh["ok"] and "Dubai Opera" in decoded_fresh["good"],
              "Copy code re-reads storage and copies a fresh code containing the new stamp")
        # resetTab() hides #passCodeOut (Fix 1)
        pg.evaluate("() => PASSPORT.resetTab()")
        check(pg.evaluate("() => document.querySelector('#passCodeOut').hidden"),
              "resetTab() hides the backup code panel")
        all_errs.extend(errs)
        cx.close()

        # Restore JSON file (1 entry taken before adding Museum) AND spaced code (2 entries) into empty browser contexts
        for label, payload, is_file, want_n, want_mus in [
            ("JSON file", tmp_json, True, 1, False),
            ("HOLO1 code with whitespace", "\n  " + "\n".join(code[i:i+24] for i in range(0, len(code), 24)) + "  \n", False, 2, True),
        ]:
            cx2, pg2, errs2 = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
            open_passport_tab(pg2)
            if is_file:
                pg2.set_input_files("#passFileIn", payload)
            else:
                pg2.click("#passRestToggle")
                pg2.fill("#passPasteIn", payload)
                pg2.click("#passPasteGo")
            pg2.wait_for_function("() => !document.querySelector('#passPreview').hidden")
            check(f"{want_n} new · 0 unchanged · 0 different" in pg2.text_content("#passPreview"), f"Preview correct for {label}")
            pg2.click("#passRestApply")
            pg2.wait_for_timeout(150)
            st2 = read_store(pg2)
            has_mus = "Museum of the Future" in st2["entries"]
            check(st2["entries"]["Burj Khalifa"]["note"] == rich_note and has_mus == want_mus,
                  f"{label} restores Arabic, accents, emoji and all entries intact")
            # XSS check: plain text only, zero element tags inside .pnote
            xss_info = pg2.evaluate("""() => ({
                xss: window.__xss,
                tags: [...document.querySelectorAll('#passList .pnote')].reduce((n, p) => n + p.children.length, 0)
            })""")
            check(xss_info["xss"] is None and xss_info["tags"] == 0, f"HTML in note rendered strictly as plain text ({xss_info})")
            all_errs.extend(errs2)
            cx2.close()
        try: os.remove(tmp_json)
        except OSError: pass

        # 6. Refused backups: damaged, cut-off, oversized, newer-version, partly bad
        cx3, pg3, errs3 = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
        open_passport_tab(pg3)
        open_cases = [
            ("damaged code", code[:-1] + ("0" if code[-1] != "0" else "1")),
            ("cut-off code", code[:30]),
            ("oversized backup", "{" + " " * (1048576 + 10) + "}"),
            ("newer-version code", "HOLO2:e30:00000000"),
            ("newer-version JSON", json.dumps({"v": 2, "entries": {}})),
        ]
        pg3.click("#passRestToggle")
        for lbl, bad_txt in open_cases:
            pg3.fill("#passPasteIn", bad_txt)
            pg3.click("#passPasteGo")
            pg3.wait_for_timeout(100)
            msg = pg3.text_content("#passRestMsg")
            check(len(msg) > 10 and pg3.evaluate("() => document.querySelector('#passPreview').hidden") and read_store(pg3) is None,
                  f"Refuses {lbl} without changing anything ({msg[:60]})")

        # Partly bad backup (1 valid + 1 note of 501 chars — must NOT shorten silently)
        partly_bad = json.dumps({
            "v": 1,
            "entries": {
                "Burj Khalifa": {"visited": True, "date": "2026-02-01", "dream": False, "note": "Good entry.", "view": "downtown", "lon": 55.2744, "lat": 25.1972, "updated": "2026-02-01T10:00:00.000Z"},
                "Too Long Note": {"visited": True, "date": "2026-02-01", "dream": False, "note": "x" * 501, "view": "downtown", "lon": 55.2744, "lat": 25.1972, "updated": "2026-02-01T10:00:00.000Z"}
            }
        })
        pg3.fill("#passPasteIn", partly_bad)
        pg3.click("#passPasteGo")
        pg3.wait_for_timeout(120)
        pmsg = pg3.text_content("#passPreview")
        check("1 invalid entry was skipped" in pmsg and "1 new" in pmsg, f"Partly bad backup warns count and offers valid entries ({pmsg[:90]})")
        pg3.click("#passRestApply")
        pg3.wait_for_timeout(120)
        st3 = read_store(pg3)
        check("Burj Khalifa" in st3["entries"] and "Too Long Note" not in st3["entries"], "Partly bad restore saves valid entry and rejects 501-char note")
        # Focus lands on #passUndo after Restore (Fix 10)
        check(pg3.evaluate("() => document.activeElement && document.activeElement.id") == "passUndo",
              "Focus moves to #passUndo after Restore")

        # Restore -> back up -> Undo -> shows Changes since last backup (Fix 3)
        pg3.evaluate("() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } }, configurable: true })")
        pg3.click("#passBakCode")
        pg3.wait_for_timeout(150)
        check("Up to date" in pg3.text_content("#passBakInfo"), "Backup after restore shows Up to date before Undo")
        pg3.click("#passUndo")
        pg3.wait_for_timeout(150)
        check("Changes since last backup" in pg3.text_content("#passBakInfo"),
              "Restore -> back up -> Undo shows Changes since last backup")
        check(pg3.evaluate("() => document.activeElement && document.activeElement.id") in ("passRestFile", "passRestToggle"),
              "Focus moves to a restore button after Undo")

        # Re-add Burj Khalifa & Dubai Opera for per-place conflict preview, screenshot, cancel/apply/undo focus checks
        pg3.evaluate("""() => {
            const d = { v: 1, updated: '2026-02-01T10:00:00.000Z', lastBackup: null, entries: {
                'Burj Khalifa': { visited: true, date: '2026-02-01', dream: false, note: 'Good entry.', view: 'downtown', lon: 55.2744, lat: 25.1972, updated: '2026-02-01T10:00:00.000Z' },
                'Dubai Opera': { visited: false, date: '', dream: true, note: 'Device dream note.', view: 'downtown', lon: 55.278, lat: 25.193, updated: '2026-02-01T10:00:00.000Z' }
            }};
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")
        # 7. __proto__ safety + per-place conflict preview (Fix 14) + stale preview (Fix 8) + Undo
        proto_backup = json.dumps({
            "v": 1,
            "entries": {
                "__proto__": {"visited": True, "date": "2026-03-01", "dream": False, "note": "Proto safe.", "view": "dxb", "lon": 55.2, "lat": 25.2, "updated": "2026-03-01T10:00:00.000Z"},
                "Burj Khalifa": {"visited": True, "date": "2026-02-05", "dream": True, "note": "Backup note.", "view": "downtown", "lon": 55.2744, "lat": 25.1972, "updated": "2026-02-05T12:00:00.000Z"},
                "Dubai Opera": {"visited": True, "date": "2026-02-10", "dream": False, "note": "<b>Opera backup</b>", "view": "downtown", "lon": 55.278, "lat": 25.193, "updated": "2026-02-10T12:00:00.000Z"}
            }
        })
        pg3.click("#passRestToggle")
        pg3.fill("#passPasteIn", proto_backup)
        pg3.click("#passPasteGo")
        pg3.wait_for_timeout(150)
        check("1 new · 0 unchanged · 2 different" in pg3.text_content("#passPreview"), "Conflict preview counts 1 new and 2 different")
        # Both versions shown per place with plain text (Fix 14)
        conf_info = pg3.evaluate("""() => [...document.querySelectorAll('#passPreview fieldset.pconflict')].map(fs => ({
            legend: fs.querySelector('legend').textContent,
            text: fs.textContent,
            keepChecked: fs.querySelector('input[value=keep]').checked,
            tags: [...fs.querySelectorAll('.pdiff-note')].reduce((n, p) => n + p.children.length, 0)
        }))""")
        check(len(conf_info) == 2
              and all(c["keepChecked"] and c["tags"] == 0 for c in conf_info)
              and "Good entry." in conf_info[0]["text"] and "Backup note." in conf_info[0]["text"]
              and "Device dream note." in conf_info[1]["text"] and "<b>Opera backup</b>" in conf_info[1]["text"],
              f"Per-place conflict cards show both versions as plain text and default to keep ({conf_info})")
        pg3.locator("#passPreview").scroll_into_view_if_needed()
        pg3.wait_for_timeout(120)
        shot(pg3, "passport_preview")

        # Cancel moves focus to a restore button (Fix 10)
        pg3.click("#passRestCancel")
        pg3.wait_for_timeout(100)
        check(pg3.evaluate("() => document.activeElement && document.activeElement.id") in ("passRestFile", "passRestToggle"),
              "Cancel moves focus to a restore button")

        # Preview -> edit storage -> click Restore -> nothing overwritten, preview rebuilds (Fix 8)
        pg3.fill("#passPasteIn", proto_backup)
        pg3.click("#passPasteGo")
        pg3.wait_for_timeout(100)
        pg3.evaluate("""() => {
            const d = JSON.parse(localStorage.getItem('atlas-passport'));
            d.entries['Burj Khalifa'].note = 'Edited after preview.';
            d.updated = new Date(Date.now() + 200).toISOString();
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")
        pg3.click("#passRestApply")
        pg3.wait_for_timeout(150)
        stale_chk = pg3.evaluate("() => ({ msg: document.querySelector('#passRestMsg').textContent, prevVis: !document.querySelector('#passPreview').hidden, prevTxt: document.querySelector('#passPreview').textContent, hasProto: Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('atlas-passport')).entries, '__proto__'), bk: JSON.parse(localStorage.getItem('atlas-passport')).entries['Burj Khalifa'].note })")
        check("changed" in stale_chk["msg"].lower() and stale_chk["prevVis"] and "Edited after preview." in stale_chk["prevTxt"] and not stale_chk["hasProto"] and stale_chk["bk"] == "Edited after preview.",
              f"Stale preview refuses overwrite and rebuilds updated preview ({stale_chk['msg']})")

        # Apply rebuilt preview with defaults (keep device) -> __proto__ added safely
        pg3.click("#passRestApply")
        pg3.wait_for_timeout(120)
        st_keep = pg3.evaluate("() => ({ bk: JSON.parse(localStorage.getItem('atlas-passport')).entries['Burj Khalifa'].note, hasProto: Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('atlas-passport')).entries, '__proto__'), polluted: ({}).visited === true })")
        check(st_keep["bk"] == "Edited after preview." and st_keep["hasProto"] and not st_keep["polluted"],
              f"Default keeps device note and stores __proto__ safely ({st_keep})")
        proto_orphan = pg3.locator("#passList .pitem-orphan", has_text="__proto__")
        check(proto_orphan.count() == 1 and proto_orphan.evaluate("el => el.tagName !== 'BUTTON'"), "__proto__ renders safely with no map link")

        # Undo restores state before merge (removes __proto__)
        pg3.click("#passUndo")
        pg3.wait_for_timeout(120)
        has_proto_after = pg3.evaluate("() => Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('atlas-passport')).entries, '__proto__')")
        check(not has_proto_after, "Undo reverts the restore completely")

        # Choose keep on Burj Khalifa and backup on Dubai Opera (per-place selection, Fix 14)
        pg3.click("#passRestToggle")
        pg3.fill("#passPasteIn", proto_backup)
        pg3.click("#passPasteGo")
        pg3.wait_for_timeout(100)
        pg3.locator("#passPreview fieldset.pconflict", has_text="Dubai Opera").locator("input[value='backup']").click()
        pg3.click("#passRestApply")
        pg3.wait_for_timeout(120)
        st_mix = read_store(pg3)["entries"]
        check(st_mix["Burj Khalifa"]["note"] == "Edited after preview." and st_mix["Dubai Opera"]["note"] == "<b>Opera backup</b>",
              "Per-place conflict choices keep Burj Khalifa and update Dubai Opera")
        all_errs.extend(errs3)
        cx3.close()

        # Sideways 844x390 restore preview screenshot
        cx3s, pg3s, errs3s = open_ctx(b, 844, 390, qs="?debug&fast#dxb")
        pg3s.evaluate("""() => {
            const d = { v: 1, updated: '2026-02-01T10:00:00.000Z', lastBackup: null, entries: {
                'Burj Khalifa': { visited: true, date: '2026-02-01', dream: false, note: 'Device note at dusk.', view: 'downtown', lon: 55.2744, lat: 25.1972, updated: '2026-02-01T10:00:00.000Z' },
                'Dubai Opera': { visited: false, date: '', dream: true, note: 'Device dream note.', view: 'downtown', lon: 55.278, lat: 25.193, updated: '2026-02-01T10:00:00.000Z' }
            }};
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")
        pg3s.evaluate("() => document.querySelector('#hunt').click()")
        pg3s.wait_for_function("() => document.querySelector('#jourS').classList.contains('on')")
        pg3s.wait_for_function("() => { const r = document.querySelector('#jourS').getBoundingClientRect(); return Math.abs(r.top - 8) < 2 && r.bottom <= innerHeight; }", timeout=10000)
        pg3s.evaluate("() => document.querySelector('#tabPass').click()")
        pg3s.wait_for_function("() => !document.querySelector('#passPane').hidden")
        pg3s.evaluate("() => document.querySelector('#passRestToggle').click()")
        pg3s.fill("#passPasteIn", proto_backup)
        pg3s.evaluate("() => document.querySelector('#passPasteGo').click()")
        pg3s.wait_for_function("() => !document.querySelector('#passPreview').hidden")
        pg3s.evaluate("() => document.querySelector('#passPreview').scrollIntoView({ block: 'start' })")
        pg3s.wait_for_timeout(150)
        shot(pg3s, "passport_side_preview")
        all_errs.extend(errs3s)
        cx3s.close()

        # Test a: open card with note -> restore backup's version from sheet -> close sheet -> #cpNote updated & typing keeps it
        cx3b, pg3b, errs3b = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
        open_mark(pg3b, "Burj Khalifa")
        pg3b.click("#cpStamp")
        pg3b.click("#cpNoteBtn")
        pg3b.fill("#cpNote", "Old card note.")
        pg3b.wait_for_timeout(120)
        open_passport_tab(pg3b)
        pg3b.click("#passRestToggle")
        pg3b.fill("#passPasteIn", json.dumps({"v": 1, "entries": {"Burj Khalifa": {"visited": True, "date": "2026-07-01", "dream": False, "note": "Restored backup note.", "view": "dxb", "lon": 55.2744, "lat": 25.1972, "updated": "2026-07-01T10:00:00.000Z"}}}))
        pg3b.click("#passPasteGo")
        pg3b.wait_for_function("() => !document.querySelector('#passPreview').hidden")
        check(pg3b.text_content("#passRestApply") == "Restore",
              "Preview button reads 'Restore' when no entries are skipped")
        pg3b.locator("#passPreview fieldset.pconflict input[value='backup']").click()
        pg3b.click("#passRestApply")
        pg3b.wait_for_timeout(120)
        pg3b.click("#jourX")
        pg3b.wait_for_timeout(120)
        card_rest = pg3b.evaluate("() => ({ on: document.querySelector('#card').classList.contains('on'), note: document.querySelector('#cpNote').value })")
        check(card_rest["on"] and card_rest["note"] == "Restored backup note.",
              f"Open card redraws with restored note after closing sheet ({card_rest})")
        pg3b.evaluate("() => { const n = document.querySelector('#cpNote'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }")
        pg3b.keyboard.type("!")
        pg3b.wait_for_timeout(120)
        check(pg3b.input_value("#cpNote") == "Restored backup note.!" and read_store(pg3b)["entries"]["Burj Khalifa"]["note"] == "Restored backup note.!",
              "Typing one more character after restore keeps the restored note")
        all_errs.extend(errs3b)
        cx3b.close()

        # 8. Storage full while typing (note stays in box across redraw & pageshow, Fix 6)
        cx4, pg4, errs4 = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
        open_mark(pg4, "Burj Khalifa")
        pg4.evaluate("() => { Storage.prototype.setItem = () => { const e = new Error('Quota'); e.name = 'QuotaExceededError'; throw e; }; }")
        pg4.click("#cpStamp")
        pg4.wait_for_timeout(120)
        check(pg4.get_attribute("#cpStamp", "aria-pressed") == "false" and "full" in pg4.text_content("#cpWarn").lower(),
              "Storage full shows error and does not show change as saved")
        pg4.click("#cpNoteBtn")
        pg4.fill("#cpNote", "Unsaved note")
        pg4.wait_for_timeout(120)
        ns = pg4.text_content("#cpStat")
        check("Not saved" in ns and ns != "Saved", f"Storage full note does not report Saved ({ns!r})")
        pg4.evaluate("() => { window.dispatchEvent(new Event('pageshow')); }")
        pg4.wait_for_timeout(100)
        check(pg4.input_value("#cpNote") == "Unsaved note",
              "Storage full while typing keeps typed text in #cpNote across redraw and pageshow")
        # Test c: re-opening the same card via PASSPORT.onCard keeps unsaved text
        pg4.evaluate("() => { const m = _atlas.pins().find(x => !x.cre && x.t === 'Burj Khalifa'); PASSPORT.onCard(m); }")
        pg4.wait_for_timeout(100)
        check(pg4.input_value("#cpNote") == "Unsaved note",
              "Re-opening the same card via PASSPORT.onCard keeps unsaved note text")
        all_errs.extend(errs4)
        cx4.close()

        # Unreadable & newer stored data: quarantine verified + Start again + Save original text (Fix 5)
        for label, bad_raw, word in [
            ("unreadable stored data", "{broken", "could not be read"),
            ("newer stored data", '{"v":99,"entries":{}}', "newer version"),
        ]:
            cx5, pg5, errs5 = open_ctx(b, 390, 844, init=f"localStorage.setItem('atlas-passport', {json.dumps(bad_raw)});", qs="?debug&fast#dxb")
            open_mark(pg5, "Burj Khalifa")
            pg5.click("#cpStamp")
            pg5.wait_for_timeout(120)
            res = pg5.evaluate("() => ({ cur: localStorage.getItem('atlas-passport'), raw: localStorage.getItem('atlas-passport-raw'), warn: document.querySelector('#cpWarn').textContent })")
            check(res["cur"] == bad_raw and res["raw"] == bad_raw and word in res["warn"].lower() and "copied to" in res["warn"].lower(),
                  f"{label}: untouched, copied to atlas-passport-raw, warned ({res['warn'][:55]})")
            all_errs.extend(errs5)
            cx5.close()

        # One invalid stored entry + one valid entry (read-only) + Save original text + Start again -> Restore (Fix 5b/c)
        partial_raw = json.dumps({
            "v": 1,
            "updated": "2026-02-01T10:00:00.000Z",
            "entries": {
                "Burj Khalifa": {"visited": True, "date": "2026-02-01", "dream": False, "note": "Valid kept note.", "view": "downtown", "lon": 55.2744, "lat": 25.1972, "updated": "2026-02-01T10:00:00.000Z"},
                "Bad Entry": {"visited": True, "date": "1800-01-01", "dream": False, "note": "Bad year.", "view": "downtown", "lon": 55.2, "lat": 25.2, "updated": "2026-02-01T10:00:00.000Z"}
            }
        })
        cx5b, pg5b, errs5b = open_ctx(b, 390, 844, init=f"localStorage.setItem('atlas-passport', {json.dumps(partial_raw)});", qs="?debug&fast#dxb")
        open_passport_tab(pg5b)
        pinfo = pg5b.evaluate("() => ({ alert: document.querySelector('#passAlert').textContent, list: document.querySelector('#passList').textContent, cur: localStorage.getItem('atlas-passport'), raw: localStorage.getItem('atlas-passport-raw') })")
        check("1 saved entry could not be read" in pinfo["alert"] and "Burj Khalifa" in pinfo["list"] and "Valid kept note." in pinfo["list"] and pinfo["cur"] == partial_raw and pinfo["raw"] == partial_raw,
              "One invalid stored entry shows valid entries read-only, counts invalid, and leaves storage untouched")
        with pg5b.expect_download() as raw_dl_info:
            pg5b.click("#passSaveRaw")
        check("raw" in raw_dl_info.value.suggested_filename, f"Save the original text downloads raw file ({raw_dl_info.value.suggested_filename})")
        tmp_raw = os.path.join(tempfile.gettempdir(), f"passport_raw_{ENGINE}.txt")
        raw_dl_info.value.save_as(tmp_raw)
        # Start again needs second confirmation, keeps raw copy, and unlocks Restore
        pg5b.click("#passResetAsk")
        pg5b.wait_for_timeout(80)
        check(pg5b.locator("#passResetConf").is_visible() and pg5b.evaluate("() => localStorage.getItem('atlas-passport')") == partial_raw,
              "Start again requires second confirmation before clearing")
        pg5b.click("#passResetGo")
        pg5b.wait_for_timeout(120)
        after_reset = pg5b.evaluate("() => ({ cur: localStorage.getItem('atlas-passport'), raw: localStorage.getItem('atlas-passport-raw'), alertHidden: document.querySelector('#passAlert').hidden })")
        check(after_reset["cur"] is None and after_reset["raw"] == partial_raw and after_reset["alertHidden"],
              "Start again clears atlas-passport and keeps atlas-passport-raw")
        # Test d: restore from the saved raw text file -> valid entries come back and invalid entry is skipped
        pg5b.set_input_files("#passFileIn", tmp_raw)
        pg5b.wait_for_function("() => !document.querySelector('#passPreview').hidden")
        check("1 invalid entry was skipped" in pg5b.text_content("#passPreview") and pg5b.text_content("#passRestApply") == "Restore valid entries",
              "Restoring saved raw text skips invalid entry and labels button 'Restore valid entries'")
        pg5b.click("#passRestApply")
        pg5b.wait_for_timeout(120)
        st_raw_rest = read_store(pg5b)["entries"]
        check("Burj Khalifa" in st_raw_rest and st_raw_rest["Burj Khalifa"]["note"] == "Valid kept note." and "Bad Entry" not in st_raw_rest,
              "Restoring from saved raw text recovers valid entry and omits bad entry")
        pg5b.click("#passUndo")
        pg5b.wait_for_timeout(120)
        try: os.remove(tmp_raw)
        except OSError: pass
        pg5b.click("#passRestToggle")
        pg5b.fill("#passPasteIn", json.dumps({"v": 1, "entries": {"Burj Khalifa": {"visited": True, "date": "2026-05-01", "dream": False, "note": "Restored after reset.", "view": "downtown", "lon": 55.2744, "lat": 25.1972, "updated": "2026-05-01T10:00:00.000Z"}}}))
        pg5b.click("#passPasteGo")
        check(pg5b.text_content("#passRestApply") == "Restore", "Valid paste restore button reads 'Restore'")
        pg5b.click("#passRestApply")
        pg5b.wait_for_timeout(120)
        check(read_store(pg5b)["entries"]["Burj Khalifa"]["note"] == "Restored after reset.",
              "Restore works normally after Start again")
        all_errs.extend(errs5b)
        cx5b.close()

        # Failed raw copy: must NOT say "copied" and must disable Start again (Fix 5a/c)
        cx5c, pg5c, errs5c = open_ctx(b, 390, 844, init="localStorage.setItem('atlas-passport', '{broken'); const _s = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v) { if (k === 'atlas-passport-raw') throw new Error('Quota'); return _s.call(this, k, v); };", qs="?debug&fast#dxb")
        open_passport_tab(pg5c)
        fail_raw = pg5c.evaluate("() => ({ alert: document.querySelector('#passAlert').textContent, raw: localStorage.getItem('atlas-passport-raw'), disabled: document.querySelector('#passResetAsk').disabled })")
        check("failed" in fail_raw["alert"].lower() and "and copied" not in fail_raw["alert"].lower() and fail_raw["raw"] is None and fail_raw["disabled"],
              f"Failed raw copy reports failure (not copied) and disables Start again ({fail_raw})")
        all_errs.extend(errs5c)
        cx5c.close()

        # Test b: Start again aborts if another window wrote a valid passport (no storage event)
        cx5d, pg5d, errs5d = open_ctx(b, 390, 844, init="localStorage.setItem('atlas-passport', '{broken');", qs="?debug&fast#dxb")
        open_passport_tab(pg5d)
        pg5d.click("#passResetAsk")
        pg5d.wait_for_timeout(80)
        conf_txt = pg5d.text_content("#passResetConf")
        check(pg5d.locator("#passResetConf").is_visible() and "Save the original text first" in conf_txt and "the app cannot open it" in conf_txt,
              f"Reset confirmation shows updated wording ({conf_txt[:80]})")
        pg5d.evaluate("""() => {
            localStorage.setItem('atlas-passport', JSON.stringify({
                v: 1,
                updated: '2026-08-01T10:00:00.000Z',
                lastBackup: null,
                entries: {
                    'Burj Khalifa': { visited: true, date: '2026-08-01', dream: false, note: 'New passport from other window.', view: 'dxb', lon: 55.2744, lat: 25.1972, updated: '2026-08-01T10:00:00.000Z' }
                }
            }));
        }""")
        pg5d.click("#passResetGo")
        pg5d.wait_for_timeout(150)
        guard_chk = pg5d.evaluate("""() => ({
            bk: JSON.parse(localStorage.getItem('atlas-passport')).entries['Burj Khalifa'].note,
            msg: document.querySelector('#passRestMsg').textContent,
            confHidden: document.querySelector('#passResetConf').hidden,
            lockHidden: document.querySelector('#passLockBox').hidden,
            focusId: document.activeElement && document.activeElement.id
        })""")
        check(guard_chk["bk"] == "New passport from other window."
              and "Your passport changed in another window, so nothing was cleared." in guard_chk["msg"]
              and guard_chk["confHidden"] and guard_chk["lockHidden"]
              and guard_chk["focusId"] in ("passRestFile", "passRestToggle"),
              f"Start again refuses to clear passport written by another window ({guard_chk})")
        all_errs.extend(errs5d)
        cx5d.close()

        # 9. Two open tabs: sync, both edit same note + missed storage event -> pageshow, stale Undo, share-in-flight edit
        cx6, t1, errs6 = open_ctx(b, 390, 844, qs="?debug&fast&safe=1#dxb")
        t2 = cx6.new_page()
        t2.set_default_timeout(120000)
        t2.add_init_script("localStorage.setItem('atlas-coach','1');localStorage.setItem('atlas-set','{\"rest\":0}');")
        t2.goto(BASE + "?debug&fast&safe=1#downtown", wait_until="domcontentloaded")
        t2.wait_for_function("() => window._atlas && _atlas.ready()")
        open_mark(t1, "Burj Khalifa")
        t1.click("#cpStamp")
        t1.wait_for_timeout(100)
        t1.click("#x")
        open_passport_tab(t1)
        open_mark(t2, "Dubai Opera")
        t2.click("#cpStamp")
        t1.wait_for_function("() => document.querySelector('#passList').textContent.includes('Dubai Opera')", timeout=15000)
        entries_both = read_store(t1)["entries"]
        check("Burj Khalifa" in entries_both and "Dubai Opera" in entries_both, f"Two open tabs keep both stamps and sync live ({list(entries_both.keys())})")

        # Both tabs edit the same note (live sync), then simulate a missed storage event followed by pageshow (Fix 7)
        t1.click("#jourX")
        open_mark(t1, "Burj Khalifa")
        t1.click("#cpNoteBtn")
        t1.fill("#cpNote", "Tab 1 note.")
        open_mark(t2, "Burj Khalifa")
        t2.click("#cpNoteBtn")
        t2.fill("#cpNote", "Tab 2 live note.")
        t1.wait_for_function("() => document.querySelector('#cpNote').value === 'Tab 2 live note.'", timeout=15000)
        check(t1.input_value("#cpNote") == "Tab 2 live note.", "Both tabs editing the same note syncs live via storage event")
        t1.evaluate("""() => {
            const d = JSON.parse(localStorage.getItem('atlas-passport'));
            d.entries['Burj Khalifa'].note = 'Tab 2 missed note.';
            d.entries['Burj Khalifa'].updated = new Date(Date.now() + 200).toISOString();
            d.updated = new Date(Date.now() + 200).toISOString();
            localStorage.setItem('atlas-passport', JSON.stringify(d));
        }""")
        t1.wait_for_timeout(120)
        check(t1.input_value("#cpNote") == "Tab 2 live note.", "Same-window storage write simulated missed storage event on tab 1")
        t1.evaluate("() => { window.dispatchEvent(new Event('pageshow')); }")
        t1.wait_for_timeout(150)
        check(t1.input_value("#cpNote") == "Tab 2 missed note.", "pageshow syncs missed storage event when both tabs edit the same note")

        # Restore in t1 -> change in t2 -> press Undo in t1 -> t2's change survives (Fix 3)
        t1.click("#x")
        open_passport_tab(t1)
        t1.click("#passRestToggle")
        t1.fill("#passPasteIn", json.dumps({"v": 1, "entries": {"Museum of the Future": {"visited": True, "date": "2026-06-01", "dream": False, "note": "Restored item.", "view": "downtown", "lon": 55.28, "lat": 25.22, "updated": "2026-06-01T10:00:00.000Z"}}}))
        t1.click("#passPasteGo")
        t1.click("#passRestApply")
        t1.wait_for_timeout(120)
        t2.click("#cpDream")
        t1.wait_for_timeout(150)
        t1.click("#passUndo")
        t1.wait_for_timeout(150)
        undo_chk = t1.evaluate("() => ({ msg: document.querySelector('#passRestMsg').textContent, undoHidden: document.querySelector('#passUndoBar').hidden, dream: JSON.parse(localStorage.getItem('atlas-passport')).entries['Burj Khalifa'].dream, mus: !!JSON.parse(localStorage.getItem('atlas-passport')).entries['Museum of the Future'], focusId: document.activeElement && document.activeElement.id })")
        check("no longer available" in undo_chk["msg"].lower() and undo_chk["undoHidden"] and undo_chk["dream"] is True and undo_chk["mus"] is True and undo_chk["focusId"] in ("passRestFile", "passRestToggle"),
              f"Undo refuses to wipe tab 2's change after restore ({undo_chk})")

        # Change in second tab while standalone share sheet is open -> shows Changes since last backup (Fix 2)
        t1.evaluate("""() => {
            Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
            Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
            Object.defineProperty(navigator, 'share', { value: () => new Promise(res => { window.__resolveShare = res; }), configurable: true });
        }""")
        t1.click("#passBakFile")
        t1.wait_for_function("() => typeof window.__resolveShare === 'function'")
        t1.wait_for_timeout(50)
        t2.fill("#cpNote", "Edited while share open.")
        t2.wait_for_timeout(120)
        t1.evaluate("() => window.__resolveShare()")
        t1.wait_for_timeout(200)
        check("Changes since last backup" in t1.text_content("#passBakInfo"),
              "Change in second tab while share sheet is open shows Changes since last backup")
        all_errs.extend(errs6)
        cx6.close()

        # 10. Home screen app path (navigator.standalone = true), including share failure after canShare said yes
        FAKE_APP = """([allowJson, allowTxt, behJson, behTxt]) => {
            window.__shared = [];
            const d = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true });
            d('standalone', true);
            d('canShare', ({ files }) => {
                const f = files && files[0];
                if (!f) return false;
                if (f.name.endsWith('.json')) return allowJson;
                if (f.name.endsWith('.txt')) return allowTxt;
                return false;
            });
            d('share', async ({ files }) => {
                const f = files[0];
                window.__shared.push(f.name);
                const beh = f.name.endsWith('.json') ? behJson : behTxt;
                if (beh === 'abort') { const e = new Error('cancel'); e.name = 'AbortError'; throw e; }
                if (beh === 'fail') throw new Error('share failed');
            });
        }"""
        for label, aj, at, bj, bt, expect_shared, expect_bak, expect_code in [
            ("json share ok", True, True, "ok", "ok", [".json"], True, False),
            ("json share abort", True, True, "abort", "ok", [".json"], False, False),
            ("json fails after canShare -> txt ok", True, True, "fail", "ok", [".json", ".txt"], True, False),
            ("json fails after canShare -> code", True, False, "fail", "fail", [".json"], False, True),
            ("txt fallback ok", False, True, "ok", "ok", [".txt"], True, False),
            ("both refused -> code", False, False, "fail", "fail", [], False, True),
        ]:
            cx7, pg7, errs7 = open_ctx(b, 390, 844, qs="?debug&fast#dxb")
            pg7.evaluate(FAKE_APP, [aj, at, bj, bt])
            open_passport_tab(pg7)
            pg7.click("#passBakFile")
            pg7.wait_for_timeout(200)
            out = pg7.evaluate("""() => ({
                shared: window.__shared,
                bakInfo: document.querySelector('#passBakInfo').textContent,
                codeVis: !document.querySelector('#passCodeOut').hidden,
                msg: document.querySelector('#passBakMsg').textContent
            })""")
            shared_ok = len(out["shared"]) == len(expect_shared) and all(a.endswith(e) for a, e in zip(out["shared"], expect_shared))
            bak_ok = ("Last backup:" in out["bakInfo"]) == expect_bak
            code_ok = out["codeVis"] == expect_code
            check(shared_ok and bak_ok and code_ok, f"Home screen app ({label}): {out}")
            all_errs.extend(errs7)
            cx7.close()

        # 11. Offline use via dedicated server
        srv_off = S(("127.0.0.1", 0), Q)
        threading.Thread(target=srv_off.serve_forever, daemon=True).start()
        off_url = f"http://127.0.0.1:{srv_off.server_address[1]}/index.html"
        cx8, pg8, errs8 = open_ctx(b, 390, 844, base_url=off_url, qs="?debug&fast#dxb")
        pg8.wait_for_function("() => navigator.serviceWorker && navigator.serviceWorker.controller", timeout=30000)
        cached = pg8.evaluate("""async () => {
            const c = await caches.open('holo-atlas-r4.1');
            const ks = (await c.keys()).map(r => r.url);
            return ks.some(u => u.includes('passport.js?v=r4.1'));
        }""")
        check(cached, "Service worker caches passport.js?v=r4.1")
        # reload once while online under SW control so #dxb map data and card photo enter holo-atlas-places before going offline
        pg8.reload(wait_until="domcontentloaded")
        pg8.wait_for_function("() => window._atlas && _atlas.ready()", timeout=30000)
        open_mark(pg8, "Burj Khalifa")
        try: pg8.wait_for_function("() => document.querySelector('#cimg').classList.contains('ok')", timeout=5000)
        except Exception: pg8.wait_for_timeout(400)
        pg8.click("#x")
        pg8.wait_for_timeout(300)
        srv_off.shutdown(); srv_off.server_close()
        pg8.reload(wait_until="domcontentloaded")
        pg8.wait_for_function("() => window._atlas && _atlas.ready()", timeout=30000)
        open_mark(pg8, "Burj Khalifa")
        pg8.click("#cpStamp")
        pg8.click("#cpNoteBtn")
        pg8.fill("#cpNote", "Offline note works.")
        pg8.click("#x")
        open_passport_tab(pg8)
        pg8.click("#passBakCode")
        pg8.wait_for_timeout(150)
        off_code = pg8.input_value("#passCodeTxt")
        pg8.click("#passRestToggle")
        pg8.fill("#passPasteIn", off_code)
        pg8.click("#passPasteGo")
        pg8.wait_for_timeout(120)
        off_prev = pg8.text_content("#passPreview")
        check(off_code.startswith("HOLO1:") and "Offline note works." in pg8.locator("#passList").inner_text() and "1 unchanged" in off_prev,
              "Passport works completely offline (stamp, note, code backup and restore preview)")
        all_errs.extend(errs8)
        cx8.close()

    check(len(all_errs) == 0, f"Zero page/console errors ({all_errs[:4]})")
    b.close()

try: srv.shutdown()
except Exception: pass
print(f"=== {ENGINE} PASSPORT SUMMARY: {len(fails)} failures ===", flush=True)
for f in fails: print("  - " + f)
sys.exit(1 if fails and not os.environ.get("PHONE_DRY") else 0)
