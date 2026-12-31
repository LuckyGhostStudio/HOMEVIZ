"""Chromium integration checks. Pass a running URL or a single offline HTML file."""
import math
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from shutil import copyfileobj
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
offline_file = Path(url) if not url.startswith(('http://', 'https://')) else None
errors = []


def open_offline(page):
    # Stream the single document on loopback. Routing a large base64 payload
    # through the automation protocol can time out before Chromium sees it.
    class Document(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header('Content-Type', 'text/html;charset=UTF-8')
            self.send_header('Content-Length', str(offline_file.stat().st_size))
            self.end_headers()
            with offline_file.open('rb') as source:
                copyfileobj(source, self.wfile)

    with ThreadingHTTPServer(('127.0.0.1', 0), Document) as server:
        target = f'http://127.0.0.1:{server.server_port}/'

        def resource(route):
            if route.request.url == target and route.request.is_navigation_request():
                route.continue_()
            else:
                errors.append('Unexpected request in offline build: ' + route.request.url[:120])
                route.abort()

        page.route('**/*', resource)
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            page.goto(target, timeout=120000)
        finally:
            server.shutdown()
    page.context.set_offline(True)
    assert page.evaluate('document.characterSet') == 'UTF-8'


def visit(browser, width, height, mobile=False):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            has_touch=mobile, is_mobile=mobile,
                            device_scale_factor=float(os.environ.get('HOMEVIZ_PIXEL_RATIO','1')))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    page.set_default_timeout(int(os.environ.get('HOMEVIZ_TIMEOUT_MS', '15000')))
    if offline_file:
        open_offline(page)
    else:
        page.goto(url)
    page.wait_for_selector('#loader', state='hidden')
    page.wait_for_function("document.querySelector('#current').innerText=='客餐厅'")
    return page


def marker():
    transform = page.locator('#map .locator').get_attribute('transform')
    return tuple(map(float, re.findall(r'-?\d+(?:\.\d+)?', transform)))


def frames():
    page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')


def touch(kind, *points):
    session.send('Input.dispatchTouchEvent', {
        'type': 'touch' + kind,
        'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in points]
    })


def record_jumps():
    page.evaluate("""() => {
        window.jumpCount = 0
        window.jumpObserver?.disconnect()
        let flying = false
        window.jumpObserver = new MutationObserver(() => {
            const next = document.body.classList.contains('airborne')
            if (!flying && next) window.jumpCount++
            flying = next
        })
        window.jumpObserver.observe(document.body, {attributes:true, attributeFilter:['class']})
    }""")


def check_landing():
    page.wait_for_function("window.jumpCount && !document.body.classList.contains('airborne')")
    assert page.evaluate('window.jumpCount') == 1


def check_thumbs(width, height):
    page.set_viewport_size({'width': width, 'height': height})
    page.tap('#reset')
    frames()
    r = page.locator('#stick').bounding_box()
    x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
    assert x < width / 2 and y > height / 2
    a, b = round(width * .65), round(height * .46)
    previous = marker()
    touch('Start', (1, x, y))
    touch('Start', (1, x, y), (2, a, b))
    touch('Move', (1, x, y - 25), (2, a + 48, b - 12))
    frames()
    walking = marker()
    assert math.dist(previous[:2], walking[:2]) > 0.001, (previous, walking)
    assert walking[2] > previous[2] + 5, (previous, walking)
    # Lift the right thumb only. The left thumb should still be walking.
    touch('End', (2, a + 48, b - 12))
    frames()
    assert math.dist(marker()[:2], walking[:2]) > 0.001
    # With the left stick held, use the right thumb for a jump.
    j = page.locator('#jump').bounding_box()
    jx, jy = j['x'] + j['width']/2, j['y'] + j['height']/2
    assert jx > width/2 and jy > height/2
    assert page.evaluate("([x,y]) => document.elementFromPoint(x,y)?.closest('#jump') !== null", [jx,jy])
    record_jumps()
    walking = marker()
    touch('Start', (1, x, y - 25), (3, jx, jy))
    touch('End', (3, jx, jy))
    frames()
    assert math.dist(marker()[:2], walking[:2]) > .001
    touch('End')
    check_landing()
    frames()
    page.wait_for_timeout(80)
    frames()
    stopped = marker()
    frames()
    assert stopped == marker()
    assert page.evaluate('!document.pointerLockElement')
    print('PASS', width, height, 'two-thumb walk, look, jump and release', flush=True)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                                args=['--enable-unsafe-swiftshader'])
    if offline_file:
        preview = browser.new_page(java_script_enabled=False, viewport={'width': 390, 'height': 844})
        open_offline(preview)
        assert '静态预览' in preview.inner_text('#loader')
        assert preview.locator('#loader img').evaluate('image => image.naturalWidth > 0')
        preview.context.close()
        print('PASS static offline preview without scripts', flush=True)
    page = visit(browser, 1280, 760)
    if offline_file:
        page.keyboard.press('p')
        page.wait_for_function("document.querySelector('#station').textContent.includes('客餐厅')")
        page.keyboard.press('ArrowRight')
        page.wait_for_function("document.querySelector('#station').textContent.includes('大阳台')")
        page.keyboard.press('Escape')
        page.wait_for_selector('#tourBack', state='hidden')
        assert not errors, errors
        print('PASS embedded panoramas with the server stopped', flush=True)
    if page.is_visible('#toDesign'):
        page.click('#toDesign')
    initial = marker()
    assert page.get_attribute('#oak','aria-pressed') == 'true'
    page.click('#bare')
    frames()
    assert page.get_attribute('#bare','aria-pressed') == 'true'
    assert marker() == initial
    page.keyboard.press('v')
    frames()
    assert marker() == initial
    assert page.get_attribute('#oak','aria-pressed') == 'true'
    page.keyboard.press('b')
    frames()
    assert page.get_attribute('#minimal','aria-pressed') == 'true'
    assert 'style=minimal' in page.url and marker() == initial
    page.keyboard.press('v')
    frames()
    assert page.get_attribute('#bare','aria-pressed') == 'true'
    page.keyboard.press('v')
    frames()
    assert marker() == initial and page.get_attribute('#minimal','aria-pressed') == 'true'
    print('PASS desktop three-way switch by button, B and V', flush=True)
    assert page.get_attribute('[data-mode="glazed"]', 'aria-pressed') == 'true'
    page.keyboard.press('g')
    frames()
    assert 'balcony=clear' in page.url and marker() == initial
    page.keyboard.press('v')
    frames()
    assert not page.is_visible('#balcony')
    page.keyboard.press('v')
    frames()
    assert page.get_attribute('[data-mode="clear"]', 'aria-pressed') == 'true'
    for mode in ['open', 'glazed']:
        page.click('[data-mode="' + mode + '"]')
        frames()
        assert 'balcony=' + mode in page.url and marker() == initial
    print('PASS desktop G, visible guard, hidden guard and original balcony', flush=True)
    page.locator('.pin:visible').first.click()
    page.wait_for_function("document.querySelector('#current').innerText!='客餐厅'")
    page.click('#reset')
    page.wait_for_function("document.querySelector('#current').innerText=='客餐厅'")
    old = marker()
    page.mouse.click(400, 300)
    page.wait_for_selector('#reticle')
    assert page.evaluate("document.pointerLockElement === document.querySelector('#scene')")
    assert not page.is_visible('#toolbar')
    page.mouse.move(540, 300, steps=3)
    frames()
    rotation = marker()[2] - old[2]
    assert rotation > 5
    page.mouse.down(button='right')
    page.wait_for_timeout(250)
    frames()
    before = marker()
    page.mouse.move(680, 300, steps=3)
    frames()
    focused = marker()[2] - before[2]
    assert 0 < focused < rotation * .85, (rotation, focused)
    page.mouse.up(button='right')
    record_jumps()
    page.keyboard.down('Space')
    check_landing()
    page.keyboard.down('Space')  # OS key repeat after landing
    frames()
    assert page.evaluate('window.jumpCount') == 1
    page.keyboard.up('Space')
    page.keyboard.down('w')
    frames()
    page.keyboard.up('w')
    assert marker()[:2] != old[:2]
    page.keyboard.press('Escape')
    page.wait_for_selector('#toolbar')
    assert page.evaluate('!document.pointerLockElement')
    page.click('#reset')
    page.click('#measure')
    page.mouse.click(540, 536)
    page.mouse.click(740, 536)
    page.wait_for_selector('#distance')
    assert float(page.inner_text('#distance').split()[0]) > 0
    assert page.evaluate('!document.pointerLockElement')
    page.keyboard.press('Escape')
    page.wait_for_selector('#distance', state='hidden')
    page.click('#startLook')
    page.wait_for_selector('#reticle')
    page.keyboard.press('m')
    page.wait_for_function('!document.pointerLockElement')
    page.click('#showPlate')
    page.wait_for_function("document.querySelector('.plate')?.naturalWidth>0")
    assert page.locator('h2').inner_text() == '现代简约 · 三维俯瞰'
    page.click('#showPlan')
    page.locator('g[data-id="11"]').click()
    page.wait_for_function("document.querySelector('#current').innerText=='主卧'")
    page.click('#switch')
    page.wait_for_function("Array.from(document.querySelectorAll('#gallery img')).filter(i=>i.naturalWidth).length === 13")
    page.locator('#gallery [data-id="12"]').click()
    page.wait_for_function("document.querySelector('#current').innerText=='主卫'")
    frames()
    original = marker()
    page.click('#bare')
    frames()
    page.click('#oak')
    frames()
    assert original == marker()
    page.click('#switch')
    page.locator('#gallery [data-id="11"]').click()
    page.wait_for_function("document.querySelector('#current').innerText=='主卧'")
    page.click('#settings')
    assert page.is_checked('#softMouse')
    previous_effects = page.is_checked('#effects')
    page.uncheck('#softMouse')
    assert page.is_checked('#effects') == previous_effects
    page.fill('#eye', '1.35')
    page.fill('#sensitivity', '1.5')
    page.uncheck('#effects')
    assert not page.is_checked('#effects')
    assert '1.35' in page.inner_text('#panel') and '1.50×' in page.inner_text('#panel')
    page.click('#restore')
    assert float(page.input_value('#sensitivity')) == 1
    assert page.is_checked('#softMouse') and page.is_checked('#effects') == previous_effects
    page.click('#close')
    if page.evaluate('!!window.HOMEVIZ_TOUR'):
        page.click('#compare')
        page.wait_for_selector('#split')
        assert not page.is_visible('#themes')
        page.mouse.click(410, 380)
        assert page.evaluate('!document.pointerLockElement')
        page.mouse.move(640, 380)
        page.mouse.down()
        page.mouse.move(881, 380, steps=3)
        page.mouse.up()
        assert page.locator('#divider').bounding_box()['x'] > 870
        page.click('#switch')
        page.locator('#gallery [data-id="7"]').click()
        page.wait_for_selector('#split')
        assert page.inner_text('#current') == '设备平台'
        page.click('#angleB')
        frames()
        assert page.locator('#angleB').get_attribute('aria-pressed')=='true'
        assert abs(page.locator('#divider').bounding_box()['x']-640)<2
        page.click('#nextRoom')
        page.wait_for_selector('#inspection')
        assert page.inner_text('#stationName') == '过道'
        assert page.locator('#angleA').get_attribute('aria-pressed')=='true'
        page.click('#prevRoom')
        page.wait_for_selector('#inspection')
        assert page.inner_text('#stationName') == '设备平台'
        page.click('#compare')
        page.wait_for_function("document.querySelector('#current').innerText=='主卧'")
        assert page.is_visible('#themes') and page.get_attribute('#oak','aria-pressed')=='true'
    page.click('#reset')
    page.evaluate("() => { document.querySelector('canvas').requestPointerLock = () => Promise.reject() }")
    page.mouse.click(400, 300)
    assert '重试' in page.inner_text('#startLook')
    old = marker()
    page.mouse.down()
    page.mouse.move(510, 300, steps=2)
    page.mouse.up()
    frames()
    assert marker()[2] != old[2]
    page.context.close()
    print('PASS desktop mouse lock, keyboard, jump, drag fallback, navigation, measurement and settings', flush=True)

    page = visit(browser, 390, 844, mobile=True)
    session = page.context.new_cdp_session(page)
    if page.is_visible('#toDesign'):
        page.tap('#toDesign')
    initial = marker()
    page.tap('#bare')
    frames()
    page.tap('#oak')
    frames()
    assert marker() == initial
    assert page.get_attribute('#oak','aria-pressed') == 'true'
    page.tap('#minimal')
    frames()
    assert page.get_attribute('#minimal','aria-pressed') == 'true'
    assert marker() == initial
    for mode in ['clear', 'open', 'glazed']:
        page.tap('[data-mode="' + mode + '"]')
        frames()
        assert 'balcony=' + mode in page.url and marker() == initial
    print('PASS mobile three-way same-camera switch and balcony options', flush=True)
    pin = page.locator('.pin:visible').first
    r = pin.bounding_box()
    x, y = r['x'] + 16, r['y'] + 12
    old = marker()
    touch('Start', (1, x, y))
    touch('Move', (1, x + 64, y))
    touch('End')
    frames()
    assert marker()[:2] == old[:2] and marker()[2] > old[2]
    page.tap('#reset')
    frames()
    pin.tap()
    page.wait_for_function("document.querySelector('#current').innerText!='客餐厅'")
    page.tap('#switch')
    assert page.locator('#gallery button').count() == 13
    page.locator('#gallery [data-id="6"]').tap()
    page.wait_for_function("document.querySelector('#current').innerText=='北次卧 2'")
    if page.evaluate('!!window.HOMEVIZ_TOUR'):
        page.tap('#compare')
        page.wait_for_selector('#inspection')
        assert not page.is_visible('#jump')
        page.tap('#angleB')
        page.tap('#nextRoom')
        page.wait_for_selector('#inspection')
        assert page.inner_text('#stationName') == '设备平台'
        page.tap('#compare')
        assert page.is_visible('#jump')
        assert page.get_attribute('#minimal', 'aria-pressed') == 'true'
    check_thumbs(390, 844)
    check_thumbs(844, 390)
    page.tap('#measure')
    assert not page.is_visible('#jump')
    page.tap('#measure')
    assert page.is_visible('#jump')
    page.tap('#settings')
    assert page.locator('#modal').evaluate('el => el.scrollHeight <= el.clientHeight')
    assert not errors, errors
    browser.close()
