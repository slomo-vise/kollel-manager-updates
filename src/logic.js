'use strict';
const { H, makeHeb } = require('./heb');
// Plain rules: dates, money, names, and reading a fundraiser's text. No files or network here.
const ZONE = 'Europe/London';
const METHODS = {
  cash: 'Cash', fundd: 'Fundd', fund: 'Fundd', aht: 'AHT', bank: 'Bank', transfer: 'Bank', 'bank transfer': 'Bank',
  cheque: 'Cheque', check: 'Cheque', card: 'Card', voucher: 'Voucher', vouchers: 'Voucher',
};
const HELP = 'Text it like this: Cohen 100 cash. One donation per line. Also: OWED Cohen, or UNDO to cancel your last one.';

const methodOf = v => METHODS[String(v ?? '').trim().toLowerCase().replace(/\.$/, '')] || '';
/** For notes typed in a sheet, such as "bank tr. to fundd". Where the money went comes first. */
function looseMethod(v) {
  const s = String(v ?? '').toLowerCase();
  const hit = [[/fundd/, 'Fundd'], [/aht/, 'AHT'], [/vou?ch?e?/, 'Voucher'], [/card/, 'Card'], [/cheq/, 'Cheque'], [/b[ae]nk/, 'Bank'], [/cash|מזומן/, 'Cash'], [/שובר/, 'Voucher'], [/כרטיס|אשראי/, 'Card'], [/צ.?ק|שיק/, 'Cheque'], [/בנק|העברה/, 'Bank']].find(([re]) => re.test(s));
  return methodOf(v) || (hit ? hit[1] : '');
}
/** Home phones cannot get texts: in the UK only 07 numbers can. */
const canText = p => !!p && (!p.startsWith('+44') || p.startsWith('+447'));
/** "Example s" is a sheet's way of telling two Examples apart; it is not part of the name. */
const plainSurname = s => String(s).trim().replace(/(\s+[a-z]{1,2})+$/i, '');
function pence(v) {
  if (v === '' || v === null || v === undefined) return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[£,\s]/g, '') || NaN);
  return Math.round(n * 100);
}
const money = p => (p / 100).toFixed(2).replace(/\.00$/, '');
const words = s => String(s ?? '').toLowerCase().replace(/['’`.]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const nameKey = s => words(s).join(' ');

function cleanPhone(v) {
  let p = String(v ?? '').replace(/[^\d+]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^44\d{10}$/.test(p)) p = '+' + p;
  if (/^0\d{10}$/.test(p)) p = '+44' + p.slice(1);
  if (/^7\d{9}$/.test(p)) p = '+44' + p; // spreadsheets drop the leading 0
  p = p.replace(/^\+440/, '+44');
  return /^\+[1-9]\d{9,14}$/.test(p) ? p : '';
}

const isEmail = v => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v);

// Days are whole numbers since 1970, so clock changes cannot move them.
const dayNo = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
const ymd = day => new Date(day * 864e5).toISOString().slice(0, 10);
const weekday = day => new Date(day * 864e5).getUTCDay();
const sundayOf = day => day - weekday(day);
function isoDay(s) { // 'YYYY-MM-DD' -> day, null when it is not a real date
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s));
  if (!m) return null;
  const day = dayNo(+m[1], +m[2], +m[3]);
  return ymd(day) === m[0] ? day : null;
}
function clock(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map(x => [x.type, x.value]));
  return { day: dayNo(+p.year, +p.month, +p.day), hour: +p.hour, stamp: `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` };
}
/** A spreadsheet date: ISO from Excel, or typed UK style. */
function parseDate(v) {
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d\d-\d\d/.test(s)) return isoDay(s.slice(0, 10));
  const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/.exec(s);
  return m ? isoDay(`${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null;
}
/** A month heading such as "Jan", "January 2027", "01/2027" or a date -> 'YYYY-MM' or ''. */
function parseMonth(v, year) {
  const s = String(v ?? '').trim().toLowerCase();
  const day = parseDate(s);
  if (day !== null) return ymd(day).slice(0, 7);
  let m = /^(\d{1,2})[/\-](\d{4})$/.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${m[1].padStart(2, '0')}`;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) return s;
  m = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s.\-'/]*(\d{4}|\d{2})?$/.exec(s);
  if (!m) return '';
  const n = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].slice(0, 3)) / 3 + 1;
  return `${m[2] ? (m[2].length === 2 ? '20' + m[2] : m[2]) : year}-${String(n).padStart(2, '0')}`;
}

function isHoly(day) { // Shabbos, or Yom Tov outside Israel
  if (weekday(day) === 6) return true;
  const rh = H.roshHashana(new Date(day * 864e5).getUTCFullYear() + 3761), pesach = rh - 163;
  return [0, 1, 9, 14, 15, 21, 22].includes(day - rh) || [0, 1, 6, 7, 50, 51].includes(day - pesach);
}
const isQuiet = c => isHoly(c.day) || (isHoly(c.day + 1) && c.hour >= 15);

/** Jewish date first, ordinary date after it, for messages and lists. */
const jewish = day => `${H.text(day)} (${ymd(day).split('-').reverse().join('/')})`;

/** Monthly donations fallen due from firstMonth ('YYYY-MM') up to and including `day`. */
function monthsDue(firstMonth, dueDay, day) {
  const [y, m] = firstMonth.split('-').map(Number), t = new Date(day * 864e5);
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return Math.max(0, (t.getUTCFullYear() - y) * 12 + t.getUTCMonth() + 1 - m + (t.getUTCDate() >= Math.min(dueDay, last) ? 1 : 0));
}

function findDonors(donors, text) {
  const code = /^d(\d+)$/i.exec(String(text).trim());
  if (code) return donors.filter(d => d.id === +code[1]);
  const want = words(text);
  if (!want.length) return [];
  const exact = donors.filter(d => nameKey(d.name) === want.join(' '));
  if (exact.length) return exact;
  return donors.filter(d => { const have = words(d.name); return want.every(w => have.includes(w)); });
}

function parseDonation(line) {
  const m = /^(.*?\S)\s+£?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?:\s+(.*))?$/.exec(line.trim());
  if (!m) return { error: `Not understood: "${line.trim().slice(0, 40)}". ${HELP}` };
  const how = (m[3] || '').trim();
  if (how && !methodOf(how)) return { error: `Not saved: I do not know "${how.slice(0, 30)}". Use cash, fundd, aht, bank, voucher, cheque or card.` };
  return { who: m[1], amount: pence(m[2]), method: methodOf(how) };
}

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows;
}

module.exports = { HELP, methodOf, looseMethod, canText, plainSurname, pence, money, words, nameKey, cleanPhone, isEmail, dayNo, ymd, weekday, sundayOf, isoDay, clock, parseDate, parseMonth,
  H, makeHeb, jewish, isHoly, isQuiet, monthsDue, findDonors, parseDonation, parseCsv };
