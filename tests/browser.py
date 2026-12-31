"""Optional Chromium integration smoke test. Pass the URL of the running app."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),
                              args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':760},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.set_default_timeout(12000)
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:5173')
    page.wait_for_selector('#loader',state='hidden')
    assert page.inner_text('#current')=='客餐厅'
    assert page.locator('.pin:visible').count()>=1
    page.locator('.pin:visible').first.click()
    page.wait_for_function("document.querySelector('#current').innerText!='客餐厅'")
    page.click('#reset')
    page.wait_for_function("document.querySelector('#current').innerText=='客餐厅'")
    def marker():
        return page.locator('#map .locator').get_attribute('transform')
    old=marker()
    page.keyboard.down('w')
    page.wait_for_timeout(650)
    page.keyboard.up('w')
    assert old!=marker()
    page.click('#measure')
    page.mouse.click(540,536)
    page.mouse.click(740,536)
    page.wait_for_selector('#distance')
    text=page.inner_text('#distance')
    assert float(text.split()[0])>0
    page.keyboard.press('Escape')
    page.wait_for_selector('#distance',state='hidden')
    page.keyboard.press('m')
    page.click('#showPlate')
    page.wait_for_function("document.querySelector('.plate')?.naturalWidth>0")
    page.click('#showPlan')
    page.locator('g[data-id="11"]').click()
    page.wait_for_function("document.querySelector('#current').innerText=='主卧'")
    page.click('#settings')
    page.fill('#eye','1.35')
    assert '1.35' in page.inner_text('#panel')
    page.click('#restore')
    page.click('#close')
    if page.evaluate('!!window.HOMEVIZ_TOUR'):
        page.click('#compare')
        page.wait_for_selector('#split')
        page.mouse.move(640,380)
        page.mouse.down()
        page.mouse.move(881,380,steps=3)
        page.mouse.up()
        assert page.locator('#divider').bounding_box()['x']>870
        page.click('#switch')
        page.locator('#gallery [data-id="7"]').click()
        page.wait_for_selector('#split')
        assert page.inner_text('#current')=='设备平台'
        page.click('#compare')
        page.wait_for_function("document.querySelector('#current').innerText=='主卧'")
    page.click('#reset')
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(400)
    page.tap('#switch')
    assert page.locator('#gallery button').count()==13
    page.locator('#gallery [data-id="6"]').tap()
    page.wait_for_function("document.querySelector('#current').innerText=='北次卧 2'")
    old=marker()
    page.mouse.move(336,659)
    page.mouse.down()
    page.mouse.move(334,648)
    page.wait_for_timeout(550)
    page.mouse.up()
    assert old!=marker()
    assert not errors,errors
    print('PASS — navigation, movement, measuring, map, cutaway, settings, room selector and mobile controls')
    browser.close()
