// KRILL 플랜 · 크레딧 · 결제 — 결제 API가 연결되기 전까지는 모두 시뮬레이션이에요.
// 플랜(처리 능력) · 크레딧 원장(업무 자원) · 결제 내역 · 실행 권한을 서로 독립된 데이터로 둬요.
// 가격 · 크레딧 · 동시 실행 수는 확정 전 임시 정책이라 이 표만 바꾸면 전체 화면에 반영돼요.
import { toDayStr, pad, uid } from './utils.js';

export const CREDIT_PRICE = 10; // 1크레딧당 원 (임시 판매 단가)
export const BUY_STEPS = [100, 500, 1000, 5000];
export const BUY_MIN = 100;
export const BUY_MAX = 100000;

export const PLAN_DEFS = {
  free: {
    id: 'free', name: 'Free', price: 0, slots: 1, total: 2, credits: 100, ws: 1, autoSpend: false, schedule: false, scout: 'basic', buy: false, teamCredits: false, teamPerms: false,
    head: '나만의 AI 팀을 무료로 만나보세요.', desc: '결제 없이 에이전트들의 업무 수행 방식을 경험할 수 있어요.',
  },
  starter: {
    id: 'starter', name: 'Starter', price: 29000, slots: 2, total: 6, credits: 1000, ws: 3, autoSpend: true, schedule: true, scout: 'basic', buy: true, teamCredits: false, teamPerms: false,
    head: '반복되는 마케팅 업무를 맡겨 보세요.', desc: '일상적인 마케팅 업무를 에이전트들과 함께 진행할 수 있어요.',
  },
  pro: {
    id: 'pro', name: 'Pro', price: 79000, slots: 4, total: 12, credits: 3000, ws: 10, autoSpend: true, schedule: true, scout: 'adv', buy: true, teamCredits: false, teamPerms: false,
    head: '여러 프로젝트를 동시에 진행하세요.', desc: '여러 업체와 제품의 광고 업무를 더 빠르게 처리할 수 있어요.',
  },
  team: {
    id: 'team', name: 'Team', price: 249000, slots: 8, total: 24, credits: 10000, ws: null, autoSpend: true, schedule: true, scout: 'adv', buy: true, teamCredits: true, teamPerms: true,
    head: '팀 전체의 업무를 하나로 연결하세요.', desc: '팀원들과 함께 에이전트를 활용하고 업무와 비용을 관리할 수 있어요.',
  },
};
export const PLAN_IDS = ['free', 'starter', 'pro', 'team'];
export const planRank = (id) => PLAN_IDS.indexOf(id);
export const planDef = (id) => PLAN_DEFS[id] || PLAN_DEFS[id === 'enterprise' ? 'team' : 'free'];
export const wsLimitText = (p) => (p.ws == null ? '확장형' : `${p.ws}개`);
// 비교 화면의 기능 표 — 플랜마다 같은 순서로 보여 줘요
export const PLAN_FEATURES = [
  ['에이전트 종류', () => '전체 7종'],
  ['광고 캠페인 초안', () => '가능'],
  ['실제 광고 자동 집행', (p) => (p.autoSpend ? '가능' : '제한')],
  ['예약 · 반복 업무', (p) => (p.schedule ? '가능' : '제한')],
  ['Scout 업무 탐색', (p) => (p.scout === 'adv' ? '고급' : '기본')],
  ['추가 크레딧 구매', (p) => (p.buy ? '가능' : '제한')],
  ['팀 공용 크레딧', (p) => (p.teamCredits ? '지원' : '미지원')],
  ['팀원별 권한 관리', (p) => (p.teamPerms ? '지원' : '미지원')],
];

// 업무별 크레딧 — 에이전트가 아니라 실행하는 업무 기준이에요. 0은 '기본 제공'이에요.
export const CREDIT_COST = {
  flow: 0, flow_share: 0, scout: 0, shield_check: 0, shield_review: 0, shield_risk: 0, block_check: 0, block_live: 0, plugin_catchup: 0,
  flow_report: 5, cloud: 15, cloud_comp: 3, cloud_perf: 10, cloud_aud: 2, draft: 2, block: 5, block_more: 5, recheck: 3,
  bloom_video: 50, bloom_detail: 80,
  env_flow: 0, env_cloud: 3, env_bloom: 2, env_block: 0, env_shield: 0, env_scout: 0,
};
export const CREDIT_TASK = {
  flow: '기본 업무 · 데이터 연결', flow_report: '외부 데이터 수집 · 정리', flow_share: '결과 공유', cloud: '심층 시장 조사', cloud_comp: '간단한 경쟁사 조사', cloud_perf: '광고 성과 분석', cloud_aud: '타깃 반응 분석',
  draft: '광고 문구 생성', create: '광고 이미지 생성', block: '광고 캠페인 세팅', block_more: '광고 캠페인 세팅', recheck: '캠페인 재점검', bloom_video: '광고 영상 1종 생성', bloom_detail: '상세페이지 제작',
  scout: '업무 탐색 · 제안', shield_check: '품질 · 권한 검수', shield_review: '품질 · 권한 검수', shield_risk: '품질 · 권한 검수',
  env_flow: '업무 환경 연결', env_cloud: '초기 성과 분석', env_bloom: '브랜드 · 소구점 분석', env_block: '실행 범위 확인', env_shield: '매칭 · 권한 검수', env_scout: '업무 탐색 · 제안',
};
export function jobCredit(j) {
  if (!j || j.driven) return 0;
  if (j.key === 'create') return 10 * ((j.params?.idx || [0, 1, 2, 3, 4]).length);
  return CREDIT_COST[j.key] || 0;
}
export const fmtCr = (n) => `${Math.round(n || 0).toLocaleString('ko-KR')}`;

// ---------- 잔액 ----------
export const baseLeft = (b) => Math.max(0, (b?.credits?.base || 0) - (b?.credits?.used || 0));
export const reservedSum = (b) => Object.values(b?.reserved || {}).reduce((a, x) => a + (x || 0), 0);
export const holding = (b) => baseLeft(b) + (b?.credits?.extra || 0);
export const available = (b) => Math.max(0, holding(b) - reservedSum(b));
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

// ---------- 날짜 ----------
const iso = (d) => `${toDayStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
export function addMonth(d) {
  const x = new Date(d);
  const day = x.getDate();
  x.setMonth(x.getMonth() + 1);
  if (x.getDate() < day) x.setDate(0);
  return x;
}
export const renewText = (s) => { const d = new Date(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

// ---------- 초기 상태 ----------
export function freshBilling(plan = 'free', now = new Date()) {
  const p = planDef(plan);
  return {
    plan: p.id, status: 'active', cycle: 'monthly', startedAt: iso(now), renewAt: toDayStr(addMonth(now)), scheduled: null,
    credits: { base: p.credits, used: 0, extra: 0 }, reserved: {}, settled: {}, ledger: [], methods: [], payments: [],
    autoBuy: { month: monthKey(now), spent: 0 }, failNext: false,
  };
}
// 이미 쓰던 사용자(예전 플랜 설정이 있는 경우): 그 플랜으로 옮기고 이번 달 사용 기록을 채워요
const SEED_USES = [
  ['cloud', '심층 시장 조사', 'ws_lumiere', '루미에르랩', '비타C 세럼', '비타 세럼 신규 고객 확보', 15, 9],
  ['bloom', '광고 이미지 생성', 'ws_lumiere', '루미에르랩', '비타C 세럼', '비타 세럼 신규 고객 확보', 50, 9],
  ['block', '광고 캠페인 세팅', 'ws_lumiere', '루미에르랩', '비타C 세럼', '비타 세럼 신규 고객 확보', 5, 9],
  ['bloom', '광고 영상 1종 생성', 'ws_lumiere', '루미에르랩', '수분 세럼', '수분 세럼 출시 광고', 50, 7],
  ['bloom', '상세페이지 제작', 'ws_lumiere', '루미에르랩', '수분 세럼', '수분 세럼 출시 광고', 80, 7],
  ['cloud', '광고 성과 분석', 'ws_greenday', '그린데이', '오트 그래놀라', '오트 그래놀라 광고 운영', 10, 6],
  ['bloom', '광고 이미지 생성', 'ws_greenday', '그린데이', '오트 그래놀라', '오트 그래놀라 광고 운영', 50, 6],
  ['flow', '외부 데이터 수집 · 정리', 'ws_greenday', '그린데이', '오트 그래놀라', '오트 그래놀라 광고 운영', 5, 6],
  ['bloom', '상세페이지 제작', 'ws_detron', '디트론', '카샴푸', '디트론 세차 용품 상시 운영', 80, 5],
  ['bloom', '광고 영상 1종 생성', 'ws_detron', '디트론', '카샴푸', '디트론 세차 용품 상시 운영', 50, 5],
  ['cloud', '심층 시장 조사', 'ws_detron', '디트론', '카샴푸', '디트론 세차 용품 상시 운영', 15, 4],
  ['block', '광고 캠페인 세팅', 'ws_detron', '디트론', '카샴푸', '디트론 세차 용품 상시 운영', 5, 4],
  ['bloom', '광고 영상 1종 생성', 'ws_jsg', '정성곳간', '뼈없는 갈비탕', '뼈없는 갈비탕 광고', 50, 3],
  ['bloom', '상세페이지 제작', 'ws_jsg', '정성곳간', '뼈없는 갈비탕', '뼈없는 갈비탕 광고', 80, 3],
  ['bloom', '광고 이미지 생성', 'ws_jsg', '정성곳간', '뼈없는 갈비탕', '뼈없는 갈비탕 광고', 450, 2],
  ['cloud', '광고 성과 분석', 'ws_lumiere', '루미에르랩', '비타C 토너 패드', '비타C 토너 패드 출시 광고', 10, 2],
  ['bloom', '광고 이미지 생성', 'ws_greenday', '그린데이', '프로틴 그래놀라 바', '프로틴 그래놀라 바 출시 광고', 150, 1],
  ['block', '광고 캠페인 세팅', 'ws_greenday', '그린데이', '프로틴 그래놀라 바', '프로틴 그래놀라 바 출시 광고', 5, 1],
];
export function migratedBilling(plan, now = new Date()) {
  const b = freshBilling(plan, now);
  if (b.plan === 'free') return b;
  const start = new Date(now.getFullYear(), now.getMonth(), Math.min(now.getDate(), 1));
  b.startedAt = iso(start);
  b.renewAt = toDayStr(addMonth(start));
  b.methods = [{ id: 'pm_seed', kind: 'card', label: '법인 카드', last4: '4821', isDefault: true, addedAt: iso(start) }];
  const ago = (days, h) => { const d = new Date(now.getTime() - days * 86400000); d.setHours(h, 12, 0, 0); return iso(d); };
  b.payments = [{ id: 'pay_seed', at: iso(start), item: `${planDef(b.plan).name} 플랜 구독 (월간)`, kind: 'plan', amount: planDef(b.plan).price, status: 'paid', method: '법인 카드 ·· 4821', receipt: `KR-${toDayStr(start).replace(/-/g, '')}-0001` }];
  let used = 0;
  b.ledger = SEED_USES.map(([agent, task, wsId, ws, product, project, cr, d], i) => {
    used += cr;
    return { id: `lg_seed${i}`, at: ago(d, 10 + (i % 7)), kind: 'use', agent, task, wsId, ws, product, projectId: null, project, reserved: cr, charged: cr, jobStatus: 'done', settle: 'full' };
  }).reverse();
  b.credits.used = Math.min(used, b.credits.base);
  return b;
}

// ---------- 저장 (이 브라우저) ----------
const LS = 'krill-billing';
export function loadBilling(prefs) {
  try {
    const v = JSON.parse(localStorage.getItem(LS) || 'null');
    if (v && v.plan && v.credits) return { ...freshBilling(v.plan), ...v, reserved: v.reserved || {}, settled: v.settled || {} };
  } catch (e) { /* noop */ }
  if (prefs?.onbDone && prefs?.plan) return migratedBilling(prefs.plan === 'enterprise' ? 'team' : prefs.plan);
  return freshBilling('free');
}
export function saveBilling(b) {
  try { localStorage.setItem(LS, JSON.stringify({ ...b, ledger: (b.ledger || []).slice(0, 300), payments: (b.payments || []).slice(0, 100) })); } catch (e) { /* noop */ }
}
export function clearBilling() { try { localStorage.removeItem(LS); } catch (e) { /* noop */ } }
export const newId = uid;
export const nowStamp = () => iso(new Date());
// 업그레이드 결제 예정 금액: Free → 유료는 바로 한 달 요금, 유료 → 상위는 남은 기간만큼 차액
export function upgradeQuote(b, toId, now = new Date()) {
  const from = planDef(b.plan);
  const to = planDef(toId);
  if (from.price === 0) return { amount: to.price, credits: to.credits, prorated: false, days: 30 };
  const end = new Date(b.renewAt);
  const days = Math.max(1, Math.ceil((end - now) / 86400000));
  const amount = Math.round(((to.price - from.price) * Math.min(days, 30)) / 30 / 10) * 10;
  return { amount: Math.max(0, amount), credits: to.credits - from.credits, prorated: true, days };
}
