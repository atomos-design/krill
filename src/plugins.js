// KRILL 플러그인 — 에이전트의 업무 범위를 넓히는 외부 서비스 도구 (Mock)
// 실제 외부 서비스에 접속하지 않아요. 연결 · 조회 · 작성 · 발송은 모두 Mock Data로 시뮬레이션해요.
// 실행 인터페이스(PLUGIN_TRANSPORT)는 데이터와 따로 두었어요. 나중에 'api' · 'mcp' 어댑터를 같은 run() 형태로 붙이면 돼요.
import { nowIso, toDayStr, pad, uid } from './utils.js';

export const PLUGIN_CATS = ['업무 관리', '파일 및 자산', '디자인 및 제작', '커뮤니케이션', '데이터 및 분석', '커머스'];

export const PERM_META = {
  read: { label: '읽기', desc: '문서, 파일, 데이터를 조회해요' },
  write: { label: '쓰기', desc: '문서를 만들거나 데이터를 수정해요' },
  exec: { label: '실행', desc: '메시지를 보내거나 외부 서비스에 결과를 반영해요' },
};
export const PERM_ORDER = ['read', 'write', 'exec'];

export const SCOPE_META = {
  personal: { label: '개인용', desc: '내 업무에만 써요' },
  team: { label: '팀 공용', desc: '권한이 있는 팀원과 에이전트가 함께 써요' },
  ws: { label: '업체별', desc: '지정한 업체와 그 업체의 프로젝트에서만 써요' },
};

// 로고: 받은 공식 로고 파일(img/plg-*)을 써요. 비어 있으면 이니셜 타일로 보여 줘요.
// logoFit: 'cover'면 타일을 꽉 채우고, logoBg는 흰색 로고처럼 바탕색이 필요할 때 써요.
export const PLUGINS = [
  {
    id: 'gdrive', name: 'Google Drive', cat: '파일 및 자산', mono: 'Dr', bg: '#e6f1ea', ink: '#2f6b45', logo: 'img/plg-gdrive.png', re: /(구글\s*드라이브|google\s*drive|드라이브)/i,
    purpose: '제품 이미지, 영상, 문서 등 기존 업무 자료 활용',
    desc: '업체가 모아 둔 제품 원본 이미지, 영상, 문서를 에이전트가 직접 찾아서 광고 업무에 써요.',
    tasks: ['제품 원본 이미지와 영상 찾기', '기존 광고 자산과 브랜드 문서 확인', '완성한 결과물을 업체 폴더에 저장 (쓰기 권한)'],
    agents: { bloom: '제품 이미지와 기존 광고 자산으로 소재를 만들어요', cloud: '지난 리포트와 자료를 분석 근거로 써요', flow: '프로젝트 자료를 모으고 결과물을 정리해요' },
    perms: ['read', 'write'], defaults: ['read'],
    ask: { reason: '업체가 가진 제품 원본 이미지와 기존 광고 자산을 소재 제작에 쓰려면 필요해요.', after: ['Bloom이 제품 원본 이미지로 소재를 만들어요', 'Flow가 프로젝트 자료를 업체 폴더에서 모아요'], say: '기존에 제작한 제품 이미지와 브랜드 가이드가 있다면 활용할 수 있어요. Google Drive를 연결해 주시면 필요한 자료를 직접 찾아서 업무를 진행할게요.' },
  },
  {
    id: 'notion', name: 'Notion', cat: '업무 관리', mono: 'N', bg: '#eeeeeb', ink: '#2b2e36', logo: 'img/plg-notion.png', re: /(노션|notion)/i,
    purpose: '기획안, 프로젝트, 업무 기록 확인 및 신규 업무 발견',
    desc: '팀의 기획안, 프로젝트 문서, 업무 기록을 읽고 일정과 새로 필요한 업무를 찾아요.',
    tasks: ['제품 기획안과 출시 일정 확인', '업무 기록에서 놓친 업무 찾기', '업무 결과를 문서로 남기기 (쓰기 권한)'],
    agents: { flow: '기획안과 일정을 확인해 프로젝트를 준비해요', scout: '업무 기록에서 새로 필요한 업무를 찾아요', cloud: '지난 기획과 회고를 분석 근거로 써요' },
    perms: ['read', 'write'], defaults: ['read'],
  },
  {
    id: 'slack', name: 'Slack', cat: '커뮤니케이션', mono: 'Sl', bg: '#f1e8f2', ink: '#6b3d72', logo: 'img/plg-slack.svg', re: /(슬랙|slack)/i,
    purpose: '업무 진행 상황 및 결과 공유',
    desc: '업무 진행 상황과 결과를 팀 채널에 공유하고, 팀 대화에서 새 요청을 찾아요.',
    tasks: ['팀 채널에 업무 결과 공유 (실행 권한)', '팀 대화에서 새 요청 확인'],
    agents: { flow: '업무 결과를 팀 채널에 공유해요', scout: '팀 대화에서 새로 생긴 요청을 찾아요' },
    perms: ['read', 'exec'], defaults: ['read', 'exec'],
    ask: { reason: '준비한 결과를 팀원들에게 공유하려면 필요해요.', after: ['Flow가 팀 채널에 결과 요약을 공유해요', 'Scout가 팀 대화에서 새 요청을 찾아요'], say: '팀원 공유에는 Slack 연결이 필요해요. 연결해 주시면 준비가 끝나는 대로 Flow가 팀 채널에 공유할게요. 공유만 연결을 기다리고, 나머지 업무는 계속 진행해요.' },
  },
  {
    id: 'figma', name: 'Figma', cat: '디자인 및 제작', mono: 'Fg', bg: '#f8ebe5', ink: '#9a4a2e', logo: 'img/plg-figma.svg', re: /(피그마|figma)/i,
    purpose: '디자인 자산 및 브랜드 가이드 활용',
    desc: '브랜드 가이드와 디자인 자산을 불러와 소재 제작과 검수 기준으로 써요.',
    tasks: ['브랜드 가이드와 소재 비교 검수', '디자인 자산을 소재 제작에 활용'],
    agents: { bloom: '디자인 자산을 소재 제작에 활용해요', shield: '브랜드 가이드와 소재를 비교해 검수해요' },
    perms: ['read', 'write'], defaults: ['read'],
    ask: { reason: '브랜드 가이드를 기준으로 소재를 검수하려면 필요해요.', after: ['Shield가 브랜드 가이드와 소재를 비교해 검수해요', 'Bloom이 디자인 자산을 소재에 활용해요'], say: '브랜드 가이드가 Figma에 있다면 Shield가 소재와 바로 비교해서 검수할 수 있어요. Figma를 연결해 주시면 검수에 같이 쓸게요. 연결하지 않아도 기본 검수는 그대로 진행해요.' },
  },
  {
    id: 'ga', name: 'Google Analytics', cat: '데이터 및 분석', mono: 'GA', bg: '#fcf0dc', ink: '#8a5a10', logo: 'img/plg-ga.png', re: /(구글\s*애널리틱스|google\s*analytics|\bGA4?\b)/i,
    purpose: '웹사이트 유입 및 구매 전환 분석',
    desc: '웹사이트 유입 경로와 구매 전환 흐름을 조회해 타깃과 랜딩 개선 근거로 써요.',
    tasks: ['유입 채널과 구매 전환 퍼널 조회', '연령 · 시간대별 방문 반응 확인'],
    agents: { cloud: '유입과 전환 데이터로 타깃을 분석해요', scout: '전환이 떨어진 구간에서 개선 기회를 찾아요' },
    perms: ['read'], defaults: ['read'],
  },
  {
    id: 'sheets', name: 'Google Sheets', cat: '데이터 및 분석', mono: 'Sh', bg: '#e6f2eb', ink: '#24704a', logo: 'img/plg-sheets.png', re: /(구글\s*시트|google\s*sheets|스프레드\s*시트)/i,
    purpose: '제품 정보 및 광고 성과 데이터 조회·정리',
    desc: '시트에 정리된 제품 정보와 광고 성과를 읽고, 리포트와 세팅 내역을 시트에 정리해요.',
    tasks: ['제품 정보 시트 조회', '성과 리포트 · 세팅 내역 시트 작성 (쓰기 권한)'],
    agents: { cloud: '성과 데이터를 불러와 분석해요', flow: '리포트 시트를 만들고 정리해요', block: '광고 세팅 내역을 시트에 기록해요' },
    perms: ['read', 'write'], defaults: ['read', 'write'],
  },
  {
    id: 'gmail', name: 'Gmail', cat: '커뮤니케이션', mono: 'Gm', bg: '#fbe8e5', ink: '#a33a2c', logo: 'img/plg-gmail.svg', re: /(지메일|gmail)/i,
    purpose: '업무 관련 이메일 확인 및 결과 전달',
    desc: '업체와 주고받은 메일에서 요청을 확인하고, 업무 결과를 메일로 전달해요.',
    tasks: ['업체 메일에서 요청과 피드백 확인', '업무 결과를 메일로 전달 (실행 권한)'],
    agents: { flow: '업무 결과를 메일로 전달해요', scout: '업체 메일에서 새 요청을 찾아요' },
    perms: ['read', 'exec'], defaults: ['read'],
  },
  {
    id: 'calendar', name: 'Google Calendar', cat: '업무 관리', mono: 'Ca', bg: '#e7edfa', ink: '#2f55a4', logo: 'img/plg-calendar.png', re: /(구글\s*캘린더|google\s*calendar|캘린더)/i,
    purpose: '광고 일정 및 업무 일정 확인',
    desc: '출시일, 프로모션, 회의 일정을 확인해 광고 일정을 맞추고 필요한 일정을 등록해요.',
    tasks: ['출시 · 프로모션 일정 확인', '광고 일정 등록 (쓰기 권한)'],
    agents: { flow: '출시와 광고 일정을 맞춰요', scout: '다가오는 일정에서 준비할 업무를 찾아요' },
    perms: ['read', 'write'], defaults: ['read'],
  },
  {
    id: 'cafe24', name: '카페24', cat: '커머스', mono: 'C24', bg: '#e8ebfa', ink: '#2c3a9e', logo: 'img/plg-cafe24.png', re: /(카페\s*24|cafe\s*24)/i,
    purpose: '상품 정보, 주문 및 판매 데이터 활용',
    desc: '쇼핑몰의 상품 정보와 주문 · 판매 데이터를 불러와 소재와 운영 판단에 써요.',
    tasks: ['상품 정보 · 가격 · 옵션 확인', '주문 · 판매 데이터 조회', '상품 정보 수정 (쓰기 권한)'],
    agents: { cloud: '판매 데이터로 성과를 분석해요', bloom: '상품 정보로 소재 문구를 만들어요', block: '재고와 판매 상황에 맞춰 운영해요' },
    perms: ['read', 'write'], defaults: ['read'],
  },
  {
    id: 'atms', name: 'ATMS', cat: '데이터 및 분석', mono: 'AT', bg: '#e8efff', ink: '#163591', logo: 'img/plg-atms.svg', re: /(ATMS|아톰스)/i,
    purpose: '광고 성과 및 위닝 소재 데이터 활용',
    desc: 'ATOMOS의 광고 성과와 위닝 소재 데이터를 불러와 전략, 세팅, 검수의 근거로 써요.',
    tasks: ['위닝 소재와 카테고리 성과 조회', '세팅값 · 정책 반려 이력 참고', '분석 결과 저장 (쓰기 권한)'],
    agents: { cloud: '위닝 소재와 성과를 분석해요', block: '잘 된 세팅값을 참고해 세팅해요', shield: '정책 반려 이력으로 위험을 미리 막아요', scout: '성과 신호에서 개선 기회를 찾아요' },
    perms: ['read', 'write'], defaults: ['read', 'write'],
  },
];
// fin: 한국어로 읽을 때 받침이 있는지 (조사 고르기) · scope: 채팅에서 연결할 때 기본 범위
const FIN = { notion: true, slack: true, gmail: true };
const TEAM_SCOPE = { slack: true, notion: true, atms: true, calendar: true };
PLUGINS.forEach((p) => { p.fin = !!FIN[p.id]; p.scope = TEAM_SCOPE[p.id] ? 'team' : 'ws'; });
PLUGINS.find((p) => p.id === 'cafe24').logoFit = 'cover';
PLUGINS.find((p) => p.id === 'atms').logoBg = '#163591';
export const PLUGIN_BY = Object.fromEntries(PLUGINS.map((p) => [p.id, p]));
// 'Slack을' · 'Google Drive를'처럼 읽는 소리에 맞춰 조사를 붙여요
export const pj = (pl, a, b) => `${pl.name}${pl.fin ? a : b}`;
export const pluginByText = (text) => PLUGINS.find((p) => p.re.test(text || '')) || null;

// 업무별로 쓰는 플러그인 — 플러그인은 특정 에이전트에 매이지 않는 공통 도구예요. 연결된 것만 승인된 권한 안에서 써요.
// ask: 연결돼 있지 않으면 채팅에서 연결을 권해요 · required: 연결 전까지 이 업무만 기다려요 · once: 중복 실행 방지
// at: 'end' — 결과를 내보내는 단계는 업무의 마지막에 해요
export const JOB_PLUGINS = {
  flow: [{ p: 'notion', perm: 'read', act: '제품 기획안 · 출시 일정 확인' }, { p: 'calendar', perm: 'read', act: '출시 · 광고 일정 확인' }],
  flow_report: [{ p: 'sheets', perm: 'write', act: '성과 리포트 시트 만들기' }],
  cloud: [{ p: 'atms', perm: 'read', act: '위닝 소재 · 카테고리 성과 조회' }, { p: 'ga', perm: 'read', act: '유입 · 구매 전환 조회' }],
  cloud_comp: [{ p: 'atms', perm: 'read', act: '위닝 소재 · 카테고리 성과 조회' }],
  cloud_perf: [{ p: 'atms', perm: 'read', act: '자사 광고 성과 조회' }, { p: 'ga', perm: 'read', act: '유입 · 구매 전환 조회' }],
  cloud_aud: [{ p: 'cafe24', perm: 'read', act: '구매 고객 데이터 조회' }],
  draft: [{ p: 'gdrive', perm: 'read', act: '제품 이미지 · 기존 광고 자산 찾기', ask: true }, { p: 'cafe24', perm: 'read', act: '상품 정보 · 가격 확인' }],
  create: [{ p: 'gdrive', perm: 'read', act: '제품 원본 이미지 불러오기', ask: true }],
  shield_check: [{ p: 'atms', perm: 'read', act: '정책 반려 이력 확인' }],
  shield_review: [{ p: 'figma', perm: 'read', act: '브랜드 가이드와 소재 비교', ask: true }],
  block: [{ p: 'atms', perm: 'read', act: '위닝 소재 세팅값 참고' }, { p: 'sheets', perm: 'write', act: '세팅 내역 시트에 기록', at: 'end' }],
  scout: [{ p: 'notion', perm: 'read', act: '업무 기록에서 새 업무 찾기' }, { p: 'slack', perm: 'read', act: '팀 대화에서 요청 확인' }, { p: 'gmail', perm: 'read', act: '업체 메일에서 요청 확인' }],
  flow_share: [{ p: 'slack', perm: 'exec', act: '팀 채널에 결과 공유', required: true, once: true, at: 'end' }],
};

// 연결 계정 고르기: 지금 업무의 업체 전용 계정 → 팀 공용 → 요청한 사람의 개인용 순서예요.
// 다른 업체 전용 계정은 절대 쓰지 않아요 (A 업체 자료가 B 업체 업무에 섞이지 않게).
export function connsOf(plug, pluginId) {
  return Object.values(plug?.conns || {}).filter((c) => c.pluginId === pluginId).sort((a, b) => (a.connectedAt < b.connectedAt ? -1 : 1));
}
export function usableConn(plug, pluginId, { wsId, userId } = {}) {
  const list = connsOf(plug, pluginId);
  return (wsId && list.find((c) => c.scope === 'ws' && c.wsId === wsId)) || list.find((c) => c.scope === 'team') || list.find((c) => c.scope === 'personal' && c.connectedBy === (userId || 'u1')) || null;
}
export const canUse = (conn, perm) => !!(conn && conn.perms?.[perm]);
export function pluginStatus(plug, pluginId) {
  const list = connsOf(plug, pluginId);
  if (!list.length) return 'none';
  if (list.some((c) => c.status === 'error')) return 'error';
  return 'connected';
}
export const scopeLabel = (c, wsName) => (c.scope === 'ws' ? `${wsName || '업체'} 전용` : SCOPE_META[c.scope]?.label || '');

// Mock 실행 결과 — 에이전트가 API로 주고받은 작업 내역이에요. 실제 서비스 화면이 아니에요.
export function mockRun(pluginId, perm, ctx = {}) {
  const pr = ctx.product || '제품';
  const br = ctx.brand || '업체';
  const cat = ctx.cat || '뷰티';
  const short = pr.replace(/\s+/g, '');
  const M = {
    gdrive: perm === 'write'
      ? { op: `파일 저장 · ${br}/광고 결과물`, items: [`${short}_광고소재_01~05.zip`, `${short}_세팅요약.pdf`], unit: '파일' }
      : { op: `파일 목록 조회 · ${br}/${pr}`, items: [`${short}_제품컷_01.jpg`, `${short}_제품컷_02.jpg`, `${short}_사용장면_15s.mp4`, `${br}_브랜드자산/로고.png`], unit: '파일' },
    notion: perm === 'write'
      ? { op: '페이지 만들기 · 업무 결과', items: [`${pr} 광고 준비 결과`], unit: '페이지' }
      : { op: '페이지 검색 · 기획 · 일정', items: [`${pr} 출시 기획안`, `${br} 12월 마케팅 일정`, `${br} 미팅 노트`], unit: '문서' },
    slack: perm === 'exec'
      ? { op: '메시지 게시 · #marketing', items: [`${pr} 광고 준비 결과 요약 · 소재 5개 · 일시중지 상태 세팅`], unit: '메시지', sent: true }
      : { op: '채널 메시지 조회 · 최근 7일', items: ['#marketing 메시지 24개', `#${br} 요청 3개`], unit: '채널' },
    figma: { op: `파일 조회 · ${br} 브랜드 가이드`, items: [`${br} 브랜드 가이드 · 컬러`, `${br} 브랜드 가이드 · 타이포그래피`, '로고 사용 규정'], unit: '프레임' },
    ga: { op: '보고서 조회 · 최근 28일', items: ['유입 채널별 세션', '구매 전환 퍼널 · 상세 → 결제', '연령 · 시간대별 방문'], unit: '보고서' },
    sheets: perm === 'write'
      ? { op: '시트 작성', items: [`${pr} 성과 리포트 · 탭 3개`, '세팅 내역 · 행 7개 추가'], unit: '시트' }
      : { op: '시트 조회', items: [`${br} 제품 정보`, '광고 성과 · 최근 90일'], unit: '시트' },
    gmail: perm === 'exec'
      ? { op: '메일 보내기', items: [`${br} 담당자 · ${pr} 광고 준비 결과`], unit: '메일', sent: true }
      : { op: '메일 검색 · 최근 14일', items: [`${br} 회신 메일 3건`, '소재 수정 요청 1건'], unit: '메일' },
    calendar: { op: '일정 조회 · 이번 달', items: [`${pr} 출시일`, '주간 광고 회의 · 매주 월요일'], unit: '일정' },
    cafe24: { op: '상품 · 주문 조회', items: [`${pr} 상품 정보 · 가격 · 옵션`, '최근 30일 주문 412건', '재구매 고객 18%'], unit: '데이터' },
    atms: { op: `성과 데이터 조회 · ${cat}`, items: ['위닝 소재 TOP 5 · 최근 30일', `${cat} 카테고리 평균 ROAS`, '세팅 · 반려 이력 12건'], unit: '데이터' },
  };
  return M[pluginId] || { op: '조회', items: [], unit: '건' };
}

// 실행 인터페이스 — 지금은 Mock만 있어요. transport를 바꿔도 에이전트 쪽 코드는 그대로예요.
export const PLUGIN_TRANSPORT = {
  mock: { label: 'Mock 시뮬레이션', run: (pluginId, perm, ctx) => mockRun(pluginId, perm, ctx) },
};

// ---------- 저장 (이 브라우저) ----------
const LS = 'krill-plugins';
const ago = (days, h = 10) => { const d = new Date(Date.now() - days * 86400000); return `${toDayStr(d)}T${pad(h)}:${pad(d.getMinutes())}:00`; };
function seed() {
  const conns = {
    pc_atms: { id: 'pc_atms', pluginId: 'atms', scope: 'team', wsId: null, account: 'marketing@atomos.example.com', perms: { read: true, write: true }, status: 'connected', connectedAt: ago(41, 9), connectedBy: 'u1', lastUsedAt: ago(1, 16) },
    pc_notion: { id: 'pc_notion', pluginId: 'notion', scope: 'team', wsId: null, account: 'ATOMOS 마케팅팀 워크스페이스', perms: { read: true, write: false }, status: 'connected', connectedAt: ago(22, 11), connectedBy: 'u1', lastUsedAt: ago(2, 14) },
    pc_drive_lum: { id: 'pc_drive_lum', pluginId: 'gdrive', scope: 'ws', wsId: 'ws_lumiere', account: 'assets@lumierelab.example.com', perms: { read: true, write: false }, status: 'connected', connectedAt: ago(15, 15), connectedBy: 'u1', lastUsedAt: ago(4, 11) },
    pc_drive_det: { id: 'pc_drive_det', pluginId: 'gdrive', scope: 'ws', wsId: 'ws_detron', account: 'brand@detron.example.com', perms: { read: true, write: true }, status: 'connected', connectedAt: ago(9, 10), connectedBy: 'u1', lastUsedAt: ago(3, 17) },
  };
  const u = (days, h, pluginId, connId, agent, act, perm, projectTitle, wsId, n) => ({ id: uid('pu'), at: ago(days, h), pluginId, connId, agent, act, perm, projectId: null, projectTitle, wsId, n, ok: true });
  const uses = [
    u(1, 16, 'atms', 'pc_atms', 'cloud', '위닝 소재 · 카테고리 성과 조회', 'read', '디트론 세차 용품 상시 운영', 'ws_detron', 3),
    u(2, 14, 'notion', 'pc_notion', 'flow', '제품 기획안 · 출시 일정 확인', 'read', '수분 세럼 출시 광고', 'ws_lumiere', 3),
    u(3, 17, 'gdrive', 'pc_drive_det', 'bloom', '제품 이미지 · 기존 광고 자산 찾기', 'read', '디트론 세차 용품 상시 운영', 'ws_detron', 4),
    u(4, 11, 'gdrive', 'pc_drive_lum', 'bloom', '제품 원본 이미지 불러오기', 'read', '비타 세럼 신규 고객 확보', 'ws_lumiere', 4),
    u(5, 10, 'atms', 'pc_atms', 'shield', '정책 반려 이력 확인', 'read', '비타 세럼 신규 고객 확보', 'ws_lumiere', 3),
  ];
  return { conns, uses, done: {} };
}
export function loadPlugins() {
  try {
    const v = JSON.parse(localStorage.getItem(LS) || 'null');
    if (v && v.conns) return { conns: Object.fromEntries(Object.entries(v.conns).map(([k, c]) => [k, migrateAccount(c)])), uses: v.uses || [], done: v.done || {} };
  } catch (e) { /* noop */ }
  return seed();
}
// 처음 사용하는 사용자는 연결된 플러그인 없이 시작해요 · 숙련된 사용자는 기본 연결로 다시 시작해요
export const emptyPlugins = () => ({ conns: {}, uses: [], done: {} });
export function clearPlugins() { try { localStorage.removeItem(LS); } catch (e) { /* noop */ } }
export function savePlugins(plug) {
  try { localStorage.setItem(LS, JSON.stringify({ conns: plug.conns, uses: (plug.uses || []).slice(0, 120), done: plug.done || {} })); } catch (e) { /* noop */ }
}
export const mockAccount = (pluginId, scope, wsSlug) => {
  const who = { gdrive: 'assets', notion: 'workspace', slack: 'marketing', figma: 'design', ga: 'analytics', sheets: 'data', gmail: 'contact', calendar: 'schedule', cafe24: 'shop', atms: 'ads' }[pluginId] || 'team';
  if (scope === 'ws') return `${who}@${wsSlug || 'brand'}.example.com`;
  return scope === 'team' ? `marketing@atomos.example.com` : 'seoyeon.lee@atomos.example.com';
};
// 예전에 저장한 '.mock' 계정 이름을 새 형식으로 바꿔요
function migrateAccount(c) {
  if (!/\.mock$/.test(c.account || '')) return c;
  const seedName = { pc_atms: 'marketing@atomos.example.com', pc_drive_lum: 'assets@lumierelab.example.com', pc_drive_det: 'brand@detron.example.com' }[c.id];
  const slug = c.wsId ? String(c.wsId).replace(/^ws_/, '') : null;
  return { ...c, account: seedName || mockAccount(c.pluginId, c.scope, slug) };
}
export const nowStamp = nowIso;
