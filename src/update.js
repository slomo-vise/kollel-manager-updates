'use strict';
// New versions: looks for one, downloads it when asked, checks it, and keeps the last few so a bad one can be passed over.
// Only the program is fetched. Nothing about the kollel is ever sent.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { createHash } = require('node:crypto');
const PLACE = 'https://raw.githubusercontent.com/slomo-vise/kollel-manager-updates/HEAD/';
const sha = data => createHash('sha256').update(data).digest('hex');
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

/** Downloaded versions, newest first. */
function saved(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'program', 'current.json'), 'utf8')).filter(v => Number.isInteger(v.version) && /^kollel-\d+\.cjs$/.test(v.file)); }
  catch { return []; }
}
/** The ones worth starting: newer than what is built in, and exactly as they were downloaded. */
function usable(dir, builtIn) {
  return saved(dir).filter(v => v.version > builtIn).map(v => ({ ...v, full: path.join(dir, 'program', v.file) }))
    .filter(v => { try { return sha(fs.readFileSync(v.full)) === v.sha256; } catch { return false; } });
}

class Updater {
  constructor({ dir, version, base = version, place = process.env.KOLLEL_UPDATE_PLACE || PLACE }) { Object.assign(this, { dir, version, base, place, found: null, error: '' }); }
  async get(name) {
    const { code, data } = await new Promise((ok, no) => {
      const url = this.place + name, req = require(url.startsWith('https:') ? 'node:https' : 'node:http').get(url, { headers: { 'User-Agent': 'program-update', 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(60e3) }, res => {
        const parts = []; let size = 0;
        res.on('data', d => { size += d.length; if (size > 30e6) req.destroy(new Error('too big')); else parts.push(d); });
        res.on('end', () => ok({ code: res.statusCode, data: Buffer.concat(parts) })); res.on('error', no);
      });
      req.on('error', no);
    }).catch(e => { console.error('  Update check: ' + (e.code || e.message)); fail('Could not reach the place updates come from. Check the internet and try again.'); });
    if (code !== 200) fail(code === 404 ? 'No updates have been put out yet.' : `The place updates come from is not answering (${code}). Try again later.`);
    return data;
  }
  async check() {
    this.error = '';
    try {
      let v; try { v = JSON.parse((await this.get('latest.json')).toString('utf8')); } catch (e) { if (e.user) throw e; }
      if (!v || !Number.isInteger(v.version) || v.file !== `kollel-${v.version}.cjs` || !/^[0-9a-f]{64}$/.test(v.sha256)) fail('The update notice could not be read. Try again later.');
      this.found = v.version > this.version ? { version: v.version, file: v.file, sha256: v.sha256, base: Number(v.base) || 0, notes: String(v.notes || '').slice(0, 3000) } : null;
    } catch (e) { this.error = e.message; throw e; }
  }
  /** Downloads and checks the new version, copies the records, and marks it to be used at the next start. */
  async install(backup) {
    await this.check();
    const v = this.found; if (!v) fail('You already have the newest version.');
    if (v.base > this.base) fail('This update needs a new program file. Ask for it in the Claude chat.');
    const code = await this.get(v.file);
    if (sha(code) !== v.sha256) fail('The download did not come out right, so it was not used. Try again in a few minutes.');
    try { new vm.Script(code.toString('utf8')); } catch { fail('The new version is damaged, so it was not used. Tell Claude in the chat.'); }
    const folder = path.join(this.dir, 'program'); fs.mkdirSync(folder, { recursive: true });
    const put = (name, data) => { const f = path.join(folder, name); fs.writeFileSync(f + '.part', data, { flush: true }); fs.renameSync(f + '.part', f); };
    backup();
    put(v.file, code);
    const list = [{ version: v.version, file: v.file, sha256: v.sha256 }, ...saved(this.dir).filter(x => x.version !== v.version)];
    put('current.json', JSON.stringify(list.slice(0, 3)));
    for (const old of list.slice(3)) fs.rmSync(path.join(folder, old.file), { force: true });
  }
}
module.exports = { Updater, usable, sha };
