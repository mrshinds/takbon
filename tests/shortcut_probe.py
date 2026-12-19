import json, tempfile, shutil, sys
from playwright.sync_api import sync_playwright
cands = sys.argv[1:]
with sync_playwright() as p:
    for i in range(0, len(cands), 4):
        grp = cands[i:i+4]
        d = tempfile.mkdtemp()
        cmds = {f'c{j}': {'suggested_key': {'default': k}, 'description': k} for j, k in enumerate(grp)}
        json.dump({'manifest_version': 3, 'name': 'k', 'version': '1', 'background': {'service_worker': 'b.js'}, 'commands': cmds}, open(f'{d}/manifest.json', 'w'))
        open(f'{d}/b.js', 'w').write('')
        ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path='/usr/bin/google-chrome', headless=False, args=['--headless=new', f'--disable-extensions-except={d}', f'--load-extension={d}'])
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
        r = sw.evaluate("chrome.commands.getAll().then(a => a.map(c => c.description + ' → ' + (c.shortcut || '(빔)')))")
        print('\n'.join(r)); ctx.close()
