// 업무 루틴 (Routine Settings) · 일일 브리핑 기록 (Daily Briefing) — 이 브라우저에 따로 저장해요
// 업무 시작 · 퇴근 시간은 에이전트의 출퇴근 시간이 아니라, 사용자에게 정기적으로 업무 정보를 전달하는 기준 시간이에요.
import { pad } from './utils.js';

const LS_ROUTINE = 'krill-routine';
const LS_BRIEFS = 'krill-briefs';

export const DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];
export const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const localTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul'; } catch (e) { return 'Asia/Seoul'; } };
export const TZ_LIST = [
  ['Asia/Seoul', '서울 (GMT+9)'], ['Asia/Tokyo', '도쿄 (GMT+9)'], ['Asia/Shanghai', '상하이 (GMT+8)'], ['Asia/Singapore', '싱가포르 (GMT+8)'], ['Asia/Ho_Chi_Minh', '호찌민 (GMT+7)'],
  ['Europe/London', '런던'], ['Europe/Paris', '파리'], ['America/New_York', '뉴욕'], ['America/Los_Angeles', '로스앤젤레스'], ['UTC', 'UTC'],
];
export const tzLabel = (tz) => TZ_LIST.find(([k]) => k === tz)?.[1] || tz;

export const CHANNELS = [
  { id: 'chat', label: 'KRILL 채팅', plugin: null },
  { id: 'slack', label: 'Slack', plugin: 'slack' },
  { id: 'gmail', label: 'Gmail', plugin: 'gmail' },
];

export const ROUTINE_DEFAULT = {
  userId: 'u1', workspaceId: 'team_atomos', days: [1, 2, 3, 4, 5], tz: null, start: '09:00', end: '18:00',
  morning: true, evening: true, offHours: true, alerts: true, channels: ['chat'], targets: 'all',
  setAt: null, since: null, skipped: false,
};

export function loadRoutine() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_ROUTINE) || 'null');
    if (v && typeof v === 'object') return { ...ROUTINE_DEFAULT, tz: localTz(), ...v };
  } catch (e) { /* storage unavailable */ }
  return { ...ROUTINE_DEFAULT, tz: localTz() };
}
export function saveRoutine(r) { try { localStorage.setItem(LS_ROUTINE, JSON.stringify(r)); } catch (e) { /* noop */ } }

export const BRIEFS_INIT = () => ({ items: [], done: {}, perfTick: 0, freshAt: null, offSim: false, issues: [], issueN: 0 });
export function loadBriefs() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_BRIEFS) || 'null');
    if (v && Array.isArray(v.items)) return { ...BRIEFS_INIT(), ...v };
  } catch (e) { /* storage unavailable */ }
  return BRIEFS_INIT();
}
export function saveBriefs(b) {
  try { localStorage.setItem(LS_BRIEFS, JSON.stringify({ ...b, items: b.items.slice(0, 60), issues: (b.issues || []).slice(0, 40) })); } catch (e) { /* noop */ }
}
export function clearRoutine() { try { localStorage.removeItem(LS_ROUTINE); localStorage.removeItem(LS_BRIEFS); } catch (e) { /* noop */ } }

// ---------- 시간 ----------
export const toMin = (hm) => { const [h, m] = String(hm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const hmOf = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
export function hmLabel(hm) {
  const m = toMin(hm);
  const h = Math.floor(m / 60);
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${pad(m % 60)}`;
}
// 설정한 시간대 기준 지금 (날짜 · 요일 · 분)
export function zoned(tz, d = new Date()) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || localTz(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(d).map((p) => [p.type, p.value]));
    const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
    const h = Number(parts.hour) % 24;
    return { dateKey: `${parts.year}-${parts.month}-${parts.day}`, dow, min: h * 60 + Number(parts.minute) };
  } catch (e) {
    return { dateKey: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, dow: d.getDay(), min: d.getHours() * 60 + d.getMinutes() };
  }
}
const keyAdd = (dateKey, n) => { const [y, m, dd] = dateKey.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, dd + n)); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
const dowOfKey = (dateKey) => { const [y, m, d] = dateKey.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const dayKeyAdd = keyAdd;
export const kindTime = (r, kind) => (kind === 'morning' ? r.start : r.end);

// 지금 업무 시간 밖인지 (근무 요일이 아니거나, 업무 시작 전 · 퇴근 후)
export function isOffHours(r, sim, d = new Date()) {
  if (sim) return true;
  if (!r?.setAt) return false;
  const z = zoned(r.tz, d);
  if (!r.days.includes(z.dow)) return true;
  return z.min < toMin(r.start) || z.min >= toMin(r.end);
}

// 오늘 보내야 하는데 아직 안 보낸 브리핑 — 설정을 저장하기 전에 지난 시각은 건너뛰어요 (다음 예정 브리핑부터 적용)
export function dueBriefs(r, done, d = new Date()) {
  if (!r?.setAt) return [];
  const z = zoned(r.tz, d);
  if (!r.days.includes(z.dow)) return [];
  const out = [];
  for (const kind of ['morning', 'evening']) {
    if (!r[kind]) continue;
    const t = toMin(kindTime(r, kind));
    if (z.min < t || done?.[`${z.dateKey}:${kind}`]) continue;
    if (r.since && (r.since.dateKey > z.dateKey || (r.since.dateKey === z.dateKey && r.since.min > t))) continue;
    out.push({ kind, dateKey: z.dateKey });
  }
  return out;
}

// 다음 예정 브리핑
export function nextBrief(r, done, d = new Date()) {
  if (!r?.setAt || (!r.morning && !r.evening) || !r.days.length) return null;
  const z = zoned(r.tz, d);
  for (let i = 0; i < 9; i += 1) {
    const key = keyAdd(z.dateKey, i);
    const dow = (z.dow + i) % 7;
    if (!r.days.includes(dow)) continue;
    for (const kind of ['morning', 'evening']) {
      if (!r[kind]) continue;
      const t = toMin(kindTime(r, kind));
      if (i === 0 && (t <= z.min || done?.[`${key}:${kind}`])) continue;
      if (r.since && (r.since.dateKey > key || (r.since.dateKey === key && r.since.min > t))) continue;
      const when = i === 0 ? '오늘' : i === 1 ? '내일' : `${Number(key.slice(5, 7))}월 ${Number(key.slice(8))}일 (${DOW_KO[dowOfKey(key)]})`;
      return { kind, dateKey: key, label: `${when} ${hmLabel(kindTime(r, kind))}` };
    }
  }
  return null;
}

export function daysLabel(days) {
  const s = DOW_ORDER.filter((x) => days.includes(x));
  if (!s.length) return '근무 요일 없음';
  if (s.length === 7) return '매일';
  if (s.length === 5 && [1, 2, 3, 4, 5].every((x) => s.includes(x))) return '월요일~금요일';
  return s.map((x) => DOW_KO[x]).join(' · ');
}

export function routineErrors(r) {
  const e = {};
  if (!r.days.length) e.days = '근무 요일을 하나 이상 골라 주세요.';
  if (toMin(r.end) <= toMin(r.start)) e.time = '퇴근 시간은 업무 시작 시간보다 늦어야 해요.';
  if (Array.isArray(r.targets) && !r.targets.length) e.targets = '브리핑을 받을 업체를 하나 이상 골라 주세요.';
  return e;
}

// 플랜별 브리핑 범위
export const BRIEF_PLAN = {
  free: { insights: 1, tasks: 2, deep: false, multi: false, external: false, team: false, label: '기본 아침 · 퇴근 브리핑' },
  starter: { insights: 3, tasks: 3, deep: false, multi: false, external: false, team: false, label: '정기 브리핑 · 기본 마케팅 인사이트' },
  pro: { insights: 5, tasks: 5, deep: true, multi: true, external: false, team: false, label: '복수 업체 맞춤 인사이트 · 심층 성과 분석 · 후속 업무 추천' },
  team: { insights: 5, tasks: 5, deep: true, multi: true, external: true, team: true, label: '팀 공용 브리핑 · 업체별 상세 리포트 · 외부 채널 공유' },
};
export const briefPlan = (planId) => BRIEF_PLAN[planId] || BRIEF_PLAN.free;
