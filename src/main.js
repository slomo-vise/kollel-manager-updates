'use strict';
process.removeAllListeners('warning'); // hides Node's notice about its built-in database
const http = require('node:http'), { createRequire } = require('node:module'), path = require('node:path'), os = require('node:os');
const { spawn } = require('node:child_process');
const { default: readExcel } = require('read-excel-file/node');
const { App } = require('./app'), { makeHe } = require('./he');
const L = require('./logic');
const { Updater, usable } = require('./update');
const VERSION = 10, RESTART = 75;
const PAGE = require('./page.html').replace('/*HEB*/', () => L.makeHeb.toString()).replace('/*HE*/', () => 'const makeHe=' + makeHe.toString() + ';');

const cell = v => v === null || v === undefined ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'boolean' ? String(v) : v;
async function readFile(name, base64) {
  const data = Buffer.from(base64, 'base64');
  if (/\.csv$/i.test(name)) return [{ name: 'File', rows: L.parseCsv(data.toString('utf8')) }];
  if (!/\.xlsx$/i.test(name)) throw Object.assign(new Error('Use an .xlsx or .csv file. In Google Sheets choose File > Download > Microsoft Excel.'), { user: true });
  try { return (await readExcel(data)).map(s => ({ name: s.sheet, rows: s.data.map(r => r.map(cell)) })); }
  catch { throw Object.assign(new Error('That file could not be read. Open it in Excel, save it again as .xlsx, and retry.'), { user: true }); }
}

function serve(app, port, updater, restart) {
  const update = () => ({ version: VERSION, found: updater?.found || null, window: !!process.env.KOLLEL_WINDOW });
  const server = http.createServer(async (req, res) => {
    const send = (code, type, body, extra) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', ...extra }); res.end(body); };
    const json = (code, o) => send(code, 'application/json; charset=utf-8', JSON.stringify(o));
    try {
      const at = server.address().port, hosts = [`localhost:${at}`, `127.0.0.1:${at}`];
      // Only this computer's own page may talk to the program, not other websites open in the browser.
      if (!hosts.includes(req.headers.host)) return send(403, 'text/plain', 'Not allowed');
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET') {
        if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', PAGE, { 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'" });
        if (url.pathname === '/api/state') return json(200, { ...app.state(), update: update() });
        if (url.pathname === '/api/hello') return json(200, { program: 'kollel-manager', version: VERSION, lang: app.settings().lang });
        const m = /^\/export\/(\w+)\.csv$/.exec(url.pathname), csv = m && app.csv(m[1]);
        return csv ? send(200, 'text/csv; charset=utf-8', csv, { 'Content-Disposition': `attachment; filename="${m[1]}.csv"` }) : send(404, 'text/plain', 'Not found');
      }
      if (req.method !== 'POST' || !hosts.some(h => req.headers.origin === 'http://' + h) || !/^application\/json/.test(req.headers['content-type'] || '')) return send(403, 'text/plain', 'Not allowed');
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 40e6) return json(413, { error: 'That file is too big.' }); chunks.push(c); }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')), name = url.pathname.replace('/api/', '');
      if (name === 'update-check') { await updater.check(); return json(200, update()); }
      if (name === 'update') {
        if (app.busy) throw Object.assign(new Error('It is checking messages just now. Try again in a minute.'), { user: true });
        app.busy = true; // nothing may be sent or saved half way through the change of version
        try { await updater.install(() => app.snapshot()); } catch (e) { app.busy = false; throw e; }
        json(200, { ok: true }); setTimeout(restart, 500); return;
      }
      json(200, name === 'read-file' ? { sheets: await readFile(String(body.name), String(body.data)) } : await app.action(name, body));
    } catch (e) {
      if (!e.user) console.error(e);
      if (!res.headersSent) json(e.user ? 400 : 500, { error: e.user ? e.message : 'Something went wrong: ' + e.message });
    }
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}

function openBrowser(url) {
  if (process.env.KOLLEL_NO_BROWSER) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

async function main() {
  // Trust what this computer trusts, as its web browser does. Internet filters need this.
  try { const tls = require('node:tls'); tls.setDefaultCACertificates([...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])]); } catch {}
  process.on('disconnect', () => process.exit(0)); // the window that started this is gone
  const port = Number(process.env.KOLLEL_PORT) || 4780, url = `http://localhost:${port}`;
  const dir = process.env.KOLLEL_DATA || path.join(process.env.APPDATA || os.homedir(), 'KollelManager');
  // Already open? Just show it, rather than running twice on the same records.
  const hello = () => fetch(`http://127.0.0.1:${port}/api/hello`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).catch(() => null);
  let running = await hello();
  if (running?.program === 'kollel-manager' && (running.version || 0) !== VERSION) {
    console.log('\n  A different version of Kollel Manager is still open.\n  Close its black window (not this one). This window will then carry on by itself.\n');
    while ((running = await hello())?.program === 'kollel-manager' && (running.version || 0) !== VERSION) await new Promise(r => setTimeout(r, 1500));
  }
  if (running?.program === 'kollel-manager') { openBrowser(url); return; }
  const app = new App({ dir });
  app.loadStart(path.join(path.dirname(process.execPath), 'starting-records.db'));
  if (app.updated) console.log(`\n  Your records were backed up before updating:\n  ${app.updated}`);
  const updater = new Updater({ dir, version: VERSION, base: Number(process.env.KOLLEL_BASE) || VERSION });
  await serve(app, port, updater, () => { app.db.close(); process.exit(RESTART); });
  process.send?.('ready');
  console.log(`\n  Kollel Manager is running (version ${VERSION}).\n\n  Screen:   ${url}\n  Records:  ${dir}\n\n  Keep this window open. Closing it stops the program.\n`);
  openBrowser(url);
  const tick = () => app.tick().catch(e => console.error(e));
  tick(); setInterval(tick, 3 * 60e3);
  const look = () => updater.check().catch(() => {}); // no internet is not worth a message; the Update button says why
  look(); setInterval(look, 30 * 60e3);
}

/** Runs the newest good version, starts it again after an update, and passes over one that will not start. */
async function launch() {
  const dir = process.env.KOLLEL_DATA || path.join(process.env.APPDATA || os.homedir(), 'KollelManager'), bad = new Set();
  let again = false;
  for (;;) {
    const pick = usable(dir, VERSION).find(v => !bad.has(v.version));
    const { code, ready } = await new Promise(ok => {
      let ready = false;
      const child = spawn(process.execPath, require('node:sea').isSea() ? [] : [__filename], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
        env: { ...process.env, KOLLEL_CHILD: '1', KOLLEL_BASE: String(VERSION), KOLLEL_RUN: pick?.full || '', ...(again ? { KOLLEL_NO_BROWSER: '1' } : {}) } });
      child.stdout.pipe(process.stdout, { end: false }); child.stderr.pipe(process.stderr, { end: false });
      child.on('message', m => { if (m === 'ready') ready = true; });
      child.on('error', e => { console.error(e.message); ok({ code: 1, ready }); });
      child.on('exit', code => ok({ code, ready }));
    });
    if (code === RESTART) { again = true; bad.clear(); console.log('\n  Updating. The program will be back in a few seconds.'); continue; }
    if (pick && code && !ready) { bad.add(pick.version); console.error(`\n  Version ${pick.version} did not start, so the one before it is being used. Tell Claude in the chat.`); continue; }
    process.exit(code || 0);
  }
}

function start() {
  if (!process.env.KOLLEL_CHILD) return launch();
  const file = process.env.KOLLEL_RUN; process.env.KOLLEL_RUN = '';
  if (file) return createRequire(file)(file); // a downloaded version, which then starts itself
  main().catch(e => { console.error('\n  The program could not start: ' + e.message); setTimeout(() => process.exit(1), process.env.KOLLEL_NO_BROWSER ? 1000 : 20000); });
}
module.exports = { serve, readFile };
if (!process.env.KOLLEL_TEST) start();
