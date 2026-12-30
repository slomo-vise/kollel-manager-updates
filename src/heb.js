'use strict';
// The Jewish calendar and the weekly parsha, chutz la'aretz. One self-contained function, because the page uses it too.
// Days are whole numbers since 1970. An ordinary date is given the Jewish date of its daytime.
function makeHeb() {
  const cache = {}, years = {};
  const elapsed = y => {
    const months = Math.floor((235 * y - 234) / 19), day = 29 * months + Math.floor((12084 + 13753 * months) / 25920);
    return (3 * (day + 1)) % 7 < 3 ? day + 1 : day;
  };
  const roshHashana = hy => cache[hy] ??= (() => {
    const a = elapsed(hy - 1), b = elapsed(hy), c = elapsed(hy + 1);
    return b + (c - b === 356 ? 2 : b - a === 382 ? 1 : 0) - 2092590;
  })();
  const isLeap = hy => (7 * hy + 1) % 19 < 7;
  /** The months of a year in order, each with its name, first day and length. */
  const months = hy => {
    const len = roshHashana(hy + 1) - roshHashana(hy);
    let day = roshHashana(hy);
    return [['Tishrei', 30], ['Cheshvan', len % 10 === 5 ? 30 : 29], ['Kislev', len % 10 === 3 ? 29 : 30], ['Teves', 29], ['Shevat', 30],
      ...(isLeap(hy) ? [['Adar I', 30], ['Adar II', 29]] : [['Adar', 29]]), ['Nissan', 30], ['Iyar', 29], ['Sivan', 30], ['Tammuz', 29], ['Av', 30], ['Elul', 29]]
      .map(([name, n]) => { const m = { y: hy, name, start: day, len: n }; day += n; return m; });
  };
  const of = day => {
    let y = new Date(day * 864e5).getUTCFullYear() + 3761;
    if (roshHashana(y) > day) y--;
    const m = months(y).find(x => day < x.start + x.len);
    return { y, month: m.name, d: day - m.start + 1, start: m.start };
  };
  const text = day => { const h = of(day); return `${h.d} ${h.month} ${h.y}`; };

  const P = ['Bereishis', 'Noach', 'Lech Lecha', 'Vayeira', 'Chayei Sarah', 'Toldos', 'Vayeitzei', 'Vayishlach', 'Vayeishev', 'Mikeitz', 'Vayigash', 'Vayechi',
    'Shemos', "Va'eira", 'Bo', 'Beshalach', 'Yisro', 'Mishpatim', 'Terumah', 'Tetzaveh', 'Ki Sisa', 'Vayakhel', 'Pekudei', 'Vayikra', 'Tzav', 'Shemini', 'Tazria', 'Metzora',
    'Acharei Mos', 'Kedoshim', 'Emor', 'Behar', 'Bechukosai', 'Bamidbar', 'Naso', "Beha'aloscha", 'Shelach', 'Korach', 'Chukas', 'Balak', 'Pinchas', 'Matos', 'Masei',
    'Devarim', "Va'eschanan", 'Eikev', "Re'eh", 'Shoftim', 'Ki Seitzei', 'Ki Savo', 'Nitzavim', 'Vayeilech', "Ha'azinu"];
  /** The Yom Tov name of a Shabbos with no weekly parsha, or ''. */
  const yomTov = day => {
    const h = of(day), at = (m, a, b) => h.month === m && h.d >= a && h.d <= b;
    return at('Tishrei', 1, 2) ? 'Rosh Hashana' : at('Tishrei', 10, 10) ? 'Yom Kippur' : at('Tishrei', 15, 16) ? 'Sukkos' : at('Tishrei', 17, 21) ? 'Chol Hamoed Sukkos'
      : at('Tishrei', 22, 22) ? 'Shemini Atzeres' : at('Tishrei', 23, 23) ? 'Simchas Torah' : at('Nissan', 15, 16) ? 'Pesach, first days' : at('Nissan', 17, 20) ? 'Chol Hamoed Pesach'
        : at('Nissan', 21, 22) ? 'Pesach, last days' : at('Sivan', 6, 7) ? 'Shavuos' : '';
  };
  /** Every Shabbos of a Jewish year -> its name. */
  const shabbosos = hy => years[hy] ??= (() => {
    const rh = roshHashana(hy), next = roshHashana(hy + 1), wd = day => (((day + 4) % 7) + 7) % 7, leap = isLeap(hy), pesach = next - 163;
    const splitEnd = r => wd(r) === 1 || wd(r) === 2; // Rosh Hashana on Monday or Tuesday parts Nitzavim and Vayeilech
    const joined = new Set();
    if (!leap && !(wd(rh) === 4 && next - rh === 355)) joined.add('Vayakhel');
    if (!leap) ['Tazria', 'Acharei Mos', 'Behar'].forEach(x => joined.add(x));
    if (wd(pesach) === 4) joined.add('Chukas');
    if (!(leap && wd(rh) === 4)) joined.add('Matos');
    if (!splitEnd(next)) joined.add('Nitzavim');
    const out = {}, queue = [];
    for (let i = 0; i < 51; i++) if (joined.has(P[i])) queue.push(`${P[i]}-${P[++i]}`); else queue.push(P[i]);
    const early = splitEnd(rh) ? ['Vayeilech', "Ha'azinu"] : ["Ha'azinu"];
    for (let day = rh + ((6 - wd(rh) + 7) % 7); day < next; day += 7) out[day] = yomTov(day) || 'Parshas ' + (day < rh + 22 ? early : queue).shift();
    return out;
  })();
  /** The name of the week a day falls in (Sunday to Shabbos), such as "Parshas Shemos 5787". */
  const week = day => {
    const shabbos = day + 6 - (((day + 4) % 7) + 7) % 7, y = of(shabbos).y;
    return { name: shabbosos(y)[shabbos], y, label: `${shabbosos(y)[shabbos]} ${y}` };
  };
  return { roshHashana, isLeap, months, of, text, week, shabbosos };
}
module.exports = { makeHeb, H: makeHeb() };
