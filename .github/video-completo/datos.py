import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);pg=b.new_page();pg.goto('http://127.0.0.1:8771/video4/comp.html');pg.wait_for_timeout(500)
    json.dump(sorted(pg.evaluate('SFX')),open('sfx.json','w'));json.dump(pg.evaluate('LINEAS'),open('lineas.json','w'));b.close()
