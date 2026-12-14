// 광고 성과 공통 데이터 — 광고 라이브러리 · 성과 관리 · 브리핑 · 채팅이 모두 여기 값을 써요.
// 광고 계정(ATMS · Meta · Google)에서 받은 캠페인 × 소재 × 일자 단위 원본을 모아 두고, 비율 지표는 합계에서 다시 계산해요.
import { CREATIVES, DATA_TODAY } from './data.js';
import { WORKSPACES, wsById, wsByBrand, wsOfAcct } from './workspaces.js';
import { pad, daysBetween } from './utils.js';

const LS_PERF = 'krill-perf';
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd = (s) => { let t = hash(s) + 0x6d2b79f5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayAdd = (key, n) => { const [y, m, d] = key.split('-').map(Number); return keyOf(new Date(y, m - 1, d + n)); };
const diffDays = (a, b) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((new Date(y1, m1 - 1, d1) - new Date(y2, m2 - 1, d2)) / 86400000); };

// ---------- 자사 소재 추가 (디트론 · 정성곳간 · 그린데이) ----------
const MORE_OWN = [
  { id: 'o5', source: 'own', accountId: 'act_meta_4', brand: '디트론', title: '카샴푸 · 거품 1분 시연', platform: 'Meta', category: '카케어', format: '영상', ratio: '9:16', duration: 20, registeredAt: '2026-10-30', activeDays: 45, variants: 3, scene: 'cleaning', palette: { bg: '#e3edf7', bg2: '#c8dbef', obj: '#ffffff', accent: '#1f5fa8', ink: '#0f2540' }, hook: ['세차 1분,', '거품이 다 해요'], landingUrl: 'https://detron.example.com/shampoo', primaryText: '풍성한 거품이 오염을 감싸서 스크래치 걱정 없이 닦여요.', cta: '구매하기',
    analysis: { summary: '거품이 오염을 녹여내는 과정을 근접 촬영으로 보여 주는 시연형 영상이에요.', appeals: [{ t: '사용 편의성', d: '"1분"으로 세차 시간을 구체적으로 제시해요.' }, { t: '제품 기능', d: '거품 클로즈업으로 세정력을 보여줘요.' }], structure: [{ s: 0, e: 4, t: '오염된 차량', d: '먼지 낀 보닛 클로즈업' }, { s: 4, e: 14, t: '거품 시연', d: '분사 후 오염이 흘러내림' }, { s: 14, e: 20, t: '제품과 혜택', d: '용량 대비 가격' }], hooks: ['오염된 보닛을 손가락으로 쓸어내는 첫 장면'], cta: { text: '구매하기', d: '용량 대비 가격 문구와 함께 노출돼요.' }, tone: '선명한 블루 톤' } },
  { id: 'o6', source: 'own', accountId: 'act_meta_4', brand: '디트론', title: '아로마 프리워시 · 첫 세차 루틴', platform: 'Meta', category: '카케어', format: '이미지', ratio: '1:1', registeredAt: '2026-12-12', activeDays: 2, variants: 1, scene: 'cleaning', palette: { bg: '#eef3e6', bg2: '#d8e6c6', obj: '#ffffff', accent: '#4f7a28', ink: '#1f3010' }, hook: ['향까지 깨끗하게,', '프리워시 루틴'], landingUrl: 'https://detron.example.com/prewash', primaryText: '본 세차 전에 뿌려 두면 오염이 쉽게 불어요.', cta: '자세히 보기',
    analysis: { summary: '제품 단독 컷에 사용 순서를 짧게 적은 정보형 이미지예요.', appeals: [{ t: '제품 차별점', d: '아로마 향을 강조해요.' }, { t: '사용 편의성', d: '뿌리고 기다리면 되는 루틴을 보여줘요.' }], structure: [{ s: 0, e: 0, t: '단일 이미지', d: '제품 + 3단계 루틴' }], hooks: ['"향까지 깨끗하게" 헤드라인'], cta: { text: '자세히 보기', d: '상세페이지로 이동해요.' }, tone: '산뜻한 그린 톤' } },
  { id: 'o7', source: 'own', accountId: 'act_meta_5', brand: '정성곳간', title: '사골곰탕 · 18시간 고아낸 맛', platform: 'Meta', category: '식품', format: '이미지', ratio: '4:5', registeredAt: '2026-11-08', activeDays: 36, variants: 4, scene: 'food', palette: { bg: '#f5ede2', bg2: '#e8d7bf', obj: '#fffaf2', accent: '#8a4b1c', ink: '#33200e' }, hook: ['18시간 고아낸', '진한 사골곰탕'], landingUrl: 'https://jsg.example.com/gomtang', primaryText: '국내산 사골만 18시간 고아 국물이 진해요. 데우기만 하면 한 끼 완성.', cta: '구매하기',
    analysis: { summary: '김이 오르는 곰탕 한 그릇과 원재료를 함께 보여 주는 정보형 이미지예요.', appeals: [{ t: '신뢰 및 전문성', d: '"18시간"으로 정성을 수치로 보여줘요.' }, { t: '원재료', d: '국내산 사골을 강조해요.' }], structure: [{ s: 0, e: 0, t: '단일 이미지', d: '완성된 한 그릇 + 원재료' }], hooks: ['"18시간" 수치 헤드라인'], cta: { text: '구매하기', d: '묶음 할인 문구와 함께 노출돼요.' }, tone: '따뜻한 브라운 톤' } },
  { id: 'o8', source: 'own', accountId: 'act_meta_2', brand: '그린데이', title: '오트 그래놀라 · 3종 비교', platform: 'Meta', category: '식품', format: '카루셀', ratio: '1:1', slides: 3, registeredAt: '2026-12-02', activeDays: 12, variants: 2, scene: 'food', palette: { bg: '#f3efe0', bg2: '#e3dcbf', obj: '#fffdf4', accent: '#6b7f1d', ink: '#2c3010' }, hook: ['어떤 맛이', '내 아침에 맞을까'], landingUrl: 'https://greenday.example.com/granola', primaryText: '오리지널 · 초코 · 베리 3가지 맛을 비교해 보세요.', cta: '구매하기',
    analysis: { summary: '세 가지 맛을 한 장씩 비교하는 카루셀이에요.', appeals: [{ t: '제품 비교', d: '맛별 특징을 나란히 보여줘요.' }, { t: '가격 혜택', d: '3종 세트 할인을 마지막 장에 넣었어요.' }], structure: [{ s: 0, e: 0, t: '카루셀 3장', d: '맛별 1장씩' }], hooks: ['"어떤 맛이 내 아침에 맞을까" 질문'], cta: { text: '구매하기', d: '3종 세트 할인과 함께 노출돼요.' }, tone: '밝은 크림 톤' } },
];
MORE_OWN.forEach((c) => { if (!CREATIVES.some((x) => x.id === c.id)) CREATIVES.push(c); });

// ---------- 콘텐츠 분석 태그 (Cloud가 분석한 소재만) ----------
export const TAG_GROUPS = [['type', '콘텐츠 유형'], ['appeal', '핵심 소구점'], ['hook', '후킹 방식'], ['proof', '구매 설득 방식']];
const T = (type, appeal, hook, proof, pain, target) => ({ type, appeal, hook, proof, pain, target });
const TAGS = {
  o1: T(['비포·애프터'], ['고객 고민 해결', '제품 차별점'], ['결과 강조'], ['수치 및 데이터'], '칙칙한 피부 톤과 잡티', '피부 톤 고민이 있는 20~30대'),
  o2: T(['제품 시연'], ['제품 기능'], ['상황 공감'], ['실제 사용 장면'], '건조한 겨울 피부', '보습 루틴을 찾는 20~40대'),
  o3: T(['제품 비교'], ['제품 차별점', '가격 혜택'], ['혜택 강조'], ['제품 기능 비교'], '어떤 제품이 맞을지 모르는 고민', '세트 구매를 고민하는 기존 고객'),
  o4: T(['스토리텔링'], ['사용 편의성'], ['상황 공감'], ['실제 사용 장면'], '바쁜 아침 끼니', '출근 전 간편식을 찾는 직장인'),
  o5: T(['제품 시연'], ['사용 편의성', '제품 기능'], ['결과 강조'], ['실제 사용 장면'], '세차 시간과 스크래치 걱정', '셀프 세차를 하는 30~40대'),
  o6: T(['정보 전달형'], ['제품 차별점'], ['혜택 강조'], ['제품 기능 비교'], '본 세차 전 오염 불림', '세차 루틴을 만들고 싶은 입문자'),
  o7: T(['정보 전달형'], ['신뢰 및 전문성'], ['결과 강조'], ['수치 및 데이터'], '집에서 진한 국물 내기 어려움', '간편식을 찾는 1~2인 가구'),
  o8: T(['제품 비교'], ['제품 차별점', '가격 혜택'], ['질문형'], ['제품 기능 비교'], '어떤 맛을 고를지 고민', '그래놀라를 처음 사는 고객'),
  e1: T(['UGC', '사용 후기'], ['고객 고민 해결'], ['문제 제기'], ['고객 후기'], '붉은기', '민감 피부 20대'),
  e2: T(['정보 전달형'], ['제품 기능'], ['혜택 강조'], ['수치 및 데이터'], '영양제를 여러 개 챙기는 번거로움', '건강 관리를 시작하는 30대'),
  e3: T(['브랜드 홍보'], ['감성적 가치'], ['상황 공감'], ['실제 사용 장면'], '겨울 출근룩 고민', '출근룩을 찾는 직장인'),
  e4: T(['비포·애프터', '스토리텔링'], ['고객 고민 해결'], ['경험 공유'], ['고객 후기'], '편식하는 반려견', '반려견 보호자'),
  e5: T(['스토리텔링'], ['감성적 가치'], ['상황 공감'], ['실제 사용 장면'], '좁은 방 정리', '1인 가구'),
  e6: T(['제품 시연'], ['제품 기능'], ['호기심 유발'], ['실제 사용 장면'], '오래 걸으면 아픈 발', '출퇴근이 긴 직장인'),
  e7: T(['정보 전달형'], ['제품 기능'], ['결과 강조'], ['수치 및 데이터'], '당 섭취 걱정', '식단 관리 중인 30~40대'),
  e8: T(['브랜드 홍보'], ['감성적 가치'], ['상황 공감'], ['실제 사용 장면'], '잠들기 어려운 밤', '휴식 루틴을 찾는 직장인'),
  e10: T(['제품 시연'], ['제품 차별점'], ['호기심 유발'], ['실제 사용 장면'], '마스크에 묻어나는 메이크업', '데일리 메이크업 20대'),
  e11: T(['정보 전달형'], ['제품 기능'], ['결과 강조'], ['수치 및 데이터'], '운동 후 단백질 보충', '운동하는 20~30대'),
  // e9 · e12는 아직 분석 전이에요 (AI 소재 분석을 실행하면 생겨요)
  e9: T(['제품 시연'], ['사용 편의성'], ['문제 제기'], ['실제 사용 장면'], '찌든 주방 기름때', '살림을 하는 30~40대'),
  e12: T(['스토리텔링'], ['감성적 가치'], ['상황 공감'], ['고객 후기'], '뒤척이는 밤', '수면 질을 높이고 싶은 직장인'),
};
const PENDING = ['e9', 'e12'];
export const tagsOf = (id, analyzed = {}) => (PENDING.includes(id) && !analyzed[id] ? null : TAGS[id] || null);
export const topTags = (id, analyzed) => { const t = tagsOf(id, analyzed); return t ? [t.type[0], t.appeal[0]].filter(Boolean).slice(0, 2) : null; };
export const allTagValues = (group) => [...new Set(Object.values(TAGS).flatMap((t) => t[group] || []))];

// ---------- 외부 광고: 공개 정보로 본 운영 신호 (실제 성과 아님) ----------
// 판정 기준 (설정값) — 신규 관찰: 최초 관찰 후 14일 이내 · 장기 게재: 확인된 게재 기간 30일 이상
// 관련 소재 수는 원본 광고를 포함한 같은 광고의 변형 수예요. 소재 확장은 그 수가 expandMin 이상일 때예요.
export const SIGNAL_RULES = { newDays: 14, longDays: 30, expandMin: 4, repeatMin: 2 };
// 신호 색은 성과의 좋고 나쁨이 아니라 광고 특징을 구분하는 용도예요
export const SIGNAL_META = {
  new: { label: '신규 관찰', color: '#537EB9', icon: 'sparkles' },
  expand: { label: '소재 확장', color: '#8A72B5', icon: 'layers' },
  long: { label: '장기 게재', color: '#438F83', icon: 'calendar' },
  repeat: { label: '반복 활용', color: '#B28B51', icon: 'repeat' },
  multi: { label: '멀티채널 활용', color: '#6B7280', icon: 'radio' },
};
export const EXT_SIGNALS = ['new', 'expand', 'long', 'repeat', 'multi'].map((k) => [k, SIGNAL_META[k].label]);
const sameBrand = (c) => CREATIVES.filter((x) => x.source === 'external' && x.brand === c.brand);
// 최초 관찰일(라이브러리 등록일) 기준 경과일 — 실제 광고 집행 시작일과 달라요
export const observedDays = (c) => (c.registeredAt ? daysBetween(c.registeredAt, DATA_TODAY) : null);
// 확인된 반복 활용 횟수: 같은 소재의 재게재 기록, 없으면 같은 브랜드의 유사 소재 수
export const reuseCount = (c) => Math.max(c.reruns || 0, sameBrand(c).length >= 2 ? sameBrand(c).length : 0);
// 운영 데이터가 충분한지 (게재 기간 · 관련 소재 수를 확인했는지)
export const extDataOk = (c) => c.activeDays != null && c.variants != null;
export function extSignals(c) {
  const R = SIGNAL_RULES;
  const s = [];
  const od = observedDays(c);
  if (od != null && od <= R.newDays) s.push('new');
  if (c.variants != null && c.variants >= R.expandMin) s.push('expand');
  if (c.activeDays != null && c.activeDays >= R.longDays) s.push('long');
  if (reuseCount(c) >= R.repeatMin) s.push('repeat');
  if (new Set(sameBrand(c).map((x) => x.platform)).size >= 2) s.push('multi');
  return s;
}
export const signalLabel = (id) => SIGNAL_META[id]?.label || id;

// ---------- 광고 목적 ----------
export const OBJECTIVES = {
  sales: { label: '구매 전환', main: 'roas', subs: ['cpa', 'purchases'] },
  traffic: { label: '트래픽 유입', main: 'cpc', subs: ['ctr', 'clicks'] },
  leads: { label: '리드 확보', main: 'cpl', subs: ['leads'] },
  awareness: { label: '브랜드 인지도', main: 'cpm', subs: ['reach', 'freq'] },
};
export const METRIC = {
  revenue: { label: '광고 전환 매출', unit: 'won', good: 'up' }, spend: { label: '광고비', unit: 'won', good: 'flat' }, roas: { label: 'ROAS', unit: '%', good: 'up' },
  purchases: { label: '구매 전환', unit: '건', good: 'up' }, cpa: { label: 'CPA', unit: 'won', good: 'down' }, ctr: { label: 'CTR', unit: '%', good: 'up' },
  cpc: { label: 'CPC', unit: 'won', good: 'down' }, clicks: { label: '클릭', unit: '회', good: 'up' }, impressions: { label: '노출', unit: '회', good: 'up' }, freq: { label: '노출 빈도', unit: '회', good: 'flat' }, cpm: { label: 'CPM', unit: 'won', good: 'down' },
};
export const fmtMetric = (k, v) => {
  if (v == null || Number.isNaN(v)) return '미확인';
  const u = METRIC[k]?.unit;
  if (u === 'won') return `${Math.round(v).toLocaleString('ko-KR')}원`;
  if (u === '%') return `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}%`;
  if (k === 'freq') return `${(Math.round(v * 10) / 10).toFixed(1)}회`;
  return `${Math.round(v).toLocaleString('ko-KR')}${u || ''}`;
};

// ---------- 운영 데이터가 있는 캠페인 (광고 계정 동기화) ----------
// id가 S.campaigns에 있으면 이름 · 상태는 그쪽을 따라요. trend: 최근 14일 흐름
const SYNCED = [
  { id: 'cp1', accountId: 'act_meta_1', wsId: 'ws_lumiere', productId: 'np3', platform: 'Meta', objective: 'sales', spend: 80000, aov: 32000, ctr: 1.7, cvr: 0.046, freq: 1.7, start: -40, ads: [{ cr: 'o2', w: 1, trend: 'stable' }] },
  { id: 'cp2', accountId: 'act_meta_1', wsId: 'ws_lumiere', productId: 'np4', platform: 'Meta', objective: 'sales', spend: 110000, aov: 35000, ctr: 2.4, cvr: 0.036, freq: 1.8, start: -30, pausedAt: -2, ads: [{ cr: 'o1', w: 1, trend: 'win' }] },
  { id: 'pc_ld1', name: '루미에르랩 · 세럼 번들 리타깃팅', wsId: 'ws_lumiere', productId: 'np4', accountId: 'act_meta_1', platform: 'Meta', objective: 'sales', dailyBudget: 60000, status: 'active', spend: 85000, aov: 52000, ctr: 2.1, cvr: 0.022, freq: 2.0, start: -9, ads: [{ cr: 'o3', w: 1, trend: 'up' }] },
  { id: 'cp5', accountId: 'act_g_1', wsId: 'ws_lumiere', productId: null, platform: 'Google', objective: 'traffic', spend: 28000, aov: 33000, ctr: 4.2, cvr: 0.012, freq: 1.2, start: -60, ads: [{ cr: null, w: 1, trend: 'stable' }] },
  { id: 'pc_gd1', name: '그린데이 · 오트 그래놀라 상시', wsId: 'ws_greenday', productId: 'np5', accountId: 'act_meta_2', platform: 'Meta', objective: 'sales', dailyBudget: 70000, status: 'active', spend: 95000, aov: 25800, ctr: 1.9, cvr: 0.05, freq: 1.9, start: -35, ads: [{ cr: 'o4', w: 0.65, trend: 'fatigue' }, { cr: 'o8', w: 0.35, trend: 'stable', start: -12 }] },
  { id: 'pc_dt1', name: '디트론 · 카샴푸 상시 판매', wsId: 'ws_detron', productId: 'np7', accountId: 'act_meta_4', platform: 'Meta', objective: 'sales', dailyBudget: 110000, status: 'active', spend: 96000, aov: 36000, ctr: 1.6, cvr: 0.03, freq: 1.8, start: -45, ads: [{ cr: 'o5', w: 1, trend: 'down' }] },
  { id: 'pc_dt2', name: '디트론 · 아로마 프리워시 런칭', wsId: 'ws_detron', productId: 'np6', accountId: 'act_meta_4', platform: 'Meta', objective: 'sales', dailyBudget: 50000, status: 'active', spend: 45000, aov: 24000, ctr: 1.5, cvr: 0.028, freq: 1.2, start: -2, ads: [{ cr: 'o6', w: 1, trend: 'new' }] },
  { id: 'pc_js1', name: '정성곳간 · 사골곰탕 겨울 시즌', wsId: 'ws_jsg', productId: 'np9', accountId: 'act_meta_5', platform: 'Meta', objective: 'sales', dailyBudget: 90000, status: 'active', spend: 82000, aov: 23700, ctr: 2.0, cvr: 0.052, freq: 1.7, start: -36, ads: [{ cr: 'o7', w: 1, trend: 'win' }] },
];

export const PERF_INIT = () => ({ goals: {}, overrides: {}, extraCamps: [], made: [], analyzed: {}, dataState: 'latest', lastSync: null, events: [] });
export function loadPerf() { try { const v = JSON.parse(localStorage.getItem(LS_PERF) || 'null'); if (v && typeof v === 'object') return { ...PERF_INIT(), ...v }; } catch (e) { /* noop */ } return PERF_INIT(); }
export function savePerf(p) { try { localStorage.setItem(LS_PERF, JSON.stringify(p)); } catch (e) { /* noop */ } }
export function clearPerf() { try { localStorage.removeItem(LS_PERF); } catch (e) { /* noop */ } }

// 처음 사용하는 사용자는 아직 운영 데이터가 없어요. 직접 집행을 시작한 광고만 성과가 쌓여요.
// 연결된 광고 계정 · 그 계정이 연결된 업체 (처음 사용하는 사용자는 직접 연결한 계정만 있어요)
export function acctOf(S, id) { for (const p of S.platforms || []) { if (p.status !== 'connected') continue; const a = p.accounts.find((x) => x.id === id); if (a) return { ...a, platform: p.id }; } return null; }
export const acctOn = (S, id) => !!acctOf(S, id);
const syncedWs = (S, c) => { const a = acctOf(S, c.accountId); return a ? (wsOfAcct(a)?.id || null) : null; };
const syncedOn = (S, c) => { const w = syncedWs(S, c); return !!w && WORKSPACES.some((x) => x.id === w); };
// 광고 계정에서 가져온 기존 성과가 있는지
export const hasHistory = (S) => SYNCED.some((c) => syncedOn(S, c));
export const syncedOf = (accountId) => SYNCED.filter((c) => c.accountId === accountId);
export function madeCreatives(S) { (S.perf?.made || []).forEach((c) => { if (!CREATIVES.some((x) => x.id === c.id)) CREATIVES.push(c); }); }

export function perfCampaigns(S) {
  const today = keyOf(new Date());
  const base = SYNCED.filter((c) => syncedOn(S, c)).map((c) => ({ ...c, wsId: syncedWs(S, c) }));
  // 시작한 뒤 KRILL로 새로 집행한 캠페인만 더해요 (처음 사용하는 사용자는 이것만 있어요)
  const own = (S.campaigns || []).filter((c) => ['active', 'paused'].includes(c.status) && !SYNCED.some((b) => b.id === c.id) && String(c.createdAt || '') >= (S.prefs?.startAt || '2026-12-13'));
  const fromS = own.map((c) => {
    const ws = WORKSPACES.find((w) => (S.platforms || []).some((p) => p.accounts.some((a) => a.id === c.accountId && wsOfAcct(a)?.id === w.id))) || WORKSPACES[0];
    if (!ws) return null;
    const st = String(c.createdAt || '').slice(0, 10) || today;
    return { id: c.id, wsId: ws.id, productId: c.productId, platform: c.platform || 'Meta', objective: c.objective === 'traffic' ? 'traffic' : 'sales', spend: Math.round((c.dailyBudget || 50000) * 0.9), aov: 30000, ctr: 1.8, cvr: 0.03, freq: 1.2, start: diffDays(st, today), ads: (c.ads || []).filter((a) => a.creativeId).map((a) => ({ cr: a.creativeId, w: 1 / Math.max(1, (c.ads || []).length), trend: 'new' })) };
  });
  const extra = (S.perf?.extraCamps || []).filter((c) => WORKSPACES.some((w) => w.id === c.wsId)).map((c) => ({ ...c, start: diffDays(c.startKey, today) }));
  return [...base, ...fromS.filter(Boolean), ...extra].map((p) => {
    const sc = (S.campaigns || []).find((c) => c.id === p.id);
    return { ...p, name: sc?.name || p.name, status: sc?.status || p.status || 'active', dailyBudget: sc?.dailyBudget || p.dailyBudget || p.spend, accountId: sc?.accountId || p.accountId, startDate: dayAdd(today, p.start), source: sc?.source || p.source || 'synced', updatedAt: sc?.updatedAt || null };
  });
}

// 최근 14일 흐름에 따른 배수
function factors(trend, d, start) {
  const t = Math.max(0, Math.min(1, (d + 14) / 14));
  const age = d - start;
  switch (trend) {
    case 'win': return { cvr: 1.18, ctr: 1.05, freq: 1 };
    case 'boost': return { cvr: 1.62, ctr: 1.08, freq: 1 };
    case 'up': return { cvr: 0.72 + 0.58 * t, ctr: 1, freq: 1 };
    case 'down': return { cvr: 1.12 - 0.45 * t, ctr: 1 - 0.08 * t, freq: 1 };
    case 'fatigue': return { cvr: 1.05 - 0.12 * t, ctr: 1.12 - 0.42 * t, freq: 1 + Math.min(1.1, age / 30) };
    case 'new': return { cvr: 0.9, ctr: 1, freq: 1 };
    default: return { cvr: 1, ctr: 1, freq: 1 };
  }
}

// 하루 · 캠페인 · 소재 단위 원본 행
export function dayRows(S, dateKey, cams = perfCampaigns(S)) {
  const today = keyOf(new Date());
  const d = diffDays(dateKey, today);
  if (d > 0) return [];
  const tick = S.brief?.perfTick || 0;
  const ov = S.perf?.overrides || {};
  const now = new Date();
  const frac = d === 0 ? Math.max(0.05, (now.getHours() * 60 + now.getMinutes()) / 1440) : 1;
  const rows = [];
  for (const c of cams) {
    if (d < c.start || (c.pausedAt != null && d > c.pausedAt) || (c.status === 'paused' && c.pausedAt == null && d > -1)) continue;
    for (const a of c.ads) {
      const st = a.start != null ? Math.max(a.start, c.start) : c.start;
      if (d < st) continue;
      const tr = (a.cr && ov[a.cr]) || a.trend;
      const f = factors(tr, d, st);
      const k = `${c.id}|${a.cr}|${dateKey}|${tick}`;
      const spend = Math.round(c.spend * a.w * (0.84 + rnd(`${k}s`) * 0.32) * frac);
      const cpm = 8200 + rnd(`${k}m`) * 2600;
      const impressions = Math.round(spend / cpm * 1000);
      const clicks = Math.round(impressions * (c.ctr * f.ctr * (0.92 + rnd(`${k}c`) * 0.16)) / 100);
      const purchases = Math.round(clicks * c.cvr * f.cvr * (0.85 + rnd(`${k}p`) * 0.3));
      const revenue = Math.round(purchases * c.aov * (0.94 + rnd(`${k}r`) * 0.12));
      const freq = c.freq * f.freq;
      rows.push({ date: dateKey, campId: c.id, cr: a.cr, wsId: c.wsId, productId: c.productId, platform: c.platform, objective: c.objective, spend, impressions, clicks, purchases, revenue, reach: Math.round(impressions / freq) });
    }
  }
  return rows;
}

// 기간
export const PERIODS = [['today', '오늘'], ['yesterday', '어제'], ['7', '최근 7일'], ['14', '최근 14일'], ['30', '최근 30일'], ['month', '이번 달'], ['custom', '직접 설정']];
export function rangeOf(p, custom) {
  const today = keyOf(new Date());
  if (p === 'today') return { from: today, to: today, label: '오늘' };
  if (p === 'yesterday') { const y = dayAdd(today, -1); return { from: y, to: y, label: '어제' }; }
  if (p === 'month') return { from: `${today.slice(0, 8)}01`, to: today, label: '이번 달' };
  if (p === 'custom' && custom?.from && custom?.to) return { from: custom.from <= custom.to ? custom.from : custom.to, to: custom.from <= custom.to ? custom.to : custom.from, label: `${custom.from.slice(5).replace('-', '.')} ~ ${custom.to.slice(5).replace('-', '.')}` };
  const n = Number(p) || 7;
  return { from: dayAdd(today, -(n - 1)), to: today, label: `최근 ${n}일` };
}
export function prevRange(r) { const n = diffDays(r.to, r.from) + 1; return { from: dayAdd(r.from, -n), to: dayAdd(r.from, -1), label: '이전 기간' }; }
export const daysIn = (r) => { const out = []; for (let k = r.from; k <= r.to; k = dayAdd(k, 1)) out.push(k); return out; };

const match = (row, f) => (!f.wsId || f.wsId === 'all' || row.wsId === f.wsId) && (!f.productId || f.productId === 'all' || row.productId === f.productId) && (!f.platform || f.platform === 'all' || row.platform === f.platform) && (!f.campIds || f.campIds.includes(row.campId)) && (!f.cr || row.cr === f.cr) && (!f.campId || row.campId === f.campId);
const cache = new Map();
export function rowsIn(S, r, f = {}) {
  const key = JSON.stringify([r.from, r.to, f, S.brief?.perfTick || 0, S.perf?.overrides, (S.perf?.extraCamps || []).length, (S.campaigns || []).map((c) => c.id + c.status).join(), S.prefs?.startMode, (S.platforms || []).map((p) => p.status + p.accounts.map((a) => a.id + (a.wsId || '')).join()).join(), WORKSPACES.length, new Date().getHours(), new Date().getMinutes()]);
  if (cache.has(key)) return cache.get(key);
  const cams = perfCampaigns(S);
  const out = daysIn(r).flatMap((k) => dayRows(S, k, cams)).filter((x) => match(x, f));
  if (cache.size > 200) cache.clear();
  cache.set(key, out);
  return out;
}
// 합계에서 비율 지표를 다시 계산해요 (단순 평균 금지 · 분모 0이면 미확인)
export function sum(rows) {
  const t = rows.reduce((a, x) => { a.spend += x.spend; a.impressions += x.impressions; a.clicks += x.clicks; a.purchases += x.purchases; a.revenue += x.revenue; a.reach += x.reach; return a; }, { spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0, reach: 0 });
  return {
    ...t, n: rows.length,
    roas: t.spend ? t.revenue / t.spend * 100 : null, cpa: t.purchases ? t.spend / t.purchases : null, ctr: t.impressions ? t.clicks / t.impressions * 100 : null,
    cpc: t.clicks ? t.spend / t.clicks : null, cpm: t.impressions ? t.spend / t.impressions * 1000 : null, freq: t.reach ? t.impressions / t.reach : null,
  };
}
export const change = (a, b) => (a == null || b == null || !b ? null : Math.round((a - b) / Math.abs(b) * 1000) / 10);
export const changeP = (a, b) => (a == null || b == null ? null : Math.round(a - b)); // %p

// ---------- 성과 기준 (업체별, 설정에서 바꿀 수 있어요) ----------
const GOAL_BY_CAT = { 뷰티: { targetRoas: 350, breakEvenRoas: 220, targetCpa: 11000 }, 식품: { targetRoas: 300, breakEvenRoas: 200, targetCpa: 9000 }, 카케어: { targetRoas: 280, breakEvenRoas: 190, targetCpa: 13000 } };
export const GOAL_FIELDS = [['targetRoas', '목표 ROAS', '%'], ['breakEvenRoas', '손익분기 ROAS', '%'], ['targetCpa', '목표 CPA', '원'], ['targetCtr', '목표 CTR', '%'], ['minSpend', '최소 광고 집행 금액', '원'], ['minConv', '최소 전환 수', '건'], ['minDays', '최소 관찰 기간', '일'], ['dropPct', '성과 하락 판단 기준', '%'], ['fatigueFreq', '소재 피로 판단 노출 빈도', '회']];
export function goalOf(S, wsId) {
  const ws = wsById(wsId);
  return { targetRoas: 300, breakEvenRoas: 200, targetCpa: 10000, targetCtr: 1.5, minSpend: 300000, minConv: 20, minDays: 7, dropPct: 15, fatigueFreq: 2.5, ...(GOAL_BY_CAT[ws?.cat] || {}), ...(S.perf?.goals?.[wsId] || {}) };
}

// ---------- 성과 상태 판정 ----------
export const STATUS = {
  win: { label: '위닝 소재', tone: 'gold', icon: 'trophy' }, rising: { label: '성과 상승', tone: 'up', icon: 'up' }, stable: { label: '안정적 운영', tone: 'neutral', icon: 'flat' },
  decline: { label: '효율 저하', tone: 'down', icon: 'down' }, fatigue: { label: '소재 피로 의심', tone: 'warn', icon: 'warn' }, collecting: { label: '성과 수집 중', tone: 'neutral', icon: 'load' }, hold: { label: '판정 보류', tone: 'neutral', icon: 'hold' },
};
export function judge(S, cur, prev, { wsId, startKey, objective = 'sales', creative = true }) {
  const g = goalOf(S, wsId);
  const today = keyOf(new Date());
  const age = startKey ? diffDays(today, startKey) + 1 : 99;
  if (!cur || !cur.spend) return { id: age < g.minDays ? 'collecting' : 'hold', why: '집행 데이터가 없어요' };
  if (age < g.minDays) return { id: 'collecting', why: `집행 ${age}일째예요. 최소 관찰 기간(${g.minDays}일)이 지나면 판정해요` };
  if (objective !== 'sales') return { id: 'hold', why: '구매 전환 목적이 아니라 ROAS 기준으로 판정하지 않아요' };
  if (cur.purchases < g.minConv || cur.spend < g.minSpend) return { id: 'hold', why: `전환 ${cur.purchases}건 · 광고비 ${Math.round(cur.spend).toLocaleString('ko-KR')}원으로 판정 기준(전환 ${g.minConv}건 · 광고비 ${g.minSpend.toLocaleString('ko-KR')}원)에 못 미쳐요` };
  const dRoas = change(cur.roas, prev?.roas);
  const sig = [];
  if (creative && cur.freq >= g.fatigueFreq && (change(cur.freq, prev?.freq) || 0) >= 10) sig.push(`노출 빈도 ${cur.freq.toFixed(1)}회로 증가`);
  if ((change(cur.ctr, prev?.ctr) || 0) <= -g.dropPct) sig.push(`CTR ${change(cur.ctr, prev?.ctr)}%`);
  if ((change(cur.cpa, prev?.cpa) || 0) >= g.dropPct) sig.push(`CPA +${change(cur.cpa, prev?.cpa)}%`);
  if ((dRoas || 0) <= -g.dropPct) sig.push(`ROAS ${dRoas}%`);
  if (creative && sig.length >= 2 && cur.freq >= g.fatigueFreq) return { id: 'fatigue', why: `${sig.join(' · ')} — 신호 ${sig.length}개가 함께 나타났어요` };
  if (cur.roas >= g.targetRoas && (prev?.roas || 0) >= g.targetRoas * 0.9) return { id: 'win', why: `ROAS ${Math.round(cur.roas)}%로 목표(${g.targetRoas}%)를 이전 기간부터 안정적으로 넘고 있어요` };
  if (dRoas != null && dRoas <= -g.dropPct && cur.roas < g.targetRoas) return { id: 'decline', why: `ROAS가 이전 기간보다 ${Math.abs(dRoas)}% 낮아져 목표(${g.targetRoas}%)에 못 미쳐요` };
  if (dRoas != null && dRoas >= g.dropPct) return { id: 'rising', why: `ROAS가 이전 기간보다 ${dRoas}% 올랐어요` };
  return { id: 'stable', why: '목표 범위 안에서 큰 변화 없이 운영되고 있어요' };
}

// 소재 · 캠페인 단위 성과 묶음
export function creativePerf(S, crId, r = rangeOf('7')) {
  const cams = perfCampaigns(S).filter((c) => c.ads.some((a) => a.cr === crId));
  if (!cams.length) return null;
  const cur = sum(rowsIn(S, r, { cr: crId }));
  const prev = sum(rowsIn(S, prevRange(r), { cr: crId }));
  const first = cams.reduce((a, c) => { const ad = c.ads.find((x) => x.cr === crId); const st = Math.max(c.start, ad.start ?? c.start); return Math.min(a, st); }, 0);
  const startKey = dayAdd(keyOf(new Date()), first);
  const st = judge(S, cur, prev, { wsId: cams[0].wsId, startKey, objective: cams[0].objective });
  return { cur, prev, status: st.id, why: st.why, cams, startKey, wsId: cams[0].wsId, productId: cams[0].productId, live: cams.some((c) => c.status === 'active') };
}
export function campaignPerf(S, c, r = rangeOf('7')) {
  const cur = sum(rowsIn(S, r, { campId: c.id }));
  const prev = sum(rowsIn(S, prevRange(r), { campId: c.id }));
  const st = judge(S, cur, prev, { wsId: c.wsId, startKey: c.startDate, objective: c.objective, creative: false });
  return { cur, prev, status: st.id, why: st.why };
}
export const ownCreativeIds = (S) => [...new Set(perfCampaigns(S).flatMap((c) => c.ads.map((a) => a.cr)).filter(Boolean))];
export const dataSource = (S) => ((S.plug?.conns && Object.values(S.plug.conns).some((x) => x.pluginId === 'atms' && x.status === 'connected')) ? 'ATMS 실제 성과' : '광고 계정 실제 성과');

// 브리핑 · 업체 합계 (같은 원본에서 계산해서 화면마다 숫자가 같아요)
export function wsDay(S, wsId, dateKey, frac = 1) {
  const t = sum(dayRows(S, dateKey).filter((x) => x.wsId === wsId));
  return { spend: Math.round(t.spend * (frac < 1 && dateKey !== keyOf(new Date()) ? frac : 1)), revenue: Math.round(t.revenue * (frac < 1 && dateKey !== keyOf(new Date()) ? frac : 1)), purchases: Math.round(t.purchases * (frac < 1 && dateKey !== keyOf(new Date()) ? frac : 1)) };
}
export { dayAdd, diffDays };
