// KRILL 에이전트 팀 — 마스터 AI(KRILL)와 전문 에이전트 6명.
import { PRODUCTS, PAL_BY_CAT } from './workspaces.js';
import { PLAN_DEFS } from './billing.js';
// 에이전트가 쓰는 ADMAX 도구 화면은 모두 Mock Data 시뮬레이션이에요. 실제 광고 계정이나 외부 API에 접속하지 않아요.

export const AGENTS = {
  master: { id: 'master', name: 'KRILL', ko: '크릴', verb: 'Lead', tags: '업무 총괄 · 의사결정', role: '업무 총괄 · 의사결정', desc: '목표를 이해하고 필요한 에이전트들을 연결해 업무를 이끌어요.', color: '#163591', tile: '#ebe5dc', tint: '#efe9e0', card: '#f6f3ee', glow: ['#5b7cff', '#a99bff', '#7fd3ff'] },
  cloud: { id: 'cloud', name: 'Cloud', ko: '클라우드', verb: 'Analyze', tags: '시장 조사 · 성과 분석', role: '시장 조사 · 성과 분석', desc: '시장과 성과 데이터를 분석해 전략의 근거를 찾아요.', color: '#46608c', tile: '#c9d3e3', tint: '#dfe6f1', card: '#eef3fa', glow: ['#6f9bff', '#c4d8ff', '#8fd3ff'] },
  bloom: { id: 'bloom', name: 'Bloom', ko: '블룸', verb: 'Create', tags: '전략 기획 · 콘텐츠 제작', role: '전략 기획 · 콘텐츠 제작', desc: '성장 전략을 기획하고 필요한 광고 콘텐츠를 만들어요.', color: '#b5561c', tile: '#edc596', tint: '#f6dcc0', card: '#fdf0e6', glow: ['#ff8a4c', '#ffc3a0', '#ff6f86'] },
  flow: { id: 'flow', name: 'Flow', ko: '플로우', verb: 'Connect', tags: '업무 · 데이터 연결 및 진행 관리', role: '업무 · 데이터 연결 및 진행 관리', desc: '업무와 데이터를 연결해 모든 과정이 원활하게 이어지도록 해요.', color: '#6e4fc0', tile: '#c7b6e6', tint: '#e2d8f4', card: '#f4f0fd', glow: ['#a084ff', '#d6c8ff', '#8798ff'] },
  block: { id: 'block', name: 'Block', ko: '블록', verb: 'Execute', tags: '광고 집행 · 운영 최적화', role: '광고 집행 · 운영 최적화', desc: '승인된 범위에서 광고를 세팅하고 성과에 맞춰 운영해요.', color: '#8a6400', tile: '#e6c477', tint: '#f3e2b0', card: '#fbf6dc', glow: ['#f2bf00', '#ffe680', '#ffd23f'] },
  shield: { id: 'shield', name: 'Shield', ko: '실드', verb: 'Protect', tags: '품질 검수 · 위험 관리', role: '품질 검수 · 위험 관리', desc: '업무 과정과 결과물을 검수하고 위험한 실행을 막아요.', color: '#2f7a5c', tile: '#8fbea7', tint: '#cfe5d9', card: '#edf6f1', glow: ['#3fbf8f', '#b4e6cf', '#79c9b2'], isNew: true },
  scout: { id: 'scout', name: 'Scout', ko: '스카우트', verb: 'Discover', tags: '업무 발견 · 기회 탐색', role: '업무 발견 · 기회 탐색', desc: '다른 에이전트들이 일하는 동안에도 필요한 업무와 새로운 성장 기회를 찾아요.', color: '#557a12', tile: '#c6df99', tint: '#e0eec5', card: '#f3f8e6', glow: ['#9fd13c', '#dff0b0', '#c4e26a'] },
};
// Master AI 표시 이름 — 사용자가 정한 이름을 채팅 · 팀 카드에 써요 (서비스 이름 KRILL과 따로예요)
export const DEFAULT_AI_NAME = 'KRILL';
export function setMasterName(name) {
  const n = (name || '').trim() || DEFAULT_AI_NAME;
  AGENTS.master.name = n;
  AGENTS.master.ko = n === DEFAULT_AI_NAME ? '크릴' : n;
}

// 에이전트 색을 CSS 변수로 — 카드 바탕, 빛나는 테두리, 커서에 함께 써요
export const agentVars = (id) => {
  const a = AGENTS[id] || AGENTS.master;
  return { '--ag': a.color, '--ag-tile': a.tile, '--ag-tint': a.tint, '--ag-card': a.card, '--g1': a.glow[0], '--g2': a.glow[1], '--g3': a.glow[2] };
};
export const AGENT_ORDER = ['cloud', 'bloom', 'flow', 'block', 'shield', 'scout'];
export const WORK_ORDER = ['flow', 'cloud', 'bloom', 'shield', 'block', 'scout'];

// AI 서비스 플랜 — 에이전트별 · 전체 동시 실행 수와 월간 크레딧은 billing.js의 플랜 표를 따라요
export const PLANS = { ...PLAN_DEFS, enterprise: PLAN_DEFS.team };
export const DEFAULT_PLAN = 'free';

// ADMAX 도구 (에이전트가 화면을 조작하는 도구) — live: 사용자가 직접 제어할 수 있는 화면
export const TOOLS = {
  workspace: { name: 'WORKSPACE', live: true },
  radar: { name: 'RADAR', live: true },
  studio: { name: 'STUDIO', live: true },
  adset: { name: 'AD SETTING', live: true },
  scout: { name: 'SCOUT', live: false },
  guard: { name: 'GUARD', live: true },
};

// 업체에 등록된 제품 (Mock) — 업체 · 제품 · 운영 규칙은 workspaces.js에 모아 두었어요
export const NEW_PRODUCTS = PRODUCTS;
export function parseNewProduct(text) {
  return PRODUCTS.find((p) => p.re.test(text)) || null;
}

// Bloom이 만든 AI 소재 (Mock) — 광고 라이브러리에는 나오지 않고, 프로젝트와 세팅에서만 써요
const pad = (n) => String(n).padStart(2, '0');
const FORMATS = [['9:16', '영상'], ['1:1', '이미지'], ['4:5', '이미지'], ['9:16', '영상'], ['1:1', '이미지']];
const aiFor = (p) => {
  const pal = PAL_BY_CAT[p.cat] || PAL_BY_CAT['뷰티'];
  return p.hooks.map((hook, i) => {
    const [ratio, format] = FORMATS[i];
    const c = pal[i];
    return {
      id: `ai_${p.id}_${i + 1}`, source: 'ai', accountId: p.accountId, brand: p.brand, title: `${p.name} · AI 소재 ${pad(i + 1)}`,
      platform: 'Meta', category: p.cat, format, ratio, duration: format === '영상' ? 15 : undefined, registeredAt: '2026-12-10', activeDays: 0, variants: 1,
      scene: p.scene, palette: { bg: c[0], bg2: c[1], obj: c[2], accent: c[3], ink: c[4] }, hook,
      landingUrl: p.landingUrl, primaryText: p.text, cta: '구매하기', productId: p.id,
    };
  });
};
export const AI_CREATIVES = PRODUCTS.flatMap(aiFor);
// 제품을 추가 · 수정하면 그 제품의 AI 소재 예시도 다시 만들어요
export function syncAiCreatives() {
  for (const p of PRODUCTS) {
    for (let i = AI_CREATIVES.length - 1; i >= 0; i -= 1) if (AI_CREATIVES[i].productId === p.id) AI_CREATIVES.splice(i, 1);
    AI_CREATIVES.push(...aiFor(p));
  }
}
export const aiCreativesOf = (pid) => AI_CREATIVES.filter((c) => c.productId === pid).map((c) => c.id);

// 경쟁사 광고 (RADAR · Mock)
export const RADAR_ROWS = {
  카케어: [
    { brand: '워시랩', title: '프리워시 · 오염 불림 장면', days: 36, variants: 5, appeal: '사용 장면' },
    { brand: '글로스업', title: '카샴푸 · 거품 클로즈업', days: 29, variants: 4, appeal: '거품' },
    { brand: '드라이브클린', title: '셀프 세차 · 시간 단축', days: 22, variants: 3, appeal: '시간 절약' },
    { brand: '코팅마스터', title: '코팅 보호 · 성분 비교', days: 15, variants: 3, appeal: '성분' },
    { brand: '세차의정석', title: '겨울 세차 · 혜택 강조', days: 8, variants: 2, appeal: '혜택' },
  ],
  뷰티: [
    { brand: '클리어문', title: '토너 패드 · 아침 루틴', days: 41, variants: 6, appeal: '사용 장면' },
    { brand: '데일리솝', title: '비타 패드 · 성분 수치', days: 33, variants: 4, appeal: '성분 수치' },
    { brand: '라온스킨', title: '각질 패드 · 비포애프터', days: 28, variants: 5, appeal: '비포애프터' },
    { brand: '오디너리랩', title: '진정 패드 · 리뷰 모음', days: 19, variants: 3, appeal: '후기' },
    { brand: '모먼트', title: '패드 2+1 · 혜택 강조', days: 12, variants: 2, appeal: '혜택' },
    { brand: '하루결', title: '피부결 패드 · 3일 체감', days: 9, variants: 2, appeal: '기간 체감' },
  ],
  식품: [
    { brand: '오트데이', title: '그래놀라 바 · 단백질 수치', days: 38, variants: 5, appeal: '영양 수치' },
    { brand: '바삭공방', title: '견과 바 · 식감 클로즈업', days: 30, variants: 4, appeal: '식감' },
    { brand: '핏스낵', title: '운동 후 간식 · 상황 제안', days: 24, variants: 3, appeal: '사용 상황' },
    { brand: '노슈가랩', title: '저당 바 · 성분 비교', days: 17, variants: 3, appeal: '저당' },
    { brand: '하루한끼', title: '1+1 기획전', days: 8, variants: 2, appeal: '혜택' },
  ],
};

// 업무(Job) 스크립트 — 단계마다 걸리는 시간(ms), 작업 기록, 도구 화면 변화
// deps는 같은 프로젝트 안의 업무 묶음(group)이에요. stage는 실행 계획 카드의 단계예요.
export const JOB_SCRIPTS = {
  flow: {
    agent: 'flow', tool: 'workspace', tab: '프로젝트', title: '프로젝트 만들기 · 자산 연결', stage: 1,
    goal: '프로젝트 공간을 만들고 광고 계정, 브랜드 자산, 성과 데이터를 연결해요.',
    doneWhen: '광고 계정 권한과 자산 4종이 확인되면 완료예요.',
    deps: [],
    steps: [
      { act: '프로젝트 공간 만드는 중', ms: 1500, log: '프로젝트 공간 생성' },
      { act: '광고 계정 권한 확인 중', ms: 1600, log: (p) => (p.accountOk === false ? `광고 계정 확인 · ${p.accountName} · ${p.accountIssue || '연결 필요'} · 외부 실행만 대기` : `광고 계정 확인 · ${p.accountName} · 생성·수정 권한`), s: (p) => (p.accountOk === false ? 'warn' : 'done') },
      { act: '브랜드 자산 불러오는 중', ms: 1700, log: '브랜드 자산 연결 · 로고, 제품컷 6장, 랜딩 URL' },
      { act: '성과 데이터 연결 중', ms: 1400, log: '성과 데이터 연결 · 최근 90일' },
    ],
    artifacts: (p) => [{ k: 'doc', label: '프로젝트 공간', sub: p.title }, { k: 'link', label: '연결된 자산 4종', sub: '계정 · 로고 · 제품컷 · 성과 데이터' }],
    evidence: (p) => [p.accountName, '브랜드 자산 폴더'],
  },
  flow_report: {
    agent: 'flow', tool: 'workspace', tab: '리포트', title: '성과 리포트 · 알림 연결', stage: 2,
    goal: '광고를 켜면 바로 볼 수 있게 성과 리포트와 알림을 미리 연결해요.',
    doneWhen: '리포트 · 알림 · 주간 요약이 준비되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '일일 성과 리포트 연결 중', ms: 1800, log: '일일 성과 리포트 · 매일 오전 9시' },
      { act: '알림 규칙 만드는 중', ms: 1900, log: '알림 규칙 · CPA 급등, 예산 80% 소진' },
      { act: '주간 요약 일정 잡는 중', ms: 1500, log: '주간 요약 · 매주 월요일' },
    ],
    artifacts: () => [{ k: 'chart', label: '성과 리포트 · 알림 3종', sub: '일일 리포트 · 알림 규칙 · 주간 요약' }],
    evidence: () => ['리포트 템플릿'],
  },
  cloud: {
    agent: 'cloud', tool: 'radar', tab: '경쟁사', title: '경쟁사 · 과거 성과 분석', stage: 2,
    goal: '경쟁사 광고와 자사 과거 성과에서 이번 소재에 쓸 소구점을 찾아요.',
    doneWhen: '소구점 3개와 근거가 정리되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: 'RADAR 경쟁사 탭에서 광고 수집 중', ms: 2200, log: (p) => `경쟁사 광고 수집 · ${p.cat} 카테고리 ${p.radarN}개` },
      { act: '게재 기간 기준으로 정렬 중', ms: 1600, log: '게재 기간 · 변형 소재 수 기준 정렬' },
      { act: '자사 과거 성과와 비교 중', ms: 2000, log: '자사 성과 비교 · 최근 90일 ROAS 상위 소재 3개' },
      { act: '소구점 정리 중', ms: 1700, log: (p) => `소구점 정리 · ${p.appeals.join(', ')}` },
    ],
    artifacts: (p) => [{ k: 'doc', label: '경쟁사 소구점 리포트', sub: `${p.radarN}개 광고 · 소구점 3개` }, { k: 'chart', label: '과거 성과 요약', sub: '최근 90일' }],
    evidence: (p) => [`RADAR 경쟁사 광고 ${p.radarN}개 (공개 광고)`, '자사 광고 성과 최근 90일'],
  },
  cloud_comp: {
    agent: 'cloud', group: 'cloud', tool: 'radar', tab: '경쟁사', title: '시장 · 경쟁사 광고 조사', stage: 2,
    goal: '같은 카테고리 경쟁사 광고에서 오래 집행된 소구점을 찾아 전략의 근거로 써요.',
    doneWhen: '경쟁사 소구점이 정리되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: 'RADAR 경쟁사 탭에서 광고 수집 중', ms: 2100, log: (p) => `경쟁사 광고 수집 · ${p.cat} 카테고리 ${p.radarN}개` },
      { act: '게재 기간 기준으로 정렬 중', ms: 1600, log: '게재 기간 · 변형 소재 수 기준 정렬' },
      { act: '소구점 정리 중', ms: 1800, log: (p) => `소구점 정리 · ${p.appeals.join(', ')}` },
    ],
    artifacts: (p) => [{ k: 'doc', label: '경쟁사 소구점 리포트', sub: `${p.radarN}개 광고 · 소구점 3개` }],
    evidence: (p) => [`RADAR 경쟁사 광고 ${p.radarN}개 (공개 광고)`],
  },
  cloud_perf: {
    agent: 'cloud', group: 'cloud', tool: 'radar', tab: '성과', title: '자사 과거 성과 분석', stage: 2,
    goal: '자사 광고의 최근 90일 성과에서 잘 된 구성을 찾아요.',
    doneWhen: '성과 좋은 구성 3개가 정리되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '최근 90일 성과 불러오는 중', ms: 1900, log: '자사 광고 성과 · 최근 90일' },
      { act: 'ROAS 상위 소재 비교 중', ms: 1900, log: 'ROAS 상위 소재 3개 비교' },
      { act: '잘 된 구성 정리 중', ms: 1600, log: '잘 된 구성 · 첫 장면 결과 제시, 수치 강조' },
    ],
    artifacts: () => [{ k: 'chart', label: '과거 성과 요약', sub: '최근 90일 · ROAS 상위 3개' }],
    evidence: () => ['자사 광고 성과 최근 90일'],
  },
  cloud_aud: {
    agent: 'cloud', group: 'cloud', tool: 'radar', tab: '타깃', title: '타깃 반응 분석', stage: 2,
    goal: '연령 · 성별 · 시간대별 반응을 보고 이번 광고의 타깃을 정해요.',
    doneWhen: '추천 타깃이 정리되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '연령 · 성별 반응 비교 중', ms: 2000, log: '연령 · 성별 반응 비교 · 최근 90일' },
      { act: '시간대 반응 확인 중', ms: 1700, log: '반응 좋은 시간대 · 오전 7~9시, 밤 9~11시' },
      { act: '추천 타깃 정리 중', ms: 1500, log: (p) => `추천 타깃 · ${p.target}` },
    ],
    artifacts: (p) => [{ k: 'doc', label: '추천 타깃', sub: p.target }],
    evidence: () => ['자사 광고 타깃 반응'],
  },
  draft: {
    agent: 'bloom', tool: 'studio', tab: '브리프', title: '성장 전략 · 소재 방향', stage: 2,
    goal: '출시 목표에 맞는 성장 전략을 세우고, 카피 방향과 레이아웃 후보를 먼저 준비해요.',
    doneWhen: '전략 요약과 카피 방향 3안이 준비되면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '제품 정보 읽는 중', ms: 1500, log: '제품 정보 확인 · 상세페이지, 성분표' },
      { act: '카피 방향 쓰는 중', ms: 2100, log: '성장 전략 · 첫 구매 전환 중심, 카피 방향 3안 작성' },
      { act: '레이아웃 후보 고르는 중', ms: 1600, log: '레이아웃 후보 · 9:16, 1:1, 4:5' },
    ],
    artifacts: () => [{ k: 'doc', label: '성장 전략 · 카피 방향 3안', sub: '첫 구매 전환 · 헤드카피 · 서브카피' }],
    evidence: () => ['상품 상세페이지'],
  },
  scout: {
    agent: 'scout', tool: 'scout', tab: '신호 탐색', title: '추가로 도울 일 찾기', stage: 2,
    goal: '연결된 계정과 업무 기록에서 놓치고 있는 일과 성장 기회를 찾아요. 근거가 있을 때만 제안하고, 조회 업무는 바로 맡겨요.',
    doneWhen: '근거 있는 일을 맡기거나, 할 일이 없다고 확인하면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '최근 성과 신호 살펴보는 중', ms: 2000, log: '성과 신호 확인 · 연결된 캠페인' },
      { act: '멈춘 캠페인 점검 중', ms: 1900, log: '일시중지 · 초안 · 장기 집행 캠페인 점검' },
      { act: '제안 근거 확인 중', ms: 1600, log: '제안 근거 확인' },
    ],
    artifacts: () => [],
    evidence: () => ['캠페인 관리 데이터'],
  },
  block_check: {
    agent: 'block', tool: 'adset', tab: '점검', title: '집행 전 점검', stage: 2,
    goal: '광고를 만들기 전에 전환 추적, 랜딩 페이지, 정책 위반 가능성을 미리 확인해요.',
    doneWhen: '점검 4개를 통과하면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '픽셀 · 전환 이벤트 확인 중', ms: 1700, log: '픽셀 · 구매 전환 이벤트 정상' },
      { act: '랜딩 URL 응답 확인 중', ms: 1500, log: '랜딩 URL 응답 · 0.8초' },
      { act: '광고 정책 사전 점검 중', ms: 1800, log: '광고 정책 사전 점검 · 금칙어 없음' },
      { act: '예산 · 일정 겹침 확인 중', ms: 1400, log: '같은 계정 캠페인과 일정 겹침 없음' },
    ],
    artifacts: () => [{ k: 'doc', label: '집행 전 점검표', sub: '전환 추적 · 랜딩 · 정책 · 일정' }],
    evidence: () => ['광고 계정 설정'],
  },
  // Shield — 품질 검수 · 위험 관리
  shield_check: {
    agent: 'shield', tool: 'guard', tab: '집행 점검', title: '집행 전 점검', stage: 2,
    goal: '광고를 만들기 전에 전환 추적, 랜딩 페이지, 정책 위반 가능성을 미리 확인해 문제를 예방해요.',
    doneWhen: '점검 4개를 통과하면 완료예요.',
    deps: ['flow'],
    steps: [
      { act: '픽셀 · 전환 이벤트 확인 중', ms: 1700, log: '픽셀 · 구매 전환 이벤트 정상' },
      { act: '랜딩 URL 응답 확인 중', ms: 1500, log: '랜딩 URL 응답 · 0.8초 · 모바일 최적화' },
      { act: '광고 정책 사전 점검 중', ms: 1800, log: '광고 정책 사전 점검 · 금칙어 없음' },
      { act: '예산 · 일정 겹침 확인 중', ms: 1400, log: '같은 계정 캠페인과 일정 겹침 없음' },
    ],
    artifacts: () => [{ k: 'doc', label: '집행 전 점검표', sub: '전환 추적 · 랜딩 · 정책 · 일정' }],
    evidence: () => ['광고 계정 설정'],
  },
  shield_review: {
    agent: 'shield', tool: 'guard', tab: '소재 검수', title: '소재 품질 검수', stage: 4,
    goal: 'Bloom이 만든 소재가 브랜드 가이드와 광고 정책에 맞는지 검수해요. 소재가 나오는 대로 바로 검수해요.',
    doneWhen: '맡은 소재가 모두 검수를 통과하면 완료예요.',
    deps: ['create'],
    wait: { create: 'Bloom이 소재를 만들고 있어요' },
    steps: [],
    artifacts: (p, j) => [{ k: 'doc', label: '소재 검수표', sub: `소재 ${(j?.params?.idx || [0, 1, 2, 3, 4]).map((i) => `0${i + 1}`).join(' · ')} 통과` }],
    evidence: () => ['브랜드 가이드', '매체 광고 정책'],
  },
  shield_risk: {
    agent: 'shield', tool: 'guard', tab: '위험', title: '활성화 전 위험 점검', stage: 6,
    goal: '광고비가 나가기 전에 예산 상한, 타깃 중복, 학습 기간 위험을 확인해 KRILL이 승인 요청을 결정하도록 도와요.',
    doneWhen: '위험 수준과 대비책이 정리되면 완료예요.',
    deps: ['block'],
    wait: { block: 'Block이 일시중지 상태로 광고를 만드는 중이에요' },
    steps: [
      { act: '예산 상한 확인 중', ms: 1500, log: (p) => `예산 상한 · 일 ${p.budgetLabel} · 30일 최대 ${p.monthLabel}` },
      { act: '타깃 중복 확인 중', ms: 1600, log: '같은 계정 활성 캠페인과 타깃 중복 12% · 낮음' },
      { act: '학습 기간 위험 확인 중', ms: 1400, log: '학습 기간 3~5일 · 성과 변동 가능' },
      { act: '지출 알림 설정 중', ms: 1300, log: '일 예산 80% 소진 · CPA 30% 급등 시 알림' },
    ],
    artifacts: () => [{ k: 'doc', label: '활성화 전 위험 점검', sub: '위험 수준 낮음 · 대비책 2개' }],
    evidence: () => ['광고 계정 캠페인 · 타깃'],
  },
  create: {
    agent: 'bloom', tool: 'studio', tab: 'AI 이미지', title: '광고 소재 5개 만들기', stage: 3,
    goal: 'Cloud가 찾은 근거와 성장 전략으로 광고 소재를 만들어요. 다 만든 소재는 Shield가 바로 검수해요.',
    doneWhen: '맡은 소재를 모두 만들면 완료예요.',
    deps: ['cloud', 'draft'],
    wait: { cloud: 'Cloud의 분석을 기다려요', draft: '소재 방향 초안을 기다려요' },
    steps: [],
    artifacts: (p, j) => [{ k: 'image', label: `광고 소재 ${(j?.params?.idx || [0, 1, 2, 3, 4]).length}개`, sub: (j?.params?.idx || [0, 1, 2, 3, 4]).map((i) => `0${i + 1}`).join(' · ') }],
    evidence: () => ['경쟁사 소구점 리포트', '카피 방향 3안'],
  },
  block: {
    agent: 'block', tool: 'adset', tab: '캠페인', title: '광고 세팅 · 일시중지 상태로 만들기', stage: 5,
    goal: '검수를 통과한 소재로 캠페인 · 광고 세트 · 광고를 구성하고, 광고비가 나가지 않는 일시중지 상태로 만들어요.',
    doneWhen: '광고가 일시중지 상태로 만들어지면 완료예요.',
    deps: ['shield_review', 'shield_check'],
    wait: { shield_review: 'Shield의 소재 검수를 기다려요', shield_check: 'Shield의 집행 전 점검을 기다려요' },
    steps: [
      { act: '캠페인 구성 중', ms: 1600, log: '캠페인 구성 · 구매 전환' },
      { act: '광고 세트 타깃 설정 중', ms: 1700, log: (p) => `광고 세트 · ${p.target}` },
      { act: '광고 5개 연결 중', ms: 1700, log: '광고 5개 · 소재 연결' },
      { act: '예산 · 일정 확인 중', ms: 1400, log: (p) => `예산 · 일 ${p.budgetLabel}, ${p.dateLabel}` },
    ],
    artifacts: (p) => [{ k: 'doc', label: '광고 세팅', sub: `캠페인 1 · 광고 세트 1 · 광고 5 · 일 ${p.budgetLabel}` }],
    evidence: () => ['검수를 통과한 소재 5개', '집행 전 점검표'],
  },
  // 활성화 승인을 받은 뒤에만 실행해요 (광고비 발생)
  block_live: {
    agent: 'block', tool: 'adset', tab: '광고', title: '광고 활성화 · 운영 시작', stage: 7,
    goal: '승인을 받으면 광고를 켜고, 성과에 맞춰 운영을 최적화할 준비를 해요.',
    doneWhen: '광고가 게재되고 운영 모니터링이 시작되면 완료예요.',
    deps: [],
    steps: [
      { act: '캠페인 활성화 중', ms: 1400, log: '캠페인 · 광고 활성화' },
      { act: '게재 상태 확인 중', ms: 1500, log: '게재 상태 확인 · 검토 중 → 게재 예정' },
      { act: '운영 최적화 규칙 준비 중', ms: 1400, log: '운영 규칙 · 성과 낮은 소재는 3일 뒤 교체 제안 (예산 변경은 승인 필요)' },
    ],
    artifacts: () => [{ k: 'chart', label: '운영 모니터링', sub: '게재 확인 · 소재 교체 제안 규칙' }],
    evidence: () => ['활성화 승인 기록'],
  },
  // Scout가 찾은 조회 업무 — 진행 중인 프로젝트와 따로 돌아가요
  recheck: {
    agent: 'cloud', tool: 'radar', tab: '성과', title: '캠페인 재점검', stage: 0,
    goal: '캠페인을 어떻게 할지 판단할 근거를 정리해요. 조회만 하고 바꾸지 않아요.',
    doneWhen: '판단 근거가 정리되면 완료예요.',
    deps: [],
    steps: [
      { act: '캠페인 성과 불러오는 중', ms: 1700, log: (p) => `성과 조회 · ${p.cpName}` },
      { act: '같은 소재의 최근 성과 비교 중', ms: 1900, log: '같은 소재 비교 · 다른 캠페인' },
      { act: '판단 근거 정리 중', ms: 1600, log: '판단 근거 3개 정리' },
    ],
    artifacts: (p) => [{ k: 'doc', label: '재점검 메모', sub: p.cpName }],
    evidence: (p) => [`${p.cpName} 성과`],
  },
};
// 대화로 맡긴 업무 — KRILL이 담당 에이전트에게 바로 배정하고, 대화의 업무 카드와 같은 진행 상태를 써요
const driven = (agent, tool, tab, title, goal) => ({ agent, tool, tab, title, goal, doneWhen: '대화 업무 카드의 단계가 모두 끝나면 완료예요.', stage: 0, deps: [], steps: [], driven: true, artifacts: () => [], evidence: () => ['대화 요청 · KRILL 배정'] });
Object.assign(JOB_SCRIPTS, {
  task_search: driven('cloud', 'radar', '탐색', '광고 소재 탐색', '광고 라이브러리와 공개 광고에서 조건에 맞는 소재를 찾아 정리해요.'),
  task_analyze: driven('cloud', 'radar', '분석', '광고 소재 분석', '소재의 장면 구성 · 소구점 · 후킹을 분석해 활용 방법을 정리해요.'),
  task_setup: driven('block', 'adset', '캠페인', '광고 세팅', '요청한 조건으로 캠페인 · 광고 세트 · 광고를 구성해요.'),
  task_clone: driven('block', 'adset', '캠페인', '캠페인 복제', '원본 캠페인을 조회하고 복제 조건으로 다시 구성해요.'),
  task_execute: driven('block', 'adset', '캠페인', '광고 계정 반영', '확정된 세팅을 광고 계정에 반영하고 결과를 확인해요.'),
  task_scout: driven('scout', 'scout', '신호 탐색', '개선할 업무 찾기', '연결된 광고 계정의 캠페인 신호를 살펴보고 지금 해 두면 좋은 일을 찾아요.'),
  task_activate: driven('block', 'adset', '캠페인', '광고 활성화', '승인된 캠페인과 광고를 켜요.'),
  task_pause: driven('block', 'adset', '캠페인', '광고 일시중지', '캠페인과 광고를 일시중지해 광고비가 더 나가지 않게 해요.'),
});
// 프로젝트에 캠페인을 더할 때 — 같은 제품 · 소재로 목적과 타깃만 다르게 만들어요 (일시중지 상태 · 광고비 없음)
export const CAMPAIGN_KINDS = {
  retarget: { id: 'retarget', label: '리타겟팅', code: '리타겟팅', objective: 'sales', budgetRate: 0.5, adset: '장바구니 이탈 · 상세 조회 30일', region: '대한민국 전체', desc: '상세페이지를 보거나 장바구니에 담은 사람에게 다시 보여 줘요' },
  prospect: { id: 'prospect', label: '신규 고객 확장', code: '신규확장', objective: 'sales', budgetRate: 0.7, adset: '관심사 · 유사 타깃 확장', region: '대한민국 전체', desc: '구매 고객과 비슷한 새 고객에게 넓혀요' },
  awareness: { id: 'awareness', label: '브랜드 인지도', code: '인지도', objective: 'awareness', budgetRate: 0.4, adset: '도달 최적화 · 넓은 타깃', region: '대한민국 전체', desc: '최대한 많은 사람에게 제품을 알려요' },
};
JOB_SCRIPTS.block_more = {
  agent: 'block', tool: 'adset', tab: '캠페인', title: '캠페인 추가 세팅', stage: 5,
  goal: '프로젝트의 소재와 운영 규칙으로 목적이 다른 캠페인을 하나 더 만들어요. 광고비가 나가지 않는 일시중지 상태로 만들어요.',
  doneWhen: '새 캠페인이 일시중지 상태로 만들어지면 완료예요.',
  deps: [],
  steps: [
    { act: '프로젝트 소재 확인 중', ms: 1300, log: (p) => `소재 확인 · ${p.product} 소재 ${p.nAds || 5}개` },
    { act: '캠페인 목적 설정 중', ms: 1300, log: (p) => `캠페인 목적 · ${p.kindLabel}` },
    { act: '광고 세트 타깃 설정 중', ms: 1500, log: (p) => `광고 세트 · ${p.kindAdset}` },
    { act: '예산 · 일정 확인 중', ms: 1200, log: (p) => `예산 · 일 ${p.kindBudgetLabel} · 내일 시작` },
  ],
  artifacts: (p) => [{ k: 'doc', label: `${p.kindLabel} 캠페인`, sub: `일시중지 · 일 ${p.kindBudgetLabel}` }],
  evidence: () => ['프로젝트 소재 (검수 통과)', '업체 운영 규칙'],
};
// 팀원 공유 — Slack 플러그인이 있어야 해요. 연결 전까지 이 업무만 기다리고 나머지는 계속해요.
JOB_SCRIPTS.flow_share = {
  agent: 'flow', tool: 'workspace', tab: '공유', title: '팀원에게 결과 공유', stage: 6, aux: true, apiOnly: true,
  goal: '준비한 결과를 요약해 팀 채널에 공유해요. 같은 결과는 한 번만 보내요.',
  doneWhen: '팀 채널에 결과 요약이 올라가면 완료예요.',
  deps: ['block'],
  wait: { block: 'Block이 광고 세팅을 마치면 공유해요' },
  steps: [
    { act: '공유할 결과 정리 중', ms: 1500, log: (p) => `공유 내용 정리 · ${p.product} 소재 5개 · 광고 세팅 요약` },
  ],
  artifacts: (p) => [{ k: 'link', label: '팀 채널 공유', sub: `#marketing · ${p.product} 결과 요약` }],
  evidence: () => ['광고 세팅 결과', '소재 검수 결과'],
};
// 연결이 늦게 끝났을 때: 연결 없이 지나간 단계를 플러그인으로 보완해요
JOB_SCRIPTS.plugin_catchup = {
  agent: 'shield', tool: 'guard', tab: '보완', title: '플러그인으로 보완', stage: 0, aux: true, apiOnly: true,
  goal: '연결 없이 지나간 단계를 새로 연결한 플러그인으로 보완해요. 다른 업무 결과는 바꾸지 않아요.',
  doneWhen: '보완 결과가 프로젝트에 반영되면 완료예요.',
  deps: [],
  steps: [{ act: '보완 결과 반영 중', ms: 1400, log: '보완 결과를 프로젝트에 반영' }],
  artifacts: (p, j) => [{ k: 'doc', label: j?.params?.label || '보완 결과', sub: j?.params?.sub || '' }],
  evidence: (p, j) => [j?.params?.evidence || '새로 연결한 플러그인'],
};
// 예전 버전에 저장된 업무(Block의 집행 전 점검)도 열 수 있게 남겨 둬요
JOB_SCRIPTS.block_check = { ...JOB_SCRIPTS.shield_check, agent: 'block', tool: 'adset', tab: '점검' };
export const groupOfKey = (k) => JOB_SCRIPTS[k]?.group || k;

// 플랜 한도에 맞춰 일을 나눠요: 한도가 크면 분석과 소재 제작을 여러 업무로 쪼개 동시에 돌려요
const pad2 = (n) => String(n).padStart(2, '0');
export function planJobs(slots) {
  const out = [{ key: 'flow' }];
  if (slots >= 2) out.push({ key: 'flow_report' }, { key: 'cloud_comp' }, { key: 'cloud_perf' }, { key: 'cloud_aud' });
  else out.push({ key: 'cloud' });
  out.push({ key: 'draft' }, { key: 'scout' }, { key: 'shield_check' });
  const n = Math.max(1, Math.min(slots, 5));
  const chunks = Array.from({ length: n }, () => []);
  [0, 1, 2, 3, 4].forEach((i) => { chunks[Math.floor((i * n) / 5)].push(i); });
  chunks.forEach((idx, c) => {
    const lab = idx.length === 5 ? '5개' : idx.map((i) => pad2(i + 1)).join(' · ');
    out.push({ key: 'create', idx, title: idx.length === 5 ? '광고 소재 5개 만들기' : `광고 소재 ${lab} 만들기`, session: c + 1, sessions: n });
    // 세션마다 Shield가 바로 이어서 검수해요
    out.push({ key: 'shield_review', idx, title: idx.length === 5 ? '소재 5개 품질 검수' : `소재 ${lab} 품질 검수`, session: c + 1, sessions: n, after: `create_${c + 1}` });
  });
  out.push({ key: 'block' }, { key: 'shield_risk' });
  return out;
}
// 단계 목록을 업무에 저장해요 (작업 기록 문장까지 미리 만들어 둬요)
export function buildSteps(key, P, params = {}) {
  if (key === 'create') {
    const idx = params.idx || [0, 1, 2, 3, 4];
    return idx.map((i) => ({ act: `소재 ${pad2(i + 1)} 만드는 중`, ms: idx.length === 1 ? 2600 : 1800, log: `소재 ${pad2(i + 1)} · ${P.hooks?.[i] || ''}` }));
  }
  if (key === 'shield_review') {
    const idx = params.idx || [0, 1, 2, 3, 4];
    return idx.map((i) => ({ act: `소재 ${pad2(i + 1)} 검수 중`, ms: idx.length === 1 ? 2000 : 1300, log: `소재 ${pad2(i + 1)} · 브랜드 가이드 · 금칙어 · 광고 정책 통과`, review: true }));
  }
  const Q = { ...P, ...params };
  return (JOB_SCRIPTS[key]?.steps || []).map((st) => ({ act: st.act, ms: st.ms, review: st.review, log: typeof st.log === 'function' ? st.log(Q) : st.log, s: typeof st.s === 'function' ? st.s(Q) : st.s }));
}
export const PLAN_ORDER = ['flow', 'cloud', 'draft', 'scout', 'create', 'block'];
// 크레딧이 많이 드는 단독 제작 업무 — 영상 · 상세페이지 (프로젝트 결과에 더해져요)
JOB_SCRIPTS.bloom_video = {
  agent: 'bloom', tool: 'studio', tab: '영상', title: '광고 영상 1종 만들기', stage: 3, aux: true,
  goal: '제품의 사용 장면과 소구점으로 15초 세로형 광고 영상을 만들어요.',
  doneWhen: '영상 1종이 완성되면 완료예요.',
  deps: [],
  steps: [
    { act: '장면 구성 짜는 중', ms: 1600, log: (p) => `장면 구성 · ${p.product} 사용 장면 4컷` },
    { act: '영상 만드는 중', ms: 2600, log: '영상 생성 · 9:16 · 15초' },
    { act: '자막 · 음악 입히는 중', ms: 1600, log: '자막 · 배경 음악 적용' },
  ],
  artifacts: () => [{ k: 'image', label: '광고 영상 1종', sub: '9:16 · 15초' }],
  evidence: () => ['제품 정보', '브랜드 가이드'],
};
JOB_SCRIPTS.bloom_detail = {
  agent: 'bloom', tool: 'studio', tab: '상세페이지', title: '상세페이지 만들기', stage: 3, aux: true,
  goal: '잘 팔리는 구조로 상세페이지 구성을 짜고 섹션별 디자인과 문구를 만들어요.',
  doneWhen: '상세페이지 시안 1종이 완성되면 완료예요.',
  deps: [],
  steps: [
    { act: '구성 기획하는 중', ms: 1800, log: '구성 기획 · 후킹 → 문제 → 해결 → 근거 → 혜택' },
    { act: '섹션 디자인하는 중', ms: 2600, log: '섹션 디자인 · 860px · 8개 섹션' },
    { act: '문구 다듬는 중', ms: 1600, log: '헤드카피 · 서브카피 정리' },
  ],
  artifacts: () => [{ k: 'doc', label: '상세페이지 시안', sub: '860px · 8개 섹션' }],
  evidence: () => ['제품 정보', '경쟁사 상세페이지 구성'],
};

// ---------- 업무 환경 준비 (처음 사용하는 사용자) ----------
// 업체 · 광고 계정을 연결하면 Master AI가 에이전트들에게 초기 분석을 나눠 맡겨요. 결과는 Back Stage에서 볼 수 있어요.
const envList = (a, n = 3) => (a && a.length ? `${a.slice(0, n).join(', ')}${a.length > n ? ` 외 ${a.length - n}개` : ''}` : '없음');
JOB_SCRIPTS.env_flow = {
  agent: 'flow', tool: 'workspace', tab: '연결', title: '업체 · 광고 계정 연결 정리', stage: 1, aux: true,
  goal: '업체별로 제품과 광고 계정을 연결하고, 프로젝트와 캠페인을 이어 붙여요. 다른 업체 자료가 섞이지 않게 나눠 둬요.',
  doneWhen: '업체마다 제품 · 광고 계정 · 캠페인이 연결되면 완료예요.',
  deps: [],
  steps: [
    { act: '업체별 제품 연결 중', ms: 1500, log: (p) => `업체 ${p.nWs}곳 · 제품 ${p.nProd}개 연결 · ${envList(p.wsNames)}` },
    { act: '광고 계정 연결 확인 중', ms: 1500, log: (p) => (p.nAcct ? `광고 계정 ${p.nAcct}개 · ${envList(p.acctNames)}` : '연결된 광고 계정 없음 · 제품 정보로 할 수 있는 업무부터 준비') },
    { act: '캠페인 · 프로젝트 연결 중', ms: 1300, log: (p) => (p.nCamp ? `기존 캠페인 ${p.nCamp}개를 업체별 운영 프로젝트에 연결` : '연결할 기존 캠페인 없음') },
    { act: '외부 서비스 접근 상태 확인 중', ms: 1200, log: (p) => `플러그인 ${p.nPlug}개 연결 · 데이터 접근 상태 정상` },
  ],
  artifacts: (p) => [{ k: 'doc', label: '업무 환경 연결 현황', sub: `업체 ${p.nWs}곳 · 광고 계정 ${p.nAcct}개` }],
  evidence: () => ['등록한 판매 사이트', '연결한 광고 계정'],
};
JOB_SCRIPTS.env_cloud = {
  agent: 'cloud', tool: 'radar', tab: '성과', title: '최근 광고 성과 분석', stage: 2, aux: true,
  goal: '연결된 광고 계정의 최근 성과에서 광고비 · ROAS · CPA · 전환 흐름과 위닝 · 효율 저하 소재를 찾아요. 성과 데이터가 없으면 제품과 시장 정보부터 분석해요.',
  doneWhen: '성과 요약과 개선 기회가 정리되면 완료예요.',
  deps: [],
  steps: [
    { act: '최근 30일 성과 불러오는 중', ms: 1800, log: (p) => (p.perf ? `최근 30일 · 광고비 ${p.spend} · ROAS ${p.roas} · CPA ${p.cpa}` : '광고 성과 데이터 없음 · 제품 · 시장 정보 분석으로 진행') },
    { act: '위닝 · 효율 저하 소재 확인 중', ms: 1700, log: (p) => (p.perf ? `위닝 소재 ${p.win}개 · 효율 저하 ${p.down}개 · 판정 보류 ${p.hold}개` : `${p.cat} 카테고리 공개 광고 흐름 확인`) },
    { act: '운영 패턴 · 개선 기회 정리 중', ms: 1600, log: (p) => (p.perf ? '운영 패턴 · 상위 소재 집중 · 일 예산 변동 적음' : '목표 초안을 위한 업종 기준 정리') },
  ],
  artifacts: (p) => [{ k: 'chart', label: p.perf ? '최근 30일 성과 요약' : '제품 · 시장 분석 요약', sub: p.perf ? `ROAS ${p.roas} · CPA ${p.cpa}` : `${p.cat} 카테고리` }],
  evidence: (p) => [p.perf ? '연결된 광고 계정 성과 (최근 30일)' : '등록한 제품 정보'],
};
JOB_SCRIPTS.env_bloom = {
  agent: 'bloom', tool: 'studio', tab: '브랜드', title: '브랜드 톤 · 소구점 분석', stage: 2, aux: true,
  goal: '기존 광고 소재와 제품 정보에서 소구점과 브랜드 톤앤매너를 정리하고 앞으로 만들 콘텐츠 방향을 잡아요.',
  doneWhen: '소구점과 콘텐츠 방향이 정리되면 완료예요.',
  deps: [],
  steps: [
    { act: '기존 광고 소재 살펴보는 중', ms: 1600, log: (p) => (p.nCr ? `기존 소재 ${p.nCr}개 · 형식과 첫 장면 확인` : '기존 소재 없음 · 상세페이지 기준으로 확인') },
    { act: '제품 소구점 정리 중', ms: 1600, log: (p) => `소구점 · ${envList(p.appeals)}` },
    { act: '톤앤매너 · 콘텐츠 방향 정리 중', ms: 1500, log: '톤앤매너 · 결과를 먼저 보여 주는 구성, 담백한 문장' },
  ],
  artifacts: (p) => [{ k: 'doc', label: '콘텐츠 제작 방향', sub: `소구점 ${Math.min(3, (p.appeals || []).length)}개 · 톤앤매너` }],
  evidence: () => ['기존 광고 소재', '제품 상세페이지'],
};
JOB_SCRIPTS.env_block = {
  agent: 'block', tool: 'adset', tab: '계정', title: '캠페인 구조 · 실행 범위 확인', stage: 2, aux: true,
  goal: '기존 캠페인 구조와 운영 규칙을 확인하고, 계정마다 KRILL이 실행할 수 있는 범위를 정리해요. 광고는 바꾸지 않아요.',
  doneWhen: '계정별 실행 가능 범위가 정리되면 완료예요.',
  deps: [],
  steps: [
    { act: '기존 캠페인 구조 확인 중', ms: 1600, log: (p) => `캠페인 ${p.nCamp}개 · 목적별 구조 확인` },
    { act: '계정 실행 범위 확인 중', ms: 1500, log: (p) => `광고 관리 가능 ${p.nWrite}개 · 조회만 ${p.nRead}개` },
    { act: '신규 세팅에 필요한 정보 확인 중', ms: 1300, log: '픽셀 · 랜딩 페이지 · 네이밍 규칙 확인' },
  ],
  artifacts: (p) => [{ k: 'doc', label: '계정별 실행 범위', sub: `관리 ${p.nWrite}개 · 조회 ${p.nRead}개` }],
  evidence: () => ['연결한 광고 계정 권한', '기존 캠페인 설정'],
};
JOB_SCRIPTS.env_shield = {
  agent: 'shield', tool: 'guard', tab: '검수', title: '계정 매칭 · 권한 검수', stage: 2, aux: true,
  goal: '업체와 광고 계정이 바르게 연결됐는지, 접근 · 실행 권한과 광고비 범위가 맞는지, 빠진 데이터가 없는지 확인해요.',
  doneWhen: '매칭 · 권한 · 데이터 검수가 끝나면 완료예요.',
  deps: [],
  steps: [
    { act: '업체 · 계정 매칭 검수 중', ms: 1500, log: (p) => (p.mismatch ? `확인 필요 · ${p.mismatch}` : '업체 · 광고 계정 매칭 이상 없음') },
    { act: '접근 · 실행 권한 확인 중', ms: 1400, log: (p) => `실행 권한 · ${p.spendText}` },
    { act: '데이터 오류 · 누락 확인 중', ms: 1400, log: (p) => (p.missing ? `누락 · ${p.missing}` : '데이터 누락 없음') },
  ],
  artifacts: () => [{ k: 'doc', label: '매칭 · 권한 검수 결과', sub: '업체 · 계정 · 광고비 범위' }],
  evidence: () => ['업체 등록 정보', '광고 계정 권한', '업무 진행 방식 설정'],
};
JOB_SCRIPTS.env_scout = {
  agent: 'scout', tool: 'scout', tab: '신호 탐색', title: '놓치고 있는 업무 찾기', stage: 3, aux: true,
  goal: '기존 광고와 제품 정보에서 개선할 수 있는 업무, 새 소재 기회, 놓치고 있는 마케팅 업무를 찾아요. 근거가 있을 때만 제안해요.',
  doneWhen: '근거 있는 제안을 정리하면 완료예요.',
  deps: [],
  steps: [
    { act: '개선할 광고 찾는 중', ms: 1700, log: (p) => (p.perf ? `개선 후보 · 효율 저하 ${p.down}개 · 피로 의심 ${p.fatigue}개` : '연결된 광고 없음 · 광고 계정 연결 후 다시 찾아요') },
    { act: '새 소재 기회 찾는 중', ms: 1500, log: (p) => (p.nProd ? `신규 소재 기회 · ${envList(p.prodNames, 2)}` : '등록된 제품 없음') },
    { act: '놓친 업무 정리 중', ms: 1300, log: (p) => p.missText || '놓친 업무 없음' },
  ],
  artifacts: (p) => [{ k: 'idea', label: '추천 첫 업무', sub: p.ideas || '광고 성과 분석 · 소재 제작' }],
  evidence: () => ['연결된 캠페인', '등록한 제품'],
};
