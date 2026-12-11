import { OBJECTIVES, REGIONS, PLACEMENTS, CTAS, GENDERS, OPTIMIZATIONS } from './data.js';
import { won, fmtDate, isUrl, daysBetween, toDayStr, parseDay, josa } from './utils.js';
import { creativeById } from './agent.js';

export const FIELD_META = {
  name: { label: '캠페인명', type: 'text', req: true },
  objective: { label: '광고 목적', type: 'select', options: OBJECTIVES, req: true },
  accountId: { label: '광고 계정', type: 'account', req: true },
  budgetType: { label: '예산 유형', type: 'segment', options: [{ id: 'daily', label: '일 예산' }, { id: 'lifetime', label: '총 예산' }] },
  budget: { label: '예산', type: 'money', req: true },
  adsetName: { label: '광고 세트명', type: 'text', req: true },
  age: { label: '타깃 연령', type: 'age', req: true },
  gender: { label: '성별', type: 'segment', options: GENDERS },
  region: { label: '지역', type: 'select', options: REGIONS.map((r) => ({ id: r, label: r })) },
  placements: { label: '게재 위치', type: 'select', options: PLACEMENTS },
  startDate: { label: '시작일', type: 'date', req: true },
  endDate: { label: '종료일', type: 'date', optional: true },
  optimization: { label: '최적화 목표', type: 'select', options: OPTIMIZATIONS.map((o) => ({ id: o, label: o })) },
  adName: { label: '광고명', type: 'text', req: true },
  creatives: { label: '광고 소재', type: 'creatives', req: true },
  primaryText: { label: '광고 문구', type: 'textarea', req: true },
  landingUrl: { label: '랜딩페이지 URL', type: 'url', req: true },
  cta: { label: 'CTA', type: 'select', options: CTAS },
};

export const FIELD_GROUPS = [
  { id: 'campaign', label: '캠페인', lvl: 'Campaign', keys: ['name', 'objective', 'accountId', 'budgetType', 'budget'] },
  { id: 'adset', label: '광고 세트', lvl: 'Ad Set', keys: ['adsetName', 'age', 'gender', 'region', 'placements', 'startDate', 'endDate', 'optimization'] },
  { id: 'ad', label: '광고', lvl: 'Ad', keys: ['adName', 'creatives', 'primaryText', 'landingUrl', 'cta'] },
];

export function accountName(state, id) {
  for (const p of state.platforms) {
    const a = p.accounts.find((x) => x.id === id);
    if (a) return a.name;
  }
  return '연결 해제된 계정';
}

export function describeValue(k, v, state) {
  const m = FIELD_META[k];
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) {
    if (k === 'endDate') return '종료일 없음 (계속 게재)';
    return '—';
  }
  switch (k) {
    case 'accountId': return accountName(state, v);
    case 'budget': return won(v);
    case 'age': return `${v[0]}~${v[1]}세`;
    case 'startDate':
    case 'endDate': return fmtDate(v, true);
    case 'creatives': return `${v.length}개 · ${v.map((id) => creativeById(id)?.brand || id).join(', ')}`;
    default:
      if (m?.options) return m.options.find((o) => o.id === v)?.label || String(v);
      return String(v);
  }
}

export function isEmpty(v) {
  return v == null || v === '' || (Array.isArray(v) && !v.length);
}

export function validateDraft(state, d) {
  const f = d.fields;
  const out = [];
  for (const [k, m] of Object.entries(FIELD_META)) {
    if (m.req && isEmpty(f[k])) out.push({ key: k, msg: `${josa(m.label, '을', '를')} 입력해 주세요.` });
  }
  if (!isEmpty(f.landingUrl) && !isUrl(f.landingUrl)) out.push({ key: 'landingUrl', msg: 'https://로 시작하는 올바른 URL을 입력해 주세요.' });
  if (!isEmpty(f.budget) && f.budget < 1000) out.push({ key: 'budget', msg: '예산은 1,000원 이상이어야 해요.' });
  if (f.budgetType === 'lifetime' && isEmpty(f.endDate)) out.push({ key: 'endDate', msg: '총 예산을 쓰려면 종료일이 필요해요.' });
  if (f.startDate && f.endDate && daysBetween(f.startDate, f.endDate) < 0) out.push({ key: 'endDate', msg: '종료일이 시작일보다 빨라요.' });
  if (f.startDate && daysBetween(toDayStr(new Date()), f.startDate) < 0) out.push({ key: 'startDate', msg: '시작일이 이미 지났어요. 오늘 이후로 바꿔 주세요.' });
  const acc = state.platforms.flatMap((p) => p.accounts).find((a) => a.id === f.accountId);
  if (f.accountId && !acc) out.push({ key: 'accountId', msg: '광고 계정 연결이 해제됐어요. 다른 계정을 선택해 주세요.' });
  else if (acc && acc.perm !== 'write') out.push({ key: 'accountId', msg: '이 계정은 읽기 권한만 있어 광고를 만들 수 없어요.' });
  return out;
}

export function estimateCost(f) {
  if (isEmpty(f.budget)) return { head: '예산 미입력', sub: '예산을 입력하면 예상 비용 범위를 보여드려요.' };
  if (f.budgetType === 'lifetime') {
    return { head: `최대 ${won(f.budget)}`, sub: '총 예산 안에서 기간 동안 나눠 집행돼요. 실제 집행액은 경매 결과에 따라 이보다 적을 수 있어요.' };
  }
  if (f.endDate && f.startDate && daysBetween(f.startDate, f.endDate) >= 0) {
    const days = daysBetween(f.startDate, f.endDate) + 1;
    return { head: `최대 약 ${won(f.budget * days)}`, sub: `일 예산 ${won(f.budget)} × ${days}일 기준 한도예요. 확정 금액이 아니며, 실제 집행액은 경매 결과에 따라 달라져요.` };
  }
  return { head: '총액 미정', sub: `종료일이 없어 총 비용을 확정할 수 없어요. 하루 평균 ${won(f.budget)} 안에서 집행되고, 30일 기준 약 ${won(f.budget * 30)} 이하예요.` };
}

export function dayCount(f) {
  if (!f.startDate || !f.endDate) return null;
  return daysBetween(f.startDate, f.endDate) + 1;
}
export { parseDay };
