// 과업 플로우 — 에이전트 업무(Job)의 선행 관계(deps)로 과업 그래프를 만들고, 대기 원인과 영향 범위를 계산해요.
// 노드는 에이전트가 아니라 에이전트가 하는 개별 과업이에요. 같은 에이전트가 여러 번 나올 수 있어요.
// 모든 업무 · 결과물은 화면 안의 예시 데이터예요.
import { JOB_SCRIPTS, AGENTS } from './team.js';
import { allWorks } from './works.js';
import { jobCredit } from './billing.js';

// ---------- 과업 상태 ----------
export const NODE_ST = {
  planned: { label: '실행 예정', tone: 'neutral' },
  running: { label: '실행 중', tone: 'run' },
  waiting: { label: '대기', tone: 'wait' },
  ask: { label: '확인 필요', tone: 'ask' },
  paused: { label: '일시정지', tone: 'pause' },
  done: { label: '완료', tone: 'done' },
  failed: { label: '실패', tone: 'fail' },
  cancelled: { label: '취소', tone: 'off' },
  skipped: { label: '건너뜀', tone: 'off' },
};
const USER_WAIT = ['credit', 'account', 'plugin', 'gate'];
export function nodeSt(j) {
  const s = j.status;
  if (['running', 'reviewing', 'user_control'].includes(s)) return 'running';
  if (['needs_input', 'needs_approval'].includes(s)) return 'ask';
  if (s === 'queued') return USER_WAIT.includes(j.waitKind) ? 'ask' : j.waitKind ? 'waiting' : 'planned';
  if (s === 'planning') return 'planned';
  if (s === 'paused') return 'paused';
  if (s === 'done' || s === 'partial') return 'done';
  if (s === 'failed') return 'failed';
  if (s === 'stopped') return !j.startedAt || /(건너뛰|시작하지 않)/.test(j.action || '') ? 'skipped' : 'cancelled';
  return 'planned';
}
const isDone = (j) => ['done', 'partial'].includes(j.status);
const isEnd = (j) => ['done', 'partial', 'failed', 'stopped'].includes(j.status);

// 대기 유형 — 기다리면 자동으로 풀리는지(auto), 사용자가 해야 하는지(user)
const WAIT_TYPE = {
  dep: ['선행 과업 대기', 'auto', '선행 결과물을 받으면 자동으로 시작해요'],
  slot: ['실행 슬롯 대기', 'auto', '다른 과업이 끝나 자리가 나면 자동으로 시작해요'],
  offhours: ['예약 시간 대기', 'auto', '업무 시작 시간이 되면 자동으로 이어서 해요'],
  data: ['데이터 수집 대기', 'auto', '필요한 데이터가 모이면 자동으로 시작해요'],
  credit: ['크레딧 부족', 'user', '크레딧을 확보하면 실행 조건을 다시 확인해요'],
  account: ['광고 계정 연결 필요', 'user', '광고 계정을 공식 인증으로 연결하면 이어서 해요'],
  plugin: ['실행 권한 필요', 'user', '필요한 서비스 권한을 승인하면 이어서 해요'],
  gate: ['사용자 확인 필요', 'user', '확인해 주시면 바로 이어서 해요'],
};
const userPaused = (j) => (j.log || []).slice().reverse().find((l) => l.s === 'user' && /일시정지/.test(l.t));
export function waitInfo(j) {
  const st = nodeSt(j);
  if (st === 'paused') {
    const u = userPaused(j);
    const who = u && (u.t.split(' · ')[1] || '').trim();
    return u ? { type: '사용자 일시정지', mode: 'user', hint: '재개하면 멈춘 지점부터 이어서 해요', why: who ? `${who}님이 일시정지했어요` : '사용자가 일시정지했어요' } : { type: '일시정지 사유 확인 필요', mode: 'user', hint: '재개하면 멈춘 지점부터 이어서 해요', why: '' };
  }
  if (st === 'failed') return { type: '오류 및 실패', mode: 'user', hint: '자동 복구가 어려워 확인이 필요해요', why: j.action || '' };
  if (j.status === 'needs_input') return { type: '사용자 정보 필요', mode: 'user', hint: '필요한 정보만 여쭤볼게요', why: j.action || '' };
  if (j.status === 'needs_approval') return { type: '실행 권한 필요', mode: 'user', hint: '승인하면 이어서 해요', why: j.action || '' };
  if (j.status === 'user_control') return { type: '직접 제어 중', mode: 'user', hint: '에이전트에게 돌려주면 이어서 해요', why: '' };
  if (j.status === 'queued' && j.waitKind) {
    const w = WAIT_TYPE[j.waitKind] || ['대기', 'auto', ''];
    return { type: w[0], mode: w[1], hint: w[2], why: j.waitReason || '' };
  }
  return null;
}

// ---------- 단계 ----------
const STAGE_OF = {
  flow: '연결', flow_report: '연결', flow_share: '공유', cloud: '분석', cloud_comp: '분석', cloud_perf: '분석', cloud_aud: '분석', recheck: '분석', draft: '기획',
  scout: '탐색', block_check: '점검', shield_check: '점검', create: '제작', bloom_video: '제작', bloom_detail: '제작', shield_review: '검수', block: '세팅', block_more: '세팅',
  shield_risk: '위험 점검', block_live: '집행', plugin_catchup: '보완',
};
const AGENT_STAGE = { cloud: '분석', bloom: '제작', block: '세팅', shield: '검수', flow: '연결', scout: '탐색' };
export const stageOf = (j) => (j.revOf && j.key === 'create' ? '수정' : STAGE_OF[j.key] || AGENT_STAGE[j.agent] || '진행');
const STAGE_LONG = { 연결: '정보 연결', 분석: '시장 · 성과 분석', 기획: '전략 기획', 점검: '집행 전 점검', 제작: '광고 소재 제작', 검수: '소재 검수', 세팅: '광고 세팅', '위험 점검': '활성화 전 위험 점검', 집행: '광고 집행', 수정: '소재 수정', 보완: '연결 보완', 공유: '결과 공유', 탐색: '추가 업무 탐색', 진행: '업무 진행' };
export const stageLong = (s) => STAGE_LONG[s] || s;

// ---------- 결과물 ----------
// 과업이 만드는 결과물 (끝났으면 실제 결과물, 아니면 계획된 결과물)
export function outputsOf(state, j) {
  const pr = j.projectId && state.projects?.[j.projectId];
  const P = { ...(pr?.params || {}), ...(j.params || {}) };
  let list = j.artifacts?.length ? j.artifacts : [];
  if (!list.length) { try { list = JOB_SCRIPTS[j.key]?.artifacts?.(P, j) || []; } catch (e) { list = []; } }
  return list.map((a) => ({ ...a, label: a.label || j.title }));
}
// 결과물 상태: 생성 예정 · 제작 중 · 제작 완료 · 검수 중 · 전달 완료 · 수정 필요
export function outputState(j, succ) {
  if (j.revise) return '수정 필요';
  const st = nodeSt(j);
  if (['planned', 'waiting', 'ask'].includes(st) && !j.startedAt) return '생성 예정';
  if (st === 'running' || st === 'paused' || (st === 'ask' && j.startedAt)) return '제작 중';
  if (st === 'done') {
    if (succ.some((x) => x.key?.startsWith('shield') && ['running', 'reviewing'].includes(x.status))) return '검수 중';
    if (succ.length && succ.some((x) => x.startedAt)) return '전달 완료';
    return '제작 완료';
  }
  return st === 'failed' ? '수정 필요' : '생성 예정';
}

// ---------- 그래프 ----------
// 플로우에 넣는 과업: 선택한 상위 업무의 과업 중 이 프로젝트 것 (Scout 탐색은 별도 영역)
export function flowJobsOf(state, pid, workId) {
  const pr = state.projects?.[pid];
  if (!pr) return [];
  const ids = new Set(Object.values(pr.jobs || {}));
  const w = workId && allWorks(state).find((x) => x.id === workId);
  let list = w ? w.jobs.filter((j) => j.projectId === pid || ids.has(j.id)) : Object.values(pr.jobs || {}).map((id) => state.jobs?.[id]).filter(Boolean);
  list = list.map((j) => state.jobs?.[j.id] || j).filter((j) => j && j.status !== 'proposed' && j.key !== 'scout');
  return list;
}
export function scoutJobsOf(state, pid) {
  const pr = state.projects?.[pid];
  if (!pr) return [];
  return Object.values(pr.jobs || {}).map((id) => state.jobs?.[id]).filter((j) => j && j.key === 'scout');
}
// 상위 업무 후보: 이 프로젝트의 과업을 가진 상위 업무
export function worksOfProject(state, pid) {
  return allWorks(state).filter((w) => w.jobs.some((j) => j.projectId === pid && j.key !== 'scout'));
}

export function buildGraph(jobs) {
  const byId = Object.fromEntries(jobs.map((j) => [j.id, j]));
  const edges = [];
  for (const j of jobs) {
    for (const d of j.deps || []) if (byId[d]) edges.push({ id: `${d}>${j.id}`, from: d, to: j.id, kind: byId[d].revise && j.revOf ? 'revise' : 'dep' });
    if (j.foundBy && byId[j.foundBy] && !(j.deps || []).includes(j.foundBy)) edges.push({ id: `${j.foundBy}>${j.id}`, from: j.foundBy, to: j.id, kind: 'found' });
  }
  const preds = {}; const succs = {};
  jobs.forEach((j) => { preds[j.id] = []; succs[j.id] = []; });
  edges.forEach((e) => { preds[e.to].push(e.from); succs[e.from].push(e.to); });
  // 단계(level): 선행 과업 중 가장 늦은 단계 + 1 — 병렬 과업은 같은 단계에 놓여요
  const level = {};
  const lv = (id, seen = new Set()) => {
    if (level[id] != null) return level[id];
    if (seen.has(id)) return 0; // 순환 참조 방지
    seen.add(id);
    const ps = preds[id];
    level[id] = ps.length ? Math.max(...ps.map((p) => lv(p, seen))) + 1 : 0;
    return level[id];
  };
  jobs.forEach((j) => lv(j.id));
  return { byId, edges, preds, succs, level };
}
// 이 과업 다음에 이어지는 모든 과업 (끝나지 않은 것)
export function downstream(g, id) {
  const out = new Set();
  const walk = (x) => (g.succs[x] || []).forEach((y) => { if (!out.has(y)) { out.add(y); walk(y); } });
  walk(id);
  return [...out].map((x) => g.byId[x]).filter((x) => x && !isEnd(x));
}
// 최초 대기 원인: 선행 과업을 따라가며 스스로 진행하지 못하는 첫 과업을 찾아요 (진행 중이면 원인이 아니에요)
export function rootBlocker(g, id, seen = new Set()) {
  const j = g.byId[id];
  if (!j || seen.has(id)) return null;
  seen.add(id);
  const st = nodeSt(j);
  if (['paused', 'failed', 'ask'].includes(st)) return j;
  if (j.status === 'user_control') return j;
  if (st === 'waiting' && j.waitKind !== 'dep') return j;
  if (st === 'waiting' || st === 'planned') {
    const open = (g.preds[id] || []).map((p) => g.byId[p]).filter((p) => p && !isDone(p));
    for (const p of open) { const r = rootBlocker(g, p.id, seen); if (r) return r; }
  }
  return null;
}
// 직접 기다리는 선행 과업
export const directBlocker = (g, id) => (g.preds[id] || []).map((p) => g.byId[p]).find((p) => p && !isDone(p)) || null;

// 프로젝트(상위 업무) 진행 요약
export function summarize(g, jobs) {
  const c = { total: jobs.length, done: 0, running: 0, waiting: 0, ask: 0, paused: 0, failed: 0, off: 0, planned: 0 };
  jobs.forEach((j) => {
    const s = nodeSt(j);
    if (s === 'done') c.done += 1; else if (s === 'running') c.running += 1; else if (s === 'ask') c.ask += 1; else if (s === 'paused') c.paused += 1;
    else if (s === 'failed') c.failed += 1; else if (s === 'cancelled' || s === 'skipped') c.off += 1; else if (s === 'waiting') c.waiting += 1; else c.planned += 1;
  });
  const live = jobs.filter((j) => !['done', 'cancelled', 'skipped'].includes(nodeSt(j)));
  const run = live.filter((j) => nodeSt(j) === 'running');
  // 원인별로 묶은 최초 대기 원인 (영향받는 후속 과업 수가 많은 순)
  const roots = new Map();
  jobs.forEach((j) => {
    const st = nodeSt(j);
    if (!['waiting', 'planned', 'paused', 'ask', 'failed'].includes(st)) return;
    const r = ['paused', 'ask', 'failed'].includes(st) ? j : rootBlocker(g, j.id);
    if (r && !roots.has(r.id)) roots.set(r.id, { job: r, affected: downstream(g, r.id) });
  });
  const blockers = [...roots.values()].sort((a, b) => (waitInfo(b.job)?.mode === 'user') - (waitInfo(a.job)?.mode === 'user') || b.affected.length - a.affected.length);
  const cur = run.length ? run : live.slice().sort((a, b) => (g.level[a.id] ?? 0) - (g.level[b.id] ?? 0));
  const stage = cur[0] ? stageOf(cur[0]) : null;
  // 주요 단계 흐름: 단계가 처음 나오는 순서대로
  const order = jobs.slice().sort((a, b) => (g.level[a.id] ?? 0) - (g.level[b.id] ?? 0) || (a.ord ?? 0) - (b.ord ?? 0));
  const chain = [...new Set(order.filter((j) => nodeSt(j) !== 'skipped').map(stageOf))];
  const counted = c.total - c.off;
  return { ...c, counted, pct: counted ? Math.round((c.done / counted) * 100) : 0, stage, chain, blockers, runJobs: run, agents: [...new Set(run.map((j) => j.agent))] };
}
// 연결선으로 전달되는 결과물 (선택한 과업과 연결된 선에서만 보여 줘요)
export function edgeGoods(state, from, to) {
  const outs = outputsOf(state, from);
  if (to.key === 'block' && from.key?.startsWith('shield')) return [...outs.map((o) => o.label), '광고 정책 확인 결과', '사용 가능한 콘텐츠 목록'];
  if (to.key === 'shield_risk' && from.key === 'block') return ['생성된 캠페인 정보', '광고 예산 및 운영 조건', '연결된 광고 계정'];
  if (to.key === 'create' && from.agent === 'cloud') return [...outs.map((o) => o.label), '핵심 타깃 고객', '광고 레퍼런스'];
  if (to.key === 'create' && from.key === 'draft') return [...outs.map((o) => o.label), '제품 소구점'];
  if (from.key === 'flow') return ['제품 기본 정보', '브랜드 가이드', '광고 계정 · 성과 데이터 연결'];
  if (from.key === 'create' && to.key?.startsWith('shield')) return [...outs.map((o) => o.label), '광고 문구', '콘텐츠 제작 가이드'];
  if (from.revise && to.revOf) return [`수정 요청 · ${from.revise.reason}`];
  return outs.length ? outs.map((o) => o.label) : [`${from.title} 결과`];
}
export const agentName = (id) => AGENTS[id]?.name || 'KRILL';
export { jobCredit };
