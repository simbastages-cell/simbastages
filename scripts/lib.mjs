// Shared helpers for the build: escaping, inline markup, date formatting.

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Escapes text, then applies the small inline markup used in content files:
 *  *text*       -> <i>text</i>
 *  [et:text]    -> <span lang="et">text</span>
 */
export const md = (s) =>
  esc(s)
    .replace(/\[([a-z]{2}):([^\]]+)\]/g, '<span lang="$1">$2</span>')
    .replace(/\*([^*]+)\*/g, '<i>$1</i>');

/** Plain text version of inline markup (for meta tags, aria labels). */
export const plain = (s) => String(s ?? '').replace(/\[([a-z]{2}):([^\]]+)\]/g, '$2').replace(/\*/g, '');

export const fill = (tpl, vars) =>
  String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

const pad = (n) => String(n).padStart(2, '0');

/** Parses "YYYY-MM-DD" + "HH:MM" into parts without timezone surprises. */
export function parts(date, time = '00:00') {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  // weekday computed in UTC from the calendar date (independent of host TZ)
  const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { y, mo, d, h, mi, wd };
}

export function isoStart(ev, offset) {
  return `${ev.date}T${ev.time}:00${offset}`;
}

export function isoEnd(ev, offset, minutes) {
  const p = parts(ev.date, ev.time);
  const t = new Date(Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) + minutes * 60000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:00${offset}`;
}

export function fmt(loc, ev) {
  const p = parts(ev.date, ev.time);
  const D = loc.dates;
  return {
    weekday: D.weekdays[p.wd],
    date: fill(D.long, { d: p.d, month: D.months[p.mo - 1], y: p.y }),
    time: fill(D.time, { h: pad(p.h), m: pad(p.mi) }),
  };
}

/** Compact summary of a group of dates, e.g. "30.1. ja 3.2." or "4.–5.2.". */
export function shortDates(loc, evs) {
  const D = loc.dates;
  const ps = evs.map((e) => parts(e.date));
  if (ps.length === 2) {
    const [a, b] = ps;
    const consecutive =
      a.mo === b.mo && a.y === b.y && b.d - a.d === 1;
    if (consecutive) return fill(D.range, { d1: a.d, d2: b.d, mon: D.monthsShort[a.mo - 1] });
  }
  return ps.map((p) => fill(D.short, { d: p.d, mon: D.monthsShort[p.mo - 1] })).join(D.join);
}
