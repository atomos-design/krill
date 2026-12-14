// 상위 업무(Work) — 사용자가 Master AI에게 맡긴 요청 단위로 묶어요.
// 대화 요청(Task) · 에이전트 팀 프로젝트 · 여러 업체 일괄 요청 · Scout가 시작한 일 · 브리핑/성과 관리에서 맡긴 일을
// 하나의 업무 ID로 정리하고, 사이드바 · 채팅 · 프로젝트 · 에이전트 업무가 같은 ID를 참조해요.
// 모든 데이터는 화면 안의 예시 데이터예요.
import { productById, wsById } from './workspaces.js';
import { jobCredit } from './billing.js';
import { OBJ_SHORT } from './agent.js';
import { won, parseDay } from './utils.js';
import { threadOf } from './store.jsx';

// ---------- 상태 ----------
// 사이드바에 보여 주는 6가지 상태 + 중단(전체 업무 보기에서만)
export const WORK_ST = {
  ask: { label: '확인 필요', tone: 'ask' },
  failed: { label: '실패', tone: 'failed' },
  running: { label: '실행 중', tone: 'running' },
  waiting: { label: '대기', tone: 'waiting' },
  paused: { label: '일시정지', tone: 'paused' },
  done: { label: '완료', tone: 'done' },
  stopped: { label: '중단', tone: 'stopped' },
};
// 정렬: 확인 필요 → (조치가 필요한 실패) → 실행 중 → 대기 → 일시정지 → 완료 → 중단
export const WORK_ORDER_ST = ['ask', 'failed', 'running', 'waiting', 'paused', 'done', 'stopped'];
export const SIDEBAR_MAX = 8;
const RECENT_DONE_MS = 7 * 24 * 3600 * 1000;

const TASK_MAP = { received: 'running', preparing: 'running', working: 'running', executing: 'running', needs_input: 'ask', awaiting_approval: 'ask', done: 'done', partial: 'ask', failed: 'failed', cancelled: 'stopped' };
// 에이전트 업무(Job) 하나의 상태 → 상위 업무 상태
export function jobWorkSt(j) {
  if (!j) return null;
  const s = j.status;
  if (['running', 'reviewing', 'user_control'].includes(s)) return 'running';
  if (['needs_input', 'needs_approval', 'partial'].includes(s)) return 'ask';
  if (s === 'queued') return ['credit', 'plugin', 'account'].includes(j.waitKind) ? 'ask' : 'waiting';
  if (s === 'planning') return 'waiting';
  if (s === 'paused') return 'paused';
  if (s === 'done') return 'done';
  if (s === 'failed') return 'failed';
  if (s === 'stopped') return 'stopped';
  return null; // proposed 등: 아직 실행하지 않은 일
}
// 세부 업무 상태를 종합해요. 사용자 확인이 하나라도 있으면 확인 필요, 나머지는 계속 진행 중이어도 돼요.
export function aggSt(list) {
  const xs = list.filter(Boolean);
  if (!xs.length) return 'waiting';
  if (xs.includes('ask')) return 'ask';
  if (xs.includes('running')) return 'running';
  if (xs.includes('waiting')) return 'waiting';
  if (xs.includes('paused')) return 'paused';
  if (xs.includes('failed')) return 'failed';
  if (xs.every((x) => x === 'stopped')) return 'stopped';
  return 'done';
}
const WAIT_LABEL = { credit: '크레딧 부족', plugin: '플러그인 권한 필요', account: '광고 계정 연결 필요', offhours: '업무 시간 외 대기' };

// ---------- 메시지 찾기 ----------
const convOf = (state, convId) => state.conversations.find((c) => c.id === convId);
const msgsOf = (state, convId) => convOf(state, convId)?.messages || [];
function userBefore(state, convId, msgId) {
  const ms = msgsOf(state, convId);
  const i = ms.findIndex((m) => m.id === msgId);
  if (i < 0) return null;
  for (let k = i - 1; k >= 0 && k >= i - 12; k -= 1) if (ms[k].from === 'user' && ms[k].text) return ms[k];
  return null;
}
function userNear(state, convId, at) {
  if (!at) return null;
  const ms = msgsOf(state, convId);
  let hit = null;
  for (const m of ms) { if (m.at > at) break; if (m.from === 'user' && m.text) hit = m; }
  // 너무 오래된 메시지는 이 업무의 요청이 아니에요
  if (hit && parseDay(at) - parseDay(hit.at) > 10 * 60 * 1000) return null;
  return hit;
}
const lastMsg = (state, convId, pred) => { const ms = msgsOf(state, convId); for (let i = ms.length - 1; i >= 0; i -= 1) if (pred(ms[i])) return ms[i]; return null; };

// ---------- 프로젝트 안의 업무 구분 ----------
// 프로젝트 jobs 맵의 키로 어디서 시작한 업무인지 알아요
function jobOrigin(pr, key, j) {
  if (key.startsWith('task_')) return 'task';
  if (key.startsWith('opp_')) return 'opp';
  if (key.startsWith('brief_') || key.startsWith('perf_')) return 'own';
  if (j && key === `${j.key}_${j.id}`) return 'own'; // 대화로 맡긴 크레딧 제작 업무 (영상 · 상세페이지)
  if (key.startsWith('more_') || key.startsWith('catch_')) return pr.kind === 'ops' ? 'own' : 'core';
  return pr.kind === 'ops' ? 'own' : 'core';
}

// ---------- 상위 업무 목록 ----------
const TASK_GOAL = {
  setup: '광고 캠페인 세팅 · 승인 후 일시중지 상태로 생성',
  clone: '기존 캠페인 복제 · 승인 후 생성',
  search: '광고 라이브러리에서 참고할 광고 소재 찾기',
  analyze: '광고 소재 · 전략 분석',
  scout: '지금 개선하면 좋은 업무 찾기',
  execute: '광고 캠페인 생성 · 변경 적용',
};
const brandOf = (pr) => pr?.brand || wsById(pr?.wsId)?.name || '';

function workFromTask(state, t, kids) {
  const all = [t, ...kids];
  const sts = all.map((x) => TASK_MAP[x.status]);
  const handoff = (() => { const d = t.draftId && state.drafts[t.draftId]; const h = d?.handoffId && state.handoffs?.[d.handoffId]; return h && h.status === 'pending' ? h : null; })();
  let st = aggSt(sts);
  let detail = '';
  if (handoff && st === 'ask') { st = 'waiting'; detail = `팀원 ${handoff.kind === 'task' ? '수락' : '결정'} 대기`; }
  const cur = all.slice().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  if (!detail) detail = st === 'ask' ? (cur.status === 'awaiting_approval' ? '승인 대기' : cur.status === 'partial' ? '일부 완료 · 확인 필요' : cur.activity || '사용자 확인 필요') : st === 'failed' ? (cur.activity || '실패') : st === 'done' ? '완료' : cur.activity || '';
  const jobs = all.map((x) => x.jobId && state.jobs?.[x.jobId]).filter(Boolean);
  const startMsg = msgsOf(state, t.convId).find((m) => m.taskId === t.id);
  const req = (startMsg && userBefore(state, t.convId, startMsg.id)) || userNear(state, t.convId, t.createdAt);
  const d = t.draftId ? state.drafts[t.draftId] : Object.values(state.drafts || {}).find((x) => x.taskId === t.id);
  // 캠페인 실행 요청은 캠페인 이름으로도 찾아요
  const cp = (d?.campaignId && state.campaigns.find((c) => c.id === d.campaignId)) || (['execute', 'clone'].includes(t.kind) ? state.campaigns.filter((c) => c.name && t.title.startsWith(c.name)).sort((a, b) => b.name.length - a.name.length)[0] : null);
  const acc = cp && (state.platforms || []).flatMap((p) => p.accounts).find((a) => a.id === cp.accountId);
  const pr = (cp?.projectId && state.projects?.[cp.projectId]) || (jobs[0]?.projectId && state.projects?.[jobs[0].projectId]);
  const brand = brandOf(pr) || acc?.brand || '';
  const askMsg = st === 'ask' ? (lastMsg(state, t.convId, (m) => all.some((x) => m.taskId === x.id) || (d && m.draftId === d.id && ['approval', 'setup', 'question'].includes(m.type))) || startMsg) : null;
  return {
    id: `w_t_${t.id}`, type: 'task', title: t.title, st, detail, convId: t.convId,
    createdAt: t.createdAt, updatedAt: all.reduce((a, x) => (x.updatedAt > a ? x.updatedAt : a), t.updatedAt),
    brands: brand ? [brand] : [], products: pr?.product && pr.productId ? [pr.product] : (d?.product ? [d.product] : []),
    ctxLabel: { search: '광고 라이브러리', analyze: '광고 라이브러리', scout: '전체 업체' }[t.kind] || null,
    startMsgId: startMsg?.id || t.msgId || null, askMsgId: askMsg?.id || null,
    request: req?.text || '', requestAt: req?.at || t.createdAt, requestBy: 'user',
    goal: TASK_GOAL[t.kind] || t.title,
    jobs, projectId: pr?.id || null,
    steps: t.steps || [],
    asks: st === 'ask' ? [{ label: detail || '사용자 확인 필요', msgId: askMsg?.id || null }] : [],
  };
}

function projectCore(state, pr) {
  return Object.entries(pr.jobs || {}).map(([k, id]) => [k, state.jobs?.[id]]).filter(([k, j]) => j && jobOrigin(pr, k, j) === 'core').map(([, j]) => j);
}
function projectSt(state, pr) {
  const core = projectCore(state, pr);
  const js = core.map(jobWorkSt);
  switch (pr.status) {
    case 'planning': return ['ask', '계획 확인 필요'];
    case 'needs_input': return ['ask', '확인 필요'];
    case 'needs_approval': return pr.quiet && pr.execMode !== 'run' ? ['done', '준비 완료 · 광고 일시중지'] : ['ask', '광고 활성화 승인 필요'];
    case 'paused': { const p = core.find((j) => j.status === 'paused'); return ['paused', p ? `${p.title} 일시정지` : '일시정지']; }
    case 'done': return ['done', '세팅 완료 · 광고 일시중지'];
    case 'live': return ['done', '광고 집행 중'];
    case 'partial': return ['ask', '일부 완료 · 확인 필요'];
    case 'failed': return ['failed', '업무 실패 · 확인 필요'];
    case 'stopped': return ['stopped', '중단됨'];
    default: {
      const st = aggSt(js);
      const ask = core.find((j) => jobWorkSt(j) === 'ask');
      const run = core.filter((j) => jobWorkSt(j) === 'running');
      const q = core.find((j) => j.status === 'queued');
      const detail = ask ? (ask.status === 'queued' ? WAIT_LABEL[ask.waitKind] || '확인 필요' : `${ask.title} 확인 필요`) : run.length ? `${run.length}개 업무 실행 중` : q ? (WAIT_LABEL[q.waitKind] || q.waitReason || '시작 대기') : '';
      return [st === 'stopped' ? 'stopped' : st, detail];
    }
  }
}
function workFromProject(state, pr) {
  const [st, detail] = projectSt(state, pr);
  const core = projectCore(state, pr);
  const req = (pr.planMsgId && userBefore(state, pr.convId, pr.planMsgId)) || userNear(state, pr.convId, pr.createdAt);
  const startMsgId = pr.planMsgId || pr.progressMsgId || null;
  const askMsg = st === 'ask' ? lastMsg(state, pr.convId, (m) => m.projectId === pr.id && ['papproval', 'pactivate', 'pgate', 'pextra', 'pconnect', 'plugin', 'question', 'plan'].includes(m.type) && (!m.status || m.status === 'pending')) : null;
  const follow = Object.entries(pr.jobs || {}).map(([k, id]) => [k, state.jobs?.[id]]).filter(([k, j]) => j && (k.startsWith('opp_') || k.startsWith('more_'))).map(([, j]) => j);
  const asks = st !== 'ask' ? [] : [
    ...(askMsg ? [{ label: detail, msgId: askMsg.id }] : []),
    ...core.filter((j) => jobWorkSt(j) === 'ask').map((j) => ({ label: `${j.title} · ${j.status === 'queued' ? WAIT_LABEL[j.waitKind] || '확인 필요' : j.action || '확인 필요'}`, jobId: j.id, projectId: pr.id, nav: j.status === 'queued' ? j.waitKind : null })),
  ];
  if (st === 'ask' && !asks.length) asks.push({ label: detail, msgId: startMsgId });
  return {
    id: `w_p_${pr.id}`, type: 'project', title: pr.title, st, detail, convId: pr.convId,
    createdAt: pr.createdAt, updatedAt: [pr.updatedAt || pr.createdAt, ...core.map((j) => j.updatedAt || j.createdAt)].reduce((a, x) => (x && x > a ? x : a), ''),
    brands: [brandOf(pr)].filter(Boolean), products: pr.productId ? [pr.product] : [],
    startMsgId, askMsgId: askMsg?.id || null,
    request: req?.text || pr.request || '', requestAt: req?.at || pr.createdAt, requestBy: 'user',
    goal: `${OBJ_SHORT[pr.objective || 'sales'] || '구매 전환'} · 소재 제작부터 광고 ${pr.execMode === 'run' ? '집행' : '준비(일시중지 상태)'}까지 · 일 예산 ${won(pr.budget || 0)}`,
    jobs: core, follow, projectId: pr.id, asks,
  };
}

function workFromBatch(state, b) {
  const items = b.items || [];
  const projs = items.filter((it) => it.kind === 'new' && it.projectId).map((it) => state.projects?.[it.projectId]).filter(Boolean);
  const sts = projs.map((p) => projectSt(state, p)[0]);
  const open = items.filter((it) => it.kind === 'choose');
  if (open.length) sts.push('ask');
  const st = aggSt(sts);
  const wsIds = [...new Set(items.map((it) => it.wsId).filter(Boolean))];
  const brands = wsIds.map((id) => wsById(id)?.name).filter(Boolean);
  const nAsk = projs.filter((p) => projectSt(state, p)[0] === 'ask').length + open.length;
  const nRun = projs.filter((p) => projectSt(state, p)[0] === 'running').length;
  const nDone = projs.filter((p) => projectSt(state, p)[0] === 'done').length;
  const detail = st === 'ask' ? `${nAsk}개 업무 확인 필요` : st === 'running' ? `${nRun}개 진행 중 · ${nDone}/${projs.length} 완료` : st === 'done' ? `${projs.length}개 준비 완료` : '';
  // 제품을 골라서 맡긴 경우에도 처음 요청한 문장을 찾아요
  const prep = b.msgId && (() => { const ms = msgsOf(state, b.convId); const i = ms.findIndex((m) => m.id === b.msgId); for (let k = i - 1; k >= 0 && k >= i - 12; k -= 1) if (ms[k].type === 'bulkprep') return ms[k]; return null; })();
  const um = (prep && userBefore(state, b.convId, prep.id)) || (b.msgId && userBefore(state, b.convId, b.msgId)) || userNear(state, b.convId, b.createdAt);
  const reqText = um?.text && um.text.length > 4 ? um.text : b.request;
  const req = /이번\s*주/.test(reqText || '') ? '이번 주 ' : '';
  const jobs = projs.flatMap((p) => projectCore(state, p));
  return {
    id: `w_b_${b.id}`, type: 'batch', title: `${req}광고 일괄 ${b.execMode === 'run' ? '준비 · 집행' : '준비'}`, st, detail, convId: b.convId,
    createdAt: b.createdAt, updatedAt: [b.updatedAt || b.createdAt, ...projs.map((p) => p.updatedAt || p.createdAt), ...jobs.map((j) => j.updatedAt || '')].reduce((a, x) => (x && x > a ? x : a), ''),
    brands, products: items.map((it) => (it.productId ? productById(it.productId)?.name : it.label)).filter(Boolean),
    startMsgId: b.msgId || null, askMsgId: st === 'ask' ? b.msgId || null : null,
    request: reqText, requestAt: um?.at || b.createdAt, requestBy: 'user',
    goal: `업체 ${brands.length}곳 · 제품 ${items.length}개 광고를 제품별 프로젝트로 나눠 ${b.execMode === 'run' ? '준비하고 승인 범위 안에서 집행' : '준비(광고는 켜지 않아요)'}`,
    jobs, batchId: b.id,
    parts: items.map((it) => {
      const p = it.projectId && state.projects?.[it.projectId];
      const [pst, pd] = p ? projectSt(state, p) : it.kind === 'choose' ? ['ask', '어떤 제품인지 확인 필요'] : ['waiting', it.kind === 'missing' ? '등록된 제품 없음' : ''];
      return { id: it.id, ws: wsById(it.wsId)?.name || '', product: it.productId ? productById(it.productId)?.name : it.label, projectId: p?.id || null, st: pst, detail: it.kind === 'existing' ? `기존 업무 이어서 · ${pd}` : pd };
    }),
    asks: st === 'ask' ? [{ label: detail, msgId: b.msgId || null }] : [],
  };
}

function workFromOpp(state, o, j) {
  const st = jobWorkSt(j) || 'waiting';
  const pr = o.projectId && state.projects?.[o.projectId];
  const found = o.foundBy && (state.tasks[o.foundBy] || state.jobs?.[o.foundBy]);
  return {
    id: `w_o_${o.id}`, type: 'opp', title: o.title, st, detail: st === 'done' ? '완료' : j.action || '', convId: o.convId || j.convId,
    createdAt: o.decidedAt || o.at || j.createdAt, updatedAt: j.updatedAt || o.decidedAt || o.at,
    brands: [brandOf(pr)].filter(Boolean), products: pr?.productId ? [pr.product] : [],
    startMsgId: o.msgId || lastMsg(state, o.convId || j.convId, (m) => m.jobId === j.id || m.opportunityId === o.id)?.id || null, askMsgId: null,
    request: `Scout가 찾은 할 일${found?.title ? ` · '${found.title}' 진행 중 발견` : ''}${o.auto ? ' · 승인된 권한 안이라 바로 시작' : ' · 사용자가 맡김'}`, requestAt: o.at, requestBy: 'ai',
    goal: o.effect ? `${o.reason || ''} ${o.effect}`.trim() : o.reason || o.title,
    jobs: [j], projectId: pr?.id || null, oppId: o.id,
    asks: st === 'ask' ? [{ label: j.action || '확인 필요', jobId: j.id, projectId: j.projectId }] : [],
  };
}

function workFromJob(state, j, pr) {
  const st = jobWorkSt(j) || 'waiting';
  const by = (j.log || []).find((l) => l.s === 'user');
  const msg = lastMsg(state, j.convId, (m) => m.jobId === j.id);
  const req = userNear(state, j.convId, j.createdAt);
  return {
    id: `w_j_${j.id}`, type: 'job', title: j.title, st, detail: st === 'done' ? '완료' : st === 'ask' && j.status === 'queued' ? WAIT_LABEL[j.waitKind] || '확인 필요' : j.action || '', convId: j.convId,
    createdAt: j.createdAt, updatedAt: j.updatedAt || j.createdAt,
    brands: [brandOf(pr)].filter(Boolean), products: pr?.productId ? [pr.product] : [],
    startMsgId: msg?.id || req?.id || null, askMsgId: st === 'ask' ? msg?.id || null : null,
    request: req?.text || (by ? by.t : j.title), requestAt: req?.at || j.createdAt, requestBy: 'user',
    goal: j.title,
    jobs: [j], projectId: pr?.id || null,
    asks: st === 'ask' ? [{ label: j.status === 'queued' ? WAIT_LABEL[j.waitKind] || '확인 필요' : j.action || '확인 필요', jobId: j.id, projectId: j.projectId, nav: j.status === 'queued' ? j.waitKind : null, msgId: msg?.id || null }] : [],
  };
}

// 상태가 바뀔 때마다 다시 계산해요 (같은 state면 같은 결과)
let memo = { s: null, out: null };
export function allWorks(state) {
  if (memo.s === state.tasks && memo.j === state.jobs && memo.p === state.projects && memo.b === state.batches && memo.c === state.conversations && memo.m === state.workMeta && memo.h === state.handoffs && memo.u === state.userId) return memo.out;
  const out = buildWorks(state);
  memo = { s: state.tasks, j: state.jobs, p: state.projects, b: state.batches, c: state.conversations, m: state.workMeta, h: state.handoffs, u: state.userId, out };
  return out;
}
function buildWorks(state) {
  const me = state.userId || 'u1';
  const thread = threadOf(me);
  const mine = (convId) => !convId || convId === thread;
  const out = [];
  // 1) 대화 요청 — 승인 뒤 생성(execute)은 처음 요청한 세팅 업무에 묶어요
  const tasks = Object.values(state.tasks || {}).filter((t) => !t.silent && mine(t.convId));
  const parentOf = (t) => { const d = t.draftId && state.drafts?.[t.draftId]; return d?.taskId && d.taskId !== t.id && state.tasks[d.taskId] ? d.taskId : null; };
  const kids = {};
  tasks.forEach((t) => { const p = parentOf(t); if (p) (kids[p] = kids[p] || []).push(t); });
  tasks.filter((t) => !parentOf(t)).forEach((t) => out.push(workFromTask(state, t, kids[t.id] || [])));
  // 2) 프로젝트 · 일괄 요청
  const projects = Object.values(state.projects || {}).filter((p) => mine(p.convId) && !p.env);
  projects.filter((p) => p.kind !== 'ops' && !p.batchId && projectCore(state, p).length).forEach((p) => out.push(workFromProject(state, p)));
  Object.values(state.batches || {}).filter((b) => mine(b.convId) && (b.items || []).some((it) => it.kind === 'new' || it.kind === 'choose' || it.kind === 'missing')).forEach((b) => out.push(workFromBatch(state, b)));
  // 3) 프로젝트 안에서 따로 시작한 업무 (Scout · 브리핑 · 성과 관리 · 제작 요청)
  for (const pr of projects) {
    for (const [k, id] of Object.entries(pr.jobs || {})) {
      const j = state.jobs?.[id];
      if (!j || j.aux || j.status === 'proposed') continue;
      const o = jobOrigin(pr, k, j);
      if (o === 'opp') {
        const op = j.opportunityId && state.opportunities?.[j.opportunityId];
        if (op) out.push(workFromOpp(state, op, j));
      } else if (o === 'own') out.push(workFromJob(state, j, pr));
    }
  }
  // 4) 팀원이 넘긴 업무 · 승인 요청 (결정 필요)
  Object.values(state.handoffs || {}).filter((h) => h.to === me && h.status === 'pending').forEach((h) => out.push({
    id: `w_h_${h.id}`, type: 'handoff', title: h.title, st: 'ask', detail: `${h.kind === 'task' ? '업무 인계' : '승인 요청'} · 결정 필요`, convId: h.toConv,
    createdAt: h.createdAt, updatedAt: h.createdAt, brands: [], products: [], startMsgId: h.inMsgId, askMsgId: h.inMsgId, request: h.note || h.title, requestAt: h.createdAt, requestBy: 'team', fromId: h.from,
    goal: h.title, jobs: [], asks: [{ label: '수락 또는 거절', msgId: h.inMsgId }],
  }));
  // 이름 변경 · 고정 · 보관
  const meta = state.workMeta || {};
  for (const w of out) {
    const m = meta[w.id] || {};
    w.autoTitle = w.title;
    if (m.name) w.title = m.name;
    w.pinned = !!m.pinned;
    w.pinnedAt = m.pinnedAt || '';
    w.archived = !!m.archived;
    w.credit = w.jobs.reduce((a, j) => a + jobCredit(j), 0);
    w.agents = [...new Set(w.jobs.map((j) => j.agent).filter(Boolean))];
  }
  return out;
}
export const workById = (state, id) => allWorks(state).find((w) => w.id === id) || null;
// 에이전트 업무 · 프로젝트에서 상위 업무를 찾아요
export function workOfJob(state, jobId) {
  return allWorks(state).find((w) => w.jobs.some((j) => j.id === jobId)) || null;
}
export function workOfProject(state, pid) {
  const pr = state.projects?.[pid];
  if (!pr) return null;
  if (pr.batchId) return workById(state, `w_b_${pr.batchId}`);
  return workById(state, `w_p_${pid}`);
}
export const brandLine = (w) => (w.brands.length > 1 ? `업체 ${w.brands.length}곳` : w.brands[0] || w.ctxLabel || (w.type === 'handoff' ? '팀원 요청' : '업체 지정 없음'));

const rank = (w) => WORK_ORDER_ST.indexOf(w.st);
export function sortWorks(list) {
  return list.slice().sort((a, b) => rank(a) - rank(b) || (a.updatedAt < b.updatedAt ? 1 : -1));
}
// 사이드바: 고정 → 확인 필요 → 실패 → 실행 중 → 대기 → 일시정지 → 완료 (최근 7일 우선), 최대 8개
export function sidebarWorks(state, now = Date.now()) {
  const vis = allWorks(state).filter((w) => !w.archived && w.st !== 'stopped');
  const pinned = vis.filter((w) => w.pinned).sort((a, b) => (a.pinnedAt < b.pinnedAt ? 1 : -1));
  const rest = vis.filter((w) => !w.pinned);
  const open = sortWorks(rest.filter((w) => w.st !== 'done'));
  const done = sortWorks(rest.filter((w) => w.st === 'done'));
  const fresh = done.filter((w) => now - parseDay(w.updatedAt) <= RECENT_DONE_MS);
  const old = done.filter((w) => now - parseDay(w.updatedAt) > RECENT_DONE_MS);
  const ordered = [...pinned, ...open, ...fresh, ...old];
  return { shown: ordered.slice(0, Math.max(SIDEBAR_MAX, pinned.length)), total: allWorks(state).length, hidden: Math.max(0, ordered.length - SIDEBAR_MAX) };
}
