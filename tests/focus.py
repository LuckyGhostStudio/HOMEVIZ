"""Run after npm run build:site. Exercise locked mouse input on the compiled app."""

from pathlib import Path

from playwright.sync_api import sync_playwright

site = Path("site-dist")
errors = []


def serve(route):
    path = route.request.url.split("homeviz.test/")[1].split("?")[0] or "index.html"
    route.fulfill(path=site / path)


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 560, "height": 340})
    page.set_default_timeout(120000)
    page.route("**/*", serve)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on(
        "console",
        lambda msg: errors.append(msg.text[:250]) if msg.type == "error" else None,
    )
    page.add_init_script("localStorage.setItem('homeviz.quality','lite')")
    page.goto("http://homeviz.test/?style=minimal&room=4")
    page.wait_for_selector("#loader", state="hidden")
    page.wait_for_function(
        """()=>performance.getEntriesByType('resource').some(
        e=>e.name.includes('/visitor-') && e.name.endsWith('.glb') && e.decodedBodySize>0)"""
    )
    print("PASS visitor downloaded", flush=True)
    page.locator("#scene").click(position={"x": 150, "y": 130})
    page.wait_for_function(
        "document.pointerLockElement===document.querySelector('#scene')"
    )

    print("PASS pointer lock", flush=True)

    # Distribute input over animation frames, as a mouse does. Keep this
    # deterministic even when Chromium's software renderer is very slow.
    def turn(deltas):
        page.evaluate(
            """async deltas=>{
          for(const movementX of deltas) {
            document.dispatchEvent(new MouseEvent('mousemove',{movementX}))
            await new Promise(requestAnimationFrame)
          }
          await new Promise(requestAnimationFrame)
        }""",
            deltas,
        )

    def prompt(text):
        page.wait_for_function(
            """text=>{
            const hand=document.querySelector('#hand')
            return !hand.hidden && hand.textContent.includes(text)
        }""",
            arg=text,
        )
        print("PASS", text, flush=True)

    turn([1014])
    prompt("打开冷藏室")
    assert (
        page.locator("#hand").evaluate("e=>getComputedStyle(e).backdropFilter")
        == "none"
    )
    page.evaluate("""()=>{
      window.edits=0
      new MutationObserver(batch=>window.edits+=batch.length)
        .observe(document.querySelector('#livingHud'),{childList:true,subtree:true,attributes:true,characterData:true})
    }""")
    turn([9, -9, 12, -12, 6, -6])
    prompt("打开冷藏室")
    assert page.evaluate("edits") == 0, "A steady target should not rebuild the HUD"
    print("PASS no DOM rewrites on small mouse movements", flush=True)
    turn([-2100])
    page.wait_for_function("document.querySelector('#hand').hidden")
    turn([2100])
    prompt("打开冷藏室")
    page.keyboard.press("e")
    prompt("拿起冷饮")
    page.keyboard.press("e")
    prompt("喝一口")
    page.keyboard.press("q")
    page.wait_for_function("document.querySelector('#secondary').hidden")
    assert not errors, errors
    browser.close()
