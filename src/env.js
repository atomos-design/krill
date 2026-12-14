// 업무 환경 설정 — 처음 사용하는 사용자가 Master AI와 대화하며 업체 · 광고 계정 · 목표 · 실행 권한을 준비해요.
// 모든 연결은 화면 안에서만 동작해요. 실제 광고 매체에 로그인하거나 계정 정보를 받지 않아요.
import { WORKSPACES, PRODUCTS, wsById, allWorkspaces, allProducts, masterWs, masterProductsOf, wsByBrand } from './workspaces.js';
import { ACCOUNT_UNIVERSE, PLATFORM_META, CREATIVES } from './data.js';
import { planDef } from './billing.js';
import { connsOf } from './plugins.js';
import { syncedOf, sum, rowsIn, rangeOf, goalOf, acctOf } from './perf.js';
import { normWork } from './autonomy.js';

const LS_ENV = 'krill-env';

// ---------- 업무 목적 ----------
export const PURPOSES = [
  { id: 'setup', label: '광고를 자동으로 세팅하고 싶어요.', short: '광고 자동 세팅', re: /(세팅|셋팅|집행|광고\s*운영|광고를?\s*(돌|켜|올))/ },
  { id: 'perf', label: '광고 성과를 분석하고 관리하고 싶어요.', short: '성과 분석 · 관리', re: /(성과|효율|roas|cpa|매출|전환율|광고비가?\s*(아깝|새))/i },
  { id: 'creative', label: '새로운 광고 소재를 만들고 싶어요.', short: '광고 소재 제작', re: /(소재|콘텐츠|영상|이미지|카피|상세\s*페이지|배너)/ },
  { id: 'research', label: '경쟁사 광고와 마케팅 트렌드를 조사하고 싶어요.', short: '경쟁사 · 트렌드 조사', re: /(경쟁사|트렌드|조사|벤치마크|시장|요즘\s*광고)/ },
  { id: 'multi', label: '여러 업체의 마케팅을 관리하고 싶어요.', short: '여러 업체 관리', re: /(여러\s*업체|업체들|대행|클라이언트|고객사|여러\s*브랜드)/ },
  { id: 'all', label: '마케팅 업무 전반을 맡기고 싶어요.', short: '마케팅 업무 전반', re: /(전반|전부|다\s*맡|모두|몽땅|알아서\s*다)/ },
];
export const purposeById = (id) => PURPOSES.find((p) => p.id === id) || null;
export function parsePurposes(text) {
  const t = String(text || '');
  return PURPOSES.filter((p) => p.re.test(t)).map((p) => p.id);
}
// 목적에 따라 꼭 필요한 설정이 달라요 (나머지는 선택 사항)
export function requiredOf(purposes) {
  const p = new Set(purposes && purposes.length ? purposes : ['all']);
  const any = (...ids) => p.has('all') || ids.some((i) => p.has(i));
  return { biz: true, ads: any('setup', 'perf', 'multi'), data: any('setup', 'perf', 'multi'), goal: any('setup', 'perf', 'multi'), spend: any('setup', 'multi') };
}

// ---------- 진행 단계 · 상태 ----------
export const ENV_STEPS = [
  { id: 'biz', label: '업체 및 제품 등록' },
  { id: 'ads', label: '광고 계정 연결' },
  { id: 'data', label: '성과 데이터 확보' },
  { id: 'goal', label: '광고 운영 목표 설정' },
  { id: 'spend', label: '광고비 및 실행 권한 설정' },
];
export const STEP_ST = {
  need: { label: '설정 필요', tone: 'neutral' },
  checking: { label: '확인 중', tone: 'info' },
  done: { label: '설정 완료', tone: 'success' },
  optional: { label: '선택 사항', tone: 'muted' },
  skipped: { label: '건너뜀', tone: 'muted' },
  more: { label: '추가 확인 필요', tone: 'warning' },
};

export const ENV_INIT = () => ({
  status: 'idle', purposes: [], purposeText: '', ws: [], products: [], skip: {}, busy: null, goal: null, spendOk: false, spendSet: false,
  dataChecked: false, collect: null, plugAsked: false, sources: [], startedAt: null, doneAt: null, barOpen: false, barHidden: false,
});
// 숙련된 사용자 · 예전에 쓰던 사용자: 업무 환경이 이미 준비돼 있어요
export const ENV_DONE = () => ({ ...ENV_INIT(), status: 'done', legacy: true });
export function loadEnv() {
  try { const v = JSON.parse(localStorage.getItem(LS_ENV) || 'null'); if (v && typeof v === 'object') return { ...ENV_INIT(), ...v, skip: v.skip || {} }; } catch (e) { /* noop */ }
  return null;
}
export function saveEnv(e) { try { localStorage.setItem(LS_ENV, JSON.stringify(e)); } catch (err) { /* noop */ } }
export function clearEnv() { try { localStorage.removeItem(LS_ENV); } catch (e) { /* noop */ } }
export const envActive = (S) => !!S.env && !S.env.legacy && S.prefs?.startMode === 'new';

// ---------- 연결된 광고 계정 ----------
export const connectedAccts = (S) => (S.platforms || []).flatMap((p) => (p.status === 'connected' ? p.accounts.map((a) => ({ ...a, platform: p.id })) : []));
export const acctWhere = (S, id) => connectedAccts(S).find((a) => a.id === id) || null;
// 계정이 연결될 업체 제안: 등록된 업체 → 아직 등록하지 않은 같은 이름의 업체 순서로 찾아요
export function suggestWs(a) {
  const on = wsByBrand(a.brand);
  if (on) return { wsId: on.id, register: false, sure: true };
  const m = allWorkspaces().find((w) => !w.tag && (w.name === a.brand || (w.prevNames || []).includes(a.brand)));
  if (m) return { wsId: m.id, register: true, sure: true };
  return { wsId: null, register: false, sure: false };
}
export const universeOf = (platformId) => ACCOUNT_UNIVERSE[platformId] || [];
export const API_PERM = { write: '조회 · 광고 관리', read: '조회만' };
export const ACCT_ST = { active: '운영 중', disabled: '운영 중지', expired: '연결 만료' };

// 매체별 전환 추적 · 데이터 환경 (연결 후 Flow가 확인한 결과)
const DATA_ENV = {
  act_meta_1: { tracking: 'ok', trackName: 'Meta Pixel · 데이터 세트', catalog: true },
  act_meta_2: { tracking: 'ok', trackName: 'Meta Pixel · 데이터 세트', catalog: false },
  act_meta_3: { tracking: 'none', trackName: 'Meta Pixel', catalog: false },
  act_meta_4: { tracking: 'ok', trackName: 'Meta Pixel · 데이터 세트', catalog: true },
  act_meta_5: { tracking: 'ok', trackName: 'Meta Pixel · 데이터 세트', catalog: false },
  act_meta_6: { tracking: 'ok', trackName: 'Meta Pixel · 데이터 세트', catalog: false },
  act_meta_9: { tracking: 'none', trackName: 'Meta Pixel', catalog: false },
  act_g_1: { tracking: 'none', trackName: 'Google Ads 전환 이벤트', catalog: false },
  act_g_9: { tracking: 'ok', trackName: 'Google Ads 전환 이벤트', catalog: false },
  act_tt_1: { tracking: 'none', trackName: 'TikTok Pixel', catalog: false },
  act_tt_2: { tracking: 'ok', trackName: 'TikTok Pixel', catalog: false },
  act_nv_1: { tracking: 'ok', trackName: '네이버 전환 추적', catalog: false },
};
export function dataCheck(S, a) {
  const env = DATA_ENV[a.id] || { tracking: 'none', trackName: '전환 추적', catalog: false };
  const camps = syncedOf(a.id);
  const ownCr = CREATIVES.filter((c) => c.source === 'own' && c.accountId === a.id).length;
  const live = camps.filter((c) => (c.status || 'active') === 'active' && c.pausedAt == null).length;
  const ga = connsOf(S.plug, 'ga').some((c) => c.status === 'connected');
  const cafe = connsOf(S.plug, 'cafe24').some((c) => c.status === 'connected') || (S.env?.sources || []).some((x) => x.src === 'cafe24');
  const expired = a.conn === 'expired';
  return {
    id: a.id, name: a.name, platform: a.platform, campaigns: camps.length, live, creatives: ownCr, spend: camps.length > 0, conv: camps.length > 0 && env.tracking === 'ok',
    revenue: camps.length > 0 && env.tracking === 'ok', tracking: env.tracking, trackName: env.trackName, catalog: env.catalog, ga, sales: cafe, tz: 'Asia/Seoul (GMT+9)', expired,
    noData: camps.length === 0,
  };
}
export const dataChecks = (S) => connectedAccts(S).map((a) => dataCheck(S, a));
export const hasPerfData = (S) => dataChecks(S).some((d) => !d.noData && !d.expired);

// ---------- 판매 사이트 · 제품 정보 찾기 ----------
const URL_RE = /(?:https?:\/\/)?(?:www\.)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9-]+)+)(\/[^\s,]*)?/gi;
export function findUrls(text) {
  const out = [];
  String(text || '').replace(URL_RE, (m, host, path) => { if (/\.[a-z]{2,}$/i.test(host)) out.push({ raw: m, host: host.toLowerCase(), path: (path || '').replace(/\/+$/, '') }); return m; });
  return out;
}
const hostOf = (u) => String(u || '').replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0].toLowerCase();
const pathOf = (u) => `/${String(u || '').replace(/^https?:\/\//i, '').split('/').slice(1).join('/')}`.replace(/\/+$/, '');
const titleOf = (host) => { const b = host.split('.')[0].replace(/[-_]+/g, ' '); return b.replace(/\b\w/g, (c) => c.toUpperCase()); };
// 주소 하나 → 찾은 업체 · 제품 후보
export function lookupUrl(u) {
  const host = u.host.replace(/^www\./, '');
  const prod = allProducts().find((p) => !p.tag && p.landingUrl && hostOf(p.landingUrl) === host && u.path && pathOf(p.landingUrl) === u.path);
  if (prod) return { kind: 'product', wsId: prod.ws, productIds: [prod.id], host, url: `https://${host}${u.path}` };
  const ws = allWorkspaces().find((w) => !w.tag && hostOf(w.siteUrl) === host) || masterWs(allProducts().find((p) => !p.tag && hostOf(p.landingUrl) === host)?.ws);
  if (ws) return { kind: 'site', wsId: ws.id, productIds: masterProductsOf(ws.id).filter((p) => !p.tag).map((p) => p.id), host, url: `https://${host}${u.path || ''}`, deep: !!u.path };
  return { kind: 'unknown', host, url: `https://${host}${u.path || ''}`, name: titleOf(host) };
}
// 업체 이름으로 말했을 때 (예: '루미에르랩 운영해요')
export function lookupNames(text) {
  return allWorkspaces().filter((w) => !w.tag && w.re && w.re.test(text)).map((w) => ({ kind: 'site', wsId: w.id, productIds: masterProductsOf(w.id).filter((p) => !p.tag).map((p) => p.id), host: hostOf(w.siteUrl), url: w.siteUrl, byName: true }));
}
// 카페24에 연결하면 찾는 쇼핑몰
export const CAFE24_STORES = ['ws_lumiere', 'ws_greenday'];
const ASSET_N = (wsId) => CREATIVES.filter((c) => c.source === 'own' && masterWs(wsId) && c.brand === masterWs(wsId).name).length;
// 확인 카드에 보여 줄 후보 (업체 + 제품)
export function candOf(S, look, src) {
  if (look.kind === 'unknown') {
    return { key: `u_${look.host}`, kind: 'new', wsId: null, name: look.name, siteUrl: look.url, cat: '기타', host: look.host, src, products: [], assets: 0, fail: true, dup: false };
  }
  const w = masterWs(look.wsId);
  const dup = (S.env?.ws || []).includes(w.id);
  return {
    key: `w_${w.id}`, kind: 'mock', wsId: w.id, name: w.name, siteUrl: w.siteUrl, cat: w.cat, host: look.host, src, assets: ASSET_N(w.id), dup, deep: !!look.deep, byName: !!look.byName,
    products: look.productIds.map((id) => {
      const p = allProducts().find((x) => x.id === id);
      const on = (S.env?.products || []).includes(id);
      return { key: id, id, name: p.name, price: p.price, spec: p.spec, appeals: p.appeals, status: p.status, cat: p.cat, pick: !on, dup: on };
    }),
  };
}
// 같은 업체를 두 번 넣지 않도록 후보를 합쳐요
export function mergeCands(list) {
  const out = [];
  for (const c of list) {
    const hit = out.find((x) => x.key === c.key);
    if (!hit) { out.push(c); continue; }
    for (const p of c.products) if (!hit.products.some((x) => x.key === p.key)) hit.products.push(p);
  }
  return out;
}

// ---------- 목표 ----------
export const GOAL_TYPES = [
  { id: 'sales', label: '구매 전환 및 매출 확대' },
  { id: 'efficiency', label: '광고 효율 개선' },
  { id: 'profit', label: '순이익 및 수익성 개선' },
  { id: 'acquire', label: '신규 고객 확보' },
  { id: 'brand', label: '브랜드 인지도 확대' },
  { id: 'test', label: '신규 제품 테스트' },
  { id: 'ai', label: 'AI가 운영 방향 제안하기' },
];
export const goalLabel = (id) => GOAL_TYPES.find((g) => g.id === id)?.label || id;
// 목표에 따라 묻는 값이 달라요 (모르면 비워 두고 AI 제안을 받아요)
export function goalFields(types) {
  const t = new Set(types || []);
  const f = ['targetRoas', 'targetCpa'];
  if (t.has('sales')) f.push('targetRevenue', 'targetPurchases');
  if (t.has('acquire')) f.push('targetNewCustomers');
  if (t.has('profit')) f.push('margin');
  return f;
}
export const GOAL_FIELD_META = {
  targetRoas: { label: '목표 ROAS', unit: '%' }, targetCpa: { label: '목표 CPA', unit: '원' }, targetRevenue: { label: '목표 매출 (월)', unit: '원' },
  targetPurchases: { label: '목표 구매 전환 수 (월)', unit: '건' }, targetNewCustomers: { label: '목표 신규 고객 수 (월)', unit: '명' }, margin: { label: '제품 평균 마진', unit: '%' },
};
const r10 = (n) => Math.round(n / 10) * 10;
const r100 = (n) => Math.round(n / 100) * 100;
// 기존 성과가 있으면 최근 30일 성과로, 없으면 업종 기본값으로 목표 초안을 만들어요
export function proposeGoals(S) {
  const ws = WORKSPACES.map((w) => w.id);
  const r = rangeOf('30');
  const t = ws.length ? sum(rowsIn(S, r, {})) : null;
  if (t && t.spend && t.roas) {
    return {
      basis: 'data', note: `최근 30일 실제 성과(ROAS ${Math.round(t.roas)}% · CPA ${Math.round(t.cpa || 0).toLocaleString('ko-KR')}원) 기준`,
      targetRoas: r10(t.roas * 1.1), targetCpa: r100((t.cpa || 0) * 0.92), targetPurchases: Math.round(t.purchases * 1.1), cur: { roas: Math.round(t.roas), cpa: Math.round(t.cpa || 0) },
    };
  }
  const g = goalOf(S, ws[0] || 'ws_none');
  return { basis: 'default', note: '아직 광고 성과가 없어 업종 기본값으로 만든 초안이에요', targetRoas: g.targetRoas, targetCpa: g.targetCpa };
}
// 마진을 알 때만 손익분기 ROAS를 계산해요 (원가 · 수수료 정보 없이 임의로 계산하지 않아요)
export const breakEvenOf = (margin) => (Number(margin) > 0 ? Math.round(10000 / Number(margin)) : null);

// ---------- 플러그인 제안 ----------
export function pluginSuggest(S) {
  const p = new Set(S.env?.purposes?.length ? S.env.purposes : ['all']);
  const any = (...ids) => p.has('all') || ids.some((i) => p.has(i));
  const on = (id) => connsOf(S.plug, id).some((c) => c.status === 'connected');
  const out = [];
  const add = (id, why) => { if (!on(id) && !out.some((x) => x.id === id)) out.push({ id, why }); };
  if (any('perf', 'setup')) add('ga', '유입 및 구매 전환 데이터 분석');
  if (any('perf', 'multi')) add('atms', '광고 성과 및 위닝 소재 분석');
  if (any('perf', 'setup') && !(S.env?.sources || []).some((x) => x.src === 'cafe24')) add('cafe24', '제품 및 판매 데이터 수집');
  if (any('creative')) { add('gdrive', '제품 이미지 및 브랜드 자산 활용'); add('figma', '디자인 자산 및 브랜드 가이드 확인'); }
  if (any('multi')) add('slack', '업무 및 성과 브리핑 공유');
  if (S.env?.goal?.types?.includes('profit')) add('sheets', '제품 정보 및 비용 데이터 활용');
  if (p.has('all')) add('notion', '기존 기획안 및 업무 기록 활용');
  return out.slice(0, 4);
}

// ---------- 단계별 상태 ----------
export function stepStates(S) {
  const e = S.env || ENV_INIT();
  const req = requiredOf(e.purposes);
  const ac = connectedAccts(S);
  const w = normWork(S.prefs || {});
  const st = {};
  st.biz = e.ws.length ? 'done' : e.busy === 'biz' ? 'checking' : e.skip.biz ? 'skipped' : req.biz ? 'need' : 'optional';
  const bad = ac.filter((a) => a.conn === 'expired' || (a.wsId && !wsById(a.wsId)));
  st.ads = ac.length ? (bad.length ? 'more' : 'done') : e.busy === 'ads' ? 'checking' : e.skip.ads ? 'skipped' : req.ads ? 'need' : 'optional';
  if (!ac.length) st.data = e.skip.ads ? 'skipped' : req.data ? 'need' : 'optional';
  else if (e.busy === 'data' || !e.dataChecked) st.data = 'checking';
  else { const d = dataChecks(S); st.data = d.some((x) => !x.noData && !x.expired) ? (d.some((x) => x.tracking !== 'ok' || x.expired) ? 'more' : 'done') : 'more'; }
  st.goal = e.goal ? 'done' : e.skip.goal ? 'skipped' : req.goal ? 'need' : 'optional';
  const write = ac.some((a) => a.perm === 'write' && a.conn !== 'expired');
  const costDone = !S.prefs?.costSkipped || e.spendSet;
  st.spend = !costDone ? (e.skip.spend ? 'skipped' : req.spend ? 'need' : 'optional') : (w.adSpend === 'auto' && write && !e.spendOk ? 'more' : 'done');
  return st;
}
export const stepDoneN = (st) => Object.values(st).filter((x) => x === 'done').length;

// ---------- 업무별 실행 가능 상태 ----------
export function readiness(S) {
  const e = S.env || ENV_INIT();
  const hasProd = PRODUCTS.length > 0;
  const ac = connectedAccts(S).filter((a) => a.conn !== 'expired');
  const write = ac.some((a) => a.perm === 'write');
  const perf = hasPerfData(S);
  const goal = !!e.goal || e.legacy;
  const plan = planDef(S.bill?.plan);
  const w = normWork(S.prefs || {});
  const costDone = !S.prefs?.costSkipped || e.spendSet;
  const margin = Number(e.goal?.margin) > 0;
  const research = hasProd || (e.purposes || []).includes('research');
  const row = (id, label, ok, need, prompt) => ({ id, label, ok, need: ok ? '' : need, prompt });
  return [
    row('research', '경쟁사 광고 탐색', research, '조사할 제품이나 업종', '경쟁사 광고 찾아줘'),
    row('insight', '마케팅 인사이트 제공', hasProd, '제품 정보', '우리 제품에 맞는 광고 전략을 찾아줘'),
    row('strategy', '광고 전략 기획', hasProd && goal, !hasProd ? '제품 정보' : '운영 목표', '우리 제품에 맞는 광고 전략을 찾아줘'),
    row('creative', '광고 소재 제작', hasProd, '제품 정보', '신규 광고 소재 제작하기'),
    row('perf', '기존 광고 성과 분석', perf, !ac.length ? '광고 계정 연결' : '성과 데이터', '기존 광고 성과 분석하기'),
    row('improve', '광고 개선 제안', perf && goal, !perf ? '기존 광고 데이터' : '목표 성과', '효율이 낮은 광고 개선하기'),
    row('draft', '광고 세팅 초안', hasProd, '제품 정보', '이번 주 광고 캠페인을 준비해 줘'),
    row('create', '실제 광고 생성', hasProd && write, !hasProd ? '제품 정보' : '광고 관리 권한이 있는 계정', '이번 주 광고 캠페인을 준비해 줘'),
    row('run', '실제 광고 집행', hasProd && write && costDone && plan.autoSpend, !write ? '광고 관리 권한이 있는 계정' : !costDone ? '광고비 사용 범위' : `${plan.name} 플랜은 자동 집행 미지원`, '이번 주 광고 캠페인을 준비해 줘'),
    row('profit', '수익성 분석', perf && margin, !perf ? '광고 성과' : '제품별 비용 데이터', null),
    row('auto', '자동 성과 개선', perf && goal && write && w.mode === 'auto', !perf ? '성과 데이터' : !goal ? '운영 목표' : !write ? '실행 권한' : '알아서 진행하기 설정', null),
  ];
}
