const DOW = ['일', '월', '화', '수', '목', '금', '토'];

export const pad = (n) => String(n).padStart(2, '0');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`;

// 'YYYY-MM-DD' → local Date (avoid UTC parsing)
export function parseDay(s) {
  if (!s) return null;
  if (s instanceof Date) return s;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(s);
}
export function toDayStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function nowIso() {
  const d = new Date();
  return `${toDayStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function fmtDate(s, withDow = false) {
  const d = parseDay(s);
  if (!d || isNaN(d)) return '—';
  const base = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  return withDow ? `${base} (${DOW[d.getDay()]})` : base;
}
export function fmtShort(s) {
  const d = parseDay(s);
  if (!d || isNaN(d)) return '—';
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
export function fmtDateTime(s) {
  const d = parseDay(s);
  if (!d || isNaN(d)) return '—';
  return `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fmtTime(s) {
  const d = parseDay(s);
  if (!d || isNaN(d)) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function daysBetween(a, b) {
  const A = parseDay(a), B = parseDay(b);
  return Math.round((B - A) / 86400000);
}
export const won = (n) => (n == null || isNaN(n) ? '—' : `${Math.round(n).toLocaleString('ko-KR')}원`);
export const num = (n) => (n == null ? '—' : Math.round(n).toLocaleString('ko-KR'));
export function secs(n) {
  return `${Math.floor(n / 60)}:${pad(Math.floor(n % 60))}`;
}
export function isUrl(s) {
  return /^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(String(s || '').trim());
}
export function clone(o) {
  return JSON.parse(JSON.stringify(o));
}
export function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// 받침 여부에 따라 조사를 붙여요 (을/를, 이/가, 은/는, 으로/로)
export function josa(word, a, b) {
  const w = String(word || '').trim();
  const ch = w.charCodeAt(w.length - 1);
  let final = false;
  if (ch >= 0xac00 && ch <= 0xd7a3) final = (ch - 0xac00) % 28 !== 0;
  else if (/[lmnr]$/i.test(w) || /\d$/.test(w)) final = true;
  return `${w}${final ? a : b}`;
}
