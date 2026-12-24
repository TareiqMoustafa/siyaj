"""End-to-end test of SIYAJ in a real browser. External APIs are mocked at the network layer.

Run:  python3 tests/e2e.py            (needs: pip install playwright, and Google Chrome)
"""
import functools
import hashlib
import http.server
import json
import os
import pathlib
import re
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHANNEL = os.environ.get("SIYAJ_CHANNEL", "chrome")
RESULTS = []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def serve():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://localhost:{server.server_address[1]}/index.html"


def check(name, condition, detail=""):
    RESULTS.append((name, bool(condition)))
    print(("PASS " if condition else "FAIL ") + name + ("" if condition else f"  -> {detail}"))


CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS"}
SENT = []


def reply(route, body, content_type="application/json"):
    if route.request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS)
    SENT.append((route.request.url, route.request.post_data))
    route.fulfill(status=200, headers=CORS, content_type=content_type, body=body)


def mock_apis(ctx):
    leaked = [hashlib.sha1(p.encode()).hexdigest().upper() for p in ("Ahmed@1990", "Sami@1995", "123456789")]

    def pwned(route):
        prefix = route.request.url.rsplit("/", 1)[1]
        lines = [f"{d[5:]}:1234" for d in leaked if d.startswith(prefix)] + ["0" * 35 + ":0"]
        reply(route, "\r\n".join(lines), "text/plain")

    breaches = [
        {"Name": "CloudShop", "Title": "CloudShop", "Domain": "cloudshop.example.com", "BreachDate": "2024-05-01",
         "PwnCount": 1200000, "DataClasses": ["Email addresses", "Passwords"], "IsVerified": True,
         "Description": "In 2024 the <a href='x'>shop</a> exposed <img src=x onerror=alert(1)> records &amp; more."},
        {"Name": "OldForum", "Title": "Old Forum", "Domain": "oldforum.example.org", "BreachDate": "2016-02-01",
         "PwnCount": 5000, "DataClasses": ["Email addresses"], "IsVerified": False, "Description": "Old."},
    ]
    xon = {"ExposedBreaches": {"breaches_details": [
        {"breach": "CloudShop", "domain": "cloudshop.example.com", "xposed_date": "2024", "xposed_records": 1200,
         "xposed_data": "Email addresses;Passwords", "details": "Fictional breach <b>for testing</b>."}]}}
    ctx.route("https://api.pwnedpasswords.com/range/*", pwned)
    ctx.route("https://haveibeenpwned.com/api/v3/breaches", lambda r: reply(r, json.dumps(breaches)))
    ctx.route("https://api.xposedornot.com/**", lambda r: reply(r, json.dumps(xon)))


def watch(page, errors):
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: (errors.append("unexpected dialog: " + d.message), d.dismiss()))
    page.add_init_script("document.addEventListener('securitypolicyviolation', e => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI))")


def go(page, route):
    page.evaluate("r => location.hash = '#/' + r", route)
    page.wait_for_function("r => document.querySelector('[data-nav=\"' + r + '\"].on') !== null", arg=route)
    clean(page, route)


STRAY = """() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const bad = [];
  while (w.nextNode()) { const t = w.currentNode.textContent.trim(); if (/^(null|undefined|NaN|false)$|\\[object /.test(t) && !w.currentNode.parentElement.closest('script,.anatomy,.generated')) bad.push(t); }
  return bad; }"""


def clean(page, label):
    bad = page.evaluate(STRAY)
    if bad:
        check("no stray text on " + label, False, bad)


def button(page, text):
    return page.locator("main").get_by_role("button", name=text, exact=True)


def run():
    server, base = serve()
    shots = os.environ.get("SIYAJ_SHOTS")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=CHANNEL, args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 1360, "height": 900}, service_workers="block", accept_downloads=True)
        mock_apis(ctx)
        page = ctx.new_page()
        errors = []
        watch(page, errors)
        page.goto(base)
        page.wait_for_selector(".hero")
        def shot(name):
            clean(page, name)
            if shots:
                page.screenshot(path=f"{shots}/{name}.png")

        check("arabic RTL by default", page.evaluate("document.documentElement.dir") == "rtl")

        # password check
        go(page, "check")
        page.fill("#pw", "Ahmed@1990")
        check("analysis shows findings", page.locator(".findings li").count() >= 1)
        check("classic-rules warning shown", page.locator("main .note.warn").count() >= 1)
        check("password hidden in anatomy", "Ahmed" not in page.locator(".anatomy").inner_text())
        button(page, "افحص في التسريبات").click()
        check("isolation asks before going online", page.locator(".modal").count() == 1)
        check("nothing sent before consent", not SENT, SENT)
        page.get_by_role("button", name="السماح هذه المرة").click()
        page.wait_for_selector(".leak .note")
        check("leak reported", "1,234" in page.locator(".leak").inner_text(), page.locator(".leak").inner_text())
        check("only a 5-char prefix left", len(SENT) == 1 and re.search(r"/range/[0-9A-F]{5}$", SENT[0][0]) and SENT[0][1] is None, SENT)
        check("isolation still on after allow-once", page.evaluate("window.S.net.isLocked()"))
        shot("check")

        # generator
        go(page, "generate")
        first = page.inner_text("#generated")
        button(page, "توليد جديد").click()
        check("passphrase regenerates", page.inner_text("#generated") != first)
        page.click('[data-tab="random"]')
        check("random password of 20", len(page.inner_text("#generated")) == 20, page.inner_text("#generated"))
        page.click('[data-tab="pin"]')
        check("pin digits", re.fullmatch(r"\d{6}", page.inner_text("#generated")))

        # vault
        go(page, "vault")
        button(page, "جرّب ببيانات وهمية").click()
        page.wait_for_selector(".graph")
        check("blast map drawn", page.locator(".graph .node").count() >= 3, page.locator(".graph .node").count())
        check("fix plan lists accounts", page.locator(".plan li").count() == 7)
        button(page, "افحص التسريبات").click()
        page.get_by_role("button", name="السماح هذه المرة").click()
        page.wait_for_function("() => window.S.session.vault.leakDone === true")
        check("vault leak results", page.evaluate("window.S.session.vault.result.items.filter(i => i.leaked > 0).length") == 3)
        button(page, "طابق مواقعي مع التسريبات").click()
        page.get_by_role("button", name="السماح هذه المرة").click()
        page.wait_for_function("() => window.S.session.vault.result.items.some(i => i.breach)")
        check("site match flags breached domain", True)
        with page.expect_download() as info:
            button(page, "تصدير خطة الإصلاح").click()
        plan = pathlib.Path(info.value.path()).read_text(encoding="utf-8")
        check("fix plan export has no passwords", "Sami@1995" not in plan and "123456789" not in plan and "sami.demo@" not in plan)
        page.select_option("#blastStart", index=1)
        check("blast start can change", page.locator(".graph .node").count() >= 1)
        shot("vault")
        check("vault never persisted", "Sami@1995" not in page.evaluate("JSON.stringify(localStorage)"))

        # email
        go(page, "email")
        before = len(SENT)
        page.fill("#email", "someone@example.com")
        page.click("main button[type=submit]")
        check("email needs ownership consent", len(SENT) == before and page.locator(".modal").count() == 0)
        page.check("#emailConsent")
        page.click("main button[type=submit]")
        page.get_by_role("button", name="السماح هذه المرة").click()
        page.wait_for_selector("main .stat")
        check("email result shown", "CloudShop" in page.inner_text("main"))
        check("email not persisted", "someone@example.com" not in page.evaluate("JSON.stringify(localStorage)"))
        check("email masked in request log", "someone" not in page.evaluate("JSON.stringify(window.S.net.log)"))

        # breach explorer
        go(page, "breaches")
        page.locator("main .page-head button").click()
        if page.locator(".modal").count():
            page.get_by_role("button", name="السماح هذه المرة").click()
        page.wait_for_selector(".row-item")
        check("catalogue listed", page.locator(".row-item").count() == 2)
        page.fill("#breachSearch", "forum")
        check("catalogue search", page.locator(".row-item").count() == 1)
        page.fill("#breachSearch", "")
        page.locator(".row-item button").first.click()
        check("breach text is inert", page.locator(".detail img").count() == 0 and "records" in page.inner_text(".detail"))
        shot("breaches")

        # emergency
        go(page, "emergency")
        page.click('[data-scenario="email"]')
        page.locator(".steps input").nth(0).check()
        page.locator(".steps input").nth(1).check()
        check("focus stays on the ticked step", page.evaluate("document.activeElement === document.querySelectorAll('.steps input')[1]"))
        page.reload()
        page.wait_for_selector(".contacts")
        go(page, "emergency")
        page.click('[data-scenario="email"]')
        check("incident progress survives reload", page.locator(".steps input:checked").count() == 2)
        shot("emergency")

        # scam detector
        go(page, "scam")
        button(page, "مثال").click()
        check("scam example is high risk", page.locator(".ring.bad").count() == 1)
        page.click('[data-tab="link"]')
        page.fill("#scamLink", "https://accounts.google.com")
        button(page, "حلّل").click()
        check("legitimate link is not high risk", page.locator(".ring.bad").count() == 0 and page.locator(".ring").count() == 1)

        # academy
        go(page, "learn")
        page.click('[data-answer="true"]')
        check("trainer explains the answer", page.locator(".option.right").count() == 1 and page.locator("main .note.good").count() == 1)
        button(page, "التالي").click()
        check("trainer advances", page.locator(".sms").count() == 1)
        page.click('[data-tab="quiz"]')
        page.locator(".option").first.click()
        check("quiz marks an answer", page.locator(".option.right").count() == 1)
        page.click('[data-tab="terms"]')
        page.fill("main input[type=search]", "salt")
        check("glossary search", page.locator(".glossary dt").count() >= 1 and page.locator(".glossary dt").count() < 5)

        # labs
        go(page, "labs")
        page.wait_for_function("() => /^\\d{6}$/.test(document.querySelector('#totpCode').textContent)")
        check("totp produces a code", True)
        cdp = ctx.new_cdp_session(page)
        cdp.send("WebAuthn.enable")
        cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True}})
        page.click('[data-tab="passkey"]')
        button(page, "1. أنشئ مفتاح مرور").click()
        page.wait_for_selector("main .note.good")
        button(page, "2. سجّل الدخول").click()
        page.wait_for_function("() => document.querySelector('main').innerText.includes('تم التحقق')")
        check("passkey created and signature verified", True)
        page.click('[data-tab="hash"]')
        button(page, "احسب").click()
        page.wait_for_selector("dl.kv dd")
        check("hash lab", page.locator("dl.kv dd").count() == 4)
        button(page, "قِس").click()
        page.wait_for_selector("main table")
        check("pbkdf2 timing table", page.locator("main tbody tr").count() == 3)
        page.click('[data-tab="kanon"]')
        page.wait_for_selector(".hash mark")
        check("k-anonymity highlights 5 chars", len(page.inner_text(".hash mark").strip()) == 5)
        page.click('[data-tab="aes"]')
        page.fill("main textarea", "رسالة سرية")
        page.fill("main input[type=password]", "correct horse battery")
        button(page, "شفّر").click()
        page.wait_for_selector("main pre")
        token = page.inner_text("main pre")
        page.fill("main textarea", token)
        button(page, "فك التشفير").click()
        page.wait_for_function("() => document.querySelector('main pre').textContent === 'رسالة سرية'")
        check("aes round trip", token.startswith("SIYAJ1."))
        page.click('[data-tab="attack"]')
        page.fill("#battleA", "123456")
        page.fill("#battleB", "violin-comet-harbor-tulip-anchor")
        check("battle names a winner", "2" in page.locator("main .card").last.inner_text())

        # hardening
        go(page, "harden")
        page.check('[data-item="mfa-mail"]')
        page.check('[data-item="unique"]')
        check("hardening score stored", page.evaluate("window.S.store.get('hardenScore')") > 0)
        page.select_option("#profile", "business")
        check("profile changes the list", page.locator('[data-item="roles"]').count() == 1)

        # policy
        go(page, "policy")
        page.fill('[data-key="minLength"]', "6")
        check("weak policy flagged", page.locator(".rules li.no").count() >= 1)
        page.fill("main input[type=password]", "password")
        check("policy tester rejects a common word", page.locator(".rules li.no").count() >= 2)
        with page.expect_download() as info:
            button(page, "تصدير JSON").click()
        check("policy export", json.loads(pathlib.Path(info.value.path()).read_text(encoding="utf-8"))["minLength"] == 6)

        # reports
        go(page, "reports")
        button(page, "شغّل المقارنة").click()
        page.wait_for_selector("td.good")
        bench = page.evaluate("window.S.benchmark()")
        check("engine beats composition rules on the sample", bench["siyajFooled"] < bench["compositionFooled"], bench)
        with page.expect_download() as info:
            page.locator("main").get_by_role("button", name="JSON", exact=True).click()
        report = pathlib.Path(info.value.path()).read_text(encoding="utf-8")
        check("report export has no secrets", "Ahmed" not in report and "Sami@" not in report and '"developer": "Tareiq Moustafa"' in report)

        # privacy
        go(page, "privacy")
        check("request log lists calls", page.locator("main tbody tr").count() >= 1)

        # settings, language, theme
        go(page, "settings")
        page.select_option("#setTheme", "light")
        check("light theme", page.evaluate("document.documentElement.dataset.theme") == "light")
        page.select_option("#setAccent", "emerald")
        check("accent", page.evaluate("document.documentElement.dataset.accent") == "emerald")
        page.fill("#proxyUrl", "http://insecure.example.com")
        page.locator("#proxyUrl").blur()
        check("insecure proxy rejected", page.evaluate("window.S.store.get('proxy', '')") == "")
        page.click("#langBtn")
        page.wait_for_function("() => document.documentElement.dir === 'ltr'")
        check("english LTR", "Settings" in page.inner_text("main h1"))
        for route in ("home", "check", "vault", "email", "breaches", "emergency", "scam", "learn", "labs", "harden", "policy", "reports", "privacy", "about"):
            go(page, route)
            over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 1:
                check(f"no overflow in english {route}", False, over)
        shot("about-en-light")
        page.click("#langBtn")
        page.click("#themeBtn")

        # command palette
        page.keyboard.press("Control+k")
        page.fill("#paletteInput", "الطوارئ")
        page.keyboard.press("Enter")
        page.wait_for_function("() => location.hash === '#/emergency'")
        check("command palette navigates", page.locator(".palette").count() == 0)

        # guided demo restores the visitor's session
        page.evaluate("window.S.session.password = 'keep-me'; window.S.session.vault = null")
        go(page, "home")
        button(page, "عرض تقديمي سريع").click()
        for _ in range(4):
            page.wait_for_selector("#demoNext")
            shot(f"demo-{_}")
            page.click("#demoNext")
        page.click("#demoNext")
        page.wait_for_selector(".demo-card", state="detached")
        check("demo restores the session", page.evaluate("window.S.session.password === 'keep-me' && window.S.session.vault === null"))

        # wipe
        go(page, "privacy")
        button(page, "امسح كل بيانات سِياج").click()
        page.locator(".modal").get_by_role("button", name="امسح", exact=True).click()
        page.wait_for_selector(".page-head")
        check("wipe clears storage", page.evaluate("window.S.store.keys().length") == 0)
        check("no console errors or CSP violations (desktop)", not errors, errors[:5])
        ctx.close()

        # phone
        ctx = browser.new_context(viewport={"width": 360, "height": 740}, service_workers="block", has_touch=True, is_mobile=True)
        page = ctx.new_page()
        errors = []
        watch(page, errors)
        page.goto(base)
        page.wait_for_selector(".hero")
        check("sidebar hidden on phone", not page.locator(".sidebar").is_visible())
        page.click("#moreBtn")
        page.wait_for_selector(".sidebar.open")
        page.locator('.sidebar [data-nav="policy"]').click()
        page.wait_for_function("() => location.hash === '#/policy'")
        page.wait_for_selector(".sidebar", state="hidden")
        check("drawer navigates and closes", True)
        page.locator('.bottom-nav [data-nav="check"]').click()
        page.fill("#pw", "lpl]123")
        check("works on phone", page.locator(".findings li").count() >= 1)
        worst = []
        for lang in ("ar", "en"):
            page.evaluate("l => window.S.setLang(l)", lang)
            for route in ("home", "check", "generate", "vault", "email", "breaches", "emergency", "scam", "learn", "labs", "harden", "policy", "reports", "privacy", "settings", "about"):
                go(page, route)
                over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                if over > 1:
                    worst.append((lang, route, over))
        page.evaluate("window.S.setLang('ar')")
        go(page, "vault")
        button(page, "جرّب ببيانات وهمية").click()
        page.wait_for_selector(".graph")
        over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        if over > 1:
            worst.append(("ar", "vault-loaded", over))
        check("no horizontal overflow at 360px", not worst, worst)
        fits = page.evaluate("""(() => { const w = document.querySelector('.graph-wrap'), b = w.getBoundingClientRect();
            const out = [...w.querySelectorAll('circle, text')].filter(e => { const r = e.getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1; });
            return [w.scrollWidth - w.clientWidth, out.length]; })()""")
        check("blast map fits a phone screen", fits[0] <= 1 and fits[1] == 0, fits)
        if shots:
            page.locator(".graph-wrap").screenshot(path=f"{shots}/phone-map.png")
        if shots:
            page.screenshot(path=f"{shots}/phone-vault.png", full_page=True)
        check("no console errors or CSP violations (phone)", not errors, errors[:5])
        ctx.close()

        # offline through the service worker
        ctx = browser.new_context()
        page = ctx.new_page()
        errors = []
        watch(page, errors)
        page.goto(base)
        page.wait_for_selector(".hero")
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.reload()
        page.wait_for_selector(".hero")
        check("service worker controls the page", page.evaluate("!!navigator.serviceWorker.controller"))
        ctx.set_offline(True)
        page.reload()
        page.wait_for_selector(".hero", timeout=5000)
        go(page, "check")
        page.fill("#pw", "offline-test")
        check("analysis works offline", page.locator(".ring").count() == 1)
        check("no errors with service worker", not [e for e in errors if "ERR_INTERNET_DISCONNECTED" not in e], errors[:5])
        ctx.close()

        # opened straight from disk
        ctx = browser.new_context()
        page = ctx.new_page()
        errors = []
        watch(page, errors)
        page.goto((ROOT / "index.html").as_uri())
        page.wait_for_selector(".hero", timeout=5000)
        go(page, "check")
        page.fill("#pw", "Ahmed@1990")
        check("works from file://", page.locator(".findings li").count() >= 1)
        check("no errors from file://", not [e for e in errors if "manifest" not in e.lower()], errors[:5])
        ctx.close()
        browser.close()
    server.shutdown()
    failed = [n for n, ok in RESULTS if not ok]
    print(f"\n{len(RESULTS) - len(failed)}/{len(RESULTS)} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
