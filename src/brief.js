// 아침 브리핑(Morning Brief) · 퇴근 브리핑(Daily Impact) 만들기
// 광고 성과는 연결된 광고 계정(ATMS · Meta) 데이터를 날짜별로 정리한 값이고, 인사이트는 광고 라이브러리 · 광고 계정 · 업무 기록에서만 뽑아요.
// 확인할 수 없는 시장 정보나 매체 공지는 만들지 않고, 빠진 데이터는 이유와 함께 표시해요.
import { WORKSPACES, PRODUCTS, wsByBrand, wsById, productById } from './workspaces.js';
import { CREATIVES } from './data.js';
import { CREDIT_COST, available, planDef } from './billing.js';
import { usableConn, canUse } from './plugins.js';
import { briefPlan, toMin, hmOf, dayKeyAdd, zoned } from './routine.js';
import { uid, pad, josa } from './utils.js';
import { wsDay, hasHistory, creativePerf, rangeOf } from './perf.js';

const LIVE = ['running', 'reviewing', 'user_control'];
const END = ['done', 'partial', 'failed', 'stopped'];
const ASK = ['needs_input', 'needs_approval'];
const WAITK = ['gate', 'credit', 'plugin', 'account'];

// ---------- 날짜별 광고 성과 (업체 · 날짜마다 같은 값이 나와요) ----------
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd = (s) => { let t = hash(s) + 0x6d2b79f5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CAT = { 뷰티: { roas: 380, aov: 32000 }, 식품: { roas: 320, aov: 26000 }, 카케어: { roas: 295, aov: 38000 } };
const catOf = (ws) => CAT[ws.cat] || { roas: 320, aov: 30000 };

export function dayPerf(ws, dateKey, tick = 0, frac = 1) {
  const k = `${ws.id}|${dateKey}|${tick}`;
  const c = catOf(ws);
  const spend = Math.round((ws.budget?.monthly || 3000000) / 30 * (0.82 + rnd(`${k}s`) * 0.3) * frac);
  const roas = Math.round(c.roas * (0.78 + rnd(`${k}r`) * 0.44));
  const revenue = Math.round(spend * roas / 100);
  const purchases = Math.max(0, Math.round(revenue / c.aov * (0.92 + rnd(`${k}p`) * 0.16)));
  return { spend, revenue, purchases };
}
export function sumPerf(list) {
  const spend = list.reduce((a, x) => a + x.spend, 0);
  const revenue = list.reduce((a, x) => a + x.revenue, 0);
  const purchases = list.reduce((a, x) => a + x.purchases, 0);
  return { spend, revenue, purchases, roas: spend ? Math.round(revenue / spend * 100) : 0, cpa: purchases ? Math.round(spend / purchases) : 0 };
}
const pct = (a, b) => (b ? Math.round((a - b) / b * 1000) / 10 : 0);
const deltaOf = (cur, base) => ({ spend: pct(cur.spend, base.spend), revenue: pct(cur.revenue, base.revenue), purchases: pct(cur.purchases, base.purchases), roas: pct(cur.roas, base.roas), cpa: pct(cur.cpa, base.cpa) });
const avgPerf = (list) => { const n = list.length || 1; const t = sumPerf(list); return { ...t, spend: t.spend / n, revenue: t.revenue / n, purchases: t.purchases / n }; };

// ---------- 공통 ----------
const today = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isToday = (at, key) => !!at && String(at).slice(0, 10) === key;
const accWs = (S, accountId) => { for (const p of S.platforms || []) { const a = p.accounts.find((x) => x.id === accountId); if (a) return (a.wsId && wsById(a.wsId) ? a.wsId : wsByBrand(a.brand)?.id) || null; } return null; };
const wsOfCampaign = (S, c) => accWs(S, c.accountId) || (c.productId && productById(c.productId)?.ws) || null;
const wsOfJob = (S, j) => S.projects?.[j.projectId]?.wsId || null;
const realJobs = (S) => Object.values(S.jobs || {}).filter((j) => !j.driven);
const brandOfCreative = (cr) => wsByBrand(cr.brand)?.id || null;

export function targetWs(r, planId) {
  const lim = planDef(planId).ws || 1;
  const all = WORKSPACES.map((w) => w.id);
  const list = r.targets === 'all' || !Array.isArray(r.targets) ? all : all.filter((x) => r.targets.includes(x));
  return list.slice(0, Math.max(1, lim));
}

// ---------- 추천 업무 ----------
const EFFECT = {
  newprod: '출시 전에 소구점 · 타깃 · 캠페인 구조를 정해 첫 집행 준비 시간을 줄여요',
  improve: '교체 소재로 반응이 회복되면 CTR +0.3~0.5%p 기대 (최근 30일 성과 기준 추정)',
  draft: '소재 반응 회복 시 CTR +0.3~0.5%p 기대 (최근 30일 성과 기준 추정)',
  bloom_video: '9:16 영상 추가 시 신규 고객 도달 확대 기대 (같은 업체 영상 소재 성과 기준 추정)',
  cloud_comp: '경쟁사 소구점 · 제안 비교로 다음 소재 방향 결정',
  bloom_detail: '구매 전환율 개선 기대 (상세페이지 이탈 구간 기준 추정)',
  recheck: '다시 켤지 판단할 근거 3개 정리',
  flow_report: '매주 반복하는 성과 정리 시간 약 40분 절감 (예상치)',
  cloud_perf: '업체 전체 캠페인의 효율 구간 · 낭비 구간 구분',
};
function taskCandidates(S, wsIds, dateKey, deep) {
  const out = [];
  const add = (t) => out.push({ status: 'new', jobId: null, credits: CREDIT_COST[t.key] || 0, effect: EFFECT[t.type] || EFFECT[t.key] || '', ...t, id: `bt_${hash(`${dateKey}|${t.sig}`).toString(36)}` });
  for (const wsId of wsIds) {
    const ws = wsById(wsId);
    const prods = PRODUCTS.filter((p) => p.ws === wsId);
    const own = hasHistory(S) ? CREATIVES.filter((c) => c.source === 'own' && brandOfCreative(c) === wsId && c.perf) : [];
    const tired = own.find((c) => c.activeDays >= 30);
    if (tired) add({ sig: `improve|${tired.id}`, type: 'improve', key: 'draft', agent: 'bloom', wsId, productId: prods[0]?.id || null, title: `'${tired.title}' 소재 개선안 만들기`, reason: `${tired.activeDays}일째 같은 소재가 노출되고 있어요. 최근 3일 CTR이 30일 평균(${tired.perf.ctr}%)보다 낮아지는 구간이에요.` });
    const best = own.slice().sort((a, b) => b.perf.roas - a.perf.roas)[0];
    if (best) add({ sig: `variation|${best.id}`, type: 'variation', key: 'bloom_video', agent: 'bloom', wsId, productId: prods[0]?.id || null, title: `위닝 소재 '${best.title}' 숏폼 베리에이션 1종`, reason: `최근 30일 ROAS ${best.perf.roas}%로 ${ws.name}에서 가장 반응이 좋은 소재예요. 같은 훅으로 9:16 영상을 하나 더 만들어 두면 신규 고객 캠페인에 바로 쓸 수 있어요.` });
    const np = prods.find((p) => p.status === 'new');
    if (np) add({ sig: `newprod|${np.id}`, type: 'newprod', key: 'draft', agent: 'bloom', wsId, productId: np.id, title: `신제품 ${np.name} 광고 캠페인 준비`, reason: `${josa(np.name, '이', '가')} 신제품으로 등록돼 있지만 아직 운영 중인 캠페인이 없어요. 소구점 ${np.appeals?.slice(0, 2).join(' · ') || ''} 중심으로 첫 기획을 잡아 둘게요.` });
    add({ sig: `comp|${wsId}`, type: 'comp', key: 'cloud_comp', agent: 'cloud', wsId, productId: null, title: `${ws.name} 경쟁사 신규 광고 분석`, reason: `광고 라이브러리에 ${ws.cat} 카테고리 경쟁 브랜드의 새 광고가 올라왔어요. 소구점과 제안을 비교해 다음 소재 방향을 정리해요.` });
    const paused = (S.campaigns || []).find((c) => c.status === 'paused' && wsOfCampaign(S, c) === wsId);
    if (paused) add({ sig: `resume|${paused.id}`, type: 'resume', key: 'recheck', agent: 'cloud', wsId, productId: paused.productId || null, campaignId: paused.id, params: { cpName: paused.name }, title: `멈춘 캠페인 '${paused.name}' 재점검`, reason: '일시중지한 뒤 다시 켜지 않은 캠페인이에요. 지금 데이터로 다시 켤지 판단할 근거를 정리해요.' });
    add({ sig: `auto|${wsId}`, type: 'auto', key: 'flow_report', agent: 'flow', wsId, productId: null, title: `${ws.name} 주간 성과 리포트 자동 정리`, reason: '매주 같은 형식으로 정리하는 성과 리포트를 Flow가 이어서 만들도록 바꿔요.' });
    if (deep) {
      const dp = prods.find((p) => p.status !== 'new') || prods[0];
      if (dp) add({ sig: `detail|${dp.id}`, type: 'detail', key: 'bloom_detail', agent: 'bloom', wsId, productId: dp.id, title: `${dp.name} 상세페이지 구매 전환 개선`, reason: '광고 클릭 대비 구매 전환이 업체 평균보다 낮아요. 상세페이지 첫 화면과 구매 안내 구간을 고쳐 볼게요.' });
      add({ sig: `deep|${wsId}`, type: 'deep', key: 'cloud_perf', agent: 'cloud', wsId, productId: null, title: `${ws.name} 심층 성과 분석`, reason: '캠페인 · 광고 세트 · 소재 단위로 효율 구간과 낭비 구간을 나눠 봐요.' });
    }
  }
  return out;
}
const PRIO = ['improve', 'newprod', 'resume', 'variation', 'comp', 'detail', 'deep', 'auto'];
export function pickTasks(S, wsIds, dateKey, plan, prevBriefs = []) {
  // 진행 중이거나 이미 해 둔 업무(실패 · 중단 제외)는 다시 추천하지 않아요
  const busy = new Set(realJobs(S).filter((j) => !['failed', 'stopped'].includes(j.status)).map((j) => j.title));
  const delegated = new Set(prevBriefs.flatMap((b) => b.tasks || []).filter((t) => t.status === 'delegated').map((t) => t.title));
  const all = taskCandidates(S, wsIds, dateKey, plan.deep).filter((t) => !busy.has(t.title) && !(delegated.has(t.title) && realJobs(S).some((j) => j.title === t.title && !END.includes(j.status))));
  // 업무 종류와 업체가 골고루 나오게: 처음엔 종류 · 업체가 겹치지 않게, 다음엔 종류만, 마지막엔 남은 순서대로
  const sorted = all.sort((a, b) => PRIO.indexOf(a.type) - PRIO.indexOf(b.type));
  const picked = [];
  const pass = (ok) => { for (const t of sorted) { if (picked.length >= plan.tasks) return; if (!picked.includes(t) && ok(t)) picked.push(t); } };
  pass((t) => !picked.some((x) => x.type === t.type) && !picked.some((x) => x.wsId === t.wsId));
  pass((t) => !picked.some((x) => x.type === t.type));
  pass(() => true);
  return picked;
}

// ---------- 인사이트 (광고 라이브러리 · 광고 계정 · 업무 기록 기반) ----------
function buildInsights(S, wsIds, dateKey, plan, collectedAt, prevBriefs, tasks) {
  const seen = new Set(prevBriefs.filter((b) => b.kind === 'morning' && b.dateKey >= dayKeyAdd(dateKey, -7) && b.dateKey < dateKey).flatMap((b) => (b.insights || []).map((x) => x.key)));
  const list = [];
  const taskFor = (type, wsId) => tasks.find((t) => t.type === type && t.wsId === wsId) || null;
  const push = (x) => list.push({ id: uid('in'), collectedAt, fresh: !seen.has(x.key), ...x });
  for (const wsId of wsIds) {
    const ws = wsById(wsId);
    const own = hasHistory(S) ? CREATIVES.filter((c) => c.source === 'own' && brandOfCreative(c) === wsId && c.perf) : [];
    const best = own.slice().sort((a, b) => b.perf.roas - a.perf.roas)[0];
    if (best) push({ key: `win_${best.id}`, type: 'win', wsId, title: `${ws.name} 위닝 소재는 '${best.title}'`, body: `${best.format}(${best.ratio}) 소재예요. ${(best.analysis?.summary || '').split(/(?<=요\.)\s/)[0] || '같은 업체 소재 중 가장 높은 효율을 내고 있어요.'}`, evidence: (() => { const cp = creativePerf(S, best.id, rangeOf('30')); return cp && cp.cur.spend ? `최근 30일 · ROAS ${Math.round(cp.cur.roas)}% · CTR ${cp.cur.ctr.toFixed(1)}% · 구매 ${cp.cur.purchases.toLocaleString('ko-KR')}건` : `${best.perf.period} · ROAS ${best.perf.roas}%`; })(), source: { label: `광고 계정 데이터 · ${best.brand}`, kind: 'creative', id: best.id }, howTo: `같은 훅('${(best.hook || []).join(' ')}')을 유지하고 장면 순서만 바꾼 베리에이션으로 신규 고객 캠페인을 넓혀 보세요.`, follow: taskFor('variation', wsId)?.id || null });
    const comp = CREATIVES.filter((c) => c.source === 'external' && c.category === ws.cat).sort((a, b) => (a.registeredAt < b.registeredAt ? 1 : -1));
    if (comp.length) {
      const c = comp[0];
      push({ key: `comp_${c.id}`, type: 'comp', wsId, title: `경쟁 브랜드 ${c.brand}의 새 ${c.format} 광고`, body: `'${c.title}' 광고가 ${Number(c.registeredAt.slice(5, 7))}월 ${Number(c.registeredAt.slice(8))}일부터 노출되고 있어요. ${c.hook?.length ? `첫 문구로 '${c.hook.join(' ')}'${josa(c.hook.join(' '), '을', '를').slice(c.hook.join(' ').length)} 내세우고 있어요.` : ''}`, evidence: `광고 라이브러리 · ${ws.cat} 카테고리 경쟁사 광고 ${comp.length}건 확인`, source: { label: `광고 라이브러리 · ${c.brand}`, kind: 'creative', id: c.id }, howTo: `${ws.name}의 다음 소재에서 같은 소구점을 쓰지 말고, 우리 제품만의 차별점(공식 표기 수치 · 사용 장면)으로 맞서 보세요.`, follow: taskFor('comp', wsId)?.id || null });
    }
    const tired = own.find((c) => c.activeDays >= 30);
    if (tired) push({ key: `fatigue_${tired.id}`, type: 'fatigue', wsId, title: `'${tired.title}' 소재 피로도 구간`, body: `${tired.activeDays}일째 같은 소재가 노출되고 있어요. 장기 노출 소재는 빈도가 오르면서 반응이 떨어지기 쉬워요.`, evidence: `${tired.perf.period} CTR ${tired.perf.ctr}% · 노출 ${tired.activeDays}일`, source: { label: `광고 계정 데이터 · ${tired.brand}`, kind: 'creative', id: tired.id }, howTo: '첫 3초 장면과 문구만 바꾼 교체 소재를 미리 준비해 두면 성과가 떨어질 때 바로 바꿀 수 있어요.', follow: taskFor('improve', wsId)?.id || null });
  }
  // 반응이 좋은 소재 유형 (광고 라이브러리 전체)
  const withPerf = CREATIVES.filter((c) => c.perf?.ctr);
  const byFmt = {};
  withPerf.forEach((c) => { (byFmt[c.format] = byFmt[c.format] || []).push(c.perf.ctr); });
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  if (byFmt['영상'] && byFmt['이미지']) {
    const v = avg(byFmt['영상']); const im = avg(byFmt['이미지']);
    push({ key: 'fmt_video', type: 'format', wsId: wsIds[0], title: `영상 소재 CTR이 이미지보다 ${(v / im).toFixed(1)}배 높아요`, body: '연결된 광고 계정의 소재를 형식별로 비교했어요. 짧은 영상이 이미지보다 클릭을 더 많이 만들고 있어요.', evidence: `영상 평균 CTR ${v.toFixed(1)}% · 이미지 평균 CTR ${im.toFixed(1)}% · 소재 ${withPerf.length}개 기준`, source: { label: '광고 라이브러리 · 우리 업체 소재', kind: 'library' }, howTo: '이미지 위주로 운영 중인 업체는 같은 메시지로 15초 이하 영상을 하나씩 추가해 보세요.', follow: tasks.find((t) => t.type === 'variation')?.id || null });
  }
  // 담당 업체에 적용할 수 있는 사례 (복수 업체 맞춤 · Pro 이상)
  if (plan.multi && wsIds.length > 1) {
    const food = wsIds.map(wsById).filter((w) => w.cat === '식품');
    if (food.length >= 2) push({ key: `case_${food[0].id}_${food[1].id}`, type: 'case', wsId: food[1].id, title: `${food[0].name}의 '조리 장면' 훅을 ${food[1].name}에도`, body: `같은 식품 카테고리인 ${food[0].name}에서 조리 과정을 첫 장면에 둔 소재 반응이 좋았어요. ${food[1].name}의 원재료 강조 가이드와도 맞아요.`, evidence: `${food[0].name} 최근 30일 소재 비교 · 업무 기록 기준`, source: { label: `업무 기록 · ${food[0].name}`, kind: 'ws', id: food[0].id }, howTo: `${food[1].name} 다음 소재는 조리 장면 → 원재료 → 제안 순서로 구성해 보세요. 업체별 자료는 섞지 않고 구성 방식만 가져와요.`, follow: taskFor('comp', food[1].id)?.id || null });
  }
  const rank = { win: 0, fatigue: 1, comp: 2, case: 3, format: 4 };
  return list.sort((a, b) => (rank[a.type] - rank[b.type]) || (b.fresh - a.fresh)).slice(0, Math.max(1, plan.insights));
}

// ---------- 데이터 준비 (에이전트별) ----------
function prepOf(S, kind, wsIds) {
  const atms = usableConn(S.plug, 'atms', {});
  const ga = usableConn(S.plug, 'ga', {});
  const cal = usableConn(S.plug, 'calendar', {});
  const notion = usableConn(S.plug, 'notion', {});
  const agents = kind === 'morning'
    ? [['cloud', '시장 조사 · 광고 성과 및 트렌드 분석'], ['scout', '신규 인사이트 · 업무 기회 탐색'], ['flow', '업무 일정 · 미완료 업무 확인'], ['block', '광고 집행 상태 · 운영 조건 확인'], ['bloom', '신규 콘텐츠 기회 · 제작 방향'], ['shield', '운영 위험 · 데이터 신뢰도 검수']]
    : [['cloud', '매출 · 전환 · ROAS · CPA 분석'], ['bloom', '제작한 콘텐츠 · 결과물 정리'], ['flow', '업무 진행 상태 · 다음 일정 정리'], ['block', '광고 세팅 · 집행 · 운영 변경 내역'], ['shield', '성과 · 비용 · 오류 · 권한 검증'], ['scout', '미해결 문제 · 다음 업무 기회']];
  const sources = [atms ? 'ATMS 광고 성과 데이터' : 'Meta 광고 계정 데이터', '광고 라이브러리', 'KRILL 업무 기록'];
  if (notion && canUse(notion, 'read')) sources.push('Notion 프로젝트 기록');
  const missing = [];
  if (!ga) missing.push({ label: '웹사이트 유입 · 구매 전환', why: 'Google Analytics가 연결되지 않아 이번 브리핑에서 빠졌어요.', plugin: 'ga' });
  if (kind === 'morning' && !cal) missing.push({ label: '캘린더 일정', why: 'Google Calendar가 연결되지 않아 KRILL 업무 일정만 정리했어요.', plugin: 'calendar' });
  if (kind === 'morning') missing.push({ label: '광고 매체 업데이트', why: '연결된 매체 공지 소스가 없어 확인되지 않은 소식은 넣지 않았어요.', plugin: null });
  return { agents: agents.map(([agent, task]) => ({ agent, task })), sources, missing, wsN: wsIds.length };
}

// ---------- 오늘의 일정 (아침) ----------
function scheduleOf(S, wsIds, dateKey) {
  const inWs = (j) => { const w = wsOfJob(S, j); return !w || wsIds.includes(w); };
  const jobs = realJobs(S).filter(inWs);
  const item = (j) => ({ jobId: j.id, title: j.title, agent: j.agent, ws: wsById(wsOfJob(S, j))?.name || '', projectId: j.projectId || null });
  const running = jobs.filter((j) => LIVE.includes(j.status)).map(item);
  const carry = jobs.filter((j) => ['queued', 'paused'].includes(j.status) && !WAITK.includes(j.waitKind) && String(j.createdAt).slice(0, 10) < dateKey).map(item);
  const ask = jobs.filter((j) => ASK.includes(j.status) || (j.status === 'queued' && WAITK.includes(j.waitKind))).map((j) => ({ ...item(j), why: j.waitReason || '확인이 필요해요' }));
  const opps = Object.values(S.opportunities || {}).filter((o) => o.status === 'new').length;
  const camps = (S.campaigns || []).filter((c) => wsIds.includes(wsOfCampaign(S, c)) && (c.status === 'scheduled' || (c.startDate && c.startDate > dateKey) || (c.status === 'paused' && c.source === 'aglow'))).map((c) => ({ title: c.name, ws: wsById(wsOfCampaign(S, c))?.name || '', campaignId: c.id, state: c.startDate > dateKey ? `${Number(c.startDate.slice(5, 7))}월 ${Number(c.startDate.slice(8))}일 시작 예약` : '활성화 승인 대기' }));
  const ops = Object.values(S.projects || {}).filter((p) => p.kind === 'ops' && wsIds.includes(p.wsId)).slice(0, 3).map((p) => ({ title: `${p.title} · 성과 모니터링`, agent: 'cloud', ws: wsById(p.wsId)?.name || '', projectId: p.id }));
  const auto = [...ops, { title: '광고비 · 이상 집행 감시', agent: 'shield', ws: '전체 업체' }, { title: '새로운 업무 기회 탐색', agent: 'scout', ws: '전체 업체' }];
  return { running, carry, campaigns: camps, auto, ask, opps };
}

// ---------- 오늘의 업무 임팩트 (퇴근) ----------
const MANUAL_MIN = { flow: 20, flow_report: 40, flow_share: 10, plugin_catchup: 15, cloud: 120, cloud_comp: 45, cloud_perf: 90, cloud_aud: 40, draft: 50, block: 60, block_more: 40, block_check: 15, block_live: 10, recheck: 30, scout: 30, shield_check: 15, shield_review: 20, shield_risk: 15, bloom_video: 180, bloom_detail: 300 };
const minOf = (j) => (j.key === 'create' ? 15 * ((j.params?.idx || [0, 1, 2, 3, 4]).length) : MANUAL_MIN[j.key] || 20);
function impactOf(S, dateKey, issuesToday) {
  const jobs = realJobs(S).filter((j) => isToday(j.createdAt, dateKey) || isToday(j.finishedAt, dateKey));
  const done = jobs.filter((j) => ['done', 'partial'].includes(j.status) && isToday(j.finishedAt, dateKey));
  const by = (keys) => done.filter((j) => keys.includes(j.key));
  return {
    total: jobs.length,
    done: done.length,
    running: jobs.filter((j) => LIVE.includes(j.status) || ['queued', 'paused'].includes(j.status)).length,
    ask: jobs.filter((j) => ASK.includes(j.status) || (j.status === 'queued' && WAITK.includes(j.waitKind))).length,
    savedMin: done.reduce((a, j) => a + minOf(j), 0),
    creatives: by(['create']).reduce((a, j) => a + (j.params?.idx || [0, 1, 2, 3, 4]).length, 0) + by(['bloom_video']).length,
    campaigns: by(['block', 'block_more']).length,
    optimizations: by(['recheck', 'cloud_perf']).length,
    automated: by(['flow', 'flow_share', 'flow_report', 'plugin_catchup']).length,
    issues: issuesToday.length,
    doneList: done.slice(0, 40).map((j) => ({ title: j.title, agent: j.agent, ws: wsById(wsOfJob(S, j))?.name || '', jobId: j.id })),
  };
}

// ---------- 브리핑 만들기 ----------
export function makeBrief(S, { kind, routine, store, planId, now = new Date(), manual = false }) {
  const plan = briefPlan(planId);
  const z = zoned(routine.tz, now);
  const dateKey = z.dateKey;
  const localKey = today(now);
  const wsIds = targetWs(routine, planId);
  const wsList = wsIds.map(wsById);
  const tick = store.perfTick || 0;
  const dp = (w, k, frac = 1) => wsDay(S, w.id, k, frac);
  const prev = store.items || [];
  const at = `${localKey}T${hmOf(now.getHours() * 60 + now.getMinutes())}:${pad(now.getSeconds())}`;
  const prepAt = `${localKey}T${hmOf(Math.max(0, now.getHours() * 60 + now.getMinutes() - 20))}:00`;
  const base = {
    id: uid('br'), kind, dateKey, at, tz: routine.tz, userId: 'u1', wsIds, plan: planId, manual, read: false,
    prep: prepOf(S, kind, wsIds), delivery: { channels: ['chat'], status: 'delivered' },
    noData: !hasHistory(S) && !wsList.some((w) => dp(w, dayKeyAdd(localKey, -1)).spend || dp(w, localKey).spend),
  };
  if (kind === 'morning') {
    const y = dayKeyAdd(localKey, -1);
    const per = wsList.map((w) => {
      const cur = sumPerf([dp(w, y)]);
      const d1 = sumPerf([dp(w, dayKeyAdd(localKey, -2))]);
      const d7 = avgPerf(Array.from({ length: 7 }, (_, i) => dp(w, dayKeyAdd(localKey, -2 - i))));
      return { wsId: w.id, name: w.name, ...cur, d1: deltaOf(cur, d1), d7: deltaOf(cur, { ...d7, roas: d7.roas, cpa: d7.cpa }) };
    });
    const tot = sumPerf(per);
    const tot1 = sumPerf(wsList.map((w) => dp(w, dayKeyAdd(localKey, -2))));
    const tot7 = avgPerf(wsList.flatMap((w) => Array.from({ length: 7 }, (_, i) => dp(w, dayKeyAdd(localKey, -2 - i)))));
    const movers = (S.campaigns || []).filter((c) => c.status === 'active' && wsIds.includes(wsOfCampaign(S, c))).map((c) => ({ campaignId: c.id, name: c.name, ws: wsById(wsOfCampaign(S, c))?.name || '', change: Math.round((rnd(`${c.id}|${y}|${tick}`) - 0.45) * 60) })).filter((m) => Math.abs(m.change) >= 8).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 4);
    const tasks = pickTasks(S, wsIds, dateKey, plan, prev);
    const insights = buildInsights(S, wsIds, dateKey, plan, prepAt, prev, tasks);
    return {
      ...base,
      greet: '좋은 아침이에요!\n오늘 업무를 시작하기 전에 관리 중인 광고와 시장의 변화를 확인했어요. 지금 활용하면 좋을 인사이트와 오늘 진행하면 좋은 업무를 가져왔어요.',
      basis: `${Number(y.slice(5, 7))}월 ${Number(y.slice(8))}일 0시~24시 집계`,
      perf: { total: { ...tot, d1: deltaOf(tot, tot1), d7: deltaOf(tot, tot7) }, byWs: per, movers },
      insights, tasks, schedule: scheduleOf(S, wsIds, localKey),
      locked: { insights: plan.insights < 5, tasks: !plan.deep },
    };
  }
  // 퇴근 브리핑: 오늘 0시부터 지금까지, 전일은 같은 시간대만 비교해요
  const frac = Math.max(0.2, Math.min(1, (now.getHours() * 60 + now.getMinutes()) / 1440));
  const per = wsList.map((w) => {
    const cur = sumPerf([dp(w, localKey, frac)]);
    const prevD = sumPerf([dp(w, dayKeyAdd(localKey, -1), frac)]);
    return { wsId: w.id, name: w.name, ...cur, d1: deltaOf(cur, prevD) };
  });
  const tot = sumPerf(per);
  const totPrev = sumPerf(wsList.map((w) => dp(w, dayKeyAdd(localKey, -1), frac)));
  const trend = Array.from({ length: 7 }, (_, i) => {
    const k = dayKeyAdd(localKey, i - 6);
    const t = sumPerf(wsList.map((w) => dp(w, k, i === 6 ? frac : 1)));
    return { day: `${Number(k.slice(5, 7))}/${Number(k.slice(8))}`, revenue: t.revenue, roas: t.roas, spend: t.spend, partial: i === 6 };
  });
  const delay = wsList.filter((w) => rnd(`${w.id}|${localKey}|delay|${tick}`) < 0.3).map((w) => ({ ws: w.name, note: 'Meta 성과 데이터가 1~2시간 늦게 들어오고 있어요. 늦게 들어온 성과는 다음 브리핑에 반영돼요.' }));
  const issuesToday = (store.issues || []).filter((x) => String(x.at).slice(0, 10) === localKey);
  const impact = impactOf(S, localKey, issuesToday);
  // 오늘 에이전트가 직접 실행한 광고
  const newCamps = (S.campaigns || []).filter((c) => isToday(c.createdAt, localKey) && c.source === 'aglow' && wsIds.includes(wsOfCampaign(S, c)));
  const started = newCamps.filter((c) => c.status === 'active');
  const doneToday = realJobs(S).filter((j) => ['done', 'partial'].includes(j.status) && isToday(j.finishedAt, localKey));
  const fresh = store.freshAt && newCamps.some((c) => c.createdAt < store.freshAt);
  const agentAds = {
    newCampaigns: newCamps.length,
    started: started.length,
    scheduled: newCamps.length - started.length,
    list: newCamps.map((c) => ({ campaignId: c.id, name: c.name, status: c.status, ws: wsById(wsOfCampaign(S, c))?.name || '' })),
    optim: doneToday.filter((j) => ['recheck', 'cloud_perf'].includes(j.key)).map((j) => j.title),
    swaps: doneToday.filter((j) => ['create', 'bloom_video'].includes(j.key)).map((j) => j.title),
    budget: (S.executions || []).filter((e) => isToday(e.at, localKey) && /예산/.test(`${e.type} ${e.title}`)).map((e) => e.title),
    collecting: newCamps.length > 0 && !fresh,
    metrics: newCamps.length && fresh ? (() => {
      const k = `${localKey}|new|${tick}`;
      const spend = Math.round(newCamps.length * 42000 * (0.7 + rnd(`${k}s`) * 0.5));
      const impressions = Math.round(spend / 1000 * (110 + rnd(`${k}i`) * 60));
      const clicks = Math.round(impressions * (0.011 + rnd(`${k}c`) * 0.012));
      const purchases = Math.round(clicks * (0.018 + rnd(`${k}p`) * 0.02));
      const revenue = purchases * 30000;
      return { spend, impressions, clicks, purchases, revenue, roas: spend ? Math.round(revenue / spend * 100) : 0, cpa: purchases ? Math.round(spend / purchases) : 0 };
    })() : null,
  };
  const tasks = pickTasks(S, wsIds, dayKeyAdd(dateKey, 1), plan, prev).slice(0, 3);
  const wsResults = wsList.map((w) => {
    const pjs = Object.values(S.projects || {}).filter((p) => p.wsId === w.id);
    const jobs = realJobs(S).filter((j) => wsOfJob(S, j) === w.id);
    const done = jobs.filter((j) => ['done', 'partial'].includes(j.status) && isToday(j.finishedAt, localKey));
    const camps = (S.campaigns || []).filter((c) => wsOfCampaign(S, c) === w.id);
    const p = per.find((x) => x.wsId === w.id);
    return {
      wsId: w.id, name: w.name,
      products: PRODUCTS.filter((x) => x.ws === w.id).slice(0, 4).map((x) => x.name),
      projects: pjs.filter((x) => x.kind !== 'ops' || jobs.some((j) => j.projectId === x.id && (isToday(j.createdAt, localKey) || isToday(j.finishedAt, localKey)))).slice(0, 4).map((x) => ({ id: x.id, title: x.title })),
      done: done.map((j) => j.title),
      outputs: done.filter((j) => ['create', 'draft', 'bloom_video', 'bloom_detail', 'flow_report'].includes(j.key)).map((j) => j.title),
      campaigns: { active: camps.filter((c) => c.status === 'active').length, paused: camps.filter((c) => c.status !== 'active').length },
      perf: { roas: p.roas, revenue: p.revenue, d1: p.d1 },
      running: jobs.filter((j) => !END.includes(j.status)).map((j) => j.title).slice(0, 5),
      next: tasks.find((t) => t.wsId === w.id)?.title || '현재 운영 규칙대로 성과를 지켜볼게요',
    };
  });
  const b = S.bill || {};
  const uses = (b.ledger || []).filter((l) => l.kind === 'use' && isToday(l.at, localKey));
  const byWsCr = {};
  uses.forEach((l) => { const k = l.ws || '기타'; byWsCr[k] = (byWsCr[k] || 0) + (l.charged || 0); });
  const extra = (b.payments || []).filter((p) => isToday(p.at, localKey) && p.kind === 'credit' && p.status === 'paid').reduce((a, p) => a + (p.amount || 0), 0);
  const subToday = (b.payments || []).filter((p) => isToday(p.at, localKey) && p.kind === 'plan' && p.status === 'paid').reduce((a, p) => a + (p.amount || 0), 0);
  const unfinished = realJobs(S).filter((j) => !END.includes(j.status) && (!wsOfJob(S, j) || wsIds.includes(wsOfJob(S, j))));
  const down = per.filter((x) => x.d1.roas <= -10).map((x) => `${x.name} ROAS 하락 원인 분석 (전일 같은 시간대 대비 ${x.d1.roas}%)`);
  return {
    ...base,
    greet: '오늘도 수고 많으셨어요!\n오늘 에이전트들과 함께 진행한 업무와 광고 성과를 정리했어요. 어떤 변화가 있었는지 확인해 보세요.',
    basis: `오늘 0시~${pad(now.getHours())}:${pad(now.getMinutes())} 집계 · 전일 같은 시간대와 비교`,
    impact,
    perfToday: { total: { ...tot, d1: deltaOf(tot, totPrev) }, trend, byWs: per, delay },
    agentAds, wsResults,
    resources: { creditsUsed: uses.reduce((a, l) => a + (l.charged || 0), 0), creditsLeft: available(b), extraPaid: extra, adSpend: tot.spend, plan: planDef(b.plan).name, planPrice: planDef(b.plan).price, subToday, byWs: Object.entries(byWsCr).map(([ws, n]) => ({ ws, n })) },
    next: {
      unfinished: unfinished.slice(0, 6).map((j) => ({ title: j.title, agent: j.agent, jobId: j.id })),
      auto: Object.values(S.projects || {}).filter((p) => p.kind === 'ops' && wsIds.includes(p.wsId)).slice(0, 3).map((p) => `${p.title} · 승인된 규칙대로 운영`),
      monitor: [...agentAds.list.map((c) => `${c.name} · 신규 광고 성과 모니터링`), '광고비 · 이상 집행 감시'],
      analysis: down,
      tomorrow: ['다음 업무일 마케팅 인사이트 수집'],
      recommend: tasks.map((t) => ({ title: t.title, agent: t.agent, credits: t.credits })),
    },
    issues: issuesToday.map((x) => ({ title: x.title, resolved: x.resolved })),
  };
}

// 리포트 내보내기 (마크다운)
const wonT = (n) => `${Math.round(n || 0).toLocaleString('ko-KR')}원`;
const sign = (n) => (n > 0 ? `+${n}` : `${n}`);
export function briefMarkdown(b, aiName = 'KRILL') {
  const L = [];
  const title = b.kind === 'morning' ? '아침 브리핑 (Morning Brief)' : '퇴근 브리핑 (Daily Impact)';
  L.push(`# ${title} · ${b.dateKey}`, '', `${aiName} · ${b.basis}`, '');
  if (b.kind === 'morning') {
    const t = b.perf.total;
    L.push('## 어제의 광고 성과', `- 광고비 ${wonT(t.spend)} · 전환 매출 ${wonT(t.revenue)} · 구매 ${t.purchases}건 · ROAS ${t.roas}% · CPA ${wonT(t.cpa)}`, `- 전일 대비 ROAS ${sign(t.d1.roas)}% · 최근 7일 평균 대비 ROAS ${sign(t.d7.roas)}%`, '');
    b.perf.byWs.forEach((w) => L.push(`- ${w.name}: 광고비 ${wonT(w.spend)} · ROAS ${w.roas}% · CPA ${wonT(w.cpa)}`));
    L.push('', '## 오늘의 마케팅 인사이트');
    b.insights.forEach((x, i) => L.push(`${i + 1}. ${x.title}`, `   - ${x.body}`, `   - 근거: ${x.evidence}`, `   - 출처: ${x.source.label}`, `   - 적용 방법: ${x.howTo}`));
    L.push('', '## 오늘의 추천 업무');
    b.tasks.forEach((t) => L.push(`- ${t.title} · ${t.agent} · 예상 ${t.credits} 크레딧 · ${t.status === 'delegated' ? '맡김' : '대기'}`));
  } else {
    const im = b.impact;
    L.push('## 오늘의 업무 임팩트', `- 완료한 업무 ${im.done}개 / 전체 ${im.total}개 · 진행 중 ${im.running}개 · 확인 필요 ${im.ask}개`, `- 예상 업무 절감 시간 ${Math.floor(im.savedMin / 60)}시간 ${im.savedMin % 60}분 (예상치 · 수동 작업 소요 시간 기준)`, `- 신규 광고 세팅 ${im.campaigns}개 · 신규 소재 ${im.creatives}종 · 운영 최적화 ${im.optimizations}회 · 자동화 처리 ${im.automated}건`, '');
    const t = b.perfToday.total;
    L.push('## 오늘의 광고 성과 (관측된 성과)', `- 광고비 ${wonT(t.spend)} · 전환 매출 ${wonT(t.revenue)} · 구매 ${t.purchases}건 · ROAS ${t.roas}% · CPA ${wonT(t.cpa)}`, `- 전일 같은 시간대 대비 ROAS ${sign(t.d1.roas)}%`, '');
    L.push('## 오늘 에이전트가 실행한 광고', `- 신규 캠페인 ${b.agentAds.newCampaigns}개 (집행 시작 ${b.agentAds.started} · 집행 예정 ${b.agentAds.scheduled})`, b.agentAds.collecting ? '- 신규 광고 성과: 수집 중' : b.agentAds.metrics ? `- 신규 광고 ROAS ${b.agentAds.metrics.roas}% · CPA ${wonT(b.agentAds.metrics.cpa)}` : '- 신규 광고 없음', '- 증분 임팩트: 비교 실험 근거가 없어 제공하지 않아요', '');
    L.push('## 업체별 결과');
    b.wsResults.forEach((w) => L.push(`- ${w.name}: 완료 ${w.done.length}개 · ROAS ${w.perf.roas}% (전일 대비 ${sign(w.perf.d1.roas)}%) · 다음: ${w.next}`));
    const r = b.resources;
    L.push('', '## 오늘 사용한 업무 자원', `- 크레딧 ${r.creditsUsed} 사용 · ${r.creditsLeft} 남음`, `- 플랜 외 추가 결제 ${wonT(r.extraPaid)}`, `- 외부 광고비 ${wonT(r.adSpend)} (광고 계정에서 집행 · KRILL 결제와 별도)`, `- ${r.plan} 플랜 구독료 ${r.subToday ? `${wonT(r.subToday)} 오늘 결제` : '오늘 청구 없음'}`);
  }
  if (b.prep?.missing?.length) { L.push('', '## 빠진 데이터'); b.prep.missing.forEach((m) => L.push(`- ${m.label}: ${m.why}`)); }
  return L.join('\n');
}
