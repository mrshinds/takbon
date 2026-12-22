"""공유할 때 보이는 그림(1200×630) 만들기: 소개 페이지의 첫 화면을 그대로 찍는다. build.py 다음에 실행. 사용: python3 scripts/site/og.py"""
import os, threading, http.server
from playwright.sync_api import sync_playwright
DOCS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'docs')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=DOCS, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    for l, path in (('ko', ''), ('en', 'en/')):
        g = b.new_page(viewport={'width': 1200, 'height': 630}); g.goto(f'http://127.0.0.1:{srv.server_port}/{path}')
        g.add_style_tag(content='.hero{height:630px!important}.hero nav span,#again{display:none!important}.say{width:330px!important;bottom:44px!important}.say h1{font-size:46px!important}.say p{font-size:18px!important}')
        g.wait_for_function('window.takbonFilm'); g.wait_for_timeout(400); g.evaluate('takbonFilm.show(9.4)'); g.wait_for_timeout(200); g.screenshot(path=f'{DOCS}/assets/og-{l}.jpg', type='jpeg', quality=86)
    b.close()
