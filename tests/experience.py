"""Exercise the compiled site, using local WebPs and no external requests."""

from pathlib import Path
from playwright.sync_api import sync_playwright

errors = []
site = Path("site-dist")
requests = []
Path(".generated").mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True
    )
    page.set_default_timeout(120000)

    def serve(route):
        path = route.request.url.split("homeviz.test/")[1].split("?")[0] or "index.html"
        requests.append(path)
        route.fulfill(path=site / path)

    page.route("**/*", serve)
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.on(
        "console", lambda m: errors.append(m.text[:750]) if m.type == "error" else None
    )
    page.goto("http://homeviz.test/?style=minimal")
    page.wait_for_selector("#loader", state="hidden")
    assert not any(f.startswith("tour/") for f in requests)

    def shot(name):
        page.screenshot(path=".generated/check-" + name + ".jpg", quality=93)
        print(name, errors, flush=True)

    def touch(selector):
        page.locator(selector).tap()

    def loaded():
        page.wait_for_selector("#tourLoad", state="hidden")
        page.wait_for_function(
            '()=>document.querySelector("#station").textContent.includes("15")'
        )

    assert page.locator("#livingHud").is_visible()
    assert not page.locator("#toolbar").is_visible()
    shot("living")
    jump = page.locator("#jump").bounding_box()
    stick = page.locator("#stick").bounding_box()
    hand = page.locator("#hand").bounding_box()
    assert jump["x"] > stick["x"] + stick["width"]
    assert jump["y"] > hand["y"] + hand["height"]
    touch("#volume")
    assert page.locator("#volume").get_attribute("aria-pressed") == "false"
    touch("#volume")
    touch("#toDesign")
    touch("#live")
    assert page.locator(".times button").count() == 6
    assert page.locator(".dimmer label").first.bounding_box()["height"] < 32
    shot("controls")
    touch("#fold")
    touch("#tour")
    loaded()
    shot("tour")
    assert requests[-1].endswith("minimal-2.webp")
    touch("#otherBalcony")
    loaded()
    assert requests[-1].endswith("minimal-2-alt.webp")
    touch("#otherBalcony")
    loaded()
    if page.locator("#detail").is_visible():
        touch("#detail")
        loaded()
        assert requests[-1].endswith("minimal-2-hd.webp")
        shot("hd")
    touch("#station")
    assert page.locator("#gallery button").count() == 15
    page.wait_for_function(
        "Array.from(document.querySelectorAll('#gallery img')).every(i=>i.naturalWidth>0)"
    )
    touch('[data-id="14"]')
    loaded()
    shot("dining")
    touch("#tourBack")
    assert page.locator("#current").inner_text() == "客餐厅"
    touch("#settings")
    touch('[data-q="lite"]')
    touch("#close")
    touch("#live")
    touch('[data-sun="5"]')
    touch('[data-action="sofa"]')
    page.wait_for_selector("#use")
    page.evaluate(
        "new Promise(done=>{let i=0;function frame(){if(++i>15)done();else requestAnimationFrame(frame)}frame()})"
    )
    shot("film")
    touch("#use")
    page.wait_for_selector("#use", state="hidden")
    assert not errors, errors
    browser.close()
