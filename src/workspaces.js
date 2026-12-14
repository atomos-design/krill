// 업체(워크스페이스) · 제품 · 운영 규칙 레지스트리 (Mock)
// 업체 · 제품 · 예산은 설명을 위한 가상 예시예요. 실제 운영 현황이 아니에요.
// 업체별로 광고 계정 · 운영 규칙 · 예산 정책을 따로 두고, 다른 업체 자료를 섞어 쓰지 않아요.

export const WORKSPACES = [
  {
    id: 'ws_lumiere', siteUrl: 'https://lumierelab.example.com', share: 0.4, color: '#a9b8d8', name: '루미에르랩', re: /루미에르/, cat: '뷰티', manager: '이서연', defaultAccount: 'act_meta_1',
    guide: '성분 수치는 공식 표기만 써요 · 피부 고민 해결 중심', banned: '의학적 효능 표현 · 경쟁사 비교', naming: '브랜드_제품_목표_MMDD',
    channel: 'Meta', budget: { monthly: 6000000, autoCap: 150000 }, policy: 'v3 · 12월 2일 이서연 승인',
  },
  {
    id: 'ws_greenday', siteUrl: 'https://greenday.example.com', share: 0.2, color: '#a9cdb6', name: '그린데이', re: /그린\s*데이/, cat: '식품', manager: '박준호', defaultAccount: 'act_meta_2',
    guide: '영양 성분은 1회 제공량 기준으로 표기', banned: '체중 감량 효과 표현', naming: '브랜드_제품_목표_MMDD',
    channel: 'Meta', budget: { monthly: 3000000, autoCap: 80000 }, policy: 'v2 · 11월 28일 박준호 승인',
  },
  {
    id: 'ws_detron', siteUrl: 'https://detron.example.com', share: 0.25, color: '#bcaad9', name: '디트론', re: /디트론/, cat: '카케어', manager: '이서연', defaultAccount: 'act_meta_4',
    guide: '실제 세차 장면 위주 · 과장된 광택 연출 금지', banned: '타사 제품 비하 · 도장 손상 보장 표현', naming: '브랜드_제품_목표_MMDD',
    channel: 'Meta', budget: { monthly: 4000000, autoCap: 100000 }, policy: 'v1 · 12월 5일 이서연 승인',
  },
  {
    id: 'ws_jsg', siteUrl: 'https://jsgotgan.example.com', share: 0.15, color: '#d5b98e', name: '정성곳간', re: /정성\s*곳간/, cat: '식품', manager: '최지은', defaultAccount: 'act_meta_5',
    guide: '조리 장면과 원재료 강조 · 원산지는 상세페이지 표기 기준', banned: '건강 기능 효능 표현', naming: '브랜드_제품_목표_MMDD',
    channel: 'Meta', budget: { monthly: 3000000, autoCap: 80000 }, policy: 'v2 · 12월 1일 최지은 승인',
  },
];

// 같은 이름이 여러 제품에 걸칠 수 있는 묶음 — '세럼'처럼 모호한 말은 후보를 보여 주고 확인해요
export const FAMILIES = [
  { id: 'serum', re: /세럼/, label: '세럼' },
  { id: 'granola', re: /그래놀라/, label: '그래놀라' },
  { id: 'carwash', re: /(세차|카\s*케어)\s*(용품|제품)?/, label: '세차 용품' },
  { id: 'soup', re: /(탕|국물)\s*(제품|류)/, label: '국물 요리' },
];

const BEAUTY_PAL = [
  ['#f4e9df', '#ead5c3', '#fff8f0', '#d9822b', '#3b2516'], ['#fff3d6', '#ffe3a3', '#ffffff', '#e0a21a', '#3a2a0a'], ['#e9f1f7', '#d3e3ef', '#ffffff', '#3d78b6', '#16283d'],
  ['#f6e6ea', '#ecd0d8', '#fff7f9', '#c25472', '#3d1622'], ['#eef3e6', '#dbe7c9', '#ffffff', '#5e8c2f', '#1f2d10'],
];
const FOOD_PAL = [
  ['#f5ecdc', '#ead8b8', '#fffaf0', '#b9792a', '#3a2610'], ['#fdf1e2', '#f6dcc0', '#ffffff', '#d36b2c', '#3b1d0b'], ['#e8f2ec', '#cfe4d6', '#ffffff', '#2f8a5b', '#0f2a1b'],
  ['#f3efe6', '#e3dccb', '#fffdf7', '#8a6a2f', '#2b210d'], ['#fff4e0', '#ffe2b0', '#ffffff', '#e08a00', '#3a2400'],
];
const CAR_PAL = [
  ['#e8f1f8', '#cfe1ef', '#ffffff', '#1f6fb2', '#0d2338'], ['#eaf6f4', '#cdeae5', '#ffffff', '#14897a', '#0b2a26'], ['#f2f4f7', '#dde2ea', '#ffffff', '#4b5b73', '#171d27'],
  ['#fff4e6', '#ffe2bf', '#ffffff', '#e27a10', '#3a2205'], ['#eef2ff', '#d9e0ff', '#ffffff', '#3d5afe', '#121a3d'],
];
export const PAL_BY_CAT = { 뷰티: BEAUTY_PAL, 식품: FOOD_PAL, 카케어: CAR_PAL };

// status: new(출시 준비) · selling(판매 중) · weekly: 이번 주 광고 일정이 잡힌 제품 (운영 일정 · Mock)
// rule: 업체가 승인한 운영 기본값 — 이 값만 써요. 신규 제품 예산을 임의로 추정하지 않아요.
export const PRODUCTS = [
  {
    id: 'np1', spec: '비타C 12% · 각질 정돈 · 아침 루틴용 70매', ws: 'ws_lumiere', name: '비타C 토너 패드', re: /토너\s*패드|비타\s*c?\s*패드/i, family: null, cat: '뷰티', scene: 'cream', status: 'new', weekly: true,
    accountId: 'act_meta_1', price: '28,000원', landingUrl: 'https://lumierelab.example.com/vita-toner-pad',
    appeals: ['사용 장면', '성분 수치', '기간 체감'], target: '여성 25~44세 · 대한민국 전체', age: [25, 44], gender: 'female',
    rule: { objective: 'sales', daily: 100000, by: '이서연', at: '12월 2일' },
    hooks: [['한 장으로', '끝내는 아침 결 정돈'], ['비타C 12%,', '닦아내는 맑은 톤'], ['세럼 전에', '패드 한 장'], ['3일 써 보면', '달라지는 피부결'], ['출시 기념', '첫 구매 20%']],
    text: '하루 한 장, 비타C 12% 토너 패드로 아침 피부결을 정돈해 보세요. 출시 기념 첫 구매 20% 할인.',
  },
  {
    id: 'np3', spec: '히알루론산 5중 · 끈적임 없는 제형 · 50ml', ws: 'ws_lumiere', name: '수분 세럼', re: /수분\s*세럼|히알루론/, family: 'serum', cat: '뷰티', scene: 'serum', status: 'new', weekly: true,
    accountId: 'act_meta_1', price: '32,000원', landingUrl: 'https://lumierelab.example.com/hydra-serum',
    appeals: ['수분 지속', '성분 수치', '사용 장면'], target: '여성 25~44세 · 대한민국 전체', age: [25, 44], gender: 'female',
    rule: { objective: 'sales', daily: 30000, by: '이서연', at: '12월 2일' },
    hooks: [['속건조까지', '한 번에 채우는 수분'], ['히알루론산 5중,', '가볍게 스며드는 세럼'], ['아침 화장 전', '세 방울이면 충분'], ['건조한 겨울,', '피부 속 수분 지키기'], ['출시 기념', '본품 1+1']],
    text: '히알루론산 5중 수분 세럼으로 속건조까지 채워 보세요. 출시 기념 본품 1+1.',
  },
  {
    id: 'np4', spec: '비타C 15% · 저자극 · 30ml', ws: 'ws_lumiere', name: '비타C 세럼', re: /비타\s*c?\s*세럼|비타민\s*세럼/i, family: 'serum', cat: '뷰티', scene: 'serum', status: 'selling', weekly: false,
    accountId: 'act_meta_1', price: '35,000원', landingUrl: 'https://lumierelab.example.com/vita-serum',
    appeals: ['톤 개선', '성분 수치', '비포애프터'], target: '여성 25~44세 · 대한민국 전체', age: [25, 44], gender: 'female',
    rule: { objective: 'sales', daily: 50000, by: '이서연', at: '11월 28일' },
    hooks: [['비타C 15%,', '맑게 밝히는 톤'], ['칙칙한 오후에도', '환한 피부'], ['자극은 낮게,', '효과는 선명하게'], ['2주 사용 후', '달라진 톤 체감'], ['연말 기획', '세럼 2+1']],
    text: '비타C 15% 세럼으로 칙칙한 톤을 맑게 밝혀 보세요. 연말 기획 2+1.',
  },
  {
    id: 'np2', spec: '단백질 15g · 저당 · 10개입', ws: 'ws_greenday', name: '프로틴 그래놀라 바', re: /그래놀라\s*바|프로틴\s*바|단백질\s*바/, family: 'granola', cat: '식품', scene: 'food', status: 'new', weekly: false,
    accountId: 'act_meta_2', price: '19,900원', landingUrl: 'https://greenday.example.com/protein-bar',
    appeals: ['영양 수치', '식감', '사용 상황'], target: '전체 25~54세 · 대한민국 전체', age: [25, 54], gender: 'all',
    rule: { objective: 'sales', daily: 50000, by: '박준호', at: '11월 28일' },
    hooks: [['단백질 15g,', '오후 4시의 간식'], ['바삭하게', '한 손으로'], ['운동 끝나고', '가볍게 채우기'], ['설탕은 줄이고', '고소함은 그대로'], ['출시 기념', '10개입 1+1']],
    text: '단백질 15g을 바삭한 그래놀라 바 하나로. 출시 기념 10개입 1+1.',
  },
  {
    id: 'np5', spec: '통귀리 60% · 설탕 30% 줄임 · 500g', ws: 'ws_greenday', name: '오트 그래놀라', re: /오트\s*그래놀라|오트밀/, family: 'granola', cat: '식품', scene: 'food', status: 'selling', weekly: false,
    accountId: 'act_meta_2', price: '12,900원', landingUrl: 'https://greenday.example.com/oat-granola',
    appeals: ['원재료', '간편함', '혜택'], target: '전체 25~54세 · 대한민국 전체', age: [25, 54], gender: 'all',
    rule: { objective: 'traffic', daily: 30000, by: '박준호', at: '11월 28일' },
    hooks: [['아침 한 그릇,', '오트 듬뿍 그래놀라'], ['우유에 부어', '30초 완성'], ['통귀리 60%,', '든든한 시작'], ['설탕 줄인', '고소한 바삭함'], ['연말 기획전', '2봉 20% 할인']],
    text: '통귀리 60% 오트 그래놀라로 든든한 아침을. 연말 기획전 2봉 20% 할인.',
  },
  {
    id: 'np6', spec: '시트러스 향 · 중성 pH · 1L', ws: 'ws_detron', name: '아로마 프리워시', re: /프리\s*워시|아로마/, family: 'carwash', cat: '카케어', scene: 'cleaning', status: 'new', weekly: true,
    accountId: 'act_meta_4', price: '24,000원', landingUrl: 'https://detron.example.com/aroma-prewash',
    appeals: ['사용 장면', '향', '시간 절약'], target: '남성 25~54세 · 대한민국 전체', age: [25, 54], gender: 'male',
    rule: { objective: 'sales', daily: 50000, by: '이서연', at: '12월 5일' },
    hooks: [['문지르기 전에', '먼저 불리는 세차'], ['시트러스 향으로', '기분까지 상쾌하게'], ['흠집 걱정 없이', '오염만 쏙'], ['폼 한 번에', '세차 시간 절반'], ['출시 기념', '전용 폼건 증정']],
    text: '문지르기 전에 먼저 불려 주는 아로마 프리워시. 출시 기념 전용 폼건 증정.',
  },
  {
    id: 'np7', spec: '중성 pH · 코팅 보호 · 500ml', ws: 'ws_detron', name: '카샴푸', re: /카\s*샴푸|세차\s*샴푸/, family: 'carwash', cat: '카케어', scene: 'cleaning', status: 'selling', weekly: true,
    accountId: 'act_meta_4', price: '18,000원', landingUrl: 'https://detron.example.com/car-shampoo',
    appeals: ['거품', '코팅 보호', '혜택'], target: '전체 25~54세 · 대한민국 전체', age: [25, 54], gender: 'all',
    rule: { objective: 'traffic', daily: 30000, by: '이서연', at: '12월 5일' },
    hooks: [['중성 pH로', '코팅은 지키고'], ['풍성한 거품,', '부드러운 세차'], ['한 병으로', '30번 세차'], ['물때 없이', '깔끔한 마무리'], ['겨울 세차', '1+1 기획']],
    text: '코팅은 지키고 오염만 씻어 내는 중성 카샴푸. 겨울 세차 1+1 기획.',
  },
  {
    id: 'np8', spec: '살코기 200g · 12시간 끓인 육수 · 1팩', ws: 'ws_jsg', name: '뼈없는 갈비탕', re: /갈비탕/, family: 'soup', cat: '식품', scene: 'food', status: 'new', weekly: true,
    accountId: 'act_meta_6', price: '9,900원', landingUrl: 'https://jsg.example.com/galbitang',
    appeals: ['원재료', '간편함', '선물'], target: '전체 30~59세 · 대한민국 전체', age: [30, 59], gender: 'all',
    rule: { objective: 'sales', daily: 50000, by: '최지은', at: '12월 1일' },
    hooks: [['뼈 바를 필요 없이', '살코기 가득'], ['12시간 끓인', '진한 국물'], ['데우기만 하면', '5분 한 끼'], ['명절 선물로', '든든한 갈비탕'], ['출시 기념', '3팩 무료배송']],
    text: '12시간 끓인 진한 국물에 살코기만 가득. 출시 기념 3팩 무료배송.',
  },
  {
    id: 'np9', spec: '사골 100% · 첨가물 없음 · 500g', ws: 'ws_jsg', name: '사골곰탕', re: /사골|곰탕/, family: 'soup', cat: '식품', scene: 'food', status: 'selling', weekly: true,
    accountId: 'act_meta_5', price: '7,900원', landingUrl: 'https://jsg.example.com/gomtang',
    appeals: ['원재료', '간편함', '혜택'], target: '전체 30~59세 · 대한민국 전체', age: [30, 59], gender: 'all',
    rule: { objective: 'sales', daily: 30000, by: '최지은', at: '12월 1일' },
    hooks: [['사골만 24시간,', '맑고 진한 곰탕'], ['아침 국으로', '데워 먹는 한 그릇'], ['첨가물 없이', '정직한 국물'], ['한 팩으로', '두 그릇'], ['겨울 기획', '10팩 묶음 할인']],
    text: '사골만 24시간 우려낸 맑고 진한 곰탕. 겨울 기획 10팩 묶음 할인.',
  },
].map((p) => ({ ...p, brand: WORKSPACES.find((w) => w.id === p.ws).name }));

// ---------- 보이는 범위 (처음 사용하는 사용자는 직접 등록한 업체 · 제품만 써요) ----------
// MASTER_*는 전체 목록, WORKSPACES · PRODUCTS는 지금 사용자에게 보이는 목록이에요.
const MASTER_WS = [...WORKSPACES];
const MASTER_PR = [...PRODUCTS];
let SCOPE = null; // null: 숙련된 사용자 (기존 업체 전체) · { ws:Set, products:Set }: 처음 사용하는 사용자
function refreshScope() {
  const okW = (w) => (SCOPE ? SCOPE.ws.has(w.id) : !w.tag);
  const okP = (p) => (SCOPE ? SCOPE.products.has(p.id) && SCOPE.ws.has(p.ws) : !p.tag);
  WORKSPACES.splice(0, WORKSPACES.length, ...MASTER_WS.filter(okW));
  PRODUCTS.splice(0, PRODUCTS.length, ...MASTER_PR.filter(okP));
}
export function setScope(sc) {
  SCOPE = sc ? { ws: new Set(sc.ws || []), products: new Set(sc.products || []) } : null;
  refreshScope();
}
export const scoped = () => !!SCOPE;
export const allWorkspaces = () => MASTER_WS;
export const allProducts = () => MASTER_PR;
export const masterWs = (id) => MASTER_WS.find((w) => w.id === id) || null;
export const masterProduct = (id) => MASTER_PR.find((p) => p.id === id) || null;
export const masterProductsOf = (wsId) => MASTER_PR.filter((p) => p.ws === wsId);
// 처음 사용하는 사용자가 만든 업체 · 제품 기록을 지워요 (다시 시작할 때)
export function purgeTagged(tag = 'new') {
  const cat = loadCatalog();
  for (const [k, v] of Object.entries(cat.ws || {})) if (v.tag === tag) delete cat.ws[k];
  for (const [k, v] of Object.entries(cat.products || {})) if (v.tag === tag) delete cat.products[k];
  saveCatalog(cat);
  for (let i = MASTER_WS.length - 1; i >= 0; i--) if (MASTER_WS[i].tag === tag) MASTER_WS.splice(i, 1);
  for (let i = MASTER_PR.length - 1; i >= 0; i--) if (MASTER_PR[i].tag === tag) MASTER_PR.splice(i, 1);
  refreshScope();
}

export const wsById = (id) => WORKSPACES.find((w) => w.id === id) || null;
// 광고 계정의 브랜드 이름으로 업체 찾기 — 업체 이름을 바꿔도 예전 이름으로 연결된 계정은 그대로 따라와요
export const wsMatchesBrand = (w, brand) => !!w && !!brand && (w.name === brand || (w.prevNames || []).includes(brand));
export const wsByBrand = (brand) => WORKSPACES.find((w) => wsMatchesBrand(w, brand)) || null;
// 광고 계정이 연결된 업체 — 사용자가 고른 업체가 있으면 그걸 따르고, 없으면 계정의 브랜드 이름으로 찾아요
export const wsOfAcct = (a) => (a?.wsId ? wsById(a.wsId) : wsByBrand(a?.brand));
export const productById = (id) => PRODUCTS.find((p) => p.id === id) || null;
export const productsOf = (wsId) => PRODUCTS.filter((p) => p.ws === wsId);
export const wsOfProduct = (pid) => wsById(productById(pid)?.ws);
export const familyLabel = (id) => FAMILIES.find((f) => f.id === id)?.label || '제품';

// ---------- 요청에서 대상 찾기 ----------
// 업체 · 제품 이름을 찾고, '세럼'처럼 여러 제품에 걸치는 말은 후보 묶음으로 남겨요.
// 업체 범위가 있으면 그 업체 제품 안에서만 후보를 찾아요 (다른 업체 자료를 섞지 않아요).
export function parseTargets(text, { ctxWs } = {}) {
  let rest = ` ${text} `;
  const products = [];
  for (const p of PRODUCTS) {
    const m = rest.match(p.re);
    if (m) { products.push(p.id); rest = rest.replace(p.re, ' '.repeat(m[0].length)); }
  }
  const wss = WORKSPACES.filter((w) => w.re.test(text)).map((w) => w.id);
  const scopeWs = wss.length ? wss : [...new Set([...products.map((id) => productById(id).ws), ...(ctxWs ? [ctxWs] : [])])];
  const groups = [];
  for (const f of FAMILIES) {
    if (!f.re.test(rest)) continue;
    const inScope = PRODUCTS.filter((p) => p.family === f.id && (!scopeWs.length || scopeWs.includes(p.ws)) && !products.includes(p.id));
    const pool = inScope.length ? inScope : PRODUCTS.filter((p) => p.family === f.id && !products.includes(p.id));
    groups.push({ family: f.id, label: f.label, candidates: pool.map((p) => p.id) });
  }
  // 업체만 말했을 때: 그 업체의 신제품(또는 전체 제품)이 후보예요
  const fresh = /(신제품|신상|새\s*제품|새로\s*나온|출시)/.test(text);
  for (const ws of wss) {
    if (products.some((id) => productById(id).ws === ws) || groups.some((g) => g.candidates.some((id) => productById(id).ws === ws))) continue;
    const list = productsOf(ws).filter((p) => !fresh || p.status === 'new');
    groups.push({ family: null, ws, label: fresh ? `${wsById(ws).name} 신제품` : `${wsById(ws).name} 제품`, candidates: (list.length ? list : productsOf(ws)).map((p) => p.id) });
  }
  const t = text.replace(/\s/g, '');
  const run = /(집행(?!준비|전)|켜줘|켜\s*줘|활성화|게재|라이브|돌려줘)/.test(t) && !/(준비만|켜지마|집행하지마|집행은하지)/.test(t);
  const bulk = /(일괄|한꺼번에\s*검토|모든\s*업체|업체별로|업체들|여러\s*업체|한\s*번에\s*준비|한꺼번에\s*준비|광고할\s*제품들?|제품들을?\s*찾아|이번\s*주\s*광고할|준비할\s*제품)/.test(text);
  return { products, groups, wss, run, bulk, extend: /(도\s*하고|도\s*같이|도\s*준비|도\s*해|추가해|추가로|같이)/.test(text) };
}

// ---------- 업체 · 제품 추가 · 수정 ----------
// 사용자가 추가하거나 고친 업체 · 제품은 이 브라우저에 따로 저장하고, 위의 기본 목록에 덮어써요.
// 대화를 처음부터 다시 시작해도 업체 · 제품 설정은 그대로 남아요.
export const WS_CATS = ['뷰티', '식품', '카케어', '패션', '생활', '기타'];
const WS_COLORS = ['#e3b5a4', '#9fc3d6', '#c9c08f', '#b6a6cf', '#9fcfbf', '#d9a7bd'];
const SCENE_BY_CAT = { 뷰티: 'serum', 식품: 'food', 카케어: 'cleaning' };
const APPEALS_BY_CAT = { 뷰티: ['사용 장면', '성분 수치', '기간 체감'], 식품: ['조리 장면', '원재료', '간편함'], 카케어: ['사용 장면', '전후 비교', '간편함'] };
const ORIG = new Map([...WORKSPACES, ...PRODUCTS].map((x) => [x.id, { name: x.name, re: x.re }]));
// 처음 사용하는 사용자가 등록한 업체 · 제품은 tag: 'new'로 따로 표시해요 (숙련된 사용자 화면에는 섞이지 않아요)
let SAVE_TAG = null;
export const setSaveTag = (t) => { SAVE_TAG = t || null; };
const esc = (ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const loose = (t) => t.replace(/\s+/g, '').split('').map(esc).join('\\s*');
// '무향 섬유유연제 2L'처럼 용량이 붙은 이름은 '무향 섬유유연제'라고만 해도 찾아요
export const nameRe = (name) => {
  const full = String(name).trim();
  const core = full.replace(/\s*[\d.,]+\s*(ml|l|g|kg|매|개|입|팩|ea|p)?$/i, '').trim();
  return new RegExp(core && core !== full && core.replace(/\s/g, '').length >= 2 ? `${loose(full)}|${loose(core)}` : loose(full), 'i');
};
const reFor = (id, name) => (ORIG.get(id)?.name === name ? ORIG.get(id).re : nameRe(name));
const LS_CATALOG = 'krill-catalog';
export function loadCatalog() {
  try { return JSON.parse(localStorage.getItem(LS_CATALOG) || 'null') || { ws: {}, products: {} }; } catch (e) { return { ws: {}, products: {} }; }
}
function saveCatalog(c) { try { localStorage.setItem(LS_CATALOG, JSON.stringify(c)); } catch (e) { /* storage unavailable */ } }
const plain = (o) => { const { re, brand, ...rest } = o; return JSON.parse(JSON.stringify(rest)); };
export function applyCatalog(cat) {
  if (!cat) return;
  for (const [id, d] of Object.entries(cat.ws || {})) {
    const cur = MASTER_WS.find((w) => w.id === id);
    const next = { ...d, id, re: reFor(id, d.name) };
    if (cur) Object.assign(cur, next); else MASTER_WS.push(next);
  }
  for (const [id, d] of Object.entries(cat.products || {})) {
    const cur = MASTER_PR.find((p) => p.id === id);
    const next = { ...d, id, re: reFor(id, d.name) };
    if (cur) Object.assign(cur, next); else MASTER_PR.push(next);
  }
  for (const p of MASTER_PR) p.brand = masterWs(p.ws)?.name || p.brand;
  refreshScope();
}
export const normUrl = (u) => { const t = String(u || '').trim(); return !t ? '' : /^https?:\/\//i.test(t) ? t : `https://${t}`; };
const today = () => { const d = new Date(); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
// 업체 저장: 필수는 업체명 · 사이트 링크. 나머지는 비워 두면 기본값을 써요.
export function saveWorkspace(id, f, me) {
  const cat = loadCatalog();
  const cur = id ? masterWs(id) : null;
  const wid = cur ? cur.id : `ws_${Date.now().toString(36)}`;
  const name = f.name.trim();
  const base = cur ? plain(cur) : {
    share: 0, color: WS_COLORS[WORKSPACES.length % WS_COLORS.length], defaultAccount: null, naming: '브랜드_제품_목표_MMDD', channel: 'Meta',
    budget: { monthly: 0, autoCap: 0 }, policy: `신규 · ${today()} ${me} 등록 · 운영 규칙 승인 전`, ...(SAVE_TAG ? { tag: SAVE_TAG } : {}),
  };
  const prevNames = cur && cur.name !== name ? [...new Set([...(cur.prevNames || []), cur.name])] : cur?.prevNames || [];
  const data = {
    ...base, name, prevNames, siteUrl: normUrl(f.siteUrl), cat: f.cat || base.cat || '기타', manager: f.manager || base.manager || me,
    guide: (f.guide || '').trim() || (cur ? cur.guide : '아직 정하지 않았어요'), banned: (f.banned || '').trim() || (cur ? cur.banned : '아직 정하지 않았어요'),
  };
  cat.ws[wid] = data;
  saveCatalog(cat);
  if (SCOPE) SCOPE.ws.add(wid);
  applyCatalog({ ws: { [wid]: data } });
  for (const p of MASTER_PR) if (p.ws === wid) p.brand = name;
  return wid;
}
// 제품 저장: 필수는 상품명. 상품 링크를 비우면 업체 사이트 링크를 써요.
export function saveProduct(id, f) {
  const cat = loadCatalog();
  const cur = id ? masterProduct(id) : null;
  const ws = masterWs(f.ws) || masterWs(cur?.ws);
  const pid = cur ? cur.id : `np_${Date.now().toString(36)}`;
  const name = f.name.trim();
  const short = name.length > 8 ? `${name.slice(0, 8)}…` : name;
  const base = cur ? plain(cur) : {
    weekly: false, accountId: ws.defaultAccount || null, appeals: APPEALS_BY_CAT[ws.cat] || ['사용 장면', '제품 특징', '구매 혜택'],
    target: '대한민국 전체', age: [20, 54], gender: 'all', rule: { objective: 'sales', daily: 50000, by: ws.manager, at: today() },
    hooks: [[short, '지금 만나 보세요'], [`${short},`, '매일 쓰기 좋은 선택'], ['처음이라면', '지금이 좋아요'], ['후기로 확인한', '만족도'], ['오늘만', '특별 혜택']],
    ...(SAVE_TAG ? { tag: SAVE_TAG } : {}),
  };
  const spec = (f.spec || '').trim();
  const data = {
    ...base, name, ws: ws.id, cat: ws.cat, scene: base.scene || SCENE_BY_CAT[ws.cat] || 'cream', family: cur ? base.family : (FAMILIES.find((x) => x.re.test(name))?.id || null),
    status: f.status || base.status || 'new', spec, price: (f.price || '').trim(), landingUrl: normUrl(f.landingUrl) || ws.siteUrl || '',
    accountId: cur && cur.ws === ws.id ? base.accountId : ws.defaultAccount || base.accountId || null,
    rule: { ...base.rule, daily: Number(f.daily) || base.rule.daily },
    text: cur && cur.name === name && cur.spec === spec ? base.text : `${name}${spec ? ` · ${spec}` : ''}. 지금 만나 보세요.`,
  };
  cat.products[pid] = data;
  saveCatalog(cat);
  if (SCOPE) SCOPE.products.add(pid);
  applyCatalog({ products: { [pid]: data } });
  return pid;
}
