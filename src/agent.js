// Mock AI agent — 자연어 요청을 해석해 단계별 업무 진행 상태를 만들어요. 실제 API를 호출하지 않아요.
import { CREATIVES, PLATFORM_META, OBJECTIVES, USER } from './data.js';
import { AI_CREATIVES } from './team.js';
import { sleep, uid, nowIso, toDayStr, addDays, parseDay, pad, won, fmtShort, fmtTime } from './utils.js';

export const creativeById = (id) => CREATIVES.find((c) => c.id === id) || AI_CREATIVES.find((c) => c.id === id);
export const objLabel = (id) => OBJECTIVES.find((o) => o.id === id)?.label || '—';
export const OBJ_SHORT = { sales: '구매 전환', traffic: '트래픽', awareness: '인지도', leads: '잠재 고객', engagement: '참여' };
const OBJ_CODE = { sales: '구매전환', traffic: '트래픽', awareness: '인지도', leads: '잠재고객', engagement: '참여' };
export const OPT_BY_OBJ = { sales: '구매', traffic: '랜딩페이지 조회', awareness: '도달', leads: '링크 클릭', engagement: '링크 클릭' };
const REGION_SHORT = { '대한민국 전체': '전국', 서울: '서울', '수도권 (서울 · 경기 · 인천)': '수도권', '부산 · 경남': '부울경', '대구 · 경북': '대경', '광주 · 전라': '호남' };



// ---------- Parsing ----------
export function parseBudget(text) {
  let m = text.match(/(\d+(?:\.\d+)?)\s*만\s*원/);
  if (m) return Math.round(parseFloat(m[1]) * 10000);
  m = text.match(/(\d+)\s*천\s*원/);
  if (m) return parseInt(m[1], 10) * 1000;
  m = text.match(/(\d{1,3}(?:,\d{3})+|\d{4,})\s*원/);
  if (m) return parseInt(m[1].replace(/,/g, ''), 10);
  return null;
}
function parseMonthDay(mo, d) {
  const now = new Date();
  let y = now.getFullYear();
  if (mo < now.getMonth() + 1 - 1) y += 1;
  return toDayStr(new Date(y, mo - 1, d));
}
function parseDates(text) {
  const r = {};
  const s = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(부터|에서|~|시작)/);
  if (s) r.startDate = parseMonthDay(+s[1], +s[2]);
  const e = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(까지|종료)/);
  if (e) r.endDate = parseMonthDay(+e[1], +e[2]);
  if (/내일부터/.test(text)) r.startDate = toDayStr(addDays(new Date(), 1));
  if (/오늘부터/.test(text)) r.startDate = toDayStr(new Date());
  if (/종료일\s*(없|빼|제거)/.test(text)) r.endDate = null;
  return r;
}
function parseAge(text) {
  const m = text.match(/(\d{2})\s*(?:세)?\s*[~\-–]\s*(\d{2})\s*세/);
  if (m) return [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])];
  const d = text.match(/(\d)0대/g);
  if (d && d.length) {
    const ds = d.map((x) => +x[0] * 10);
    return [Math.min(...ds), Math.max(...ds) + 9];
  }
  return null;
}
function parseGender(text) {
  if (/(여성|여자)/.test(text)) return 'female';
  if (/(남성|남자)/.test(text)) return 'male';
  if (/(남녀|성별\s*(전체|무관)|전체\s*성별)/.test(text)) return 'all';
  return null;
}
function parseRegion(text) {
  if (/수도권/.test(text)) return '수도권 (서울 · 경기 · 인천)';
  if (/서울/.test(text)) return '서울';
  if (/(부산|경남)/.test(text)) return '부산 · 경남';
  if (/(대구|경북)/.test(text)) return '대구 · 경북';
  if (/(광주|전라)/.test(text)) return '광주 · 전라';
  if (/(전국|국내 전체|대한민국)/.test(text)) return '대한민국 전체';
  return null;
}
export function parseSetup(text) {
  const r = {};
  if (/(메타|meta|페이스북|facebook|인스타|instagram)/i.test(text)) r.platform = 'meta';
  else if (/(구글|google|유튜브|youtube)/i.test(text)) r.platform = 'google';
  else if (/(틱톡|tiktok)/i.test(text)) r.platform = 'tiktok';
  else if (/(네이버|naver)/i.test(text)) r.platform = 'naver';
  const b = parseBudget(text);
  if (b) r.budget = b;
  if (/총\s*예산/.test(text)) r.budgetType = 'lifetime';
  if (/(구매|전환|판매|매출)/.test(text)) r.objective = 'sales';
  else if (/(트래픽|유입|방문|클릭)/.test(text)) r.objective = 'traffic';
  else if (/(인지도|도달|노출)/.test(text)) r.objective = 'awareness';
  else if (/(리드|잠재\s*고객|DB)/i.test(text)) r.objective = 'leads';
  const age = parseAge(text);
  if (age) r.age = age;
  const g = parseGender(text);
  if (g) r.gender = g;
  const reg = parseRegion(text);
  if (reg) r.region = reg;
  Object.assign(r, parseDates(text));
  return r;
}
export function parseModify(text) {
  const p = {};
  const b = parseBudget(text);
  if (b) p.budget = b;
  const age = parseAge(text);
  if (age) p.age = age;
  const g = parseGender(text);
  if (g) p.gender = g;
  const reg = parseRegion(text);
  if (reg) p.region = reg;
  Object.assign(p, parseDates(text));
  const url = text.match(/https?:\/\/\S+/);
  if (url) p.landingUrl = url[0].replace(/[)"'”]+$/, '');
  const nm = text.match(/(?:캠페인\s*(?:명|이름))\s*(?:을|를)?\s*["'“‘]?(.+?)["'”’]?\s*(?:으로|로)\s*(?:바꿔|변경|수정|해)/);
  if (nm) p.name = nm[1].trim();
  const pt = text.match(/(?:광고\s*)?문구\s*(?:을|를)?\s*["'“‘](.+?)["'”’]/);
  if (pt) p.primaryText = pt[1].trim();
  if (/더\s*알아보기/.test(text)) p.cta = 'learn_more';
  else if (/구매하기/.test(text)) p.cta = 'shop_now';
  else if (/혜택\s*받기/.test(text)) p.cta = 'get_offer';
  if (/릴스|스토리/.test(text) && /피드/.test(text)) p.placements = 'feed_reels';
  else if (/릴스|스토리/.test(text)) p.placements = 'reels';
  else if (/피드/.test(text)) p.placements = 'feed';
  else if (/(자동\s*게재|어드밴티지|advantage)/i.test(text)) p.placements = 'auto';
  if (/총\s*예산/.test(text)) p.budgetType = 'lifetime';
  else if (/일\s*예산/.test(text) && b) p.budgetType = 'daily';
  return p;
}

export function detectIntent(text, ctx = {}) {
  const t = text.replace(/\s/g, '');
  if (/^(고마워|감사|땡큐|thanks|ㄱㅅ|수고했|좋아요|좋아|오케이|ok|알겠)/i.test(t) && t.length < 14) return 'thanks';
  if (/^(안녕|하이|hello|hi|반가)/i.test(t) && t.length < 12) return 'hello';
  if (/(박준호|준호|최지은|지은|이서연|서연|팀장|팀원|동료|다른사람|님에게|님한테|님께)/.test(t) && /(넘겨|넘기|인계|맡겨|맡아|전달|승인받|승인요청|결재|컨펌)/.test(t)) return 'handoff';
  if (/(취소해|그만해|중단해|멈춰)/.test(t)) return 'cancel';
  if (/(비용조건|비용설정|비용한도|광고비한도|광고비조건|추가결제한도|결제한도|맡길범위|맡긴범위|진행방식|위임|어디까지알아서|알아서해도|알아서처리해|알아서해줘|매번물어|매번확인|확인받|허락받|자율|권한수준|권한설정)/.test(t) && !/(광고생성권한|권한요청|권한부여)/.test(t)) return 'permission';
  if (/(진행상황|어디까지|다됐어|얼마나걸|진행중인업무|진행중인일|상태알려)/.test(t)) return 'status';
  // 여러 에이전트가 나눠서 하는 일: 소재 제작 + 광고 세팅까지
  if ((/(소재|크리에이티브)/.test(t) && /(만들|제작)/.test(t) && /(세팅|셋팅|광고까지|집행준비|광고준비)/.test(t)) || /(에이전트팀|에이전트들|프로젝트로맡)/.test(t)) return 'project';
  // 캠페인 이름을 콕 집어 예산을 바꾸라고 하면, 세팅 중인 초안이 있어도 그 캠페인의 예산 변경이에요
  if (/^['‘][^'’]+['’]캠페인/.test(t) && /예산/.test(t) && /(변경|바꿔|늘려|줄여|올려|낮춰|조정|증액|감액)/.test(t)) return 'budget';
  if (ctx.hasActiveDraft && /(바꿔|변경|수정|늘려|줄여|올려|낮춰|으로해|로해|추가|빼줘|바꾸)/.test(t) && !/(복제|활성화)/.test(t)) return 'modify';
  if (/활성화/.test(t)) return 'activate';
  if (/복제/.test(t)) return 'clone';
  if (/예산/.test(t) && /(변경|바꿔|늘려|줄여|올려|낮춰|조정|증액|감액)/.test(t)) return 'budget';
  if (/(실행내역|최근실행|최근에실행|실행한업무|작업내역|업무내역|최근업무)/.test(t)) return 'history';
  if (/(분석|소구점|후킹|뜯어|어떤구성)/.test(t)) return 'analyze';
  if (/(세팅|셋팅|만들어|생성해|집행|캠페인을|캠페인만|광고를올려|광고올려|광고준비)/.test(t)) return 'setup';
  if (/(찾아|검색|탐색|레퍼런스|소재보여|소재추천|반응이좋은)/.test(t)) return 'search';
  return 'general';
}

// 상품 이름과 업종을 추출해요
const PRODUCTS = [
  { re: /비타\s*c?|비타민\s*세럼/i, name: '비타C 세럼', cat: '뷰티', creative: 'o1' },
  { re: /수분\s*크림|모이스처/, name: '딥 모이스처 크림', cat: '뷰티', creative: 'o2' },
  { re: /세럼\s*3종|세럼\s*세트/, name: '세럼 3종 세트', cat: '뷰티', creative: 'o3' },
  { re: /그래놀라|오트/, name: '오트 그래놀라', cat: '식품', creative: 'o4' },
];
export function parseProduct(text, loose = false) {
  for (const p of PRODUCTS) if (p.re.test(text)) return { product: p.name, category: p.cat, productCreative: p.creative };
  const cat = /(스킨케어|화장품|뷰티|세럼|크림|앰플|토너|코스메틱)/.test(text) ? '뷰티' : /(식품|간식|그래놀라|음료|건강식|도시락)/.test(text) ? '식품' : null;
  if (cat || loose) {
    let first = text.split(/[.!?\n]|,\s/)[0].trim();
    first = first.replace(/(이야|이에요|예요|입니다|이요|야|요|에요)$/, '').replace(/(상품|제품)?(으로|로)?\s*(광고)?\s*(준비해|해)\s*줘$/, '').trim();
    first = first.replace(/출시한/, '출시').replace(/\s+/g, ' ');
    if (first.length > 24) first = first.slice(0, 24);
    if (!first) return null;
    return { product: first.replace(/\s*상품$/, ' 상품'), category: cat || '기타', isNew: /(신규|새|신상|런칭|출시)/.test(text) };
  }
  return null;
}

// "이번 주" 같은 기간 표현
export function parseWeek(text) {
  const now = new Date();
  if (/이번\s*주/.test(text)) {
    const end = addDays(now, (7 - now.getDay()) % 7);
    return { startDate: toDayStr(addDays(now, 1) > end ? now : addDays(now, 1)), endDate: toDayStr(end) };
  }
  if (/다음\s*주/.test(text)) {
    const mon = addDays(now, ((8 - now.getDay()) % 7) || 7);
    return { startDate: toDayStr(mon), endDate: toDayStr(addDays(mon, 6)) };
  }
  return {};
}

const brandMatch = (text) => CREATIVES.find((c) => text.includes(c.brand));

// ---------- Draft helpers ----------
export function buildFields({ platform, acc, parsed, creatives }) {
  const start = parsed.startDate || toDayStr(addDays(new Date(), 1));
  const age = parsed.age || [18, 65];
  const g = parsed.gender || 'all';
  const code = `${g === 'female' ? 'F' : g === 'male' ? 'M' : 'A'}${age[0]}-${age[1]}`;
  const sd = parseDay(start);
  const mmdd = `${pad(sd.getMonth() + 1)}${pad(sd.getDate())}`;
  const region = parsed.region || '대한민국 전체';
  const first = creatives[0] && creativeById(creatives[0]);
  return {
    name: `${acc.brandShort}_${parsed.product ? `${parsed.product.replace(/\s+/g, '').slice(0, 8)}_` : ''}${OBJ_CODE[parsed.objective] || '캠페인'}_${mmdd}`,
    objective: parsed.objective,
    accountId: acc.id,
    budgetType: parsed.budgetType || 'daily',
    budget: parsed.budget,
    adsetName: `${code}_${REGION_SHORT[region] || region}_자동 게재`,
    age,
    gender: g,
    region,
    placements: platform === 'meta' ? 'auto' : 'auto',
    startDate: start,
    endDate: parsed.endDate || null,
    optimization: OPT_BY_OBJ[parsed.objective] || '구매',
    adName: `${acc.brandShort}_${mmdd}_소재`,
    creatives,
    primaryText: first?.primaryText || '',
    landingUrl: first?.landingUrl || '',
    cta: parsed.objective === 'sales' ? 'shop_now' : 'learn_more',
  };
}

