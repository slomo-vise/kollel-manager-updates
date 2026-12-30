'use strict';
// The window, the icon by the clock and starting with Windows. The program itself runs behind it, and is what the Update button replaces.
const { app, BrowserWindow, Tray, Menu, dialog, shell, nativeImage } = require('electron');
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const { usable } = require('./update');
const BUILT_IN = Number(app.getVersion().split('.')[0]), RESTART = 75;
const port = Number(process.env.KOLLEL_PORT) || 4780, url = `http://localhost:${port}/`;
const dir = process.env.KOLLEL_DATA || path.join(app.getPath('appData'), 'KollelManager'); // the same records as before
const own = path.join(process.env.KOLLEL_WINDOW_DATA || process.env.LOCALAPPDATA || app.getPath('appData'), 'KollelManagerWindow');
fs.mkdirSync(own, { recursive: true });
app.setPath('userData', own);
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('lang', 'he'); // Hebrew date boxes, day before month
app.setAppUserModelId('uk.kollelmanager.app');
let win, tray, engine, ready = false, quitting = false, told = false, said = '';

const hello = () => fetch(url + 'api/hello', { signal: AbortSignal.timeout(2000) }).then(r => r.json()).catch(() => null);
const icon = () => nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
const quit = () => { quitting = true; app.quit(); };

function show() {
  if (!win) {
    win = new BrowserWindow({ width: 1280, height: 860, minWidth: 420, minHeight: 500, title: 'מנהל הכולל', icon: icon(), show: false, backgroundColor: '#f4f6f8', autoHideMenuBar: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
    win.removeMenu();
    const inside = u => { try { return new URL(u).origin === new URL(url).origin; } catch { return false; } };
    win.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:/.test(u)) shell.openExternal(u); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, u) => { if (!inside(u)) e.preventDefault(); });
    win.webContents.session.setSpellCheckerEnabled(false);
    win.webContents.session.setPermissionRequestHandler((w, p, ok) => ok(false));
    win.webContents.on('before-input-event', (e, k) => { // the usual keys, since there is no menu
      if (k.type !== 'keyDown') return;
      const c = win.webContents, key = k.key.toLowerCase();
      if (key === 'f5' || (k.control && key === 'r')) c.reload();
      else if (k.control && key === 'p') c.print();
      else if (k.control && (key === '=' || key === '+')) c.setZoomLevel(c.getZoomLevel() + 0.5);
      else if (k.control && key === '-') c.setZoomLevel(c.getZoomLevel() - 0.5);
      else if (k.control && key === '0') c.setZoomLevel(0);
    });
    win.webContents.on('did-fail-load', (e, code, text, u, main) => { if (main && !quitting) setTimeout(() => win?.loadURL(url), 1000); });
    win.on('close', e => {
      if (quitting) return;
      e.preventDefault(); win.hide();
      if (!told) { told = true; tray.displayBalloon?.({ iconType: 'info', title: 'עודנו פועל', content: 'מנהל הכולל מוסיף לפעול אצל השעון. כדי להפסיקו, לחץ על הסמל בצד הימני של העכבר ובחר "יציאה".' }); }
    });
    win.on('closed', () => { win = null; });
    win.loadURL(url);
    win.once('ready-to-show', () => win?.show());
    setTimeout(() => { if (win && !win.isVisible() && !quitting && !told) win.show(); }, 4000); // never leave it hidden if drawing is slow
    return;
  }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

function makeTray() {
  tray = new Tray(icon().resize({ width: 16, height: 16 }));
  tray.setToolTip('מנהל הכולל');
  const menu = () => {
    const on = app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'פתח את מנהל הכולל', click: show },
      { label: 'פתח מאליו עם Windows', type: 'checkbox', checked: on, click: i => { app.setLoginItemSettings({ openAtLogin: i.checked, args: ['--hidden'] }); menu(); } },
      { label: 'פתח את תיקיית ההעתקים', click: () => shell.openPath(path.join(dir, 'backups')) },
      { type: 'separator' }, { label: 'יציאה', click: quit }]));
  };
  menu(); tray.on('click', show); tray.on('double-click', show);
}

/** Runs the newest good version, starts it again after an update, and passes over one that will not start. */
async function run(onReady) {
  const bad = new Set(); let crashes = 0;
  while (!quitting) {
    const pick = usable(dir, BUILT_IN).find(v => !bad.has(v.version));
    const file = pick?.full || path.join(process.resourcesPath, 'engine.cjs');
    ready = false; said = '';
    const code = await new Promise(ok => {
      engine = spawn(process.execPath, [process.env.KOLLEL_ENGINE || file], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: '', KOLLEL_CHILD: '1', KOLLEL_RUN: '', KOLLEL_BASE: String(BUILT_IN), KOLLEL_WINDOW: '1', KOLLEL_NO_BROWSER: '1' } });
      const hear = d => { said = (said + d).slice(-3000); if (process.env.KOLLEL_LOG) fs.appendFileSync(process.env.KOLLEL_LOG, d); };
      engine.stdout.on('data', hear); engine.stderr.on('data', hear);
      engine.on('message', m => { if (m === 'ready') { ready = true; onReady(); } });
      engine.on('error', e => { said += e.message; ok(1); });
      engine.on('exit', c => ok(c ?? 1));
    });
    engine = null;
    if (quitting) return;
    if (code === RESTART) { bad.clear(); continue; }
    if (pick && !ready) { bad.add(pick.version); continue; }
    if (ready && ++crashes <= 3) { await new Promise(r => setTimeout(r, 2000)); continue; }
    dialog.showErrorBox('מנהל הכולל פסק מלפעול', `הרישומים שלך שמורים. שלח ל-Claude צילום של ההודעה הזאת.\n\n${said.trim().slice(-900)}`);
    return quit();
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ready) show(); });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; engine?.kill(); });
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    while ((await hello())?.program === 'kollel-manager') {
      const { response } = await dialog.showMessageBox({ type: 'info', title: 'מנהל הכולל', message: 'התוכנה הישנה עדיין פתוחה.', detail: 'סגור את החלון השחור שלה ולחץ "המשך". הרישומים שלך שמורים.\n\n(Close the old black window, then press the first button.)', buttons: ['המשך', 'יציאה'], cancelId: 1 });
      if (response === 1) return quit();
    }
    const first = path.join(own, 'installed');
    if (app.isPackaged && !fs.existsSync(first)) { app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] }); fs.writeFileSync(first, ''); } // only once, so switching it off is remembered
    makeTray();
    let opened = process.argv.includes('--hidden');
    run(() => { if (!opened) { opened = true; show(); } });
  });
}
