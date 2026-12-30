'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const nodemailer = require('nodemailer');
const L = require('./logic');

const DEFAULTS = {
  kollel: '', charity: '', charityAddress: '', receiptNote: 'Thank you for your donation.', live: 'no', wait: '7', gap: '14', maxText: '5000', noTextDates: '', tw_sid: '', tw_token: '', tw_from: '', lastDaily: '', lastPoll: '', lastWeek: '', lastBackup: '', lang: 'he', pledgeMode: 'ordinary', pledgeStart: 'before',
  channel: 'both', mail_host: 'smtp.gmail.com', mail_port: '465', mail_user: '', mail_pass: '', stripe_key: '', stripe_from: '', lastStripe: '',
  emailText: 'Hello {name},\n\nOur records show £{amount} outstanding on your pledge to {kollel}.\n\nIf you have already paid, please reply to let us know.\n\nThank you,\n{kollel}',
  reminder: 'Hello {name}, our records show £{amount} outstanding on your pledge to {kollel}. If you have already paid, please reply to let us know. Thank you. Reply STOP to opt out.',
};
const { he } = require('./he');
const SCHEMA = 4;
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

class App {
  constructor({ dir, now = () => new Date(), fetch: f = globalThis.fetch, mailer = o => nodemailer.createTransport(o) }) {
    this.dir = dir; this.now = now; this.fetch = f; this.mailer = mailer; this.busy = false;
    fs.mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(path.join(dir, 'kollel.db'));
    this.prepareUpdate();
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS donors(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', pledge INTEGER NOT NULL,
        address TEXT NOT NULL DEFAULT '', standing INTEGER NOT NULL DEFAULT 0,
        due_day INTEGER NOT NULL DEFAULT 1, first_month TEXT NOT NULL, before INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
        texts INTEGER NOT NULL DEFAULT 1, last_reminder TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS aliases(key TEXT PRIMARY KEY, donor_id INTEGER NOT NULL REFERENCES donors(id));
      CREATE TABLE IF NOT EXISTS donations(id INTEGER PRIMARY KEY, donor_id INTEGER NOT NULL REFERENCES donors(id), date TEXT NOT NULL, amount INTEGER NOT NULL,
        method TEXT NOT NULL DEFAULT '', source TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0, text_id TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS stripe(id TEXT PRIMARY KEY, date TEXT NOT NULL, who TEXT NOT NULL, email TEXT NOT NULL, amount INTEGER NOT NULL,
        donor_id INTEGER REFERENCES donors(id), ignored INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS fundraisers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS people(id INTEGER PRIMARY KEY, name TEXT NOT NULL, weekly INTEGER NOT NULL, method TEXT NOT NULL, seder TEXT NOT NULL DEFAULT '', opening INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, week TEXT NOT NULL, person_id INTEGER NOT NULL REFERENCES people(id), name TEXT NOT NULL,
        amount INTEGER NOT NULL, method TEXT NOT NULL, paid_on TEXT NOT NULL DEFAULT '',
        paid INTEGER NOT NULL DEFAULT 0, edited INTEGER NOT NULL DEFAULT 0, UNIQUE(week, person_id));
      CREATE TABLE IF NOT EXISTS texts(id INTEGER PRIMARY KEY, time TEXT NOT NULL, dir TEXT NOT NULL, phone TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL,
        result TEXT NOT NULL, sid TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY, time TEXT NOT NULL, body TEXT NOT NULL, hold INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0);`);
    // Records made by the first version, which had monthly amounts and fixed weekly pay.
    if (this.all('PRAGMA table_info(donors)').some(c => c.name === 'monthly')) this.tx(() => this.db.exec(`
      ALTER TABLE donors RENAME COLUMN monthly TO pledge; UPDATE donors SET pledge=pledge*12;
      ALTER TABLE donors ADD COLUMN address TEXT NOT NULL DEFAULT ''; ALTER TABLE donors ADD COLUMN standing INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE people ADD COLUMN seder TEXT NOT NULL DEFAULT ''; ALTER TABLE people ADD COLUMN opening INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE payments ADD COLUMN paid INTEGER NOT NULL DEFAULT 0; ALTER TABLE payments ADD COLUMN edited INTEGER NOT NULL DEFAULT 0;
      UPDATE payments SET paid=amount WHERE paid_on<>'';`));
    if (!this.all('PRAGMA table_info(donors)').some(c => c.name === 'jstart')) this.db.exec(`ALTER TABLE donors ADD COLUMN jstart TEXT NOT NULL DEFAULT ''`);
    if (!this.all('PRAGMA table_info(fundraisers)').some(c => c.name === 'email')) this.db.exec(`ALTER TABLE fundraisers ADD COLUMN email TEXT NOT NULL DEFAULT ''`);
    if (!this.all('PRAGMA table_info(donors)').some(c => c.name === 'receipts')) this.db.exec(`ALTER TABLE donors ADD COLUMN receipts TEXT NOT NULL DEFAULT ''`); // the day they asked for receipts from
    if (!this.all('PRAGMA table_info(donations)').some(c => c.name === 'receipt')) this.db.exec(`ALTER TABLE donations ADD COLUMN receipt TEXT NOT NULL DEFAULT ''`); // the day a receipt was given
    if (this.updated) this.tx(() => {
      const wasLive = this.settings().live === 'yes';
      if (wasLive) this.set('live', 'no');
      this.notice(`The program was updated to Jewish dates and parshiyos. A backup of your records was made first:\n${this.updated}${wasLive ? '\nTest mode was turned back on. Turn it off in Settings when you have checked everything.' : ''}`);
    });
    this.db.exec(`PRAGMA user_version=${SCHEMA}`);
  }
  /** Copies existing records to the backups folder, and checks the copy, before a new version changes anything. */
  prepareUpdate() {
    const version = this.all('PRAGMA user_version')[0].user_version;
    if (version > SCHEMA) throw new Error('these records were made by a newer version of the program. Use the newer version. Nothing was changed.');
    if (version === SCHEMA || !this.all(`SELECT 1 FROM sqlite_master WHERE name='donors'`).length) return;
    this.updated = this.snapshot();
  }
  /** A checked copy of all the records, made before an update. */
  snapshot() {
    const folder = path.join(this.dir, 'backups'); fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `before-update-${this.now().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.db`);
    this.db.prepare('VACUUM INTO ?').run(file);
    const copy = new DatabaseSync(file, { readOnly: true });
    try {
      const same = this.all(`SELECT name FROM sqlite_master WHERE type='table'`).every(({ name }) => {
        const q = `SELECT COUNT(*) n FROM "${name}"`; return copy.prepare(q).get().n === this.db.prepare(q).get().n;
      });
      if (!same || copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('the backup of your records did not come out right. Nothing was changed.');
    } finally { copy.close(); }
    return file;
  }
  all(sql, ...a) { return this.db.prepare(sql).all(...a); }
  run(sql, ...a) { return this.db.prepare(sql).run(...a); }
  tx(fn) { this.db.exec('BEGIN'); try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; } }
  clock() { return L.clock(this.now()); }
  settings() { const s = { ...DEFAULTS }; for (const r of this.all('SELECT * FROM settings')) s[r.key] = r.value; return s; }
  set(key, value) { this.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, String(value)); }
  notice(body, hold = 0) { this.run('INSERT INTO notices(time,body,hold) VALUES(?,?,?)', this.clock().stamp, body, hold); }

  /* ---- donors ---- */
  /** The Jewish month a pledge year starts in: a stored one, or worked out from its first ordinary month. */
  pledgeStart(d, rule) {
    if (d.jstart) { const [y, name] = d.jstart.split('|'); return this.monthOf(+y, name); }
    const first = L.isoDay(d.first_month + '-01'), h = L.H.of(first);
    if (rule === 'before' || h.d === 1) return this.monthOf(h.y, h.month);
    const n = L.H.of(h.start + 30); // the next Rosh Chodesh is always within this month's 29 or 30 days
    return this.monthOf(n.y, n.month);
  }
  /** Finds a month by name. Adar becomes Adar II in a leap year, and either Adar becomes Adar in an ordinary one. */
  monthOf(y, name) {
    const l = L.H.months(y);
    return l.find(m => m.name === name) || l.find(m => m.name === (L.H.isLeap(y) ? 'Adar II' : 'Adar'));
  }
  /** The pledge year: its start, its last day, and the days its parts fall due. */
  pledgeYear(d, mode, rule) {
    if (mode === 'ordinary') {
      const [y, m] = d.first_month.split('-').map(Number);
      return { start: L.isoDay(d.first_month + '-01'), end: L.dayNo(y + 1, m, 1) - 1, due: day => Math.min(12, L.monthsDue(d.first_month, d.due_day, day)), parts: 12 };
    }
    const from = this.pledgeStart(d, rule), to = this.monthOf(from.y + 1, from.name);
    const list = [...L.H.months(from.y), ...L.H.months(from.y + 1)].filter(m => m.start >= from.start && m.start < to.start && !(mode === 'skip' && m.name === 'Adar I'));
    // Starting in Adar I with Adar I skipped leaves 12 parts too, from Adar II on.
    return { start: from.start, end: to.start - 1, due: day => list.filter(m => day >= m.start + Math.min(d.due_day, m.len) - 1).length, parts: list.length };
  }
  /** What each way of counting months would mean, so the choice can be made with the real numbers. */
  pledgeChoices() {
    return [['ordinary', 'before'], ['split', 'before'], ['split', 'after'], ['skip', 'before'], ['skip', 'after']].map(([mode, start]) => {
      const l = this.donors(mode, start).filter(d => d.behind);
      return { mode, start, donors: l.length, total: l.reduce((a, d) => a + d.behind, 0) };
    });
  }
  donors(mode = this.settings().pledgeMode, rule = this.settings().pledgeStart) {
    const today = this.clock().day, wait = Number(this.settings().wait) || 0, paid = {}, last = {};
    for (const g of this.all('SELECT donor_id, SUM(amount) total, MAX(date) last FROM donations WHERE cancelled=0 GROUP BY donor_id')) { paid[g.donor_id] = g.total; last[g.donor_id] = g.last; }
    return this.all('SELECT * FROM donors ORDER BY name COLLATE NOCASE').map(d => {
      const got = paid[d.id] || 0;
      // A year's pledge falls due in equal monthly parts, and nothing more is asked for until it is renewed.
      const year = this.pledgeYear(d, mode, rule);
      const owed = day => Math.max(0, d.before + Math.round(d.pledge * year.due(day) / year.parts) - got);
      // A standing order with nothing recorded has probably been paid but not brought in from the bank yet.
      const unseen = !!d.active && !!d.standing && !got && owed(today) > 0;
      const live = d.active && !unseen;
      return { ...d, paid: got, last_paid: last[d.id] || '', unseen, unseen_due: unseen ? owed(today) : 0, left: Math.max(0, d.before + d.pledge - got), starts: L.ymd(year.start), ends: L.ymd(year.end), ended: today > year.end,
        can_text: L.canText(d.phone), behind: live ? owed(today) : 0, remind: live ? owed(today - wait) : 0 };
    });
  }
  saveDonor(o) {
    const name = String(o.name ?? '').trim(), pledge = L.pence(o.pledge), before = L.pence(o.before), due = Number(o.due_day || 1);
    if (!L.words(name).length) fail('Enter a name.');
    if (!(pledge > 0)) fail('Enter the pledge for the year.');
    if (!Number.isInteger(due) || due < 1 || due > 31) fail('The day due must be between 1 and 31.');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(o.first_month)) fail('Choose the first month.');
    if (Number.isNaN(before)) fail('The amount owed from before is not a number.');
    const phone = L.cleanPhone(o.phone);
    if (String(o.phone ?? '').trim() && !phone) fail('That phone number does not look right.');
    const email = String(o.email ?? '').trim().toLowerCase();
    if (email && !L.isEmail(email)) fail('That email address does not look right.');
    const v = [name, phone, email, pledge, due, o.first_month, before, o.active === false ? 0 : 1, o.texts === false ? 0 : 1, String(o.address ?? '').trim(), o.standing ? 1 : 0];
    if (o.id) this.run(`UPDATE donors SET jstart='' WHERE id=? AND first_month<>?`, Number(o.id), o.first_month); // a new start month is worked out afresh
    if (o.id) { this.run('UPDATE donors SET name=?,phone=?,email=?,pledge=?,due_day=?,first_month=?,before=?,active=?,texts=?,address=?,standing=? WHERE id=?', ...v, Number(o.id)); return Number(o.id); }
    return Number(this.run('INSERT INTO donors(name,phone,email,pledge,due_day,first_month,before,active,texts,address,standing) VALUES(?,?,?,?,?,?,?,?,?,?,?)', ...v).lastInsertRowid);
  }
  /** Starts the next pledge year. Anything unpaid from the old year carries over. */
  renew(o) {
    const d = this.all('SELECT * FROM donors WHERE id=?', Number(o.id))[0], pledge = L.pence(o.pledge);
    if (!d) fail('That donor was not found.');
    if (!(pledge > 0)) fail('Enter the new pledge for the year.');
    const [y, m] = d.first_month.split('-'), from = this.pledgeStart(d, this.settings().pledgeStart), to = this.monthOf(from.y + 1, from.name);
    // Kept as a Jewish month, because next year it falls on a different ordinary date.
    this.run('UPDATE donors SET before=before+pledge, pledge=?, first_month=?, jstart=? WHERE id=?', pledge, `${+y + 1}-${m}`, `${to.y}|${to.name}`, d.id);
  }
  addDonation(o, source = 'Typed in') {
    const amount = L.pence(o.amount), day = L.isoDay(o.date);
    if (!this.all('SELECT 1 FROM donors WHERE id=?', Number(o.donor_id)).length) fail('Choose the donor.');
    if (!(amount > 0)) fail('Enter the amount.');
    if (day === null || day > this.clock().day) fail('Check the date.');
    this.run('INSERT INTO donations(donor_id,date,amount,method,source) VALUES(?,?,?,?,?)', Number(o.donor_id), o.date, amount, L.methodOf(o.method), source);
  }

  /* ---- weekly kollel payments ---- */
  savePerson(o) {
    const name = String(o.name ?? '').trim(), weekly = L.pence(o.weekly), opening = L.pence(o.opening), method = L.methodOf(o.method);
    if (!name) fail('Enter a name.');
    if (!(weekly >= 0)) fail('The weekly amount is not a number.');
    if (Number.isNaN(opening)) fail('The amount owed at the start is not a number.');
    if (!['Fundd', 'AHT', 'Cash', 'Bank', ''].includes(method)) fail('Choose Fundd, AHT, Cash or Bank.');
    const v = [name, weekly, method, o.active === false ? 0 : 1, ['Morning', 'Afternoon'].includes(o.seder) ? o.seder : '', opening];
    if (o.id) this.run('UPDATE people SET name=?,weekly=?,method=?,active=?,seder=?,opening=? WHERE id=?', ...v, Number(o.id));
    else this.run('INSERT INTO people(name,weekly,method,active,seder,opening) VALUES(?,?,?,?,?,?)', ...v);
    this.makeWeek();
  }
  /** Brings this week's list in line with the people. Rows that were paid or changed by hand are left alone. */
  makeWeek() {
    const week = L.ymd(L.sundayOf(this.clock().day));
    this.run(`DELETE FROM payments WHERE week=? AND paid=0 AND edited=0 AND person_id IN (SELECT id FROM people WHERE active=0)`, week);
    for (const p of this.all('SELECT * FROM people WHERE active=1')) {
      this.run(`INSERT INTO payments(week,person_id,name,amount,method) VALUES(?,?,?,?,?)
        ON CONFLICT(week,person_id) DO UPDATE SET name=excluded.name,amount=excluded.amount,method=excluded.method WHERE paid=0 AND edited=0`, week, p.id, p.name, p.weekly, p.method);
    }
    this.set('lastWeek', week);
  }
  /** What someone earned this week, what they were given, and how. */
  editPayment(o) {
    const p = this.all('SELECT * FROM payments WHERE id=?', Number(o.id))[0];
    if (!p) fail('That payment was not found.');
    const amount = o.amount === undefined ? p.amount : L.pence(o.amount), paid = o.paid === undefined ? p.paid : L.pence(o.paid), method = o.method === undefined ? p.method : L.methodOf(o.method);
    if (!(amount >= 0) || !(paid >= 0)) fail('That is not an amount.');
    this.run('UPDATE payments SET amount=?,paid=?,method=?,edited=1,paid_on=? WHERE id=?', amount, paid, method || p.method, !paid ? '' : p.paid_on || L.ymd(this.clock().day), p.id);
  }
  people() {
    return this.all(`SELECT p.*, p.opening + COALESCE((SELECT SUM(amount-paid) FROM payments WHERE person_id=p.id),0) owed FROM people p ORDER BY seder DESC, name COLLATE NOCASE`);
  }

  /* ---- importing ---- */
  /**
   * Works out what each spreadsheet row would do. commit=true also does it.
   * o: {kind, rows, head, map:{field:column}, months:[columns], year, firstMonth, assign:{nameKey:donorId}, file}
   */
  importRows(o, commit) {
    const today = this.clock().day, out = [], jobs = [], map = o.map || {};
    const get = (r, f) => Number.isInteger(map[f]) ? r[map[f]] ?? '' : '';
    const nameOf = r => { // initials and surname apart: "S" + "Example s" -> "S Example"
      const first = String(get(r, 'first')).trim(), last = String(get(r, 'name')).trim();
      return first && last ? `${first} ${L.plainSurname(last)}` : last || first;
    };
    const label = r => String(get(r, 'name')).trim() || String(get(r, 'first')).trim();
    if (!Number.isInteger(map.name)) fail('Choose which column has the name.');
    const add = (row, who, action, detail, extra) => out.push({ row: row + 1, who, action, detail, ...extra });
    const isTotal = who => /^(grand |sub ?)?totals?\b/i.test(who);
    const donors = this.all('SELECT * FROM donors');
    const seen = {};

    if (o.kind === 'people') {
      const have = new Set(this.all('SELECT * FROM people').map(p => p.seder + '|' + L.nameKey(p.name)));
      o.rows.forEach((r, i) => {
        const who = nameOf(r), key = o.seder + '|' + L.nameKey(who);
        if (i <= o.head || !who) return;
        if (isTotal(who) || have.has(key)) return add(i, who, 'skip', isTotal(who) ? 'Looks like a total' : 'Already on the list');
        const weekly = L.pence(get(r, 'weekly')), opening = L.pence(get(r, 'opening'));
        if (!(weekly >= 0) || Number.isNaN(opening)) return add(i, who, 'problem', 'One of the amounts is not a number');
        have.add(key);
        add(i, who, 'add', `${o.seder || 'No seder'}, usually £${L.money(weekly)} a week${opening ? `, owed £${L.money(opening)} at the start` : ''}`);
        jobs.push(() => this.savePerson({ name: who, weekly: weekly / 100, opening: opening / 100, method: o.method, seder: o.seder }));
      });
    } else if (o.kind === 'donors') {
      const labels = {};
      o.rows.forEach((r, i) => { if (i > o.head && nameOf(r)) { const k = L.nameKey(label(r)); labels[k] = (labels[k] || 0) + 1; } });
      o.rows.forEach((r, i) => {
        const who = nameOf(r);
        if (i <= o.head || !who) return;
        if (isTotal(who)) return add(i, who, 'skip', 'Looks like a total');
        const key = L.nameKey(who), same = donors.filter(d => L.nameKey(d.name) === key);
        if (seen[key]) return add(i, who, 'problem', 'This name is in the file twice');
        seen[key] = 1;
        if (same.length > 1) return add(i, who, 'problem', 'Two donors already have this name');
        const old = same[0], pledge = get(r, 'pledge'), before = get(r, 'before'), due = get(r, 'due_day'), phone = get(r, 'phone'), email = String(get(r, 'email')).trim(), first = get(r, 'first_month');
        const d = {
          ...(old ? { ...old, pledge: old.pledge / 100, before: old.before / 100, active: !!old.active, texts: !!old.texts, standing: !!old.standing } : { first_month: o.firstMonth }), name: old ? old.name : who };
        let note = '';
        if (!old && !L.pence(pledge) && !Number.isNaN(L.pence(pledge))) return add(i, who, 'skip', 'No pledge');
        if (pledge !== '') d.pledge = pledge;
        const address = [[get(r, 'house'), get(r, 'road')], [get(r, 'post'), get(r, 'code')]].map(x => x.map(v => String(v).trim()).filter(Boolean).join(' ')).filter(Boolean).join(', ');
        if (address) d.address = address;
        if (String(get(r, 'standing')).trim() && L.pence(get(r, 'standing')) !== 0) d.standing = true;
        if (before !== '') d.before = before;
        if (due !== '') d.due_day = String(due).replace(/(st|nd|rd|th)$/i, '');
        if (first !== '') { d.first_month = L.parseMonth(first, o.year); if (!d.first_month) return add(i, who, 'problem', `First month not understood: ${first}`); }
        if (L.words(phone).length) { if (L.cleanPhone(phone)) d.phone = phone; else note = `, phone number not valid (${phone})`; } else if (!old) note = ', no phone number';
        if (email) { if (L.isEmail(email)) d.email = email; else note += `, email not valid (${email})`; }
        // Run the same checks as typing it in, without keeping anything.
        this.db.exec('SAVEPOINT chk');
        let err = ''; try { this.saveDonor(d); } catch (e) { if (!e.user) throw e; err = e.message; } finally { this.db.exec('ROLLBACK TO chk; RELEASE chk'); }
        if (err) return add(i, who, 'problem', err);
        add(i, who, 'add', `${old ? 'Update' : 'New donor'}: £${L.money(L.pence(d.pledge))} for the year${d.standing ? ', standing order' : ''}${note}`);
        const lk = L.nameKey(label(r));
        jobs.push(() => {
          const id = this.saveDonor(d);
          // Remembers "Example s" from the sheet, so its donations find the right Example.
          if (labels[lk] === 1) this.run('INSERT INTO aliases VALUES(?,?) ON CONFLICT(key) DO UPDATE SET donor_id=excluded.donor_id', lk, id);
        });
      });
    } else {
      const months = (o.months || []).map(c => ({ c, month: L.parseMonth(o.rows[o.head]?.[c], o.year) }));
      if (months.some(m => !m.month)) fail('One of the month columns is not a month.');
      if (!months.length && (!Number.isInteger(map.amount) || !Number.isInteger(map.date))) fail('Choose the date and amount columns.');
      const alias = Object.fromEntries(this.all('SELECT * FROM aliases').map(a => [a.key, a.donor_id]));
      const existing = this.all('SELECT * FROM donations'), count = {}, monthTotal = {};
      for (const g of existing) {
        const k = `${g.donor_id}|${g.date}|${g.amount}`; count[k] = (count[k] || 0) + 1;
        if (!g.cancelled) { const mk = `${g.donor_id}|${g.date.slice(0, 7)}`; monthTotal[mk] = (monthTotal[mk] || 0) + g.amount; }
      }
      const newAlias = {};
      const save = (id, date, amount, method) => jobs.push(() => this.run('INSERT INTO donations(donor_id,date,amount,method,source) VALUES(?,?,?,?,?)', id, date, amount, method, `File: ${o.file || 'import'}`));
      o.rows.forEach((r, i) => {
        const who = nameOf(r);
        if (i <= o.head) return;
        const cells = months.length ? months.map(m => r[m.c]) : [get(r, 'amount')];
        if (cells.every(c => String(c ?? '').trim() === '')) return;
        if (isTotal(who)) return add(i, who, 'skip', 'Looks like a total');
        if (!who) return add(i, '(no name)', 'problem', 'There is an amount but no name');
        const key = L.nameKey(who);
        const exact = donors.filter(d => L.nameKey(d.name) === key);
        let id = Number(o.assign?.[key]) || (exact.length === 1 ? exact[0].id : alias[key]);
        const donor = donors.find(d => d.id === id);
        if (!donor) return add(i, who, 'problem', exact.length > 1 ? 'More than one donor has this name' : 'No donor with this name', { key, maybe: L.findDonors(donors, who).map(d => d.id) });
        if (o.assign?.[key]) newAlias[key] = id;
        if (months.length) {
          for (const { c, month } of months) {
            const raw = r[c]; if (String(raw ?? '').trim() === '') continue;
            const amount = L.pence(raw);
            if (Number.isNaN(amount) || amount < 0) { add(i, who, 'problem', `${month}: "${raw}" is not an amount`); continue; }
            if (!amount) continue;
            if (L.isoDay(month + '-01') > today) { add(i, who, 'problem', `${month} is in the future`); continue; }
            const when = L.H.text(L.isoDay(month + '-01')).replace(/^\d+ /, '') + ` (${month.split('-').reverse().join('/')})`, mk = `${id}|${month}`, more = amount - (monthTotal[mk] || 0);
            if (more <= 0) { add(i, donor.name, 'skip', `${when}: £${L.money(amount)} is already in`); continue; }
            monthTotal[mk] = amount;
            add(i, donor.name, 'add', `${when}: £${L.money(more)}${more < amount ? ` (the rest of £${L.money(amount)} is already in)` : ''}`);
            save(id, month + '-01', more, (L.looseMethod(get(r, 'method')) || L.methodOf(o.method)));
          }
          return;
        }
        const amount = L.pence(cells[0]), day = L.parseDate(get(r, 'date'));
        if (amount < 0) return add(i, who, 'skip', 'Money out, not a donation');
        if (!(amount > 0)) return add(i, who, 'problem', `"${cells[0]}" is not an amount`);
        if (day === null) return add(i, who, 'problem', `Date not understood: "${get(r, 'date')}"`);
        if (day > today) return add(i, who, 'problem', 'The date is in the future');
        const k = `${id}|${L.ymd(day)}|${amount}`, text = `${L.jewish(day)}: £${L.money(amount)}`;
        if (count[k]) { count[k]--; return add(i, donor.name, 'skip', `${text} is already in`); }
        add(i, donor.name, 'add', text);
        save(id, L.ymd(day), amount, (L.looseMethod(get(r, 'method')) || L.methodOf(o.method)));
      });
      for (const key in newAlias) jobs.push(() => this.run('INSERT INTO aliases VALUES(?,?) ON CONFLICT(key) DO UPDATE SET donor_id=excluded.donor_id', key, newAlias[key]));
    }
    const n = a => out.filter(x => x.action === a).length;
    const result = { rows: out, add: n('add'), skip: n('skip'), problem: n('problem') };
    if (commit) this.tx(() => {
      jobs.forEach(j => j());
      const bad = out.filter(x => x.action === 'problem');
      // An unplaced donation could belong to anyone, so reminders stop until this is marked sorted.
      if (bad.length) this.notice(`${bad.length} line(s) in ${o.file || 'the file'} were left out:\n` + bad.slice(0, 30).map(b => `Row ${b.row} ${b.who}: ${b.detail}`).join('\n') + (bad.length > 30 ? '\n...' : ''), o.kind === 'donations' ? 1 : 0);
    });
    return result;
  }

  /* ---- texts ---- */
  async twilio(p, form, s = this.settings()) {
    const url = p.startsWith('/') ? 'https://api.twilio.com' + p : `https://api.twilio.com/2010-04-01/Accounts/${s.tw_sid}/${p}`;
    const r = await this.fetch(url, { method: form ? 'POST' : 'GET', body: form ? new URLSearchParams(form) : undefined, signal: AbortSignal.timeout(20000),
      headers: { Authorization: 'Basic ' + Buffer.from(`${s.tw_sid}:${s.tw_token}`).toString('base64') } });
    return { code: r.status, body: await r.json().catch(() => ({})) };
  }
  async sendSms(to, body) {
    const s = this.settings();
    if (!s.tw_sid) return { ok: false, note: 'Text messages are not connected' };
    try {
      const r = await this.twilio('Messages.json', { To: to, From: s.tw_from, Body: body });
      if (r.code === 201) return { ok: true, note: 'Sent', sid: r.body.sid };
      return { ok: false, note: r.body.code === 21610 ? 'They replied STOP, so texts are blocked' : 'Failed: ' + (r.body.message || 'error ' + r.code) };
    } catch { return { ok: false, note: 'Failed: no connection to the text service' }; }
  }
  async connectSms(o) {
    const s = { tw_sid: String(o.sid || '').trim(), tw_token: String(o.token || '').trim(), tw_from: L.cleanPhone(o.from) };
    if (!/^AC[0-9a-f]{32}$/i.test(s.tw_sid) || !s.tw_token || !s.tw_from) fail('Check the three boxes. The Account SID starts with AC.');
    let r; try { r = await this.twilio('IncomingPhoneNumbers.json?PhoneNumber=' + encodeURIComponent(s.tw_from), null, s); } catch { fail('Could not reach Twilio. Check the internet connection.'); }
    if (r.code !== 200) fail('Twilio refused those details.');
    if (!r.body.incoming_phone_numbers?.length) fail('That number is not on your Twilio account.');
    this.tx(() => Object.entries(s).forEach(([k, v]) => this.set(k, v)));
  }
  logText(dir, phone, name, body, result, sid) {
    this.run('INSERT INTO texts(time,dir,phone,name,body,result,sid) VALUES(?,?,?,?,?,?,?)', this.clock().stamp, dir, phone, name, body, result, sid || null);
  }

  async readTexts() {
    const s = this.settings(), today = this.clock().day;
    if (!s.tw_sid) return;
    const since = Math.min(today - 7, (L.isoDay(s.lastPoll) ?? today) - 1); // catches up after the computer was off
    let next = `Messages.json?PageSize=200&To=${encodeURIComponent(s.tw_from)}&${encodeURIComponent('DateSent>')}=${L.ymd(since)}`, found = [];
    while (next) {
      const r = await this.twilio(next);
      if (r.code !== 200) throw new Error(r.body.message || 'error ' + r.code);
      found.push(...r.body.messages.filter(m => m.direction === 'inbound'));
      next = r.body.next_page_uri;
    }
    const done = new Set(this.all(`SELECT sid FROM texts WHERE dir='In'`).map(t => t.sid));
    for (const m of found.filter(x => !done.has(x.sid)).reverse()) {
      const from = L.cleanPhone(m.from);
      const boss = from && this.all('SELECT * FROM fundraisers WHERE phone=?', from)[0];
      const reply = this.tx(() => {
        if (boss) { const a = this.fundraiserText(m, boss.name); this.logText('In', from, boss.name, m.body, a, m.sid); return a; }
        const donor = from && this.all('SELECT * FROM donors WHERE phone=?', from)[0];
        this.logText('In', m.from, donor?.name || '', m.body, 'Not a fundraiser: nothing recorded', m.sid);
        this.notice(`Text from ${donor ? donor.name + ' ' : ''}${m.from}:\n${m.body}`);
        return '';
      });
      if (reply) { const r = await this.sendSms(from, reply); if (!r.ok) this.notice(`The reply to ${boss.name} was not sent (${r.note}):\n${reply}`); }
    }
    this.set('lastPoll', L.ymd(today));
  }
  fundraiserText(m, by) {
    const body = String(m.body).trim(), c = this.clock(), source = 'Text: ' + by;
    if (!body || /^help\W*$/i.test(body)) return L.HELP;
    if (/^undo\W*$/i.test(body)) {
      const g = this.all(`SELECT g.*, d.name FROM donations g JOIN donors d ON d.id=g.donor_id WHERE source=? AND cancelled=0 AND date>=? ORDER BY g.id DESC LIMIT 1`, source, L.ymd(c.day - 7))[0];
      if (!g) return 'Nothing from you in the last 7 days to undo.';
      this.run('UPDATE donations SET cancelled=1 WHERE id=?', g.id);
      return `Cancelled: ${g.name} £${L.money(g.amount)}.`;
    }
    const active = this.donors().filter(d => d.active);
    const one = who => {
      const known = this.all('SELECT donor_id FROM aliases WHERE key=?', L.nameKey(who))[0], byAlias = known && active.find(d => d.id === known.donor_id);
      const hits = byAlias ? [byAlias] : L.findDonors(active, who), w = who.slice(0, 40);
      if (hits.length === 1) return { donor: hits[0] };
      if (!hits.length) return { error: `No donor called "${w}".` };
      return { error: `Which ${w}? ${hits.slice(0, 6).map(d => `D${d.id} ${d.name}`).join(', ')}${hits.length > 6 ? '...' : ''}. Send again with the code in place of the name.` };
    };
    const owed = /^owed\s+(.+)$/i.exec(body);
    if (owed) { const f = one(owed[1]); if (f.donor?.unseen) return f.donor.name + ' pays by standing order. Nothing is recorded yet, so check the bank.'; return f.error || f.donor.name + (f.donor.behind ? ` is behind by £${L.money(f.donor.behind)}.` : ' is up to date.'); }
    const max = L.pence(this.settings().maxText);
    return body.split(/\r?\n/).filter(l => l.trim()).map((line, i) => {
      const p = L.parseDonation(line);
      if (p.error) return p.error;
      if (!p.amount) return 'Not saved: the amount is 0.';
      if (max > 0 && p.amount > max) return `Not saved: £${L.money(p.amount)} is over the limit for texts. Please check it, or ask the office to enter it.`;
      const f = one(p.who);
      if (f.error) return 'Not saved. ' + f.error;
      this.run('INSERT INTO donations(donor_id,date,amount,method,source,text_id) VALUES(?,?,?,?,?,?)', f.donor.id, L.ymd(c.day), p.amount, p.method, source, `${m.sid}-${i + 1}`);
      return `Saved: ${f.donor.name} £${L.money(p.amount)}${p.method ? ' ' + p.method : ''}.`;
    }).join('\n');
  }

  /* ---- email ---- */
  mailOptions(s) { return { host: s.mail_host, port: Number(s.mail_port), secure: Number(s.mail_port) === 465, requireTLS: Number(s.mail_port) !== 465, auth: { user: s.mail_user, pass: s.mail_pass }, connectionTimeout: 20000 }; }
  async connectMail(o) {
    const s = { mail_host: String(o.host || '').trim(), mail_port: String(o.port || '').trim(), mail_user: String(o.user || '').trim(), mail_pass: String(o.pass || '').trim() };
    if (/gmail\.com$/.test(s.mail_host)) s.mail_pass = s.mail_pass.replace(/\s/g, ''); // Google shows app passwords with spaces
    if (!s.mail_host || !/^\d+$/.test(s.mail_port) || !L.isEmail(s.mail_user) || !s.mail_pass) fail('Fill in all the email boxes.');
    try { await this.mailer(this.mailOptions(s)).verify(); } catch { fail('The email account refused those details. For Gmail you need an app password, not your normal password.'); }
    this.tx(() => Object.entries(s).forEach(([k, v]) => this.set(k, v)));
  }
  async sendEmail(to, subject, text, html) {
    const s = this.settings();
    if (!s.mail_user) return { ok: false, note: 'Email is not connected' };
    try { await this.mailer(this.mailOptions(s)).sendMail({ from: { name: s.kollel, address: s.mail_user }, to, subject, text, ...(html ? { html } : {}) }); return { ok: true, note: 'Sent' }; }
    catch (e) { return { ok: false, note: 'Failed: ' + e.message }; }
  }

  /** One sample reminder, only to the phone or address typed in. It works in Test mode too, and touches no donor. */
  async sendSample(o) {
    const s = this.settings(), mail = o.way === 'mail', to = mail ? String(o.to || '').trim().toLowerCase() : L.cleanPhone(o.to);
    if (mail ? !L.isEmail(to) : !L.canText(to)) fail(mail ? 'That email address does not look right.' : 'Enter a mobile number.');
    const v = { name: 'Test Name', amount: '100', kollel: s.kollel.trim() || 'Kollel' }, text = 'TEST: ' + (mail ? s.emailText : s.reminder).replace(/\{(name|amount|kollel)\}/g, (_, k) => v[k]);
    const r = mail ? await this.sendEmail(to, 'TEST: Your pledge to ' + v.kollel, text) : await this.sendSms(to, text);
    this.logText('Out', to, 'Test message', text, r.note, r.sid);
    if (!r.ok) fail(r.note);
  }

  /** Sends a fundraiser what was written on the screen. Only to someone on the fundraisers list. Pressing Send is the go-ahead, so Test mode does not stop it. */
  async tellFundraiser(o) {
    const s = this.settings(), who = this.all('SELECT * FROM fundraisers WHERE id=?', Number(o.to))[0], body = String(o.body || '').replace(/\r/g, '').trim(), mail = o.way === 'mail';
    if (!who) fail('Choose the fundraiser.');
    if (!body) fail('There is nothing to send.');
    if (body.length > 20000) fail('That message is too long.');
    if (mail && !who.email) fail('This fundraiser has no email address. Add it in Settings.');
    // One text can hold 1600 letters, so a long list goes in several, cut between lines.
    const parts = []; let part = '';
    for (const line of mail ? [] : body.match(/[^\n]{1,1400}|\n/g)) { if ((part + line).length > 1500) { parts.push(part.trim()); part = ''; } part += line; }
    if (mail) parts.push(body); else if (part.trim()) parts.push(part.trim());
    for (const [i, text] of parts.entries()) {
      const r = mail ? await this.sendEmail(who.email, 'Donors to contact: ' + (s.kollel.trim() || 'Kollel'), text) : await this.sendSms(who.phone, text);
      this.logText('Out', mail ? who.email : who.phone, who.name, text, r.note, r.sid);
      if (!r.ok) fail(i ? `Only the first ${i} of ${parts.length} texts were sent. ${r.note}` : r.note);
    }
  }

  /* ---- receipts ---- */
  /** A receipt for one donation, or for several from the same donor. It says only what is recorded, and makes no claim about Gift Aid. */
  receipt(ids, note) {
    const s = this.settings(), list = [...new Set((Array.isArray(ids) ? ids : []).map(Number))].map(id => this.all('SELECT * FROM donations WHERE id=? AND cancelled=0', id)[0]);
    if (!s.kollel.trim()) fail('Enter the kollel name first.');
    if (!list.length || list.some(g => !g)) fail('That donation was not found.');
    if (new Set(list.map(g => g.donor_id)).size > 1) fail('One receipt can only be for one donor.');
    list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);
    const donor = this.all('SELECT * FROM donors WHERE id=?', list[0].donor_id)[0], total = list.reduce((a, g) => a + g.amount, 0), last = list.at(-1);
    const no = list.length === 1 ? 'R' + last.id : `R${list[0].id}-${last.id}`, name = s.kollel.trim(), charity = s.charity.trim() ? 'Registered charity number ' + s.charity.trim() : '', thanks = String(note ?? s.receiptNote).trim().slice(0, 2000);
    const gbp = p => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), when = d => `${L.H.text(L.isoDay(d))} (${d.split('-').reverse().join('/')})`;
    const text = [name, charity, s.charityAddress.trim(), '', 'RECEIPT ' + no, 'Received from: ' + donor.name, ...list.map(g => `${when(g.date)}: ${gbp(g.amount)}${g.method ? ' ' + g.method : ''}`), ...(list.length > 1 ? ['Total: ' + gbp(total)] : []), '', thanks].filter((l, i, a) => l || (i && a[i - 1])).join('\n').trim();
    const short = `${name}: received with thanks ${gbp(total)} from ${donor.name}${list.length > 1 ? ` in ${list.length} donations, the last on` : ' on'} ${when(last.date)}. Receipt ${no}.${charity ? ' ' + charity + '.' : ''}`;
    const e = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), td = 'padding:8px 0;border-bottom:1px solid #e1e6eb', r = td + ';text-align:right';
    const html = `<div dir="ltr" style="font:15px/1.5 'Segoe UI',Arial,sans-serif;color:#1c2733;background:#fff;max-width:560px;text-align:left"><div style="border-bottom:3px solid #1a4a78;padding-bottom:12px;margin-bottom:16px"><div style="font-size:20px;font-weight:600">${e(name)}</div><div style="color:#5b6876;font-size:13px">${[charity, s.charityAddress.trim()].filter(Boolean).map(e).join('<br>')}</div></div>
<div style="font-size:18px;font-weight:600">Receipt ${e(no)}</div><p style="margin:4px 0 16px">Received from <b>${e(donor.name)}</b>${donor.address ? '<br>' + e(donor.address) : ''}</p>
<table style="width:100%;border-collapse:collapse"><tr><th style="${td};text-align:left">Date</th><th style="${td};text-align:left">How</th><th style="${r}">Amount</th></tr>${list.map(g => `<tr><td style="${td}">${e(when(g.date))}</td><td style="${td}">${e(g.method || '')}</td><td style="${r}">${gbp(g.amount)}</td></tr>`).join('')}<tr><td colspan="2" style="padding:10px 0;font-weight:600">Total</td><td style="padding:10px 0;text-align:right;font-weight:600">${gbp(total)}</td></tr></table>${thanks ? `<p style="margin:16px 0 0;white-space:pre-line">${e(thanks)}</p>` : ''}</div>`;
    return { no, text, short, html, donor: donor.id, ids: list.map(g => g.id) };
  }
  /** Goes to the donor who asked, only when the button is pressed, so Test mode does not stop it. */
  async sendReceipt(o) {
    const r = this.receipt(o.ids, o.note), donor = this.all('SELECT * FROM donors WHERE id=?', r.donor)[0], mail = o.way === 'mail';
    if (o.way !== 'print') {
      const to = mail ? String(o.to || '').trim().toLowerCase() : L.cleanPhone(o.to);
      if (mail ? !L.isEmail(to) : !L.canText(to)) fail(mail ? 'That email address does not look right.' : 'Enter a mobile number.');
      const sent = mail ? await this.sendEmail(to, `Receipt ${r.no} from ${this.settings().kollel.trim()}`, r.text, r.html) : await this.sendSms(to, r.short);
      this.logText('Out', to, donor.name, mail ? r.text : r.short, sent.note, sent.sid);
      if (!sent.ok) fail(sent.note);
      if (o.keep) this.run(`UPDATE donors SET ${mail ? 'email' : 'phone'}=? WHERE id=?${mail ? '' : " AND phone=''"}`, to, donor.id); // never replaces a phone number that is there
    }
    for (const id of r.ids) this.run('UPDATE donations SET receipt=? WHERE id=?', L.ymd(this.clock().day), id);
  }

  /* ---- Stripe ---- */
  async stripeCharges(key, since) {
    const out = []; let after = '';
    for (;;) {
      const r = await this.fetch(`https://api.stripe.com/v1/charges?limit=100&created%5Bgte%5D=${since}${after}`, { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) });
      const b = await r.json().catch(() => ({}));
      if (r.status !== 200) throw new Error(b.error?.message || 'error ' + r.status);
      out.push(...b.data);
      if (!b.has_more || !b.data.length) return out;
      after = '&starting_after=' + encodeURIComponent(b.data.at(-1).id);
    }
  }
  async connectStripe(o) {
    const key = String(o.key || '').trim();
    if (!/^rk_(live|test)_\w+$/.test(key)) fail('Use a restricted key that can only read charges. It starts with rk_.');
    if (L.isoDay(o.from) === null) fail('Choose the date to start from.');
    try { await this.stripeCharges(key, Math.floor(this.now() / 1000) - 3600); } catch (e) { fail('Stripe refused that key: ' + e.message); }
    this.tx(() => { this.set('stripe_key', key); this.set('stripe_from', o.from); this.set('lastStripe', ''); });
    await this.readStripe();
  }
  async readStripe() {
    const s = this.settings(), today = this.clock().day, from = L.isoDay(s.stripe_from);
    if (!s.stripe_key) return;
    // Looks back 60 days each time, so late-clearing payments and refunds are noticed.
    const since = s.lastStripe ? Math.max(from, L.isoDay(s.lastStripe) - 60) : from;
    const charges = await this.stripeCharges(s.stripe_key, since * 86400);
    this.tx(() => {
      const donors = this.all('SELECT * FROM donors');
      for (const c of charges) {
        if (c.status !== 'succeeded' || !c.captured) continue;
        const old = this.all('SELECT * FROM stripe WHERE id=?', c.id)[0], net = c.amount_captured - c.amount_refunded;
        if (old) {
          if (old.amount === net) continue;
          this.run('UPDATE stripe SET amount=? WHERE id=?', net, c.id);
          if (old.donor_id) {
            this.run(net > 0 ? 'UPDATE donations SET amount=? WHERE text_id=?' : 'UPDATE donations SET cancelled=1 WHERE ?>=0 AND text_id=?', net, 'stripe:' + c.id);
            this.notice(`Stripe refund: ${old.who || old.email} now counts as £${L.money(net)}.`);
          }
          continue;
        }
        if (net <= 0) continue;
        const who = c.billing_details?.name || '', email = String(c.billing_details?.email || c.receipt_email || '').toLowerCase(), date = L.ymd(L.clock(new Date(c.created * 1000)).day);
        const pounds = c.currency === 'gbp';
        this.run('INSERT INTO stripe(id,date,who,email,amount,ignored) VALUES(?,?,?,?,?,?)', c.id, date, who, email, net, pounds ? 0 : 1);
        if (!pounds) { this.notice(`Stripe payment from ${who || email} on ${L.jewish(L.isoDay(date))} is in ${String(c.currency).toUpperCase()}, not pounds. Please type it in yourself.`); continue; }
        const known = email && this.all('SELECT donor_id FROM aliases WHERE key=?', 'stripe:' + email)[0];
        const byMail = email ? donors.filter(d => d.email === email) : [], byName = who ? donors.filter(d => L.nameKey(d.name) === L.nameKey(who)) : [];
        const id = known?.donor_id || (byMail.length === 1 ? byMail[0].id : !byMail.length && byName.length === 1 ? byName[0].id : 0);
        if (id) this.placeStripe(c.id, id);
      }
      this.set('lastStripe', L.ymd(today));
    });
  }
  placeStripe(cid, donorId) {
    const c = this.all('SELECT * FROM stripe WHERE id=? AND donor_id IS NULL', cid)[0];
    if (!c || !(c.amount > 0)) return;
    this.run('UPDATE stripe SET donor_id=?, ignored=0 WHERE id=?', donorId, cid);
    this.run(`INSERT INTO donations(donor_id,date,amount,method,source,text_id) VALUES(?,?,?,'Card','Stripe',?)`, donorId, c.date, c.amount, 'stripe:' + cid);
  }
  unplaced() { return this.all('SELECT * FROM stripe WHERE donor_id IS NULL AND ignored=0 AND amount>0 ORDER BY date'); }

  async sendReminders() {
    const s = this.settings(), today = this.clock().day, live = s.live === 'yes';
    if (!s.kollel.trim()) return;
    if (this.all('SELECT 1 FROM notices WHERE hold=1 AND done=0').length || this.unplaced().length) return;
    const failed = [];
    for (const d of this.donors()) {
      const last = L.isoDay(d.last_reminder);
      if (!d.remind || !d.texts || (last !== null && today - last < (Number(s.gap) || 14))) continue;
      const v = { name: d.name, amount: L.money(d.remind), kollel: s.kollel.trim() };
      const fill = t => t.replace(/\{(name|amount|kollel)\}/g, (_, k) => v[k]);
      const ways = [];
      if (s.channel !== 'email' && d.can_text) ways.push([d.phone, fill(s.reminder), t => this.sendSms(d.phone, t)]);
      if (s.channel !== 'text' && d.email) ways.push([d.email, fill(s.emailText), t => this.sendEmail(d.email, 'Your pledge to ' + v.kollel, t)]);
      if (!ways.length) continue; // they are on the call list
      for (const [to, text, send] of ways) {
        const r = live ? await send(text) : { ok: true, note: 'TEST: not sent' };
        if (live && r.ok) this.run('UPDATE donors SET last_reminder=? WHERE id=?', L.ymd(today), d.id);
        this.logText('Out', to, d.name, text, r.note, r.sid);
        if (!r.ok) failed.push(`${d.name} (${to}): ${r.note}`);
      }
    }
    if (failed.length) this.notice('These donors are behind but some messages did not go:\n' + failed.join('\n'));
  }

  /** Called every few minutes while the program is open. */
  async tick(force) {
    if (this.busy) return;
    this.busy = true;
    try {
      const c = this.clock(), s = this.settings(), today = L.ymd(c.day);
      if (s.lastWeek !== L.ymd(L.sundayOf(c.day))) this.makeWeek();
      if (s.lastBackup !== today) { this.backup(today); this.set('lastBackup', today); }
      if (!force && L.isQuiet(c)) return;
      // Read everything in before sending reminders, so a donation that just arrived counts.
      const bad = [];
      for (const [what, fn] of [['Texts', () => this.readTexts()], ['Stripe payments', () => this.readStripe()]]) {
        try { await fn(); } catch (e) { bad.push(`${what} could not be checked: ${e.message}`); }
      }
      this.problem = bad.join('\n');
      if (bad.length) { if (force) fail(this.problem); return; } // no reminders on incomplete records
      const okDay = L.weekday(c.day) <= 4 && !L.isHoly(c.day) && !s.noTextDates.includes(today);
      if (okDay && c.hour >= 11 && c.hour < 20 && s.lastDaily !== today) { this.set('lastDaily', today); await this.sendReminders(); }
    } catch (e) {
      if (force) throw e;
      this.problem = 'Something went wrong: ' + e.message;
    } finally { this.busy = false; }
  }
  backup(today) {
    const dir = path.join(this.dir, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `kollel-${today}.db`);
    if (!fs.existsSync(file)) this.db.prepare('VACUUM INTO ?').run(file);
    fs.readdirSync(dir).filter(f => /^kollel-[\d-]+\.db$/.test(f)).sort().slice(0, -30).forEach(f => fs.unlinkSync(path.join(dir, f)));
  }

  state() {
    const { tw_sid, tw_token, mail_pass, stripe_key, ...s } = this.settings();
    return { today: L.ymd(this.clock().day), week: L.ymd(L.sundayOf(this.clock().day)), settings: { ...s, sms: !!tw_sid, mail: !!mail_pass, stripe: !!stripe_key }, unplaced: this.unplaced(), problem: this.problem || '', choices: this.pledgeChoices(), dir: this.dir, donors: this.donors(),
      donations: this.all('SELECT * FROM donations ORDER BY date DESC, id DESC'), fundraisers: this.all('SELECT * FROM fundraisers ORDER BY name'),
      people: this.people(), payments: this.all('SELECT * FROM payments ORDER BY week DESC, name COLLATE NOCASE'),
      texts: this.all('SELECT * FROM texts ORDER BY id DESC LIMIT 300'), notices: this.all('SELECT * FROM notices WHERE done=0 ORDER BY id DESC') };
  }
  csv(what) {
    const J = s => s ? L.H.text(L.isoDay(s)) : '', W = s => L.H.week(L.isoDay(s));
    const q = {
      donors: () => [['Code', 'Name', 'Phone', 'Email', 'Address', 'Pledge', 'Pledge year starts', 'Pledge year starts (ordinary date)', 'Pledge year ends', 'Pledge year ends (ordinary date)', 'Standing order', 'Paid', 'Behind', 'Left on pledge'], ...this.donors().map(d => ['D' + d.id, d.name, d.phone, d.email, d.address, d.pledge / 100, J(d.starts), d.starts, J(d.ends), d.ends, d.standing ? 'Yes' : '', d.paid / 100, d.behind / 100, d.left / 100])],
      donations: () => [['Jewish date', 'Ordinary date', 'Parsha', 'Jewish month', 'Jewish year', 'Donor', 'Amount', 'Method', 'From', 'Cancelled'], ...this.all('SELECT g.*, d.name FROM donations g JOIN donors d ON d.id=g.donor_id ORDER BY date').map(g => [J(g.date), g.date, W(g.date).label, L.H.of(L.isoDay(g.date)).month, L.H.of(L.isoDay(g.date)).y, g.name, g.amount / 100, g.method, g.source, g.cancelled ? 'Yes' : ''])],
      payments: () => [['Week', 'Seder', 'Name', 'Earned', 'Paid', 'Method', 'Paid on', 'Paid on (ordinary date)', 'Week starting (ordinary date)'], ...this.all('SELECT y.*, p.seder FROM payments y JOIN people p ON p.id=y.person_id ORDER BY week, seder DESC, y.name').map(p => [W(p.week).label, p.seder, p.name, p.amount / 100, p.paid / 100, p.method, J(p.paid_on), p.paid_on, p.week])],
      calls: () => [['Name', 'Phone', 'Address', 'Behind', 'Left on pledge', 'Last donation', 'Last donation (ordinary date)'], ...this.donors().filter(d => d.behind).sort((a, b) => b.behind - a.behind).map(d => [d.name, d.phone.replace(/^\+44/, '0'), d.address, d.behind / 100, d.left / 100, J(d.last_paid), d.last_paid])],
    }[what];
    if (!q) return null;
    // In Hebrew, the program's own words are turned over. What was typed in (names, addresses) is not.
    const hebrew = this.settings().lang === 'he', rows = q(), typed = new Set(['Name', 'Donor', 'Phone', 'Email', 'Address', 'Amount', 'Pledge', 'Paid', 'Behind', 'Earned', 'Left on pledge']), keep = rows[0].map(h => typed.has(h));
    return '\uFEFF' + rows.map((r, i) => r.map((v, c) => { let t = hebrew && (!i || !keep[c]) ? he(v) : String(v); if (typeof v === 'string' && /^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }).join(',')).join('\r\n');
  }

  /** Brings in a prepared set of records, only when there are none here yet. Settings and connections stay as they are. */
  loadStart(file) {
    if (this.settings().started || !fs.existsSync(file)) return;
    const empty = ['donors', 'donations', 'people'].every(t => !this.all(`SELECT 1 FROM ${t} LIMIT 1`).length);
    if (!empty) { this.notice('The prepared lists were not loaded, because this program already has records in it. Nothing was changed.'); this.set('started', 'no'); return; }
    this.db.prepare('ATTACH ? AS src').run(file);
    try {
      this.tx(() => {
        for (const t of ['donors', 'aliases', 'donations', 'people', 'payments', 'notices']) {
          const there = new Set(this.all(`PRAGMA src.table_info(${t})`).map(c => c.name)), cols = this.all(`PRAGMA main.table_info(${t})`).map(c => c.name).filter(c => there.has(c)).join(',');
          this.db.exec(`DELETE FROM main.${t}; INSERT INTO main.${t}(${cols}) SELECT ${cols} FROM src.${t}`);
        }
        this.set('started', 'yes');
      });
    } finally { this.db.exec('DETACH src'); }
    this.makeWeek();
  }

  /** Everything the screens can do. */
  async action(name, o) {
    const id = Number(o.id);
    switch (name) {
      case 'donor': {
        const saved = this.saveDonor(o);
        if (o.receipts === false) this.run(`UPDATE donors SET receipts='' WHERE id=?`, saved);
        else if (o.receipts) this.run(`UPDATE donors SET receipts=? WHERE id=? AND receipts=''`, L.ymd(this.clock().day), saved);
        break;
      }
      case 'donation': this.addDonation(o); break;
      case 'cancel': this.run('UPDATE donations SET cancelled=? WHERE id=?', o.on ? 1 : 0, id); break;
      case 'person': this.tx(() => this.savePerson(o)); break;
      case 'payment': this.editPayment(o); break;
      case 'renew': this.renew(o); break;
      case 'fundraiser': {
        const phone = L.cleanPhone(o.phone);
        if (!String(o.name || '').trim() || !phone) fail('Enter a name and a valid mobile number.');
        const email = String(o.email || '').trim().toLowerCase(); if (email && !L.isEmail(email)) fail('That email address does not look right.');
        if (this.all('SELECT 1 FROM fundraisers WHERE phone=? AND id<>?', phone, id || 0).length) fail('That number is already on the list.');
        if (id) this.run('UPDATE fundraisers SET name=?,phone=?,email=? WHERE id=?', String(o.name).trim(), phone, email, id);
        else this.run('INSERT INTO fundraisers(name,phone,email) VALUES(?,?,?)', String(o.name).trim(), phone, email);
        break;
      }
      case 'fundraiser-remove': this.run('DELETE FROM fundraisers WHERE id=?', id); break;
      case 'notice-done': this.run('UPDATE notices SET done=1 WHERE id=?', id); break;
      case 'settings': {
        for (const k of ['wait', 'gap', 'maxText']) if (!/^\d+$/.test(String(o[k]).trim())) fail('The days and the largest donation must be whole numbers.');
        if (o.live === 'yes' && !String(o.kollel).trim()) fail('Enter the kollel name first.');
        this.tx(() => ['kollel', 'live', 'channel', 'emailText', 'wait', 'gap', 'maxText', 'reminder', 'noTextDates'].forEach(k => this.set(k, o[k] ?? ''))); break;
      }
      case 'lang': if (!['he', 'en'].includes(o.lang)) fail('Choose one of the options.'); this.set('lang', o.lang); break;
      case 'pledge-months': {
        if (!['ordinary', 'split', 'skip'].includes(o.mode) || !['before', 'after'].includes(o.start)) fail('Choose one of the options.');
        this.tx(() => { this.set('pledgeMode', o.mode); this.set('pledgeStart', o.start); }); break;
      }
      case 'sms': await this.connectSms(o); break;
      case 'mail': await this.connectMail(o); break;
      case 'sample': await this.sendSample(o); break;
      case 'tell': await this.tellFundraiser(o); break;
      case 'receipt-view': return this.receipt(o.ids, o.note);
      case 'receipt': await this.sendReceipt(o); break;
      case 'receipt-settings':
        if (!String(o.kollel || '').trim()) fail('Enter the kollel name first.');
        this.tx(() => ['kollel', 'charity', 'charityAddress', 'receiptNote'].forEach(k => this.set(k, String(o[k] ?? '').trim()))); break;
      case 'stripe': await this.connectStripe(o); break;
      case 'stripe-place': this.tx(() => {
        const c = this.all('SELECT * FROM stripe WHERE id=?', String(o.id))[0];
        if (!c) fail('That payment was not found.');
        if (!o.donor_id) { this.run('UPDATE stripe SET ignored=1 WHERE id=? AND donor_id IS NULL', c.id); return; }
        this.placeStripe(c.id, Number(o.donor_id));
        if (c.email) this.run('INSERT INTO aliases VALUES(?,?) ON CONFLICT(key) DO UPDATE SET donor_id=excluded.donor_id', 'stripe:' + c.email, Number(o.donor_id));
      }); break;
      case 'check': { const s = this.settings(); if (!s.tw_sid && !s.stripe_key) fail('Connect text messages or Stripe in Settings first.'); } if (this.busy) fail('It is already checking. Try again in a minute.'); await this.tick(true); break;
      case 'import-plan': return this.importRows(o, false);
      case 'import': return this.importRows(o, true);
      default: fail('Unknown action.');
    }
    return {};
  }
}
module.exports = { App };
