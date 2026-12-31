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
    locked = """document.pointerLockElement===document.querySelector('#scene')
                 && document.body.classList.contains('playing')"""
    page.mouse.move(150, 130)
    page.mouse.down()
    page.wait_for_function(locked)
    page.mouse.up()
    print("PASS pointer locked before release", flush=True)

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
    # The entry press must not open the door. While still holding the
    # button, turn further than the remaining space beside the window.
    page.keyboard.press("Escape")
    page.wait_for_function(
        "!document.pointerLockElement && !document.body.classList.contains('playing')"
    )
    # Replay a late unlock notification while the next native lock request
    # is pending. A rapid click after Esc can produce this ordering.
    page.evaluate("""()=>{
      const canvas=document.querySelector('#scene')
      const request=canvas.requestPointerLock.bind(canvas)
      canvas.requestPointerLock=(...options)=>{
        delete canvas.requestPointerLock
        document.dispatchEvent(new Event('pointerlockchange'))
        return request(...options)
      }
    }""")
    page.mouse.move(150, 130)
    page.mouse.down()
    page.wait_for_function(locked)
    print("PASS relock with button held", flush=True)
    page.evaluate("""()=>{
       window.travel = []
       document.addEventListener('mousemove', e=>{
         if (document.pointerLockElement) travel.push([e.clientX,e.movementX])
       })
    }""")
    page.mouse.move(930, 130)
    page.wait_for_function("document.querySelector('#hand').hidden")
    page.mouse.up()
    assert page.evaluate(locked)
    page.mouse.move(150, 130)
    travel = page.evaluate("travel")
    assert (
        len({x for x, _ in travel}) == 1
        and sum(dx for _, dx in travel if dx > 0) >= 780
    ), travel
    prompt("打开冷藏室")
    print("PASS Esc, relock, continuous look across the viewport edge", flush=True)
    page.mouse.down()
    page.mouse.up()
    prompt("拿起冷饮")
    page.keyboard.press("e")
    prompt("喝一口")
    page.keyboard.press("q")
    page.wait_for_function("document.querySelector('#secondary').hidden")
    assert not errors, errors
    browser.close()
