"""찍어 둔 낱장으로 15초 시연 영상 만들기. 사용: python3 scripts/site/video.py <낱장 폴더의 위 폴더> <결과 폴더> ko|en [볼 시각 …]"""
import sys, os, subprocess, functools, threading, http.server
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); SHOTS, OUT, L = sys.argv[1:4]; look = [float(v) for v in sys.argv[4:]]; os.makedirs(OUT, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p): p = p.split('?')[0]; return (SHOTS + p[6:]) if p.startswith('/shots') else ROOT + p
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
FPS, N = 30, 450
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1920, 'height': 1080}); g.on('pageerror', lambda e: print('오류', e)); g.goto(f'http://127.0.0.1:{srv.server_port}/scripts/site/stage.html?l={L}'); g.wait_for_function('window.ready', timeout=60000)
    if look:
        for t in look: g.evaluate('t => frame(t)', t); g.screenshot(path=f'{OUT}/look_{L}_{t}.jpg', type='jpeg', quality=85)
    else:
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{OUT}/takbon-{L}.mp4'], stdin=subprocess.PIPE)
        for i in range(N): g.evaluate('t => frame(t)', i / FPS); ff.stdin.write(g.screenshot(type='jpeg', quality=95))
        ff.stdin.close(); ff.wait()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '4', '-t', '8', '-i', f'{OUT}/takbon-{L}.mp4', '-vf', 'fps=8,crop=1500:1040:210:20,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', f'{OUT}/takbon-{L}.gif'], check=True)      # README에 넣는 그림(저장소에서는 영상이 바로 재생되지 않는다)
        g.evaluate('t => frame(t)', 8.6); g.screenshot(path=f'{OUT}/takbon-{L}.jpg', type='jpeg', quality=82)
    b.close()
