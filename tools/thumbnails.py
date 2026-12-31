"""With Vite running locally, capture clean room previews using the live model."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

output=Path(__file__).resolve().parents[1]/'.generated/rooms'
output.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),
                              args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':600,'height':428})
    page.goto('http://localhost:5173/')
    page.wait_for_selector('#loader',state='hidden')
    page.add_style_tag(content='body>*:not(canvas,dialog,#loader){opacity:0!important}')
    for i in range(13):
        page.click('#switch')
        button=page.locator(f'#gallery button[data-id="{i}"]')
        name=button.inner_text()
        button.click()
        page.wait_for_function("text=>document.querySelector('#current').textContent===text",arg=name)
        page.wait_for_timeout(180)
        page.screenshot(path=output/f'{i}.png')
    browser.close()
