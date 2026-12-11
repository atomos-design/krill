// 업무 진행 방식 — 자율 실행이 기본이고, 사용자가 개입하는 조건만 따로 정해요.
// 엔진(store)과 화면(UI)이 같은 정책을 써요. 모든 금액은 Mock 시뮬레이션이에요.
import { won } from './utils.js';
import { WORKSPACES } from './workspaces.js';

export const MODES = [
  {
    id: 'auto',
    label: '알아서 진행하기',
    short: '알아서 진행',
    desc: '목표에 맞춰 에이전트들이 스스로 판단하고 실행해요. 추가 비용이나 중요한 변경이 필요한 경우에만 확인을 요청해요.',
    recommended: true,
  },
  {
    id: 'review',
    label: '주요 단계 함께 확인하기',
    short: '주요 단계 확인',
    desc: '탐색과 준비는 알아서 진행하고, 기획 확정이나 결과물 적용 등 주요 단계에서 의견을 여쭤봐요.',
  },
];
// 금액은 은행 앱처럼 직접 입력하고, 누적 버튼으로 더해요
export const EXTRA_STEPS = [10000, 30000, 50000];
export const SPEND_STEPS = [50000, 100000, 1000000];
export const WS_STEPS = [10000, 50000, 100000];
export const LIMITS = { extra: { min: 1000, max: 1000000 }, spend: { min: 10000, max: 10000000 }, ws: { min: 0, max: 10000000 } };
export const EXTRA_CAPS = EXTRA_STEPS;
export const SPEND_CAPS = SPEND_STEPS;
export const DEFAULT_WORK = { mode: 'auto', extraCost: 'ask', extraCap: 30000, adSpend: 'ask', spendCap: 100000, wsShares: null };
const clampN = (n, { min, max }) => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : null);

// 전체 한도를 업체별로 나눠요 — 업체별 금액을 직접 정했으면 그 비율을, 아니면 기본 배분 비율을 따라요.
// 업체별 금액을 합친 값이 전체 한도와 같아요 (전체 업체 합산 집행 한도).
export function splitCap(total, shares) {
  const ids = WORKSPACES.map((w) => w.id);
  const custom = shares && ids.some((id) => Number(shares[id]) > 0);
  const weights = ids.map((id) => (custom ? Number(shares[id]) || 0 : WORKSPACES.find((w) => w.id === id).share));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  // 업체별로 직접 정한 금액을 그대로 합친 한도면 입력한 금액 그대로 써요
  if (custom && sum === total) return Object.fromEntries(ids.map((id, i) => [id, weights[i]]));
  const out = {};
  let acc = 0;
  // 나머지는 비율이 있는 마지막 업체에 붙여요 (비율 0인 새 업체는 0원 · 매번 확인)
  const lastPos = weights.reduce((k, w, i) => (w > 0 ? i : k), ids.length - 1);
  ids.forEach((id, i) => {
    if (weights[i] <= 0) { out[id] = 0; return; }
    if (i === lastPos) return;
    const raw = (total * weights[i]) / sum;
    out[id] = Math.floor(raw / 1000) * 1000;
    acc += out[id];
  });
  out[ids[lastPos]] = Math.max(0, total - acc);
  return out;
}
export const capsOf = (w) => splitCap(w.spendCap, w.wsShares);
export const modeOf = (id) => MODES.find((m) => m.id === id) || MODES[0];

// 예전 3단계 설정(매번 · 되돌리기 어려운 일만 · 한도 안에서)도 새 방식으로 읽어요
export function normWork(v = {}) {
  const legacy = v.autonomy;
  const mode = MODES.some((m) => m.id === v.mode) ? v.mode : legacy === 'ask_all' ? 'review' : 'auto';
  const extraCap = clampN(v.extraCap, LIMITS.extra);
  const legacyCap = clampN(v.autoCap, LIMITS.spend);
  const spendCap = clampN(v.spendCap, LIMITS.spend);
  let wsShares = null;
  if (v.wsShares && typeof v.wsShares === 'object') {
    wsShares = Object.fromEntries(WORKSPACES.map((w) => [w.id, clampN(Number(v.wsShares[w.id]), LIMITS.ws) || 0]));
    if (!Object.values(wsShares).some((x) => x > 0)) wsShares = null;
  }
  return {
    mode,
    extraCost: v.extraCost === 'auto' ? 'auto' : 'ask',
    extraCap: extraCap != null ? extraCap : DEFAULT_WORK.extraCap,
    adSpend: v.adSpend === 'auto' ? 'auto' : 'ask',
    spendCap: spendCap != null ? spendCap : legacyCap != null ? legacyCap : DEFAULT_WORK.spendCap,
    wsShares,
    extraUsed: Number(v.extraUsed) || 0,
  };
}

// 사용자가 개입하는 조건만 정리해요 (auto: 정해 둔 한도 안에서는 알아서 해요)
export function checkpoints(w0) {
  const w = normWork(w0);
  const out = [];
  if (w.mode === 'review') {
    out.push({ id: 'plan', t: '기획 확정', d: '분석과 전략이 나오면 소재를 만들기 전에 여쭤봐요.' });
    out.push({ id: 'apply', t: '결과물 적용', d: '만든 광고를 계정에 적용하기(일시중지 상태) 전에 여쭤봐요.' });
  }
  out.push(w.extraCost === 'ask'
    ? { id: 'extra', t: '플랜 외 추가 비용', d: '추가 세션처럼 결제가 필요하면 결제 전에 여쭤봐요.' }
    : { id: 'extra', auto: true, t: '플랜 외 추가 비용', d: `월 ${won(w.extraCap)}까지는 알아서 쓰고, 넘으면 여쭤봐요.` });
  out.push(w.adSpend === 'ask'
    ? { id: 'spend', t: '광고비 집행', d: '광고 활성화와 예산 증액은 집행 전에 여쭤봐요.' }
    : { id: 'spend', auto: true, t: '광고비 집행', d: `일 예산 ${won(w.spendCap)}까지는 알아서 집행하고, 넘으면 여쭤봐요.` });
  return out;
}
export const workSummary = (w0) => {
  const w = normWork(w0);
  return `${modeOf(w.mode).label} · 추가 비용 ${w.extraCost === 'ask' ? '결제 전 확인' : `월 ${won(w.extraCap)}까지 자동`} · 광고비 ${w.adSpend === 'ask' ? '집행 전 확인' : `일 ${won(w.spendCap)}까지 자동`}`;
};

// 입력한 한도가 쓸 수 있는 값인지 — 알아서 쓰기로 했는데 한도가 너무 작으면 시작하지 않아요
export function workErrors(w0) {
  const w = normWork(w0);
  const e = {};
  if (w.extraCost === 'auto' && w.extraCap < LIMITS.extra.min) e.extra = `${won(LIMITS.extra.min)} 이상 입력해 주세요.`;
  if (w.adSpend === 'auto' && w.spendCap < LIMITS.spend.min) e.spend = `${won(LIMITS.spend.min)} 이상 입력해 주세요.`;
  return e;
}
// 설정 내용을 글로 옮겨요 (복사하기)
export function workText(w0) {
  const w = normWork(w0);
  const caps = capsOf(w);
  return [
    'KRILL 업무 진행 방식',
    `- 진행 방식: ${modeOf(w.mode).label}`,
    `- 플랜 외 추가 비용: ${w.extraCost === 'auto' ? `월 ${won(w.extraCap)}까지 알아서 사용` : '추가 결제 전 확인'}`,
    `- 광고비 집행: ${w.adSpend === 'auto' ? `일 ${won(w.spendCap)}까지 알아서 집행 (전체 업체 합산)` : '광고비 집행 전 확인'}`,
    ...(w.adSpend === 'auto' ? WORKSPACES.map((x) => `  · ${x.name} 일 ${won(caps[x.id] || 0)}${caps[x.id] ? '' : ' (매번 확인)'}`) : []),
  ].join('\n');
}
