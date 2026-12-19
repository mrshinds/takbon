import { t, loadLang, applyDom } from './i18n.js';
await loadLang(); applyDom();
document.title = t('탁본');
const cmds = await chrome.commands.getAll();
for (const el of document.querySelectorAll('kbd[data-cmd]')) {
  const c = cmds.find(x => x.name === el.dataset.cmd);
  el.textContent = c && c.shortcut ? c.shortcut : t('지정 안 함');
}
document.querySelector('#keys').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
