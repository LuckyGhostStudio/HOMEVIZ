"""With Vite running locally, capture clean room previews using the live model."""
from pathlib import Path
import os
import itertools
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
    for scheme,i in itertools.product(('oak','minimal','bare'),range(13)):
        prefix=scheme+'-' if scheme!='bare' else ''
        if i==0:
            page.click('#'+scheme)
            if scheme!='bare':
                page.click('[data-mode="open"]')
        page.click('#switch')
        button=page.locator(f'#gallery button[data-id="{i}"]')
        name=button.inner_text()
        button.click()
        page.wait_for_function("text=>document.querySelector('#current').textContent===text",arg=name)
        page.wait_for_timeout(180)
        page.screenshot(path=output/f'{prefix}{i}.png')
        if scheme!='bare' and i in (2,3):
            for mode in ('glazed','clear'):
                page.click(f'[data-mode="{mode}"]')
                page.wait_for_timeout(180)
                page.screenshot(path=output/f'{prefix}{mode}-{i}.png')
            page.click('[data-mode="open"]')
    browser.close()
