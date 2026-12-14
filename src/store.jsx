// KRILL 공용 스토어 — 대화, 업무(Task), 광고 데이터, 알림.
// 여러 화면(디바이스 프리뷰의 PC·태블릿·모바일)이 같은 상태를 공유해요. 실제 광고 API는 호출하지 않아요.
import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import {
  CAMPAIGNS_INIT, EXECUTIONS_INIT, PLATFORMS_INIT, CONVERSATIONS_INIT, SEED_DRAFT, TASKS_INIT, USER, TEAM, DISCOVERABLE, PLATFORM_META, CREATIVES, PLATFORMS_EMPTY,
} from './data.js';
import { uid, nowIso, sleep, clone, same, won, pad, fmtTime, fmtDate, toDayStr, addDays, josa, parseDay } from './utils.js';
import {
  creativeById, objLabel, OBJ_SHORT, OPT_BY_OBJ, parseBudget, parseSetup, parseModify, detectIntent, parseProduct, parseWeek, buildFields,
} from './agent.js';
import { describeValue, FIELD_META } from './fields.js';
import { MODES, DEFAULT_WORK, normWork, modeOf, checkpoints, capsOf } from './autonomy.js';
import { WORKSPACES, PRODUCTS, wsById, productById, productsOf, parseTargets, familyLabel, wsByBrand, wsOfAcct, setScope, purgeTagged, setSaveTag, masterWs, masterProductsOf, applyCatalog, loadCatalog, saveWorkspace as saveWsCatalog, saveProduct as saveProductCatalog } from './workspaces.js';
import { AGENTS, TOOLS, JOB_SCRIPTS, PLAN_ORDER, NEW_PRODUCTS, parseNewProduct, aiCreativesOf, RADAR_ROWS, PLANS, DEFAULT_PLAN, planJobs, buildSteps, groupOfKey, CAMPAIGN_KINDS, syncAiCreatives, setMasterName } from './team.js';
import { PLAN_DEFS, planDef, planRank, CREDIT_PRICE, CREDIT_COST, CREDIT_TASK, jobCredit, fmtCr, available, baseLeft, reservedSum, holding, monthKey, freshBilling, loadBilling, saveBilling, clearBilling, upgradeQuote, addMonth, renewText, BUY_MIN, BUY_MAX } from './billing.js';
import { loadRoutine, saveRoutine, loadBriefs, saveBriefs, clearRoutine, isOffHours, dueBriefs, zoned, routineErrors, briefPlan, CHANNELS, ROUTINE_DEFAULT, localTz, dayKeyAdd } from './routine.js';
import { makeBrief } from './brief.js';
import { loadPerf, savePerf, clearPerf, madeCreatives, keyOf, perfCampaigns, creativePerf, rangeOf, STATUS as PERF_STATUS, sum as perfSum, rowsIn, ownCreativeIds } from './perf.js';
import {
  ENV_INIT, ENV_DONE, loadEnv, saveEnv, clearEnv, requiredOf, purposeById, parsePurposes, connectedAccts, universeOf, findUrls, lookupUrl, lookupNames, candOf, mergeCands,
  CAFE24_STORES, dataChecks, hasPerfData, proposeGoals, breakEvenOf, goalLabel, GOAL_TYPES, pluginSuggest, readiness,
} from './env.js';
import { PLUGINS, PLUGIN_BY, JOB_PLUGINS, PERM_META, usableConn, canUse, loadPlugins, savePlugins, emptyPlugins, clearPlugins, mockAccount, pluginByText, scopeLabel, PLUGIN_TRANSPORT, pj, connsOf } from './plugins.js';

// MY OCEAN은 제거했어요. 예전에 저장된 기록만 정리해요.
try { localStorage.removeItem('abloo-ocean'); } catch (e) { /* noop */ }

// 첫 사용 여부와 위임 수준은 이 브라우저에 저장해요
const LS_PREFS = 'abloo-prefs';
function loadPrefs() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_PREFS) || 'null');
    if (v) {
      const p = {
        // 브랜드 경험(다이브)과 개인화는 따로 기록해요. 개인화 중이면 마지막 단계부터 이어서 해요.
        introDone: !!v.introDone, onbDone: !!v.onbDone, ...normWork(v), plan: PLANS[v.plan] ? v.plan : DEFAULT_PLAN,
        authed: v.authed ?? !!v.onbDone, authEmail: v.authEmail || '', authProvider: v.authProvider || null,
        onbStep: ONB_STEPS.includes(v.onbStep) ? v.onbStep : null, aiName: typeof v.aiName === 'string' ? v.aiName : '',
        teamSeen: v.teamSeen || null, policyVersion: v.policyVersion || null, policyAt: v.policyAt || null,
        onbPending: v.onbPending || null, startMode: v.startMode || null, startAt: v.startAt || null,
      };
      setMasterName(p.aiName);
      return p;
    }
  } catch (e) { /* storage unavailable */ }
  setMasterName('');
  return { introDone: false, onbDone: false, ...normWork(DEFAULT_WORK), plan: DEFAULT_PLAN, authed: false, authEmail: '', authProvider: null, onbStep: null, aiName: '', teamSeen: null, policyVersion: null, policyAt: null };
}
const ONB_STEPS = ['name', 'team', 'policy', 'cost', 'routine'];
export const POLICY_VERSION = 'v1 · 2026-12-11';
// 첫 대화 추천 업무 (ONB-10)
export const FIRST_TASKS = ['우리 제품에 맞는 광고 전략을 찾아줘', '반응이 좋은 광고 소재를 찾아줘', '이번 주 광고 캠페인을 준비해 줘', '담당하는 업체들의 광고를 한 번에 준비해 줘', '지금 개선하면 좋은 업무를 찾아줘'];
function savePrefs(p) {
  try { localStorage.setItem(LS_PREFS, JSON.stringify(p)); } catch (e) { /* noop */ }
}

// KRILL과의 대화는 하나의 스레드(MAIN)로 이어져요. 업무는 대화 안의 업무 카드로 구분해요.
export const MAIN = 'main';
// 사람마다 KRILL 대화가 하나씩 있어요 (u1 이서연 = MAIN)
export const threadOf = (uid) => (!uid || uid === 'u1' ? MAIN : `main_${uid}`);
export const ownerOf = (convId) => (convId && convId.startsWith('main_') ? convId.slice(5) : 'u1');
// 팀원은 추가 · 수정할 수 있어요 (status: active · invited)
const teamInit = () => TEAM.map((m) => ({ ...m, status: 'active' }));
const members = () => { try { return S?.members || teamInit(); } catch (e) { return teamInit(); } };
export const memberOf = (uid) => members().find((m) => m.id === uid) || { id: uid, name: '팀원', initials: '팀원', role: '', team: '', color: '#737373', perm: 'read', status: 'removed' };
export const nameOf = (uid) => memberOf(uid).name;
const emptyThread = (uid = 'u1') => ({ id: threadOf(uid), owner: uid, title: 'KRILL', createdAt: nowIso(), updatedAt: nowIso(), unread: 0, ctx: {}, messages: [] });
const otherThreads = () => TEAM.filter((m) => m.id !== 'u1').map((m) => emptyThread(m.id));
const memberPrefsInit = () => Object.fromEntries(TEAM.filter((m) => m.id !== 'u1').map((m) => [m.id, normWork(DEFAULT_WORK)]));
const PALETTE = ['#b45309', '#be185d', '#0369a1', '#4d7c0f', '#9333ea', '#0f766e', '#163591'];

// 처음 쓰는 사람: 등록된 업체 · 광고 계정 · 캠페인 없이 시작해요. 대화로 업무 환경을 준비하면서 하나씩 연결해요.
const accountCampaign = (c) => ({ ...clone(c), source: c.source === 'synced' ? 'synced' : 'account', convId: null, execIds: [], draftId: undefined });
// (이 기능 전에 처음 사용하던 사용자는 광고 계정에 원래 있던 캠페인과 함께 시작해요)
function freshData(legacy = false) {
  return assignCampaigns({
    conversations: [emptyThread(), ...otherThreads()],
    tasks: {}, drafts: {}, runs: {}, handoffs: {}, memberPrefs: memberPrefsInit(), members: teamInit(), projects: {}, jobs: {}, opportunities: {}, batches: {},
    campaigns: legacy ? CAMPAIGNS_INIT.filter((c) => ['active', 'paused'].includes(c.status)).map(accountCampaign) : [],
    executions: [],
    platforms: legacy ? clone(PLATFORMS_INIT) : PLATFORMS_EMPTY(),
    favorites: [],
    settings: { outcome: 'partial', libraryError: false },
    notifications: [],
  });
}
// 예시 데이터: 지난 업무 기록을 하나의 스레드에 시간순으로 담아요
function remapConv(o) {
  if (Array.isArray(o)) o.forEach(remapConv);
  else if (o && typeof o === 'object') {
    if (typeof o.convId === 'string' && o.convId !== MAIN) o.convId = MAIN;
    Object.values(o).forEach((v) => { if (v && typeof v === 'object') remapConv(v); });
  }
  return o;
}
function demoData() {
  const convs = clone(CONVERSATIONS_INIT);
  const messages = convs.flatMap((c) => c.messages).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const latest = convs.slice().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  const d = remapConv({
    tasks: clone(TASKS_INIT),
    drafts: { d_seed: clone(SEED_DRAFT) },
    campaigns: clone(CAMPAIGNS_INIT),
    executions: clone(EXECUTIONS_INIT),
    notifications: [
      { id: 'n0', kind: 'action', convId: MAIN, taskId: 't3', title: '광고 세팅을 확인해 주세요', body: '연말 감사 세일 리마케팅 · 승인 대기', at: '2026-12-09T17:46:05', read: false },
      { id: 'n1', kind: 'done', convId: MAIN, taskId: 't2', title: '광고 소재를 찾았어요', body: '스킨케어 광고 소재 3개', at: '2026-12-04T11:31:00', read: true },
    ],
  });
  for (const m of messages) if (m.type === 'task' && d.tasks[m.taskId]) d.tasks[m.taskId].msgId = m.id;
  const out = {
    conversations: [{ id: MAIN, owner: 'u1', title: 'KRILL', createdAt: messages[0].at, updatedAt: messages[messages.length - 1].at, unread: convs.reduce((a, c) => a + (c.unread || 0), 0), ctx: clone(latest.ctx), messages }, ...otherThreads()],
    runs: {}, handoffs: {}, memberPrefs: memberPrefsInit(), members: teamInit(), platforms: clone(PLATFORMS_INIT), favorites: ['e1', 'o1', 'e9'], settings: { outcome: 'partial', libraryError: false }, batches: {},
    ...d,
  };
  // 오늘: 에이전트 팀이 진행 중인 프로젝트 (소재 제작 단계에서 일시정지)
  const pm = demoProject(out);
  out.conversations[0].messages.push(...pm);
  out.conversations[0].updatedAt = pm[pm.length - 1].at;
  return assignCampaigns(out);
}

// 대화와 업무는 이 브라우저에 저장해서 다시 열어도 같은 스레드가 이어져요
const LS_STATE = 'abloo-thread-v1';
const SAVED_KEYS = ['conversations', 'tasks', 'drafts', 'runs', 'campaigns', 'executions', 'platforms', 'favorites', 'settings', 'notifications', 'handoffs', 'memberPrefs', 'members', 'projects', 'jobs', 'opportunities', 'batches', 'workMeta'];
function loadSaved() {
  try {
    const v = JSON.parse(renameService(localStorage.getItem(LS_STATE) || 'null'));
    if (v && Array.isArray(v.conversations) && v.conversations[0]?.id === MAIN) return v;
  } catch (e) { /* storage unavailable */ }
  return null;
}
// 새로고침으로 끊긴 진행 중 업무와 질문을 정리해요
function normalize(v, { fixedAccounts = false } = {}) {
  const at = nowIso();
  // 예전에 저장된 상태에는 팀원 대화와 넘기기 기록이 없을 수 있어요
  v.members = Array.isArray(v.members) && v.members.length ? v.members : teamInit();
  for (const m of v.members) if (!v.conversations.some((c) => c.id === threadOf(m.id))) v.conversations.push(emptyThread(m.id));
  v.conversations.forEach((c) => { c.owner = ownerOf(c.id); });
  v.handoffs = v.handoffs || {};
  v.batches = v.batches || {};
  // 새로 등록된 업체 계정은 예전에 저장한 상태에도 넣어 둬요
  // (처음 사용하는 사용자는 직접 연결한 계정만 써요)
  if (!fixedAccounts) {
    for (const p0 of PLATFORMS_INIT) {
      const p = (v.platforms || []).find((x) => x.id === p0.id);
      if (p && p.status === 'connected') for (const a of p0.accounts) if (!p.accounts.some((x) => x.id === a.id)) p.accounts.push(clone(a));
    }
  }
  v.memberPrefs = { ...memberPrefsInit(), ...Object.fromEntries(Object.entries(v.memberPrefs || {}).map(([k, x]) => [k, normWork(x)])) };
  const halted = '새로고침으로 업무가 멈췄어요. 다시 요청해 주세요.';
  for (const t of Object.values(v.tasks || {})) {
    if (['received', 'preparing', 'working', 'executing', 'needs_input'].includes(t.status)) {
      t.status = 'cancelled'; t.activity = '중단됨'; t.updatedAt = at;
      t.steps.forEach((x) => { if (['running', 'input'].includes(x.status)) x.status = 'pending'; });
    }
  }
  for (const r of Object.values(v.runs || {})) {
    if (r.status === 'running') {
      r.status = 'failed'; r.stage = 'done'; r.finishedAt = at; r.retrying = null;
      r.items.forEach((x) => { if (['running', 'pending'].includes(x.status)) { x.status = 'failed'; x.error = halted; } });
      const d = v.drafts[r.draftId];
      if (d) d.status = 'failed';
    }
  }
  for (const c of v.conversations) {
    c.ctx = { ...(c.ctx || {}), pending: null };
    c.messages = c.messages.filter((m) => m.type !== 'game');
    for (const m of c.messages) {
      if ((m.type === 'question' || (m.ask && /^env_/.test(m.type))) && !m.resolved && !m.cancelled) m.cancelled = true;
      if (m.type === 'env_work' && !m.done) m.done = true;
      if (m.type === 'approval' && m.status === 'running') m.status = 'pending';
    }
  }
  normalizeJobs(v);
  assignCampaigns(v);
  return v;
}
let saveT = null;
function persist() {
  if (!S.prefs.onbDone) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { const o = {}; SAVED_KEYS.forEach((k) => { o[k] = S[k]; }); localStorage.setItem(LS_STATE, JSON.stringify(o)); } catch (e) { /* noop */ }
  }, 400);
}

function init(mode) {
  const prefs = loadPrefs();
  const env = envFor(prefs);
  // 보이는 업체 · 제품 범위를 먼저 맞춰요 (처음 사용자 → 숙련된 사용자로 바꿀 때 예시 데이터가 전체 목록을 써야 해요)
  setScope(prefs.startMode === 'new' && !env.legacy ? { ws: env.ws, products: env.products } : null);
  let base;
  if (mode === 'demo') base = demoData();
  else if (mode === 'fresh' || !prefs.onbDone) base = freshData(!!env.legacy);
  else { const saved = loadSaved(); base = saved ? normalize(saved, { fixedAccounts: prefs.startMode === 'new' && !env.legacy }) : demoData(); }
  // 플러그인 연결은 대화를 비워도 그대로 남아요 (이 브라우저에 따로 저장)
  return { ...base, prefs, viewers: {}, typing: {}, plug: loadPlugins(), bill: loadBilling(prefs), routine: loadRoutine(), brief: loadBriefs(), perf: loadPerf(), env };
}
// 업무 환경 설정 상태: 처음 사용하는 사용자만 대화로 준비해요. 숙련된 사용자 · 예전에 쓰던 사용자는 이미 준비된 상태예요.
function envFor(prefs) {
  if (prefs.startMode !== 'new') return ENV_DONE();
  const e = loadEnv();
  if (e) { if (e.status === 'active') e.status = 'paused'; e.busy = null; return e; }
  return prefs.onbDone ? ENV_DONE() : ENV_INIT();
}

// 서비스 이름이 ABLOO → KRILL로 바뀌었어요. 저장된 대화 · 업무 기록의 이름도 받침에 맞게 바꿔 불러와요.
const OLD_NAME = String.fromCharCode(65, 66, 76, 79, 79);
const RENAME = [['가', '이'], ['는', '은'], ['를', '을'], ['와', '과'], ['예요', '이에요'], ['야', '아'], ['라고', '이라고'], ['랑', '이랑'], ['', '']];
function renameService(raw) {
  if (!raw || !raw.includes(OLD_NAME)) return raw;
  return RENAME.reduce((t, [a, b]) => t.split(OLD_NAME + a).join('KRILL' + b), raw);
}
// 대화 업무 종류 → 담당 에이전트 업무 · 상태 (초기화 중에도 써서 위쪽에 둬요)
const TASK_JOB = { search: 'task_search', analyze: 'task_analyze', setup: 'task_setup', clone: 'task_clone', execute: 'task_execute', scout: 'task_scout' };
const TASK_TO_JOB = { received: 'running', preparing: 'running', working: 'running', executing: 'running', needs_input: 'needs_input', awaiting_approval: 'needs_approval', done: 'done', partial: 'partial', failed: 'failed', cancelled: 'stopped' };
export const JOB_END = ['done', 'partial', 'failed', 'stopped'];

// ---------- 프로젝트 · 캠페인 (프로젝트 하나에 캠페인 여러 개) ----------
// 모든 캠페인은 하나의 프로젝트에 속해요. 프로젝트 없이 만든 기존 캠페인은 제품(없으면 업체)별 '운영 프로젝트'로 묶어요.
function wsOfAccount(s, accountId) {
  const acc = accountById(s, accountId);
  return wsOfAcct(acc)?.id || null;
}
function opsProjectFor(s, { productId, wsId, accountId, convId, createdAt }) {
  const found = Object.values(s.projects).find((p) => p.kind === 'ops' && p.wsId === wsId && (p.productId || null) === (productId || null));
  if (found) return found;
  const np = productId ? productById(productId) : null;
  const ws = wsById(wsId);
  const acc = accountById(s, accountId);
  const id = `pj_ops_${productId || wsId || 'etc'}`;
  const at = createdAt || nowIso();
  const title = np ? `${np.name} 광고 운영` : `${ws?.name || '기타'} 브랜드 상시 운영`;
  s.projects[id] = {
    id, kind: 'ops', convId: convId && convId.startsWith('main') ? convId : MAIN, title, product: np?.name || `${ws?.name || ''} 브랜드`, productId: productId || null, brand: ws?.name || acc?.brand || '',
    wsId, accountId, platform: 'meta', objective: np?.rule?.objective || 'sales', budget: np?.rule?.daily || 0, execMode: 'prepare', quiet: true,
    params: { title, product: np?.name || `${ws?.name || ''} 브랜드`, productId: productId || null, brand: ws?.name || '', accountId, accountName: acc?.name || '', cat: np?.cat || ws?.cat || '뷰티', target: np?.target || '대한민국 전체', age: np?.age || [25, 54], gender: np?.gender || 'all', appeals: np?.appeals || [], hooks: [] },
    status: 'ops', stage: 'ops', createdAt: at, updatedAt: at, jobs: {}, campaignIds: [],
  };
  return s.projects[id];
}
function attachCampaign(s, cp, projectId) {
  if (!cp) return null;
  let pid = projectId && s.projects[projectId] ? projectId : null;
  // 같은 제품으로 진행 중인 프로젝트가 있으면 그 프로젝트에 넣어요
  if (!pid && cp.productId) pid = Object.values(s.projects).filter((p) => p.kind !== 'ops' && p.productId === cp.productId && p.status !== 'stopped').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]?.id || null;
  if (!pid) {
    const wsId = (cp.productId && productById(cp.productId)?.ws) || wsOfAccount(s, cp.accountId);
    pid = opsProjectFor(s, { productId: cp.productId || null, wsId, accountId: cp.accountId, convId: cp.convId, createdAt: cp.createdAt }).id;
  }
  for (const p of Object.values(s.projects)) if (p.id !== pid && p.campaignIds?.includes(cp.id)) p.campaignIds = p.campaignIds.filter((x) => x !== cp.id);
  const p = s.projects[pid];
  p.campaignIds = p.campaignIds || [];
  if (!p.campaignIds.includes(cp.id)) p.campaignIds.push(cp.id);
  if (p.kind === 'ops' && cp.createdAt && cp.createdAt < p.createdAt) p.createdAt = cp.createdAt;
  if (cp.updatedAt && cp.updatedAt > (p.updatedAt || '')) p.updatedAt = cp.updatedAt;
  cp.projectId = pid;
  return pid;
}
function assignCampaigns(s) {
  s.projects = s.projects || {};
  for (const p of Object.values(s.projects)) {
    p.campaignIds = p.campaignIds || [];
    const dc = p.draftId && s.drafts?.[p.draftId]?.campaignId;
    if (dc && !p.campaignIds.includes(dc)) p.campaignIds.push(dc);
  }
  for (const cp of s.campaigns || []) {
    const owner = Object.values(s.projects).find((p) => p.campaignIds.includes(cp.id));
    if (owner) cp.projectId = owner.id; else attachCampaign(s, cp, null);
  }
  for (const p of Object.values(s.projects)) p.campaignIds = p.campaignIds.filter((id) => (s.campaigns || []).some((c) => c.id === id));
  linkTasks(s);
  return s;
}
export const campaignsOfProject = (state, pr) => (pr?.campaignIds || []).map((id) => state.campaigns.find((c) => c.id === id)).filter(Boolean);
export const projectOfCampaignId = (state, cid) => Object.values(state.projects || {}).find((p) => p.campaignIds?.includes(cid)) || null;

// ---------- store core ----------
// 사용자가 추가 · 수정한 업체와 제품을 먼저 반영해요
applyCatalog(loadCatalog());
syncAiCreatives();
let S = init();
const subs = new Set();
const evs = new Set();
export const store = {
  get: () => S,
  subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  on: (f) => { evs.add(f); return () => evs.delete(f); },
};
function set(fn) {
  const n = structuredClone(S);
  fn(n);
  S = n;
  subs.forEach((f) => f());
  persist();
}
const emit = (e) => evs.forEach((f) => f(e));
const conv = (s, id) => s.conversations.find((c) => c.id === id);
const viewed = (s, id) => Object.values(s.viewers).includes(id);
export function accountById(state, id) {
  for (const p of state.platforms || []) {
    const a = p.accounts.find((x) => x.id === id);
    if (a) return { ...a, platform: p.id };
  }
  return null;
}
export { objLabel };

// ---------- messages ----------
function addMsg(convId, m) {
  const id = uid('m');
  const at = nowIso();
  set((s) => {
    const c = conv(s, convId);
    if (!c) return;
    c.messages.push({ id, at, ...m });
    c.updatedAt = at;
    if (m.from === 'abloo' && !viewed(s, convId)) c.unread = (c.unread || 0) + 1;
  });
  return id;
}
function updMsg(convId, msgId, fn) {
  set((s) => { const m = conv(s, convId)?.messages.find((x) => x.id === msgId); if (m) fn(m); });
}
async function typing(convId, ms) {
  set((s) => { s.typing[convId] = (s.typing[convId] || 0) + 1; });
  await sleep(ms);
  set((s) => { s.typing[convId] = Math.max(0, (s.typing[convId] || 1) - 1); });
}
// KRILL이 잠시 입력한 뒤 답장해요
async function say(convId, m, ms) {
  await typing(convId, ms ?? Math.min(1200, 420 + (m.text?.length || 24) * 10));
  return addMsg(convId, { from: 'abloo', type: 'text', ...m });
}
const sys = (convId, text) => addMsg(convId, { from: 'system', type: 'system', text });

// ---------- notifications ----------
function notify(kind, convId, taskId, title, body, extra = {}) {
  const n = { id: uid('n'), kind, convId, to: ownerOf(convId), taskId, title, body, at: nowIso(), read: viewed(S, convId), ...extra };
  set((s) => { s.notifications.unshift(n); s.notifications = s.notifications.slice(0, 40); });
  emit({ type: 'notify', n });
}

// ---------- tasks ----------
class Cancelled extends Error {}
// 대화로 맡긴 업무도 담당 에이전트에게 바로 배정해요 (Cloud: 탐색 · 분석, Block: 세팅 · 복제 · 계정 반영)
function linkJobToProject(s, jobId, pid) {
  const j = s.jobs[jobId];
  if (!j || !pid || !s.projects[pid] || j.projectId === pid) return;
  if (j.projectId && s.projects[j.projectId]) delete s.projects[j.projectId].jobs[`task_${j.taskId}`];
  j.projectId = pid;
  s.projects[pid].jobs[`task_${j.taskId}`] = jobId;
}
function drivenResult(j, t) {
  const done = t.steps.filter((x) => x.status === 'done');
  if (['done', 'partial'].includes(j.status)) j.artifacts = [{ k: t.kind === 'search' || t.kind === 'analyze' ? 'chart' : 'doc', label: t.title, sub: done.length ? done[done.length - 1].detail || done[done.length - 1].label : '완료' }];
  j.evidence = ['대화 요청 · KRILL 배정', ...(t.draftId ? ['확정된 광고 세팅'] : [])];
}
// 예전에 맡긴 대화 업무도 담당 에이전트의 업무로 이어 붙여요 (함수 선언 — 초기화 중에 써요)
function linkTasks(s) {
  s.jobs = s.jobs || {};
  for (const t of Object.values(s.tasks || {})) {
    const key = TASK_JOB[t.kind];
    if (!key || t.silent || (t.jobId && s.jobs[t.jobId])) continue;
    const sc = JOB_SCRIPTS[key];
    const j = makeJob({ convId: t.convId, projectId: null, key, title: t.title, status: TASK_TO_JOB[t.status] || 'done', P: {} });
    const doneN = t.steps.filter((x) => x.status === 'done').length;
    Object.assign(j, {
      driven: true, taskId: t.id, createdAt: t.createdAt, startedAt: t.createdAt, updatedAt: t.updatedAt, action: t.activity || '', step: doneN,
      steps: t.steps.map((x) => ({ act: x.act || x.label, ms: 0, log: x.label })), stepsN: t.steps.length,
      log: [{ at: t.createdAt, t: `KRILL이 ${agentName(sc.agent)}에게 배정 · 대화 요청`, s: 'run' }, ...t.steps.filter((x) => x.status === 'done').map((x) => ({ at: x.at || t.updatedAt, t: `${x.label}${x.detail ? ` · ${x.detail}` : ''}`, s: 'done' }))],
    });
    if (JOB_END.includes(j.status)) { j.finishedAt = t.updatedAt; j.log.push({ at: t.updatedAt, t: j.status === 'done' ? '업무 완료' : '업무 종료', s: j.status === 'done' ? 'done' : 'skip' }); drivenResult(j, t); }
    if (['needs_input', 'needs_approval'].includes(j.status)) j.log.push({ at: t.updatedAt, t: j.status === 'needs_input' ? '추가 정보 확인 대기' : '사용자 승인 대기', s: 'wait' });
    s.jobs[j.id] = j;
    t.jobId = j.id;
    const cid = (t.draftId && s.drafts?.[t.draftId]?.campaignId) || (t.runId && s.drafts?.[s.runs?.[t.runId]?.draftId]?.campaignId) || null;
    const pid = cid && Object.values(s.projects || {}).find((p) => p.campaignIds?.includes(cid))?.id;
    if (pid) linkJobToProject(s, j.id, pid);
  }
}
// 대화 업무 카드 없이 바로 끝나는 조작(활성화 · 일시중지)도 Block의 업무로 남겨요
function instantJob(convId, { key, title, campaignId, logs, by }) {
  const sc = JOB_SCRIPTS[key];
  const j = makeJob({ convId: convId || MAIN, projectId: null, key, title, status: 'running', P: {} });
  const at = nowIso();
  Object.assign(j, { driven: true, instant: true, startedAt: at, action: `${sc.title} 중`, steps: logs.map((t) => ({ act: t, ms: 0, log: t })), stepsN: logs.length });
  j.log = [{ at, t: by ? `${by} · ${agentName(sc.agent)}에게 배정` : `KRILL이 ${agentName(sc.agent)}에게 배정`, s: 'run' }];
  set((s) => {
    s.jobs[j.id] = j;
    const pid = campaignId && Object.values(s.projects || {}).find((p) => p.campaignIds?.includes(campaignId))?.id;
    if (pid) { j.projectId = null; s.jobs[j.id].taskId = j.id; linkJobToProject(s, j.id, pid); }
  });
  setTimeout(() => {
    jpatch(j.id, (x) => {
      if (JOB_END.includes(x.status)) return;
      logs.forEach((t) => jlog(x, t));
      x.step = logs.length; x.status = 'done'; x.finishedAt = nowIso(); x.action = `${sc.title} 완료`;
    });
  }, 1200);
  return j.id;
}
function newTask(convId, { kind, title, steps, silent, campaignId }) {
  const id = uid('t');
  const at = nowIso();
  set((s) => {
    s.tasks[id] = { id, convId, kind, title, status: 'received', activity: '요청 접수', createdAt: at, updatedAt: at, steps: steps.map(([label, act]) => ({ label, act, status: 'pending' })), silent: !!silent };
    const key = !silent && TASK_JOB[kind];
    if (key) {
      const sc = JOB_SCRIPTS[key];
      const j = makeJob({ convId, projectId: null, key, title, status: 'running', P: {} });
      Object.assign(j, { driven: true, taskId: id, startedAt: at, action: '요청 접수', steps: steps.map(([label, act]) => ({ act, ms: 0, log: label })), stepsN: steps.length });
      j.log = [{ at, t: `KRILL이 ${agentName(sc.agent)}에게 배정 · 대화 요청`, s: 'run' }];
      s.jobs[j.id] = j;
      s.tasks[id].jobId = j.id;
      const pid = campaignId && Object.values(s.projects || {}).find((p) => p.campaignIds?.includes(campaignId))?.id;
      if (pid) linkJobToProject(s, j.id, pid);
    }
  });
  if (silent) return id;
  const msgId = addMsg(convId, { from: 'abloo', type: 'task', taskId: id });
  set((s) => { s.tasks[id].msgId = msgId; });
  return id;
}
function patchTask(id, fn) {
  set((s) => {
    const t = s.tasks[id];
    if (!t) return;
    fn(t);
    t.updatedAt = nowIso();
    // 담당 에이전트 업무에도 같은 진행 상태를 반영해요
    const j = t.jobId && s.jobs?.[t.jobId];
    if (!j) return;
    const st = TASK_TO_JOB[t.status] || 'running';
    const doneN = t.steps.filter((x) => x.status === 'done').length;
    for (let i = j.step; i < doneN; i += 1) jlog(j, `${t.steps[i].label}${t.steps[i].detail ? ` · ${t.steps[i].detail}` : ''}`);
    j.step = Math.max(j.step, doneN);
    if (j.status !== st) {
      if (st === 'needs_input' || st === 'needs_approval') jlog(j, st === 'needs_input' ? '추가 정보 확인 대기' : '사용자 승인 대기', 'wait');
      if (JOB_END.includes(st)) { j.finishedAt = nowIso(); jlog(j, { done: '업무 완료', partial: '일부 완료', failed: '업무 실패', stopped: '취소됨' }[st], st === 'done' ? 'done' : st === 'stopped' ? 'skip' : 'err'); drivenResult(j, t); }
      j.status = st;
    }
    j.action = t.activity;
    j.updatedAt = t.updatedAt;
  });
}
const alive = (id) => { if (!S.tasks[id] || S.tasks[id].status === 'cancelled') throw new Cancelled(); };
async function prepare(id, ms = 600) {
  patchTask(id, (t) => { t.status = 'preparing'; t.activity = '업무 준비 중'; });
  await sleep(ms);
  alive(id);
}
async function runStep(id, i, ms, detail) {
  alive(id);
  patchTask(id, (t) => { t.status = t.kind === 'execute' ? 'executing' : 'working'; t.steps[i].status = 'running'; t.activity = t.steps[i].act; });
  await sleep(ms);
  alive(id);
  const d = typeof detail === 'function' ? detail() : detail;
  patchTask(id, (t) => { t.steps[i].status = 'done'; t.steps[i].at = nowIso(); if (d !== undefined) t.steps[i].detail = d; });
}
function finishTask(id, status, activity) {
  patchTask(id, (t) => { t.status = status; t.activity = activity || { done: '업무 완료', partial: '일부 완료', failed: '업무 실패', cancelled: '취소됨' }[status] || t.activity; });
}
function waitTask(id, ask) {
  patchTask(id, (t) => { t.status = 'needs_input'; t.activity = '사용자 확인 대기'; t.steps.forEach((x) => { if (x.status === 'running') x.status = 'input'; }); });
  return ask;
}

// ---------- questions (추가 질문) ----------
const waiters = new Map();
async function ask(convId, msg, pend) {
  const id = await say(convId, msg);
  set((s) => { const c = conv(s, convId); if (c) c.ctx.pending = { msgId: id, ...pend }; });
  return new Promise((res) => waiters.set(id, res));
}
function resolvePending(convId, msgId, value) {
  const w = waiters.get(msgId);
  waiters.delete(msgId);
  set((s) => {
    const c = conv(s, convId);
    if (!c) return;
    if (c.ctx.pending?.msgId === msgId) c.ctx.pending = null;
    const m = c.messages.find((x) => x.id === msgId);
    if (m) { m.resolved = value != null; m.cancelled = value == null; if (value != null && typeof value !== 'object') m.answer = value; if (value != null && /^env_/.test(m.type) && m.values === undefined) m.values = value; }
  });
  w && w(value);
}
const CHOICE_ORD = [/(첫|1)\s*번/, /(두|2)\s*번/, /(세|3)\s*번/, /(네|4)\s*번/];
function parsePending(p, text) {
  const tn = String(text || '').replace(/\s/g, '');
  if (p.kind === 'env_purpose') {
    const ids = parsePurposes(text);
    if (ids.length) return { ids, text };
    if (detectIntent(text) === 'general' && text.trim().length >= 6 && !/^(안녕|고마|감사|ㅎㅇ)/.test(tn)) return { ids: [], text };
    return undefined;
  }
  if (p.kind === 'env_biz') {
    if (/(나중|건너|스킵|다음에|없어요|없음)/.test(tn)) return { kind: 'later' };
    if (/(그만|끝|마칠|마쳤|다했|다등록|완료)/.test(tn) && S.env?.ws.length) return { kind: 'done' };
    if (/(카페24|cafe24)/i.test(text)) return { kind: 'cafe24' };
    const urls = findUrls(text);
    if (urls.length) return { kind: 'urls', urls };
    if (lookupNames(text).length) return { kind: 'names', text };
    if (/직접/.test(tn)) return { kind: 'manualAsk' };
    return undefined;
  }
  if (p.kind === 'env_bizconfirm') {
    if (/^(네|넵|응|좋아|등록|맞아|그대로|이대로|ㅇㅇ|확인)/.test(tn)) return { cands: p.cands, more: false };
    return undefined;
  }
  if (p.kind === 'env_ads') {
    if (/(나중|건너|스킵|안해|없어)/.test(tn)) return 'later';
    if (/(완료|다했|연결했|다음)/.test(tn)) return 'done';
    return undefined;
  }
  if (p.kind === 'env_goal') {
    if (/(나중|건너|스킵)/.test(tn)) return { skip: true };
    const map = [['sales', /(매출|구매|판매)/], ['efficiency', /(효율|roas|cpa)/i], ['profit', /(순이익|수익|마진|이익)/], ['acquire', /(신규\s*고객|고객\s*확보)/], ['brand', /(인지도|브랜딩|알리)/], ['test', /(테스트|신제품|신규\s*제품)/]];
    const types = map.filter(([, re]) => re.test(text)).map(([id]) => id);
    const roas = text.match(/roas\s*(\d{2,4})/i) || text.match(/(\d{3,4})\s*%/);
    const cpa = text.match(/cpa\s*([\d,]{3,})/i) || text.match(/([\d,]{4,})\s*원/);
    const margin = text.match(/마진\D{0,4}(\d{1,2})/);
    const ai = /(ai|에이아이|알아서|제안|추천|모르|정해)/i.test(text);
    if (types.length || roas || cpa || margin || ai) return { types: [...types, ...(ai ? ['ai'] : [])], targetRoas: roas?.[1], targetCpa: cpa?.[1], margin: margin?.[1], ai };
    return undefined;
  }
  if (p.kind === 'env_spend') {
    if (/(나중|건너|스킵)/.test(tn)) return { skip: true };
    if (/(매번|확인|물어)/.test(tn)) return { ...wk(MAIN), extraCost: 'ask', adSpend: 'ask' };
    return undefined;
  }
  if (p.kind === 'env_plugins') {
    if (/(다음|건너|나중|괜찮|됐어|필요없|안해|스킵)/.test(tn)) return 'next';
    return undefined;
  }
  if (p.kind === 'budget') {
    const b = parseBudget(text) || (text.match(/(\d+(?:\.\d+)?)\s*만/) ? Math.round(parseFloat(text.match(/(\d+(?:\.\d+)?)\s*만/)[1]) * 10000) : null);
    return b || undefined;
  }
  if (p.kind === 'product') {
    const strong = detectIntent(text);
    if (['search', 'analyze', 'budget', 'clone', 'history', 'status', 'cancel', 'permission', 'handoff'].includes(strong)) return undefined;
    const pr = parseProduct(text, true);
    if (!pr) return undefined;
    return { ...pr, budget: parseBudget(text) || undefined, ...parseWeek(text) };
  }
  if (p.kind === 'platform') {
    if (/(메타|meta|페이스북|인스타)/i.test(text)) return 'meta';
    if (/(구글|google|유튜브)/i.test(text)) return 'google';
    if (/(틱톡|tiktok)/i.test(text)) return 'tiktok';
    if (/(네이버|naver)/i.test(text)) return 'naver';
    return undefined;
  }
  if (p.kind === 'setup') {
    const t0 = text.replace(/\s/g, '');
    if (/^(네|넵|좋아|그대로|기본|시작|알아서)/.test(t0)) return { mode: 'auto' };
    if (/(주요단계|확인하면서|확인하기)/.test(t0)) return { mode: 'review' };
    return undefined;
  }
  if (p.kind === 'choice') {
    const opts = p.options.filter((o) => !o.disabled);
    const t0 = text.replace(/\s/g, '');
    if (opts.some((o) => o.id === 'yes')) {
      if (/^(네|넵|응|예|ㅇㅇ|좋아|그래|진행|해줘|부탁|오케이|ok)/i.test(t0)) return 'yes';
      if (/^(아니|아뇨|노|그만|됐어|취소|안해|하지마)/.test(t0)) return 'no';
    }
    if (opts.every((o) => /^\d+$/.test(o.id))) {
      const b = parseBudget(text) || (text.match(/(\d+(?:\.\d+)?)\s*만/) ? Math.round(parseFloat(text.match(/(\d+(?:\.\d+)?)\s*만/)[1]) * 10000) : null);
      const hitN = b && opts.find((o) => Number(o.id) === b);
      if (hitN) return hitN.id;
    }
    const hit = opts.find((o) => text.includes(o.label) || (text.trim().length >= 2 && o.label.includes(text.trim())));
    if (hit) return hit.id;
    const ord = CHOICE_ORD.findIndex((re) => re.test(text));
    if (ord >= 0 && p.options[ord] && !p.options[ord].disabled) return p.options[ord].id;
  }
  return undefined;
}

const greeting = () => {
  const h = new Date().getHours();
  const hi = h >= 5 && h < 11 ? '좋은 아침이에요.' : h < 17 && h >= 11 ? '좋은 오후예요.' : h < 22 && h >= 17 ? '좋은 저녁이에요.' : '늦은 시간까지 수고가 많아요.';
  return `${hi} 오늘은 어떤 일을 함께할까요?`;
};
export { greeting };

function activeDraft(convId) {
  const c = conv(S, convId);
  if (!c) return null;
  for (let i = c.messages.length - 1; i >= 0; i--) {
    const m = c.messages[i];
    if (m.type === 'setup' || m.type === 'papproval') {
      const d = S.drafts[m.draftId];
      return d && ['pending', 'draft'].includes(d.status) ? d : null;
    }
  }
  return null;
}
const setCtx = (convId, patch) => set((s) => { const c = conv(s, convId); if (c) Object.assign(c.ctx, patch); });
const accountOf = (id) => accountById(S, id);
// 업무 진행 방식은 대화 주인(사람)마다 따로 있어요
export const prefOf = (state, uid) => normWork(uid === 'u1' ? state.prefs : state.memberPrefs?.[uid] || DEFAULT_WORK);
const wk = (convId) => prefOf(S, ownerOf(convId));
// 광고비를 확인 없이 집행해도 되는지 — 설정한 예산, 업체 자동 집행 한도, 이미 자동 집행 중인 광고 예산을 함께 봐요.
// 여러 한도가 함께 걸리면 가장 제한적인 조건을 따라요.
function spendCheck(convId, daily, wsId) {
  const w = wk(convId);
  if (w.adSpend !== 'auto' || daily == null) return { ok: false, why: 'ask' };
  const live = Object.values(S.projects || {}).filter((p) => p.status === 'live' && p.autoSpent);
  const used = live.reduce((a, p) => a + (p.budget || 0), 0);
  if (used + daily > w.spendCap) return { ok: false, why: 'cap', cap: w.spendCap, used };
  const ws = wsById(wsId);
  if (ws) {
    // 업체별 한도는 업무 진행 방식에서 나눈 금액을 써요 (전체 업체 합산 한도 안에서)
    const cap = capsOf(w)[wsId] ?? 0;
    const wsUsed = live.filter((p) => p.wsId === wsId).reduce((a, p) => a + (p.budget || 0), 0);
    if (wsUsed + daily > cap) return { ok: false, why: 'ws', cap, used: wsUsed, ws: ws.name };
  }
  return { ok: true, cap: w.spendCap, used };
}
const spendOk = (convId, daily, wsId) => spendCheck(convId, daily, wsId).ok;
const spendWhy = (c) => (c.why === 'plan' ? `${planOf(S).name} 플랜에서는 광고 자동 집행을 지원하지 않아서` : c.why === 'ws' ? (c.cap ? `${c.ws}의 자동 집행 한도(일 ${won(c.cap)})를 넘어서` : `${c.ws}는 자동 집행 한도가 0원이라`) : c.why === 'cap' ? `자동 집행 중인 광고${c.used ? `(일 ${won(c.used)})` : ''}와 합치면 설정한 예산(일 ${won(c.cap)})을 넘어서` : '');
// 광고 계정이 지금 외부 실행(광고 생성 · 활성화)을 할 수 있는지
export function accountReady(acc) { return !!acc && acc.perm === 'write' && acc.conn !== 'expired'; }
export function accountIssue(acc) { return !acc ? '연결된 계정 없음' : acc.conn === 'expired' ? '연결 만료' : acc.perm !== 'write' ? '생성 권한 없음' : null; }
function setPrefs(patch) { set((s) => { Object.assign(s.prefs, patch); }); savePrefs(S.prefs); }

// 자율 실행이 기본이라 시작 전에 따로 묻지 않아요 (주요 단계 확인은 프로젝트 안에서 해요)
async function confirmStart() { return true; }
const BRAND_BY_CAT = { 뷰티: '루미에르랩', 식품: '그린데이' };


// ---------- draft registration ----------
export function syncCampaignFromDraft(s, d) {
  const cp = s.campaigns.find((c) => c.id === d.campaignId);
  if (!cp) return;
  const f = d.fields;
  Object.assign(cp, {
    name: f.name, objective: f.objective, accountId: f.accountId,
    dailyBudget: f.budgetType === 'daily' ? f.budget : null, lifetimeBudget: f.budgetType === 'lifetime' ? f.budget : null,
    startDate: f.startDate, endDate: f.endDate, updatedAt: nowIso(),
    adsets: [{ name: f.adsetName, age: f.age, gender: f.gender, region: f.region }],
  });
  if (['pending', 'draft'].includes(d.status)) {
    cp.ads = f.creatives.map((c, i) => ({ name: `${f.adName}_${pad(i + 1)}`, creativeId: c, status: 'draft' }));
    cp.status = d.status === 'pending' ? 'pending' : 'draft';
  }
}
function registerDraft(convId, { platform, acc, fields, original, kind, taskId, baseLabel, product, projectId }) {
  const draftId = uid('d');
  const campaignId = uid('cp');
  const execId = uid('ex');
  const at = nowIso();
  set((s) => {
    s.drafts[draftId] = { id: draftId, convId, platform, kind, status: 'pending', campaignId, execId, runId: null, taskId, baseLabel, product, createdAt: at, fields, original: original || clone(fields), changeLog: [] };
    s.campaigns.unshift({
      id: campaignId, name: fields.name, platform, accountId: acc.id, objective: fields.objective,
      dailyBudget: fields.budgetType === 'daily' ? fields.budget : null, lifetimeBudget: fields.budgetType === 'lifetime' ? fields.budget : null,
      status: 'pending', createdAt: at, updatedAt: at, source: 'aglow', startDate: fields.startDate, endDate: fields.endDate,
      adsets: [{ name: fields.adsetName, age: fields.age, gender: fields.gender, region: fields.region }],
      ads: fields.creatives.map((c, i) => ({ name: `${fields.adName}_${pad(i + 1)}`, creativeId: c, status: 'draft' })),
      execIds: [execId], convId, draftId,
    });
    // 캠페인은 프로젝트에 속해요: 지정한 프로젝트, 아니면 제품 · 업체의 운영 프로젝트
    const ws = wsOfAcct(acc)?.id;
    const pm = PRODUCTS.find((x) => x.ws === ws && x.re.test(product || fields.name || ''));
    s.campaigns[0].productId = pm?.id || null;
    const pid = attachCampaign(s, s.campaigns[0], projectId);
    s.drafts[draftId].projectId = s.drafts[draftId].projectId || (projectId || null);
    if (taskId && s.tasks[taskId]?.jobId && s.jobs[s.tasks[taskId].jobId]) linkJobToProject(s, s.tasks[taskId].jobId, pid);
    s.executions.unshift({
      id: execId, title: `${fields.name} ${kind === 'clone' ? '복제' : '세팅'}`, type: kind === 'clone' ? '캠페인 복제' : '광고 세팅',
      requester: nameOf(ownerOf(convId)), accountId: acc.id, at, status: 'waiting', campaignId, convId,
      changes: [{ k: '캠페인', b: '—', a: '1개 생성 예정 (일시중지)' }, { k: '광고 세트', b: '—', a: '1개 생성 예정' }, { k: '광고', b: '—', a: `${fields.creatives.length}개 생성 예정` }],
      approval: null, approvalNote: '사용자 승인 대기 중',
      log: [{ at, s: 'done', t: `캠페인 구성 완료 · 캠페인 1 · 광고 세트 1 · 광고 ${fields.creatives.length}` }, { at, s: 'wait', t: '실행 전 사용자 확인 대기' }],
    });
    const c = conv(s, convId);
    if (c) Object.assign(c.ctx, { lastDraftId: draftId, lastCampaignId: campaignId });
  });
  return draftId;
}

// ---------- flows ----------
async function chooseAccount(convId, tid, platform, accountId, category) {
  const plat = S.platforms.find((p) => p.id === platform);
  const pm = PLATFORM_META[platform];
  const fail = async (title, desc) => {
    patchTask(tid, (t) => { t.steps[0].status = 'error'; t.steps[0].detail = title; });
    finishTask(tid, 'failed');
    await say(convId, { type: 'error', title, desc, actions: [{ label: '광고 계정 연동 열기', nav: 'accounts' }] });
    notify('failed', convId, tid, '업무를 진행하지 못했어요', title);
    return null;
  };
  if (!plat || plat.status !== 'connected') return fail(`${pm.name} 계정이 연결되어 있지 않아요`, '광고 계정 연동에서 계정을 연결하면 바로 이어서 세팅할 수 있어요.');
  const writable = plat.accounts.filter((a) => a.perm === 'write');
  if (!writable.length) return fail('광고 생성 권한이 있는 계정이 없어요', '읽기 권한만으로는 광고를 만들 수 없어요. 광고 생성 및 수정 권한을 요청해 주세요.');
  let acc = accountId && plat.accounts.find((a) => a.id === accountId && a.perm === 'write');
  if (!acc && BRAND_BY_CAT[category]) acc = writable.find((a) => a.brand === BRAND_BY_CAT[category]);
  if (!acc && writable.length === 1) acc = writable[0];
  if (!acc) {
    waitTask(tid);
    notify('action', convId, tid, '광고 계정을 선택해 주세요', `${pm.name} 계정 ${plat.accounts.length}개 중 선택이 필요해요`);
    const options = plat.accounts.map((a) => ({ id: a.id, label: a.name, sub: `${a.extId} · ${a.perm === 'write' ? '광고 생성·수정 권한' : '읽기 권한만 있어요'}`, disabled: a.perm !== 'write' }));
    const v = await ask(convId, { type: 'question', text: '어떤 광고 계정으로 세팅할까요?', sub: `${pm.name} 계정이 ${plat.accounts.length}개 연결되어 있어요.`, options }, { kind: 'choice', options, hint: '목록에서 광고 계정을 골라 주세요.' });
    if (v == null) { finishTask(tid, 'cancelled'); return null; }
    acc = plat.accounts.find((a) => a.id === v);
  }
  return acc;
}

// '한도 안에서 알아서 하기': 한도 안이면 일시중지 상태로 바로 만들어요 (활성화는 항상 승인)
// '알아서 진행하기'면 광고비가 나가지 않는 일시중지 상태 생성까지는 바로 해요
function withinCap(draftId) {
  const d = S.drafts[draftId];
  const f = d?.fields;
  return wk(d?.convId).mode === 'auto' && f && f.creatives.length > 0 && !!f.landingUrl;
}
function overCapNote(draftId) {
  const d = S.drafts[draftId];
  if (!d || wk(d.convId).mode === 'auto') return [];
  return ['주요 단계를 함께 확인하기로 해서, 광고를 만들기 전에 여쭤봐요.'];
}
async function autoCreate(convId, tid, draftId, lines) {
  if (!withinCap(draftId)) return false;
  patchTask(tid, (t) => { t.draftId = draftId; });
  finishTask(tid, 'done', '세팅 완료');
  await say(convId, { text: [...lines, '광고비가 나가지 않는 일시중지 상태라 바로 만들어 둘게요.'].join('\n') });
  addMsg(convId, { from: 'abloo', type: 'setup', draftId });
  sys(convId, '알아서 진행하기 · Block이 일시중지 상태로 광고 생성을 시작했어요');
  runDraft(draftId, { auto: true });
  return true;
}

async function setupFlow(convId, text, atts, accountId) {
  const p = { ...parseSetup(text), ...parseWeek(text) };
  const pr = parseProduct(text);
  if (pr) Object.assign(p, pr);
  const attIds = atts.filter((a) => a.type === 'creative').map((a) => a.id);
  if (!p.product && attIds.length) {
    const c0 = creativeById(attIds[0]);
    if (c0.source === 'own') Object.assign(p, { product: c0.title.split(' · ')[0], category: c0.category });
  }
  if (!p.platform && accountId) p.platform = accountOf(accountId)?.platform;
  if (!p.product) {
    const v = await ask(convId, { text: '좋아요. 어떤 상품의 광고를 준비할까요?', quick: ['비타C 세럼', '딥 모이스처 크림', '오트 그래놀라', '신규 출시한 상품이에요'] }, { kind: 'product', hint: '광고할 상품을 알려주세요. 예: 신규 출시한 스킨케어 상품' });
    if (v == null) return;
    for (const [k, val] of Object.entries(v)) if (val !== undefined && (p[k] === undefined || k === 'product' || k === 'category')) p[k] = val;
  }
  if (!p.platform) {
    const v = await ask(convId, { text: '어느 매체에 집행할까요?', quick: ['Meta Ads', 'Google Ads', 'TikTok Ads'] }, { kind: 'platform', hint: '매체를 알려주세요. 예: 메타' });
    if (v == null) return;
    p.platform = v;
  }
  if (!p.budget) {
    const v = await ask(convId, { text: '일 예산은 얼마로 할까요?', quick: ['5만 원', '10만 원', '20만 원'] }, { kind: 'budget', hint: '금액을 알려주세요. 예: 10만 원' });
    if (v == null) return;
    p.budget = v;
  }
  if (!p.objective) p.objective = 'sales';
  const go = await confirmStart(convId, { text: '이 조건으로 광고 세팅을 준비할까요?', sub: `${p.product} · ${PLATFORM_META[p.platform]?.name || p.platform} · 일 예산 ${won(p.budget)}`, yes: '네, 준비해 주세요' });
  if (!go) return;
  await say(convId, { text: '연결된 광고 계정과 기존 소재를 확인해 볼게요.' });
  const tid = newTask(convId, { kind: 'setup', title: `${p.product} 광고 세팅`, steps: [['광고 계정 확인', '광고 계정 확인 중'], ['기존 광고 소재 탐색', '광고 소재 탐색 중'], ['광고 캠페인 구성', '광고 캠페인 구성 중']] });
  try {
    await prepare(tid);
    patchTask(tid, (t) => { t.status = 'working'; t.steps[0].status = 'running'; t.activity = t.steps[0].act; });
    await sleep(1400);
    alive(tid);
    const acc = await chooseAccount(convId, tid, p.platform, accountId, p.category);
    if (!acc) return;
    patchTask(tid, (t) => { t.status = 'working'; t.steps[0].status = 'done'; t.steps[0].at = nowIso(); t.steps[0].detail = `${acc.name} · 광고 생성·수정 권한`; });
    const own = CREATIVES.filter((c) => c.source === 'own' && c.accountId === acc.id).map((c) => c.id);
    const attOwn = attIds.filter((id) => own.includes(id));
    const attExt = attIds.filter((id) => creativeById(id)?.source === 'external');
    let creatives = attOwn.length ? attOwn : own.slice(0, 3);
    if (p.productCreative && own.includes(p.productCreative) && !attOwn.length) creatives = [p.productCreative, ...own.filter((x) => x !== p.productCreative)].slice(0, 3);
    await runStep(tid, 1, 2100, attOwn.length ? `첨부한 소재 ${attOwn.length}개` : `기존 소재 ${creatives.length}개`);
    let draftId;
    await runStep(tid, 2, 1900, () => {
      const fields = buildFields({ platform: p.platform, acc, parsed: p, creatives });
      draftId = registerDraft(convId, { platform: p.platform, acc, fields, kind: 'setup', taskId: tid, baseLabel: 'KRILL 제안', product: p.product });
      return `캠페인 1 · 광고 세트 1 · 광고 ${creatives.length}`;
    });
    const notes = [];
    if (p.isNew && !attOwn.length) notes.push(`신규 상품 전용 소재가 아직 없어서 기존 ${p.category === '기타' ? '' : `${p.category} `}소재 ${creatives.length}개를 넣었어요. 상품 이미지를 보내 주시면 교체할게요.`);
    if (attExt.length) notes.push('첨부하신 외부 광고는 다른 브랜드 소재라 그대로 쓰지 않고 구성만 참고했어요.');
    if (!p.age) notes.push('타깃 연령은 18~65세 전체로 두었어요.');
    if (await autoCreate(convId, tid, draftId, ['요청하신 조건으로 광고를 구성했어요.', ...notes])) return;
    patchTask(tid, (t) => { t.status = 'awaiting_approval'; t.activity = '사용자 확인 대기'; t.draftId = draftId; });
    await say(convId, { text: ['요청하신 조건으로 광고를 구성했어요. 광고를 생성하기 전에 예산과 일정을 확인해 주세요.', ...overCapNote(draftId), ...notes].join('\n') });
    addMsg(convId, { from: 'abloo', type: 'setup', draftId });
    notify('action', convId, tid, '광고 세팅을 확인해 주세요', `${p.product} · 승인 대기`);
  } catch (e) {
    if (!(e instanceof Cancelled)) throw e;
  }
}

async function modifyFlow(convId, text) {
  const d = activeDraft(convId);
  const patch = parseModify(text);
  if (!Object.keys(patch).length) {
    await say(convId, { text: '어떤 항목을 바꿀지 알려주세요. 예를 들어 "일 예산 15만 원으로", "30~44세로", "12월 31일까지"처럼 말씀해 주시면 돼요.' });
    return;
  }
  if (false) {
    const prev = Object.entries(patch).filter(([k, v]) => !same(d.fields[k], v)).map(([k, v]) => `${FIELD_META[k]?.label || k}: ${describeValue(k, d.fields[k], S)} → ${describeValue(k, v, S)}`);
    if (!prev.length) { await say(convId, { text: '지금 세팅과 같은 값이라 바뀐 항목이 없어요.' }); return; }
    const ok = await confirmStart(convId, { text: '이렇게 바꿀까요?', sub: prev.join('\n'), yes: '네, 바꿔 주세요', no: '아니요, 그대로 둘게요', noText: '알겠어요. 세팅은 그대로 둘게요.' });
    if (!ok) return;
  }
  const changes = G.applyDraftPatch(d.id, patch, 'chat');
  if (!changes.length) {
    await say(convId, { text: '지금 세팅과 같은 값이라 바뀐 항목이 없어요.' });
    return;
  }
  await say(convId, { type: 'diff', draftId: d.id, changes, text: '말씀하신 대로 바꿨어요. 위 세팅 요약에도 반영했어요.' });
}

async function activateFlow(convId, text) {
  const c = conv(S, convId);
  let cp = S.campaigns.find((x) => text.includes(x.name) && x.status === 'paused') || S.campaigns.find((x) => x.id === c.ctx.lastCampaignId && x.status === 'paused');
  if (!cp) {
    const paused = S.campaigns.filter((x) => x.status === 'paused' && accountOf(x.accountId)?.perm === 'write');
    if (!paused.length) { await say(convId, { text: '지금 활성화할 수 있는 일시중지 캠페인이 없어요.' }); return; }
    const options = paused.map((x) => ({ id: x.id, label: x.name, sub: `${accountOf(x.accountId)?.name} · 일 예산 ${won(x.dailyBudget)}` }));
    const v = await ask(convId, { type: 'question', text: '어떤 캠페인을 활성화할까요?', options }, { kind: 'choice', options });
    if (v == null) return;
    cp = S.campaigns.find((x) => x.id === v);
  }
  await say(convId, { type: 'approval', kind: 'activate', campaignId: cp.id, status: 'pending', text: '활성화하면 광고가 게재되고 광고비가 집행돼요. 확인 후 승인해 주세요.' });
}

async function cloneFlow(convId, text) {
  const camps = S.campaigns.filter((x) => ['active', 'paused'].includes(x.status));
  let cp = camps.find((x) => text.includes(x.name));
  if (!cp) {
    const options = camps.map((x) => { const a = accountOf(x.accountId); return { id: x.id, label: x.name, sub: `${PLATFORM_META[x.platform].short} · 일 예산 ${won(x.dailyBudget)}${a?.perm !== 'write' ? ' · 읽기 권한만 있어요' : ''}`, disabled: a?.perm !== 'write' }; });
    const v = await ask(convId, { type: 'question', text: '어떤 캠페인을 복제할까요?', sub: '활성화 또는 일시중지 상태의 캠페인만 복제할 수 있어요.', options }, { kind: 'choice', options });
    if (v == null) return;
    cp = S.campaigns.find((x) => x.id === v);
  }
  const acc = accountOf(cp.accountId);
  if (!(await confirmStart(convId, { text: `'${cp.name}' 캠페인을 복제해서 새 캠페인을 구성할까요?`, sub: `일 예산 ${won(cp.dailyBudget)} · 광고 ${cp.ads.length}개`, yes: '네, 복제해 주세요' }))) return;
  await say(convId, { text: `'${cp.name}' 캠페인을 바탕으로 새 캠페인을 구성해 볼게요.` });
  const tid = newTask(convId, { kind: 'clone', title: `${cp.name} 복제`, steps: [['원본 캠페인 조회', '캠페인 조회 중'], ['복제 조건 구성', '광고 캠페인 구성 중']] });
  try {
    await prepare(tid, 400);
    await runStep(tid, 0, 1200, `광고 세트 ${cp.adsets.length} · 광고 ${cp.ads.length}`);
    let draftId;
    await runStep(tid, 1, 1500, () => {
      const creatives = cp.ads.map((a) => a.creativeId).filter(Boolean);
      const first = creatives[0] && creativeById(creatives[0]);
      const original = {
        name: cp.name, objective: cp.objective, accountId: cp.accountId, budgetType: 'daily', budget: cp.dailyBudget,
        adsetName: cp.adsets[0]?.name || '', age: cp.adsets[0]?.age || [18, 65], gender: cp.adsets[0]?.gender || 'all', region: cp.adsets[0]?.region || '대한민국 전체',
        placements: 'auto', startDate: cp.startDate, endDate: cp.endDate, optimization: OPT_BY_OBJ[cp.objective],
        adName: cp.ads[0]?.name?.replace(/_\d+$/, '') || `${acc.brandShort}_소재`, creatives,
        primaryText: first?.primaryText || '', landingUrl: first?.landingUrl || '', cta: cp.objective === 'sales' ? 'shop_now' : 'learn_more',
      };
      const fields = { ...clone(original), name: `${cp.name}_복제`, startDate: toDayStr(addDays(new Date(), 1)), endDate: null };
      draftId = registerDraft(convId, { platform: cp.platform, acc, fields, original, kind: 'clone', taskId: tid, baseLabel: '원본 캠페인', projectId: cp.projectId });
      return '캠페인명 · 일정 조정';
    });
    if (await autoCreate(convId, tid, draftId, ['복제본을 구성했어요. 시작일은 내일로, 종료일은 비워 두었어요.'])) return;
    patchTask(tid, (t) => { t.status = 'awaiting_approval'; t.activity = '사용자 확인 대기'; t.draftId = draftId; });
    await say(convId, { text: ['복제본을 구성했어요. 시작일은 내일로, 종료일은 비워 두었어요. 원본과 달라진 항목을 확인해 주세요.', ...overCapNote(draftId)].join('\n') });
    addMsg(convId, { from: 'abloo', type: 'setup', draftId });
    notify('action', convId, tid, '복제한 캠페인을 확인해 주세요', `${cp.name}_복제 · 승인 대기`);
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}

async function budgetFlow(convId, text) {
  const camps = S.campaigns.filter((x) => ['active', 'paused'].includes(x.status));
  let cp = camps.find((x) => text.includes(x.name));
  let amount = parseBudget(text);
  if (!cp) {
    const options = camps.map((x) => ({ id: x.id, label: x.name, sub: `현재 일 예산 ${won(x.dailyBudget)}${accountOf(x.accountId)?.perm !== 'write' ? ' · 읽기 권한만 있어요' : ''}`, disabled: accountOf(x.accountId)?.perm !== 'write' }));
    const v = await ask(convId, { type: 'question', text: '어떤 캠페인의 예산을 바꿀까요?', options }, { kind: 'choice', options });
    if (v == null) return;
    cp = S.campaigns.find((x) => x.id === v);
  }
  if (accountOf(cp.accountId)?.perm !== 'write') {
    await say(convId, { type: 'error', title: '읽기 권한만 있는 계정이에요', desc: `'${cp.name}' 캠페인은 예산을 바꿀 수 없어요.`, actions: [{ label: '광고 계정 연동 열기', nav: 'accounts' }] });
    return;
  }
  if (!amount) {
    const r = (x) => `${Math.round((cp.dailyBudget * x) / 10000)}만 원`;
    const v = await ask(convId, { text: `지금 일 예산은 ${won(cp.dailyBudget)}이에요. 얼마로 바꿀까요?`, quick: [r(1.2), r(1.5), r(0.8)] }, { kind: 'budget', hint: '바꿀 금액을 알려주세요. 예: 12만 원' });
    if (v == null) return;
    amount = v;
  }
  if (amount === cp.dailyBudget) { await say(convId, { text: '지금 예산과 같은 금액이에요. 다른 금액을 알려주세요.' }); return; }
  const pct = Math.round(((amount - cp.dailyBudget) / cp.dailyBudget) * 100);
  const delta = `${pct >= 0 ? '+' : ''}${pct}%`;
  const w = wk(convId);
  const down = amount < cp.dailyBudget;
  // 줄이기는 광고비가 늘지 않아 알아서, 늘리기는 '설정한 예산 안에서 알아서 집행하기'일 때 예산 안에서만 알아서 해요
  if ((down && w.mode === 'auto') || (!down && spendOk(convId, amount))) {
    await say(convId, { text: down ? '예산을 줄이는 변경이라 Block에게 바로 맡길게요.' : `설정한 예산(일 ${won(w.spendCap)}) 안이라 Block에게 바로 맡길게요.` });
    const mid = addMsg(convId, { from: 'abloo', type: 'approval', kind: 'budget', campaignId: cp.id, prev: cp.dailyBudget, next: amount, delta, status: 'running', auto: true, text: down ? '광고비가 줄어드는 변경이라 Block이 바로 적용했어요.' : `설정한 예산(일 ${won(w.spendCap)}) 안이라 Block이 바로 적용했어요.` });
    await G.approveBudget(convId, mid, { auto: true });
    return;
  }
  const notes = [];
  if (cp.status === 'active' && Math.abs(pct) >= 50) notes.push('활성화된 캠페인에서 예산을 크게 바꾸면 Meta 학습 단계가 다시 시작될 수 있어요.');
  if (!down && w.adSpend === 'auto') notes.push(`설정한 예산(일 ${won(w.spendCap)})을 넘어서 먼저 여쭤봐요.`);
  else if (!down) notes.push('광고비가 늘어나는 변경이라 집행 전에 여쭤봐요.');
  await say(convId, {
    type: 'approval', kind: 'budget', campaignId: cp.id, prev: cp.dailyBudget, next: amount, delta, status: 'pending',
    text: notes.length ? notes.join(' ') : '승인하시면 바로 적용할게요.',
  });
  notify('action', convId, null, '예산 변경을 승인해 주세요', `${cp.name} · ${won(cp.dailyBudget)} → ${won(amount)}`);
}

async function searchFlow(convId, text, { retry } = {}) {
  const catMap = [[/(뷰티|스킨|화장품|세럼|크림|코스메틱|메이크업)/, '뷰티'], [/(식품|음식|먹거리|간식|그래놀라|도시락|차|티)/, '식품'], [/(패션|의류|옷|신발)/, '패션'], [/(건강|영양제|비타민|단백질|건기식)/, '건강기능식품'], [/(리빙|생활|인테리어|청소)/, '리빙'], [/(반려|강아지|고양이|펫)/, '반려동물']];
  const cat = catMap.find(([re]) => re.test(text))?.[1];
  const media = /(틱톡|tiktok)/i.test(text) ? 'TikTok' : /(유튜브|youtube)/i.test(text) ? 'YouTube' : /(메타|meta|인스타|페이스북)/i.test(text) ? 'Meta' : null;
  if (!retry && !(await confirmStart(convId, { text: `광고 라이브러리에서 ${cat ? `${cat} ` : ''}소재를 찾아볼까요?`, sub: '게재 기간과 변형 소재 수를 기준으로 골라 드려요.', yes: '네, 찾아 주세요' }))) return;
  await say(convId, { text: `좋아요. 라이브러리에서 ${cat ? `${cat} ` : ''}소재를 찾아볼게요.` });
  const tid = newTask(convId, { kind: 'search', title: `${cat || '전체 업종'} 광고 소재 탐색`, steps: [['광고 라이브러리 탐색', '광고 소재 탐색 중'], ['공개 신호 기준 정렬', '광고 소재 분석 중']] });
  try {
    await prepare(tid, 400);
    let list = CREATIVES.filter((c) => (!cat || c.category === cat) && (!media || c.platform === media));
    await runStep(tid, 0, 1600, `${list.length}개 소재 확인`);
    if (S.settings.libraryError) {
      patchTask(tid, (t) => { t.steps[1].status = 'error'; t.steps[1].detail = '라이브러리 응답 없음'; });
      finishTask(tid, 'failed');
      await say(convId, { type: 'error', title: '광고 라이브러리를 불러오지 못했어요', desc: '일시적인 문제일 수 있어요. 다시 시도해 볼까요?', retry: { kind: 'search', text }, status: 'open' });
      notify('failed', convId, tid, '소재 탐색을 완료하지 못했어요', '다시 시도할 수 있어요');
      return;
    }
    await runStep(tid, 1, 1100, '게재 기간 · 변형 소재 수');
    list = list.sort((a, b) => (b.activeDays + b.variants * 6) - (a.activeDays + a.variants * 6)).slice(0, 4);
    finishTask(tid, 'done');
    setCtx(convId, { lastCreativeIds: list.map((c) => c.id) });
    if (!list.length) { await say(convId, { text: '조건에 맞는 소재를 찾지 못했어요. 업종이나 매체를 넓혀서 다시 요청해 주세요.' }); return; }
    await say(convId, { type: 'creatives', ids: list.map((c) => c.id), note: '게재 기간이 길고 변형 소재가 많은 순서예요.' });
    await say(convId, { text: '외부 광고는 실제 성과를 확인할 수 없어서 공개된 게재 기간과 변형 수로만 골랐어요. 마음에 드는 소재가 있으면 "이 소재 분석해 줘"라고 말씀해 주세요.' });
    notify('done', convId, tid, '광고 소재를 찾았어요', `${list.length}개 소재 추천`);
    logExec({ title: `광고 소재 탐색 · ${cat || '전체 업종'}`, type: '소재 탐색', convId, log: [{ s: 'done', t: `라이브러리 탐색 · ${list.length}개 소재 추천` }] });
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}

async function analyzeFlow(convId, text, atts) {
  const c = conv(S, convId);
  let ids = atts.filter((a) => a.type === 'creative').map((a) => a.id);
  const files = atts.filter((a) => a.type === 'file');
  if (!ids.length) { const b = CREATIVES.find((x) => text.includes(x.brand)); if (b) ids = [b.id]; }
  if (!ids.length && /(이|이것|방금|위|그)\s*(소재|광고|영상)/.test(text) && c.ctx.lastCreativeIds?.length) ids = c.ctx.lastCreativeIds.slice(0, 1);
  if (!ids.length && files.length) {
    await say(convId, { text: `'${files[0].name}' 파일을 받았어요. 업로드한 파일 내용은 아직 분석하지 못해요. 광고 라이브러리 소재로 분석해 볼까요?`, quick: ['반응이 좋은 광고 소재 찾아줘'] });
    return;
  }
  let picked = false;
  if (!ids.length) {
    picked = true;
    const recent = (c.ctx.lastCreativeIds?.length ? c.ctx.lastCreativeIds.map(creativeById) : CREATIVES.slice().sort((a, b) => (a.registeredAt < b.registeredAt ? 1 : -1))).slice(0, 4);
    const options = recent.map((x) => ({ id: x.id, label: `${x.brand} · ${x.title}`, sub: `${x.platform} · ${x.format} · ${x.source === 'own' ? '자사 소재' : '외부 광고'}`, creativeId: x.id }));
    const v = await ask(convId, { type: 'question', text: '어떤 소재를 분석할까요?', sub: '다른 소재는 입력창의 + 버튼으로 첨부할 수 있어요.', options }, { kind: 'choice', options });
    if (v == null) return;
    ids = [v];
  }
  ids = ids.slice(0, 3);
  const names = ids.map((id) => creativeById(id)?.brand).join(', ');
  if (!picked && !(await confirmStart(convId, { text: `${names} 소재를 분석할까요?`, sub: '장면 구성, 소구점, 후킹 요소를 정리해 드려요.', yes: '네, 분석해 주세요' }))) return;
  await say(convId, { text: ids.length > 1 ? `소재 ${ids.length}개를 살펴볼게요.` : `${names} 소재를 살펴볼게요.` });
  const tid = newTask(convId, { kind: 'analyze', title: `${names} 소재 분석`, steps: [['소재 불러오기', '광고 소재 분석 중'], ['장면 구성 분석', '광고 소재 분석 중'], ['소구점 · 후킹 요소 정리', '광고 소재 분석 중']] });
  try {
    await prepare(tid, 400);
    await runStep(tid, 0, 900, ids.length > 1 ? `${ids.length}개 소재` : `${creativeById(ids[0]).format} · ${creativeById(ids[0]).ratio}`);
    await runStep(tid, 1, 1500, '장면별 구성 정리');
    await runStep(tid, 2, 1200, '소구점 3개 · 후킹 요소');
    finishTask(tid, 'done');
    setCtx(convId, { lastCreativeIds: ids });
    for (const id of ids) addMsg(convId, { from: 'abloo', type: 'analysis', creativeId: id });
    const ext = ids.some((id) => creativeById(id)?.source === 'external');
    await say(convId, { text: `분석을 마쳤어요. ${ext ? '외부 광고는 성과가 공개되지 않아서 화면 구성과 메시지 같은 콘텐츠 특성만 정리했어요.' : '자사 소재는 연결된 계정 성과도 함께 볼 수 있어요.'}` });
    notify('done', convId, tid, '소재 분석을 마쳤어요', names);
    logExec({ title: `소재 분석 · ${names}`, type: '소재 분석', convId, log: [{ s: 'done', t: `소재 ${ids.length}개 분석 완료` }] });
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}

async function historyFlow(convId) {
  const ex = S.executions.slice().sort((a, b) => (a.at < b.at ? 1 : -1));
  const need = ex.filter((e) => ['waiting', 'partial', 'failed'].includes(e.status)).length;
  await say(convId, { text: need ? `최근 업무예요. 확인이 필요한 업무가 ${need}건 있어요.` : '최근 업무예요. 모두 정상적으로 끝났어요.' });
  addMsg(convId, { from: 'abloo', type: 'history', ids: ex.slice(0, 5).map((e) => e.id) });
}

// 온보딩 마지막: 연결된 계정으로 바로 해 볼 수 있는 일을 제안해요
function firstSuggestions() {
  const w = S.platforms.filter((p) => p.status === 'connected').flatMap((p) => p.accounts.filter((a) => a.perm === 'write'));
  const np = NEW_PRODUCTS.find((p) => w.some((a) => a.id === p.accountId));
  const quick = [];
  if (np) quick.push(`${np.name} 신제품 광고 소재 5개 만들고 광고 세팅까지 준비해 줘`);
  if (w.length > 1) quick.push('이번 주 광고할 제품들을 찾아서 준비해 줘');
  if (w.length) quick.push('이번 주에 사용할 메타 광고를 세팅해 줘.');
  quick.push('반응이 좋은 광고 소재 찾아줘');
  const text = w.length
    ? `준비가 끝났어요. 연결된 계정(${w.slice(0, 2).map((a) => a.name).join(', ')})으로 바로 맡길 수 있는 일이에요. 여러 일을 한꺼번에 맡겨도 업무 카드로 나눠서 알려드릴게요.`
    : '준비가 끝났어요. 광고를 만들려면 먼저 광고 계정을 연결해 주세요. 그 전에도 광고 소재 탐색과 분석은 맡길 수 있어요.';
  return { text, quick };
}

async function statusFlow(convId) {
  const jobs = Object.values(S.jobs || {}).filter((j) => j.convId === convId && !JOB_END.includes(j.status) && j.status !== 'planning');
  if (jobs.length) {
    const lines = jobs.map((j) => `- ${agentName(j.agent)} · ${j.title}: ${j.status === 'queued' ? j.waitReason || '시작 대기' : j.action}`);
    const pid = jobs.find((j) => j.projectId)?.projectId;
    await say(convId, { text: `에이전트 업무 ${jobs.length}개가 남아 있어요.\n${lines.join('\n')}` });
    if (pid && S.projects[pid]?.progressMsgId) sys(convId, '자세한 화면은 진행 카드의 [에이전트 업무 확인]에서 볼 수 있어요');
  }
  const mine = Object.values(S.tasks).filter((t) => ['received', 'preparing', 'working', 'executing', 'needs_input', 'awaiting_approval'].includes(t.status)).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  if (!mine.length) { if (!jobs.length) await say(convId, { text: '지금 진행 중인 업무는 없어요. 새 업무를 맡겨 주세요.' }); return; }
  const lines = mine.map((t) => `- ${t.title}: ${t.activity} (${fmtTime(t.updatedAt)} 업데이트)`);
  await say(convId, { text: `지금 ${mine.length}개 업무를 하고 있어요.\n${lines.join('\n')}` });
}

async function cancelFlow(convId) {
  const t = Object.values(S.tasks).filter((x) => x.convId === convId && ['received', 'preparing', 'working', 'needs_input', 'awaiting_approval'].includes(x.status)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  if (!t) { await say(convId, { text: '지금 취소할 업무가 없어요. 이미 실행 중인 광고 생성은 결과가 나온 뒤에 정리할 수 있어요.' }); return; }
  G.cancelTask(t.id);
  await say(convId, { text: `'${t.title}' 업무를 취소했어요.` });
}


// ---------- 업무 넘기기 (다른 팀원에게 승인 요청 · 업무 인계) ----------
const ACTION_LABEL = { draft: '광고 생성 승인', activate: '광고 활성화 승인', budget: '예산 변경 승인' };
const HO_STATUS = { approve: 'approved', changes: 'changes', decline: 'declined', accept: 'accepted', return: 'returned' };
function targetAccount(state, t) {
  if (t.type === 'draft') return state.drafts[t.draftId]?.fields.accountId;
  return state.campaigns.find((c) => c.id === t.campaignId)?.accountId;
}
// 이 사람이 해당 광고 계정에서 승인할 수 있는지
export function canAct(state, uid, t) {
  const m = (state.members || []).find((x) => x.id === uid) || memberOf(uid);
  const acc = accountById(state, targetAccount(state, t));
  return m.status === 'active' && m.perm === 'write' && acc?.perm === 'write';
}
export function targetTitle(state, t, kind) {
  if (t.type === 'draft') {
    const d = state.drafts[t.draftId];
    return kind === 'task' ? (state.tasks[d?.taskId]?.title || `${d?.fields.name} 세팅`) : d?.fields.name;
  }
  return state.campaigns.find((c) => c.id === t.campaignId)?.name;
}
// 대화에서 지금 넘길 수 있는 가장 최근 항목
export function findHandoffTarget(state, convId) {
  const c = state.conversations.find((x) => x.id === convId);
  if (!c) return null;
  for (let i = c.messages.length - 1; i >= 0; i--) {
    const m = c.messages[i];
    if (m.type === 'setup') {
      const d = state.drafts[m.draftId];
      if (d && d.convId === convId && ['pending', 'draft'].includes(d.status) && !(d.handoffId && state.handoffs[d.handoffId]?.status === 'pending')) return { type: 'draft', draftId: d.id };
    }
    if (m.type === 'approval' && m.status === 'pending' && !(m.handoffId && state.handoffs[m.handoffId]?.status === 'pending')) {
      return m.kind === 'budget' ? { type: 'budget', msgId: m.id, campaignId: m.campaignId } : { type: 'activate', msgId: m.id, campaignId: m.campaignId, runId: m.runId };
    }
  }
  return null;
}
function markTarget(s, h, id) {
  const t = h.target;
  if (t.type === 'draft') { if (s.drafts[t.draftId]) s.drafts[t.draftId].handoffId = id; return; }
  const m = conv(s, h.fromConv)?.messages.find((x) => x.id === t.msgId);
  if (m) m.handoffId = id;
}
async function handoffFlow(convId, text) {
  const me = ownerOf(convId);
  const target = findHandoffTarget(S, convId);
  if (!target) { await say(convId, { text: '지금 넘길 수 있는 업무가 없어요. 승인을 기다리는 세팅이나 승인 요청이 있을 때 다른 분에게 넘길 수 있어요.' }); return; }
  const t0 = text.replace(/\s/g, '');
  const people = S.members.filter((m) => m.id !== me && m.status === 'active');
  const named = people.find((m) => (t0.includes(m.name) || t0.includes(m.initials) || (m.role === '팀장' && t0.includes('팀장'))));
  let to = named?.id;
  if (!to) {
    const options = people.map((m) => ({ id: m.id, label: `${m.name} · ${m.role}`, sub: canAct(S, m.id, target) ? '이 광고 계정에서 승인할 수 있어요' : '이 광고 계정은 읽기 권한만 있어 승인할 수 없어요', disabled: !canAct(S, m.id, target) }));
    const v = await ask(convId, { type: 'question', numbered: true, text: '누구에게 넘길까요?', options }, { kind: 'choice', options, hint: '넘길 분을 골라 주세요.' });
    if (v == null) return;
    to = v;
  }
  if (!canAct(S, to, target)) { await say(convId, { text: `${nameOf(to)}님은 이 광고 계정에 읽기 권한만 있어서 승인할 수 없어요. 다른 분에게 넘기거나 광고 계정 연동에서 권한을 먼저 받아 주세요.` }); return; }
  let kind = target.type !== 'draft' ? 'approval' : /(승인|결재|컨펌|확인받)/.test(t0) ? 'approval' : /(맡겨|맡아|인계|담당|업무전체|통째)/.test(t0) ? 'task' : null;
  if (!kind) {
    const ko = [{ id: 'approval', label: '승인만 요청하기', sub: '세팅은 제가 계속 맡고, 승인만 받아요' }, { id: 'task', label: '업무 전체 넘기기', sub: '담당자를 바꿔요. 세팅과 지난 대화 요약을 함께 보내요' }];
    const v = await ask(convId, { type: 'question', numbered: true, text: `${nameOf(to)}님에게 무엇을 넘길까요?`, options: ko }, { kind: 'choice', options: ko });
    if (v == null) return;
    kind = v;
  }
  const note = (text.match(/["“'‘](.+?)["”'’]/) || [])[1] || '';
  const title = targetTitle(S, target, kind);
  const yes = [{ id: 'yes', label: '네, 보내 주세요' }, { id: 'no', label: '아니요, 그만할게요' }];
  const ok = await ask(convId, { type: 'question', numbered: true, text: '이렇게 보낼까요?', sub: `${nameOf(to)}님에게 ${kind === 'task' ? '업무 전체 넘기기' : `${ACTION_LABEL[target.type]} 요청`} · ${title}${note ? `\n메모: ${note}` : ''}`, options: yes }, { kind: 'choice', options: yes });
  if (ok !== 'yes') { if (ok === 'no') await say(convId, { text: '알겠어요. 보내지 않을게요.' }); return; }
  G.handoff({ from: me, to, kind, target, note });
}

// ---------- 위임 수준 · 온보딩 ----------
// 업무 진행 방식 설정: 자율 실행이 기본이고, 사용자가 개입하는 조건만 고르는 카드예요
async function askSetup(convId, { intro } = {}) {
  const cur = wk(convId);
  const v = await ask(convId, { type: 'setupcard', intro: !!intro, initial: { mode: cur.mode, extraCost: cur.extraCost, extraCap: cur.extraCap, adSpend: cur.adSpend, spendCap: cur.spendCap } }, { kind: 'setup', hint: "위 카드에서 고른 뒤 [이 설정으로 시작하기]를 눌러 주세요. 기본값 그대로도 괜찮아요." });
  if (v == null) return null;
  G.setWork(v, ownerOf(convId));
  const w = wk(convId);
  const asks = checkpoints(w).filter((c) => !c.auto).map((c) => c.t);
  await say(convId, { text: `좋아요! ${w.mode === 'auto' ? '앞으로 맡겨 주신 일은 에이전트들과 알아서 진행할게요.' : '탐색과 준비는 알아서 하고, 주요 단계에서 의견을 여쭤볼게요.'}${asks.length ? ` ${asks.join(', ')}만 먼저 여쭤볼게요.` : ''} 설정은 언제든 바꿀 수 있어요.` });
  addMsg(convId, { from: 'abloo', type: 'autonomy' });
  return v;
}
// 채팅으로 진행 방식을 바꿀 때: 방식만 분명하면 바로 바꾸고, 비용 조건은 카드에서 직접 고르게 해요
async function permissionFlow(convId, text) {
  const t = (text || '').replace(/\s/g, '');
  const cost = /(광고비|집행|추가비용|추가결제|결제|한도|예산)/.test(t);
  const toReview = /(매번|확인받|확인하면서|물어보|물어봐|허락받|주요단계|같이확인|함께확인)/.test(t);
  const toAuto = !toReview && /(알아서|자율|맡길게|맡겨도|확인안해도|안물어봐도)/.test(t);
  if (cost || (!toReview && !toAuto)) return askSetup(convId);
  const mode = toReview ? 'review' : 'auto';
  if (wk(convId).mode === mode) {
    await say(convId, { text: `이미 ${mode === 'auto' ? '알아서 진행하기' : '주요 단계 함께 확인하기'}로 설정돼 있어요. 비용 조건까지 바꾸려면 아래 [설정에서 바꾸기]를 눌러 주세요.` });
    addMsg(convId, { from: 'abloo', type: 'autonomy' });
    return null;
  }
  G.setWork({ mode }, ownerOf(convId));
  const asks = checkpoints(wk(convId)).filter((c) => !c.auto && (c.id === 'extra' || c.id === 'spend')).map((c) => c.t);
  await say(convId, { text: `${mode === 'auto' ? '알겠어요. 이제 맡겨 주신 일은 에이전트들과 알아서 진행할게요.' : '알겠어요. 탐색과 준비는 알아서 하고, 기획 확정과 결과물 적용 전에 여쭤볼게요.'}${asks.length ? ` ${asks.join(', ')}은 지금처럼 먼저 여쭤봐요.` : ''}` });
  addMsg(convId, { from: 'abloo', type: 'autonomy' });
  return { mode };
}
async function onboardingFlow(convId) {
  try {
    await say(convId, { text: '깊은 곳에서 가능성을 찾아 결과로 피워 내는 게 제 일이에요. 맡겨 주신 일은 제가 계획을 세우고, 여섯 에이전트가 나눠서 진행해요.' }, 1100);
    await say(convId, { type: 'team' }, 900);
    await say(convId, { text: '맡겨주신 업무는 에이전트들과 함께 알아서 진행할게요. 여러 업체의 업무도 각각 나누어 실행하고 결과까지 확인해요.\n이용 중인 플랜과 설정한 광고 예산 · 권한 안에서는 따로 확인하지 않고, 추가 결제나 새로운 권한, 중요한 결정이 필요할 때만 여쭤볼게요. 확인이 필요한 업무가 있어도 나머지 업무는 계속 진행해요.' }, 1000);
    const v = await askSetup(convId, { intro: true });
    if (v == null) {
      setPrefs({ onbDone: true });
      sys(convId, `'${modeOf(wk(convId).mode).label}'로 시작해요. 설정에서 바꿀 수 있어요`);
      return;
    }
    const read = S.platforms.filter((p) => p.status === 'connected' && !p.accounts.some((a) => a.perm === 'write'));
    if (read.length) await say(convId, { text: `참고로 ${read.map((p) => PLATFORM_META[p.id].name).join(', ')}는 읽기 권한만 있어서, 광고를 만들려면 광고 계정 연동에서 권한을 받아야 해요.` }, 900);
    const first = firstSuggestions();
    await say(convId, { text: first.text, quick: first.quick }, 1000);
    setPrefs({ onbDone: true });
  } catch (e) { console.error(e); }
}

// ---------- 업무 환경 설정 (처음 사용하는 사용자 · 대화형) ----------
// Master AI가 필요한 것만 묻고, 연결된 서비스에서 찾을 수 있는 정보는 에이전트들이 먼저 모아요.
// 광고 매체 인증 · 계정 연결은 화면 안에서만 진행돼요. 실제 계정 정보나 비밀번호를 받지 않아요.
const envSet = (fn) => { set((s) => { s.env = s.env || ENV_INIT(); fn(s.env, s); }); saveEnv(S.env); };
function applyScope() {
  const e = S?.env;
  if (S?.prefs?.startMode === 'new' && e && !e.legacy) setScope({ ws: e.ws, products: e.products }); else setScope(null);
  set((s) => { s.scopeV = (s.scopeV || 0) + 1; });
}
let envRunning = false;
const envPend = (convId) => { const p = conv(S, convId)?.ctx.pending; return p && /^env_/.test(p.kind || '') ? p : null; };
const masterIga = () => josa(AGENTS.master.name, '이', '가');
const shortWon = (n) => (n >= 10000 ? `${(Math.round(n / 1000) / 10).toLocaleString('ko-KR')}만원` : won(n));
export const ENV_FIRST_TASKS = ['기존 광고 성과 분석하기', '성과가 좋은 광고 소재 찾아보기', '효율이 낮은 광고 개선하기', '신규 광고 소재 제작하기', '이번 주 광고 캠페인 준비하기', '경쟁사 광고 조사하기'];

// 진행 순서: 목적 → 업체 · 제품 → 광고 계정 → 데이터 확인 → 에이전트 초기 분석 → 목표 → 광고비 · 권한 → 플러그인 → 완료
function envNext() {
  const e = S.env;
  if (!e || e.legacy) return null;
  const req = requiredOf(e.purposes);
  const ac = connectedAccts(S);
  if (!e.purposes.length) return 'purpose';
  if (!e.ws.length && !e.skip.biz) return 'biz';
  if (!ac.length && !e.skip.ads && req.ads) return 'ads';
  if (ac.length && !e.dataChecked) return 'data';
  if (!e.collect && (e.ws.length || ac.length)) return 'collect';
  if (!e.goal && !e.skip.goal && req.goal) return 'goal';
  if (envSpendNeeded() && !e.skip.spend) return 'spend';
  if (!e.plugAsked) return 'plugins';
  if (e.status !== 'done') return 'summary';
  return null;
}
function envSpendNeeded() {
  const e = S.env;
  const w = wk(MAIN);
  const write = connectedAccts(S).some((a) => a.perm === 'write' && a.conn !== 'expired');
  if (S.prefs.costSkipped && !e.spendSet) return requiredOf(e.purposes).spend;
  return w.adSpend === 'auto' && write && !e.spendOk;
}
async function envFlow(convId = MAIN, { only = null, then = null } = {}) {
  if (envRunning || !S.env || S.env.legacy) return;
  envRunning = true;
  const wasDone = S.env.status === 'done';
  envSet((e) => { e.status = 'active'; e.startedAt = e.startedAt || nowIso(); });
  let res = 'ok';
  try {
    let st = only || envNext();
    for (let i = 0; st && i < 14; i += 1) {
      res = await ENV_STAGES[st](convId);
      if (res === 'pause' || then || wasDone) break;
      st = envNext();
    }
  } catch (err) { console.error(err); res = 'pause'; } finally { envRunning = false; }
  if (wasDone) { envSet((e) => { e.status = 'done'; }); return; }
  if (S.env.status === 'active' && (res === 'pause' || envNext())) envSet((e) => { e.status = 'paused'; });
  if (res === 'pause' && !then) {
    // 다른 요청으로 넘어간 경우: 바로 다른 설정을 이어 가지 않았을 때만 알려 드려요
    setTimeout(() => { if (S.env?.status === 'paused' && !envRunning) sys(convId, '업무 환경 설정을 잠시 멈췄어요 · 위쪽 업무 환경 카드에서 언제든 이어서 할 수 있어요'); }, 1400);
  }
  if (then && res !== 'pause' && (PRODUCTS.length || connectedAccts(S).length)) await route(convId, then, [], undefined);
}
// 작업 중 카드: 에이전트가 단계별로 확인하는 모습을 보여 줘요
async function envWork(convId, title, steps, ms = 650) {
  const id = addMsg(convId, { from: 'abloo', type: 'env_work', title, steps: steps.map(([agent, t]) => ({ agent, t })), step: 0 });
  for (let i = 0; i < steps.length; i += 1) { await sleep(ms); updMsg(convId, id, (m) => { m.step = i + 1; }); }
  updMsg(convId, id, (m) => { m.done = true; });
  return id;
}

// 1) 업무 목적
async function envPurpose(convId) {
  const v = await ask(convId, { type: 'env_purpose', ask: true, text: '이제 함께 일할 준비가 되었어요! 업무에 필요한 환경을 먼저 준비해 볼게요. 어떤 일들을 저희에게 맡기고 싶으세요?' }, { kind: 'env_purpose', hint: '카드에서 맡기고 싶은 일을 고르거나, 하고 싶은 일을 편하게 적어 주세요.' });
  if (v == null) return 'pause';
  const ids = v.ids && v.ids.length ? v.ids : ['all'];
  envSet((e) => { e.purposes = ids; e.purposeText = v.text || ''; });
  const req = requiredOf(ids);
  const names = ids.map((i) => purposeById(i)?.short).filter(Boolean);
  const needs = ['업체 · 제품 정보', req.ads && '광고 계정', req.goal && '운영 목표', req.spend && '광고비 사용 범위'].filter(Boolean);
  const pre = v.text && !(v.ids || []).length ? '말씀하신 내용을 보니 ' : '';
  await say(convId, { text: `${pre}${joinNames(names)} 업무를 준비할게요. 이 일에는 ${josa(joinNames(needs), '이', '가')} 필요해요. 연결된 서비스에서 찾을 수 있는 정보는 에이전트들이 먼저 모으고, 부족한 것만 여쭤볼게요.` });
  return 'ok';
}

// 2) 업체 · 제품
async function envBiz(convId) {
  envSet((e) => { delete e.skip.biz; });
  let first = !S.env.ws.length;
  let mode = null;
  for (let guard = 0; guard < 8; guard += 1) {
    const text = first ? '어떤 제품을 판매하고 있는지 알려주세요. 판매 사이트나 제품 페이지를 보내주시면 필요한 정보를 직접 찾아볼게요.' : '다른 판매 사이트나 제품 페이지가 있으면 알려 주세요. 다 등록했으면 [등록 마치기]를 눌러 주세요.';
    first = false;
    const v = await ask(convId, { type: 'env_biz', ask: true, text, mode, more: !!S.env.ws.length }, { kind: 'env_biz', hint: '판매 사이트 주소를 보내 주시거나, 카드에서 다른 방법을 골라 주세요.' });
    mode = null;
    if (v == null) return 'pause';
    if (v.kind === 'later' || v.kind === 'done') {
      if (!S.env.ws.length) envSet((e) => { e.skip.biz = true; });
      await say(convId, { text: S.env.ws.length ? `좋아요. 등록한 업체 ${S.env.ws.length}곳으로 이어서 준비할게요.` : '알겠어요. 업체 등록은 나중에 해도 괜찮아요. 제품 정보 없이도 경쟁사 광고 탐색 같은 업무는 바로 할 수 있어요.' });
      return 'ok';
    }
    if (v.kind === 'manualAsk') { mode = 'manual'; await say(convId, { text: '아래 카드에 업체와 제품을 적어 주세요. 사이트 주소는 몰라도 괜찮아요.' }); continue; }
    const cands = await envCollectBiz(convId, v);
    if (!cands) continue;
    const r = await ask(convId, { type: 'env_bizconfirm', ask: true, cands, text: envFoundText(cands) }, { kind: 'env_bizconfirm', cands, hint: '카드에서 등록할 업체와 제품을 확인하고 [등록하기]를 눌러 주세요.' });
    if (r == null) return 'pause';
    const reg = envRegister(r.cands || cands);
    await say(convId, { text: envRegText(reg) });
    if (!r.more) return 'ok';
  }
  return 'ok';
}
function envFoundText(cands) {
  const ok = cands.filter((c) => !c.fail && !c.dup);
  const dup = cands.filter((c) => c.dup);
  const fail = cands.filter((c) => c.fail);
  const n = ok.reduce((a, c) => a + c.products.filter((p) => !p.dup).length, 0);
  const parts = [];
  if (ok.length) parts.push(`${joinNames(ok.map((c) => c.name))}에서 제품 ${n}개를 찾았어요.`);
  if (dup.length) parts.push(`${joinNames(dup.map((c) => c.name))}${josa(dup[dup.length - 1].name, '은', '는').slice(-1)} 이미 등록돼 있어서 새로 찾은 제품만 보여 드려요.`);
  if (fail.length) parts.push(`${joinNames(fail.map((c) => c.host))}에서는 공개된 상품 목록을 찾지 못했어요. 업체 정보는 확인했으니 제품만 적어 주시면 돼요.`);
  parts.push('등록할 업체와 제품을 확인해 주세요. 이름이나 카테고리가 다르면 바로 고칠 수 있어요.');
  return parts.join(' ');
}
function envRegText(reg) {
  if (!reg.ws.length && !reg.prodN) return reg.limited.length ? `플랜 한도 때문에 ${joinNames(reg.limited)}${josa(reg.limited[reg.limited.length - 1], '은', '는').slice(-1)} 등록하지 않았어요. 플랜을 바꾸면 바로 추가할 수 있어요.` : '새로 등록한 업체나 제품은 없어요.';
  const a = reg.ws.length ? `${joinNames(reg.ws)} 업체와 제품 ${reg.prodN}개를 등록했어요.` : `제품 ${reg.prodN}개를 더 등록했어요.`;
  const b = reg.limited.length ? ` ${joinNames(reg.limited)}${josa(reg.limited[reg.limited.length - 1], '은', '는').slice(-1)} ${planOf(S).name} 플랜 한도 때문에 등록하지 않았어요.` : '';
  return `${a}${b} [업체 및 제품] 메뉴에서도 확인하고 고칠 수 있어요.`;
}
async function envCollectBiz(convId, v) {
  envSet((e) => { e.busy = 'biz'; });
  try {
    if (v.kind === 'manual') {
      return [{ key: `m_${uid('w')}`, kind: 'new', wsId: null, name: v.ws.name, siteUrl: v.ws.siteUrl || '', cat: v.ws.cat || '기타', host: v.ws.siteUrl ? v.ws.siteUrl.replace(/^https?:\/\//, '').split('/')[0] : '', src: 'manual', products: (v.products || []).map((p, i) => ({ key: `mp${i}`, name: p.name, price: p.price, pick: true })), assets: 0, manual: true }];
    }
    let looks = [];
    let steps = [['flow', '판매 사이트 연결'], ['cloud', '상품 페이지 찾기'], ['cloud', '제품 특징 · 소구점 정리']];
    let title = '판매 사이트에서 제품 정보 찾기';
    if (v.kind === 'urls') looks = v.urls.map(lookupUrl);
    else if (v.kind === 'names') { looks = lookupNames(v.text); title = '업체 공개 정보 찾기'; steps = [['cloud', '공식 판매 사이트 찾기'], ['cloud', '상품 페이지 찾기'], ['cloud', '제품 특징 · 소구점 정리']]; }
    else if (v.kind === 'cafe24') {
      title = '카페24 쇼핑몰 연결';
      steps = [['flow', '카페24 쇼핑몰 연결'], ['flow', '상품 · 판매 정보 불러오기'], ['cloud', '제품 특징 · 소구점 정리']];
      looks = CAFE24_STORES.map((id) => { const w = masterWs(id); return { kind: 'site', wsId: id, productIds: masterProductsOf(id).filter((p) => !p.tag).map((p) => p.id), host: w.siteUrl.replace(/^https?:\/\//, ''), url: w.siteUrl }; });
    } else if (v.kind === 'file') {
      title = `'${v.name}' 파일 읽기`;
      steps = [['cloud', '파일 내용 읽기'], ['cloud', '업체 · 제품 이름 찾기'], ['cloud', '제품 특징 정리']];
      looks = lookupNames(v.name.replace(/[_\-.]+/g, ' '));
    }
    await envWork(convId, title, steps);
    if (v.kind === 'cafe24' && !connsOf(S.plug, 'cafe24').some((c) => c.status === 'connected')) {
      const at = nowIso();
      plugSet((p) => { p.conns.pc_cafe24_env = { id: 'pc_cafe24_env', pluginId: 'cafe24', scope: 'team', wsId: null, account: mockAccount('cafe24', 'team'), perms: { read: true, write: false }, status: 'connected', connectedAt: at, connectedBy: USER.name }; });
    }
    if (!looks.length) {
      await say(convId, { text: v.kind === 'file' ? `'${v.name}' 파일에서 업체와 제품 이름을 찾지 못했어요. 판매 사이트 주소를 알려 주시거나 [직접 등록하기]로 적어 주세요.` : '말씀하신 업체의 공개 판매 사이트를 찾지 못했어요. 판매 사이트 주소(예: brand.co.kr)를 알려 주시거나 [직접 등록하기]로 적어 주세요.' });
      return null;
    }
    const cands = mergeCands(looks.map((l) => candOf(S, l, v.kind)));
    envSet((e) => { for (const c of cands) e.sources.push({ src: v.kind, host: c.host, wsId: c.wsId, ok: !c.fail, at: nowIso() }); });
    return cands;
  } finally { envSet((e) => { e.busy = null; }); }
}
// 확인한 업체 · 제품을 등록해요 (같은 업체 · 제품은 한 번만, 플랜 업체 한도 안에서)
function envRegister(cands) {
  const plan = planOf(S);
  const out = { ws: [], prodN: 0, limited: [] };
  const room = () => (plan.ws == null ? Infinity : plan.ws - S.env.ws.length);
  for (const c of cands) {
    if (c.skip) continue;
    const picks = (c.products || []).filter((p) => p.pick && !p.dup && String(p.name || '').trim());
    if (c.kind === 'mock') {
      const isNew = !S.env.ws.includes(c.wsId);
      if (isNew && room() <= 0) { out.limited.push(c.name); continue; }
      const w = masterWs(c.wsId);
      if (w && (c.name.trim() !== w.name || c.cat !== w.cat)) saveWsCatalog(c.wsId, { name: c.name.trim() || w.name, siteUrl: w.siteUrl, cat: c.cat, manager: w.manager, guide: w.guide, banned: w.banned }, USER.name);
      envSet((e) => {
        if (isNew) e.ws.push(c.wsId);
        for (const p of picks) if (!e.products.includes(p.id)) { e.products.push(p.id); out.prodN += 1; }
      });
      if (isNew) out.ws.push(c.name.trim() || w.name);
    } else {
      if (room() <= 0) { out.limited.push(c.name); continue; }
      const dupWs = WORKSPACES.find((w) => w.name === c.name.trim());
      let wid = dupWs?.id;
      setSaveTag('new');
      try {
        if (!wid) { wid = saveWsCatalog(null, { name: c.name.trim() || '새 업체', siteUrl: c.siteUrl || '', cat: c.cat || '기타' }, USER.name); out.ws.push(c.name.trim()); }
        envSet((e) => { if (!e.ws.includes(wid)) e.ws.push(wid); });
        for (const p of picks) {
          if (productsOf(wid).some((x) => x.name === p.name.trim())) continue;
          const pid = saveProductCatalog(null, { ws: wid, name: p.name.trim(), price: p.price || '', status: 'selling' });
          envSet((e) => { e.products.push(pid); });
          out.prodN += 1;
        }
      } finally { setSaveTag(null); }
    }
  }
  applyScope();
  return out;
}

// 3) 광고 계정 연결
async function envAds(convId) {
  envSet((e) => { delete e.skip.ads; });
  const v = await ask(convId, { type: 'env_ads', ask: true, text: '지금 운영하고 있는 광고 계정을 연결해 주세요. 기존 광고 성과를 분석하고 새로운 광고를 준비하거나 운영을 개선할 수 있어요.' }, { kind: 'env_ads', hint: '카드에서 광고 매체의 [연결하기]를 눌러 인증해 주세요. 다 연결했으면 [연결 완료]를 눌러 주세요.' });
  if (v == null) return 'pause';
  const ac = connectedAccts(S);
  if (v === 'later' || !ac.length) {
    if (!ac.length) envSet((e) => { e.skip.ads = true; });
    await say(convId, { text: ac.length ? '알겠어요. 연결한 계정으로 이어서 준비할게요.' : '알겠어요. 광고 계정 없이도 할 수 있는 업무부터 진행할게요. 기존 성과 분석과 실제 광고 세팅은 계정을 연결하면 바로 시작할 수 있어요.' });
    if (!ac.length) return 'ok';
  }
  addMsg(convId, { from: 'abloo', type: 'env_perm' });
  await say(convId, { text: envPermText() });
  return 'ok';
}
function envPermText() {
  const ac = connectedAccts(S);
  const plan = planOf(S);
  const w = wk(MAIN);
  const write = ac.filter((a) => a.perm === 'write' && a.conn !== 'expired');
  const read = ac.filter((a) => a.perm !== 'write' && a.conn !== 'expired');
  const exp = ac.filter((a) => a.conn === 'expired');
  const parts = [`Shield가 연결한 광고 계정 ${ac.length}개의 권한을 확인했어요.`];
  if (write.length) parts.push(`${write.length}개는 광고 관리까지${read.length ? `, ${read.length}개는 조회만` : ''} 할 수 있어요.`);
  else parts.push('모두 조회 권한만 있어요.');
  if (read.length) parts.push('조회만 되는 계정은 성과 분석과 개선 제안만 해요.');
  if (exp.length) parts.push(`${joinNames(exp.map((a) => a.name))}${josa(exp[exp.length - 1].name, '은', '는').slice(-1)} 연결이 만료돼서 다시 연결해야 해요.`);
  if (write.length && !plan.autoSpend) parts.push(`${plan.name} 플랜에서는 실제 광고 자동 집행 대신 광고 세팅 초안까지 준비해요.`);
  else if (write.length) parts.push(w.adSpend === 'auto' ? '실제 집행은 설정한 광고비 한도 안에서만 해요.' : '실제 집행은 매번 먼저 여쭤본 뒤에 해요.');
  return parts.join(' ');
}

// 4) 성과 데이터 환경 확인
async function envData(convId) {
  envSet((e) => { e.busy = 'data'; });
  await envWork(convId, '성과 데이터 환경 확인', [['flow', '캠페인 · 광고 소재 불러오기'], ['flow', '전환 추적 · 데이터 세트 확인'], ['cloud', '성과 집계 기준 · 시간대 확인']]);
  envSet((e) => { e.busy = null; e.dataChecked = true; });
  addMsg(convId, { from: 'abloo', type: 'env_data' });
  const d = dataChecks(S);
  const ok = d.filter((x) => !x.noData && !x.expired);
  const noTrack = d.filter((x) => x.tracking !== 'ok' && !x.noData && !x.expired);
  const noData = d.filter((x) => x.noData);
  const exp = d.filter((x) => x.expired);
  const nm = (l) => `${joinNames(l.map((x) => x.name))}${josa(l[l.length - 1].name, '은', '는').slice(-1)}`;
  const parts = [ok.length ? `광고 계정 ${ok.length}개에서 최근 광고 성과를 확인했어요.` : '아직 분석할 수 있는 광고 성과 데이터가 없어요.'];
  if (noTrack.length) parts.push(`${nm(noTrack)} 전환 추적이 설정되지 않아 구매 전환과 ROAS 분석이 제한돼요. 카드의 설정 가이드를 참고해 주세요.`);
  if (noData.length) parts.push(`${nm(noData)} 집행한 광고가 없어 성과 데이터가 부족해요.`);
  if (exp.length) parts.push(`${nm(exp)} 연결이 만료돼 새 성과를 받아 올 수 없어요.`);
  parts.push(ok.length ? '확인된 데이터로 할 수 있는 분석부터 먼저 진행할게요.' : '성과가 쌓이면 바로 분석을 시작할게요. 데이터가 없는 성과는 임의로 만들지 않아요.');
  await say(convId, { text: parts.join(' ') });
  return 'ok';
}

// 5) 에이전트 초기 정보 수집 — Master AI가 나눠 맡기고 결과를 모아요
function envProjectFor(s) {
  const id = 'pj_ops_env';
  if (s.projects[id]) return s.projects[id];
  const ws = WORKSPACES[0];
  const at = nowIso();
  s.projects[id] = {
    id, kind: 'ops', env: true, convId: MAIN, title: '업무 환경 준비', product: '업무 환경', productId: null, brand: ws?.name || '', wsId: ws?.id || null, accountId: ws?.defaultAccount || null, platform: 'meta', objective: 'sales', budget: 0, execMode: 'prepare', quiet: true,
    params: { title: '업무 환경 준비', product: '업무 환경', productId: null, brand: ws?.name || '', accountId: null, accountName: '', cat: ws?.cat || '뷰티', target: '대한민국 전체', age: [25, 54], gender: 'all', appeals: [], hooks: [] },
    status: 'ops', stage: 'ops', createdAt: at, updatedAt: at, jobs: {}, campaignIds: [],
  };
  return s.projects[id];
}
function envParams() {
  const ac = connectedAccts(S);
  const r = rangeOf('30');
  const t = perfSum(rowsIn(S, r, {}));
  const st = ownCreativeIds(S).map((id) => creativePerf(S, id, r)?.status).filter(Boolean);
  const cnt = (k) => st.filter((x) => x === k).length;
  const d = dataChecks(S);
  const w = wk(MAIN);
  const plan = planOf(S);
  const miss = [d.some((x) => x.tracking !== 'ok' && !x.noData) && '전환 추적 미설정 계정', !connsOf(S.plug, 'ga').some((c) => c.status === 'connected') && 'GA4 미연결', d.some((x) => x.expired) && '연결 만료 계정'].filter(Boolean);
  const mis = ac.filter((a) => a.wsId && wsById(a.wsId) && wsById(a.wsId).name !== a.brand && wsByBrand(a.brand));
  const ideas = [hasPerfData(S) && '기존 광고 성과 분석', cnt('decline') + cnt('fatigue') > 0 && '효율이 낮은 광고 개선', PRODUCTS.length && '신규 광고 소재 제작'].filter(Boolean);
  return {
    nWs: WORKSPACES.length, wsNames: WORKSPACES.map((x) => x.name), nProd: PRODUCTS.length, prodNames: PRODUCTS.map((p) => p.name), nAcct: ac.length, acctNames: ac.map((a) => a.name),
    nCamp: perfCampaigns(S).length, nPlug: Object.values(S.plug?.conns || {}).filter((c) => c.status === 'connected').length,
    perf: !!t.spend, spend: shortWon(t.spend || 0), roas: t.roas ? `${Math.round(t.roas)}%` : '—', cpa: t.cpa ? won(Math.round(t.cpa)) : '—',
    win: cnt('win'), down: cnt('decline'), fatigue: cnt('fatigue'), hold: cnt('hold') + cnt('collecting'),
    cat: WORKSPACES[0]?.cat || '뷰티', appeals: [...new Set(PRODUCTS.flatMap((p) => p.appeals || []))].slice(0, 4), nCr: ownCreativeIds(S).length,
    nWrite: ac.filter((a) => a.perm === 'write').length, nRead: ac.filter((a) => a.perm !== 'write').length,
    mismatch: mis.length ? mis.map((a) => `${a.name} → ${wsById(a.wsId).name}`).join(', ') : '',
    spendText: !plan.autoSpend ? `${plan.name} 플랜 · 세팅 초안까지` : w.adSpend === 'auto' ? `일 ${won(w.spendCap)} 안에서 자동 집행` : '집행 전 확인',
    missing: miss.join(' · '), missText: miss.length ? `놓친 설정 · ${miss.join(', ')}` : '', ideas: ideas.join(' · '),
    product: '업무 환경', target: '대한민국 전체', radarN: 24,
  };
}
async function envCollect(convId) {
  const ac = connectedAccts(S);
  const keys = ['env_flow', 'env_cloud', 'env_bloom', ...(ac.length ? ['env_block', 'env_shield'] : []), 'env_scout'];
  const P = envParams();
  let pid = null;
  set((s) => { pid = envProjectFor(s).id; });
  const ids = [];
  keys.forEach((k, i) => {
    const j = makeJob({ convId, projectId: pid, key: k, params: P, P, ord: 5 + i });
    jlog(j, `업무 환경 준비 · ${AGENTS.master.name}${josa(AGENTS.master.name, '이', '가').slice(-1)} 배정`, 'user');
    set((s) => { s.jobs[j.id] = j; s.projects[pid].jobs[`${k}_${j.id}`] = j.id; });
    ids.push(j.id);
  });
  envSet((e) => { e.collect = { projectId: pid, jobIds: ids, at: nowIso() }; });
  addMsg(convId, { from: 'abloo', type: 'env_team', projectId: pid, jobIds: ids });
  scheduleAll();
  await say(convId, { text: `${masterIga()} 에이전트들에게 초기 분석을 나눠 맡겼어요. 진행 상황은 Back Stage에서 볼 수 있어요. 분석하는 동안 몇 가지만 더 여쭤볼게요.` });
  return 'ok';
}
// 초기 분석이 모두 끝나면 결과를 모아 알려 드려요
function envCollectDone(j) {
  const c = S.env?.collect;
  if (!c || !c.jobIds.includes(j.id) || c.reported) return;
  const jobs = c.jobIds.map((id) => S.jobs[id]).filter(Boolean);
  if (!jobs.every((x) => JOB_END.includes(x.status))) return;
  envSet((e) => { e.collect.reported = nowIso(); });
  const P = envParams();
  const lines = [
    P.perf ? `Cloud · 최근 30일 ROAS ${P.roas} · CPA ${P.cpa} · 위닝 소재 ${P.win}개 · 효율 저하 ${P.down}개` : `Cloud · 광고 성과 데이터가 없어 ${P.cat} 카테고리와 제품 정보부터 분석했어요`,
    `Bloom · 소구점 ${P.appeals.slice(0, 3).join(', ') || '정리 중'}`,
    ...(P.nAcct ? [`Block · 광고 관리 가능 ${P.nWrite}개 · 조회만 ${P.nRead}개`, `Shield · ${P.mismatch ? `매칭 확인 필요 (${P.mismatch})` : '업체 · 계정 매칭 이상 없음'}${P.missing ? ` · ${P.missing}` : ''}`] : []),
    `Scout · ${P.ideas ? `추천 첫 업무 ${P.ideas}` : '지금 바로 할 일은 없어요'}`,
  ];
  say(c.projectId ? S.projects[c.projectId]?.convId || MAIN : MAIN, { text: `초기 분석을 마쳤어요.\n${lines.map((l) => `· ${l}`).join('\n')}` });
}

// 6) 광고 운영 목표
async function envGoal(convId) {
  envSet((e) => { delete e.skip.goal; });
  const prop = proposeGoals(S);
  const savedG = WORKSPACES.find((w) => S.perf?.goals?.[w.id]);
  const saved = savedG ? { ...S.perf.goals[savedG.id], ws: savedG.name } : null;
  const hasData = hasPerfData(S);
  const v = await ask(convId, {
    type: 'env_goal', ask: true, prop, saved,
    text: hasData ? '기존 광고 성과와 제품 정보를 살펴봤어요. 광고 운영 목표를 알려 주세요.' : '등록한 제품 정보를 살펴봤어요. 광고 운영 목표를 알려 주세요.',
  }, { kind: 'env_goal', hint: '카드에서 목표를 고르거나, "목표 ROAS 300%"나 "AI가 정해 줘"처럼 편하게 말씀해 주세요.' });
  if (v == null) return 'pause';
  if (v.skip) {
    envSet((e) => { e.skip.goal = true; });
    await say(convId, { text: '알겠어요. 목표는 나중에 정해도 돼요. 그 전까지 광고 성과는 업종 기본 기준으로 판정해요.' });
    return 'ok';
  }
  const types = v.types && v.types.length ? v.types : ['ai'];
  const ai = types.includes('ai') || v.ai;
  const num = (x) => (Number(String(x ?? '').replace(/[^\d.]/g, '')) || null);
  const g = { types, margin: num(v.margin), targetRoas: num(v.targetRoas) || (ai ? prop.targetRoas : null), targetCpa: num(v.targetCpa) || (ai ? prop.targetCpa : null), targetRevenue: num(v.targetRevenue), targetPurchases: num(v.targetPurchases) || (ai && types.includes('sales') ? prop.targetPurchases || null : null), targetNewCustomers: num(v.targetNewCustomers), byAi: ai && !(num(v.targetRoas) || num(v.targetCpa)), basis: prop.basis, at: nowIso() };
  g.breakEven = breakEvenOf(g.margin);
  envSet((e) => { e.goal = g; });
  for (const w of WORKSPACES) G.setGoals(w.id, { ...(g.targetRoas ? { targetRoas: g.targetRoas } : {}), ...(g.targetCpa ? { targetCpa: g.targetCpa } : {}), ...(g.breakEven ? { breakEvenRoas: g.breakEven } : {}) });
  const vals = [g.targetRoas && `목표 ROAS ${g.targetRoas}%`, g.targetCpa && `목표 CPA ${won(g.targetCpa)}`, g.targetPurchases && `월 구매 ${g.targetPurchases.toLocaleString('ko-KR')}건`, g.targetNewCustomers && `월 신규 고객 ${g.targetNewCustomers.toLocaleString('ko-KR')}명`, g.targetRevenue && `월 매출 ${shortWon(g.targetRevenue)}`].filter(Boolean);
  const label = types.filter((x) => x !== 'ai').map(goalLabel);
  let text = `목표를 저장했어요${label.length ? ` · ${label.join(', ')}` : ''}${vals.length ? ` · ${vals.join(' · ')}` : ''}${g.byAi ? ` (${prop.basis === 'data' ? '최근 30일 성과' : '업종 기본값'} 기준 AI 제안)` : ''}. 성과 관리의 판정 기준에도 같이 반영했어요.`;
  if (g.breakEven) text += ` 마진 ${g.margin}% 기준 손익분기 ROAS는 ${g.breakEven}%예요.`;
  else if (types.includes('profit')) text += ' 제품 원가 · 수수료 · 배송비 정보가 없어 손익분기 ROAS와 순이익은 계산하지 않았어요. 마진을 알려 주시면 수익성 분석을 시작할게요.';
  await say(convId, { text });
  return 'ok';
}

// 7) 광고비 · 실행 권한 — 온보딩에서 정했으면 같은 질문은 다시 하지 않아요
async function envSpendCard(convId) {
  envSet((e) => { delete e.skip.spend; });
  const w = wk(convId);
  const v = await ask(convId, { type: 'env_spend', ask: true, text: '광고비와 플랜 외 추가 비용을 어떻게 쓸지 정해 주세요. 결제 수단이 없어도 저장할 수 있어요.', initial: { ...w, monthlyCap: S.env.monthlyCap || 0 } }, { kind: 'env_spend', hint: '카드에서 방식을 고르고 [이 범위로 저장]을 눌러 주세요.' });
  if (v == null) return 'pause';
  if (v.skip) {
    envSet((e) => { e.skip.spend = true; });
    await say(convId, { text: '알겠어요. 광고비가 드는 실행과 추가 결제는 그때마다 먼저 여쭤볼게요.' });
    return 'ok';
  }
  G.setWork(v, ownerOf(convId));
  envSet((e) => { e.spendSet = true; e.spendOk = true; e.monthlyCap = v.adSpend === 'auto' ? v.monthlyCap || 0 : 0; });
  await say(convId, { text: envSpendText() });
  return 'ok';
}
function envSpendText() {
  const w = wk(MAIN);
  const plan = planOf(S);
  const m = S.env.monthlyCap;
  const a = w.adSpend === 'auto' ? `광고비는 일 ${won(w.spendCap)}${m ? ` · 월 ${won(m)}` : ''} 안에서 알아서 집행할게요` : '광고비는 집행 전에 먼저 여쭤볼게요';
  const b = w.extraCost === 'auto' ? `추가 결제는 월 ${won(w.extraCap)}까지 자동으로 해요` : '플랜 외 추가 결제는 결제 전에 확인받을게요';
  return `저장했어요. ${a}. ${b}.${!plan.autoSpend && w.adSpend === 'auto' ? ` 지금은 ${plan.name} 플랜이라 실제 집행 대신 세팅 초안까지 준비하고, 플랜을 바꾸면 이 범위가 바로 적용돼요.` : ''}`;
}
async function envSpend(convId) {
  if (S.prefs.costSkipped && !S.env.spendSet) return envSpendCard(convId);
  const w = wk(convId);
  const write = connectedAccts(S).filter((a) => a.perm === 'write' && a.conn !== 'expired');
  const plan = planOf(S);
  const options = [
    { id: 'apply', label: `일 ${won(w.spendCap)} 안에서 알아서 집행하기`, sub: plan.autoSpend ? '온보딩에서 정한 범위 그대로' : `${plan.name} 플랜은 실제 집행 대신 세팅 초안까지 준비해요` },
    { id: 'ask', label: '이 계정들은 집행 전에 확인받기' },
    { id: 'edit', label: '한도 다시 정하기' },
  ];
  const v = await ask(convId, { type: 'question', env: 'spend', envLabel: '광고비 및 실행 권한 설정', text: `온보딩에서 정한 광고비 범위를 새로 연결한 광고 계정 ${write.length}개에도 적용할까요?`, sub: '광고 관리 권한이 있는 계정에만 적용돼요. 설정한 한도를 넘어서 집행하지 않아요.', options }, { kind: 'choice', options, hint: '카드에서 하나를 골라 주세요.' });
  if (v == null) return 'pause';
  if (v === 'edit') return envSpendCard(convId);
  if (v === 'ask') G.setWork({ adSpend: 'ask' }, ownerOf(convId));
  envSet((e) => { e.spendOk = true; });
  await say(convId, { text: v === 'ask' ? '알겠어요. 새로 연결한 계정의 광고비는 집행 전에 먼저 여쭤볼게요.' : `좋아요. 새로 연결한 계정도 일 ${won(w.spendCap)} 안에서만 집행할게요.` });
  return 'ok';
}

// 8) 필요한 플러그인만 제안
async function envPlugins(convId) {
  envSet((e) => { e.plugAsked = true; });
  const list = pluginSuggest(S);
  if (!list.length) return 'ok';
  const v = await ask(convId, { type: 'env_plugins', ask: true, list, text: '맡기신 업무에 도움이 되는 서비스예요. 필요한 것만 연결해 주세요. 연결하지 않아도 할 수 있는 업무는 계속 진행해요.' }, { kind: 'env_plugins', hint: '카드에서 연결하거나 [다음으로]를 눌러 주세요.' });
  if (v == null) return 'pause';
  return 'ok';
}

// 9) 완료 · 첫 업무
async function envSummary(convId) {
  envSet((e) => { e.status = 'done'; e.doneAt = nowIso(); });
  await say(convId, { text: '이제 광고 업무를 시작할 준비가 되었어요! 연결된 정보와 설정을 활용해서 필요한 업무를 찾아 진행할게요.' });
  addMsg(convId, { from: 'abloo', type: 'env_summary' });
  const started = [];
  const p = new Set(S.env.purposes);
  if (wk(convId).mode === 'auto' && hasPerfData(S) && (p.has('perf') || p.has('all'))) {
    const id = G.delegateTask({ title: '기존 광고 성과 분석', key: 'cloud_perf', agent: 'cloud', wsId: WORKSPACES[0]?.id, sig: 'env_first_perf' }, { label: '첫 업무', quiet: true });
    if (id) started.push('기존 광고 성과 분석');
  }
  const rd = Object.fromEntries(readiness(S).map((r) => [r.id, r.ok]));
  const can = { '기존 광고 성과 분석하기': rd.perf, '성과가 좋은 광고 소재 찾아보기': true, '효율이 낮은 광고 개선하기': rd.improve, '신규 광고 소재 제작하기': rd.creative, '이번 주 광고 캠페인 준비하기': rd.draft, '경쟁사 광고 조사하기': true };
  const quick = ENV_FIRST_TASKS.filter((t) => can[t] && !(started.length && t === '기존 광고 성과 분석하기'));
  await say(convId, { text: started.length ? `맡기신 목표에 포함된 '${started.join(', ')}'은 승인된 범위 안에서 바로 시작했어요. 다른 업무도 골라 주세요.` : '어떤 업무부터 시작할까요?', quick });
  return 'ok';
}
const ENV_STAGES = { purpose: envPurpose, biz: envBiz, ads: envAds, data: envData, collect: envCollect, goal: envGoal, spend: envSpend, spendCard: envSpendCard, plugins: envPlugins, summary: envSummary };

// 첫 업무 추천 카드 → 실제 업무
async function envFirstTask(convId, text) {
  const t = text.replace(/\s/g, '');
  if (/기존광고성과분석/.test(t)) {
    const id = G.delegateTask({ title: '기존 광고 성과 분석', key: 'cloud_perf', agent: 'cloud', wsId: WORKSPACES[0]?.id, sig: 'env_first_perf' }, { label: '첫 업무', quiet: true });
    await say(convId, { text: id ? 'Cloud에게 기존 광고 성과 분석을 맡겼어요. 최근 90일 성과에서 잘 된 구성과 개선할 점을 정리해 드릴게요.' : '기존 광고 성과 분석은 이미 진행 중이에요. 에이전트 업무에서 확인할 수 있어요.' });
    return true;
  }
  if (/효율이낮은광고개선/.test(t)) {
    const r = rangeOf('7');
    const bad = ownCreativeIds(S).map((id) => ({ id, p: creativePerf(S, id, r) })).filter((x) => x.p && ['decline', 'fatigue'].includes(x.p.status));
    if (!bad.length) { await say(convId, { text: '지금 효율이 떨어진 광고는 없어요. Scout와 Cloud가 계속 지켜보다가 생기면 알려 드릴게요.' }); return true; }
    for (const x of bad.slice(0, 2)) G.delegateTask({ title: `'${x.p.cams[0].name}' 효율 개선 점검`, key: 'recheck', agent: 'cloud', wsId: x.p.wsId, productId: x.p.productId, params: { cpName: x.p.cams[0].name } }, { label: '첫 업무' });
    return true;
  }
  if (/신규광고소재제작/.test(t)) {
    let np = PRODUCTS.length === 1 ? PRODUCTS[0] : null;
    if (!np) {
      const options = PRODUCTS.slice(0, 6).map((p) => ({ id: p.id, label: `${p.brand} · ${p.name}`, sub: p.status === 'new' ? '신제품' : '판매 중' }));
      const v = await ask(convId, { type: 'question', text: '어떤 제품의 광고 소재를 만들까요?', options }, { kind: 'choice', options, hint: '목록에서 제품을 골라 주세요.' });
      if (v == null) return true;
      np = productById(v);
    }
    G.delegateTask({ title: `${np.name} 신규 광고 소재 방향 · 카피 3안`, key: 'draft', agent: 'bloom', wsId: np.ws, productId: np.id }, { label: '첫 업무' });
    return true;
  }
  return false;
}

// 제품에 맞는 광고 전략 찾기 — 등록된 제품 정보와 공개 광고(예시) 기준으로 정리해요
async function strategyFlow(convId, tg) {
  let pid = tg.products[0] || (tg.groups[0]?.candidates.length === 1 ? tg.groups[0].candidates[0] : null);
  if (!pid) {
    const pool = tg.groups[0]?.candidates?.length ? tg.groups[0].candidates.map(productById) : PRODUCTS;
    const options = pool.slice(0, 8).map((p) => ({ id: p.id, label: `${p.brand} · ${p.name}`, sub: `${p.status === 'new' ? '신제품' : '판매 중'}${p.price ? ` · ${p.price}` : ''}` }));
    const v = await ask(convId, { type: 'question', text: '어떤 제품의 광고 전략을 찾을까요?', sub: '업체 및 제품에 등록된 제품이에요. 없는 제품은 업체 및 제품에서 추가할 수 있어요.', options }, { kind: 'choice', options });
    if (v == null) return;
    pid = v;
  }
  const p = productById(pid);
  const ws = wsById(p.ws);
  await say(convId, { text: `좋아요. ${p.name} 광고 전략을 Cloud가 찾아볼게요. 조회와 분석만 해서 비용이 들거나 광고 계정이 바뀌지 않아요.` });
  const tid = newTask(convId, { kind: 'analyze', title: `${p.name} 광고 전략 찾기`, steps: [['시장 · 경쟁 광고 조사', '시장과 경쟁 광고 조사 중'], ['타깃 · 소구점 정리', '타깃과 소구점 정리 중'], ['전략 제안 정리', '전략 제안 정리 중']] });
  try {
    await prepare(tid, 400);
    await runStep(tid, 0, 1400, `${ws?.cat || '같은 업종'} 공개 광고 기준`);
    await runStep(tid, 1, 1200, `${p.target} · ${p.appeals.slice(0, 2).join(' · ')}`);
    await runStep(tid, 2, 1000, '전략 4가지');
    finishTask(tid, 'done');
    const plan = p.status === 'new' ? '출시 초반에는 구매 전환 목표로 시작하고, 반응이 쌓이면 리타겟팅 캠페인을 더해요' : '구매 전환 캠페인을 유지하면서 장바구니 이탈 리타겟팅을 함께 운영해요';
    await say(convId, {
      text: `${p.name} 광고 전략을 정리했어요.\n- 타깃: ${p.target}\n- 핵심 메시지: ${p.appeals.join(' · ')}\n- 소재 방향: "${p.hooks[0].join(' ')}"처럼 짧은 후킹으로 시작하고 ${p.appeals[0]} 장면을 먼저 보여 줘요\n- 운영: ${plan} · 일 ${won(p.rule.daily)} 기준`,
      quick: [`${p.name} 광고 준비해 줘`, '반응이 좋은 광고 소재를 찾아줘'],
    });
    notify('done', convId, tid, '광고 전략을 정리했어요', p.name);
    logExec({ title: `광고 전략 찾기 · ${p.name}`, type: '전략 분석', convId, log: [{ s: 'done', t: `${p.name} 전략 4가지 정리` }] });
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}
// 지금 개선하면 좋은 업무 찾기 — Scout가 연결된 계정의 캠페인 신호를 보고, 조회 업무는 Cloud에게 바로 맡겨요
async function scoutFlow(convId) {
  await say(convId, { text: 'Scout가 연결된 광고 계정의 캠페인을 살펴볼게요. 조회만 해서 바뀌는 건 없어요.' });
  const tid = newTask(convId, { kind: 'scout', title: '지금 개선할 업무 찾기', steps: [['캠페인 신호 살펴보기', '캠페인 신호 살펴보는 중'], ['근거 확인', '근거 확인 중']] });
  try {
    await prepare(tid, 400);
    const accs = [...new Set(S.campaigns.map((c) => c.accountId))];
    const seen = new Set();
    const opps = accs.flatMap((a) => findOpportunities(S, { accountId: a })).filter((o) => !seen.has(o.campaignId) && seen.add(o.campaignId)).slice(0, planOf(S).scout === 'adv' ? 3 : 1);
    await runStep(tid, 0, 1300, `캠페인 ${S.campaigns.length}개`);
    await runStep(tid, 1, 900, opps.length ? `할 일 ${opps.length}개` : '근거가 충분한 일 없음');
    finishTask(tid, 'done');
    if (!opps.length) { await say(convId, { text: '지금 바로 해 둘 일은 찾지 못했어요. 새 업무를 맡겨 주시면 진행하면서 함께 찾아볼게요.', quick: ['이번 주 광고 캠페인을 준비해 줘'] }); return; }
    const at = nowIso();
    const made = [];
    for (const o of opps) {
      const pr = projectOfCampaignId(S, o.campaignId);
      if (!pr) continue;
      const oid = uid('op');
      const job = makeJob({ convId, projectId: pr.id, key: 'recheck', title: o.title, params: { cpName: o.cpName }, opportunityId: oid, P: {}, ord: 90, agent: o.agent });
      set((s) => {
        s.opportunities[oid] = { id: oid, ...o, projectId: pr.id, convId, foundBy: tid, status: 'accepted', auto: true, jobId: job.id, at, decidedAt: at };
        s.jobs[job.id] = job;
        s.projects[pr.id].jobs[`opp_${oid}`] = job.id;
      });
      made.push(oid);
    }
    scheduleAll();
    await say(convId, { text: `Scout가 지금 해 두면 좋은 일을 ${made.length}개 찾아서 Cloud에게 바로 맡겼어요. 조회만 하고 바꾸는 건 없어서 확인 없이 시작했어요. 원하지 않으면 카드에서 중단할 수 있어요.` });
    for (const oid of made) {
      const mid = addMsg(convId, { from: 'abloo', type: 'scout', oppId: oid });
      set((s) => { s.opportunities[oid].msgId = mid; });
    }
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}

async function addCampaignFlow(convId, productId, kindId) {
  const np = productById(productId);
  const k = CAMPAIGN_KINDS[kindId];
  const ps = Object.values(S.projects || {}).filter((p) => p.productId === productId && !['stopped', 'failed'].includes(p.status));
  const pr = ps.sort((a, b) => (a.kind === 'ops') - (b.kind === 'ops') || (a.createdAt < b.createdAt ? 1 : -1))[0];
  if (!pr) {
    await say(convId, { text: `${np?.name || '이 제품'} 프로젝트가 아직 없어요. 먼저 광고 준비를 맡겨 주시면 프로젝트를 만들고, 그 안에 ${k.label} 캠페인을 더할게요.`, quick: [`${np?.name || ''} 광고 준비해 줘`] });
    return;
  }
  const acc = accountOf(pr.accountId);
  if (!acc || acc.perm !== 'write') {
    await say(convId, { type: 'error', title: '읽기 권한만 있는 계정이에요', desc: `${pr.title}의 광고 계정은 캠페인을 만들 수 없어요.`, actions: [{ label: '광고 계정 연동 열기', nav: 'accounts' }] });
    return;
  }
  const jid = G.addCampaign(pr.id, kindId);
  await say(convId, { type: 'jobdone', jobId: jid, text: `${pr.title}에 ${k.label} 캠페인을 더할게요. Block이 같은 소재로 목적과 타깃만 바꿔서 만들고 있어요.\n- 대상: ${k.desc}\n- 상태: 광고비가 나가지 않는 일시중지 상태로 만들어요\n다 만들면 프로젝트 화면의 캠페인 목록에 들어가요.` }, 300);
}
async function route(convId, text, atts, accountId) {
  const creativesAtt = atts.filter((a) => a.type === 'creative');
  let intent = detectIntent(text, { hasActiveDraft: !!activeDraft(convId) });
  // 처음 사용하는 사용자: 업무에 필요한 정보가 없으면 그 정보부터 확보해요 (다른 설정은 묻지 않아요)
  if (S.prefs.startMode === 'new' && S.env && !S.env.legacy && !envRunning) {
    const research = /(경쟁사|트렌드|레퍼런스|벤치마크|반응이\s*좋은|성과가\s*좋은\s*광고\s*소재)/.test(text);
    const needProd = !PRODUCTS.length && !research && (['setup', 'project', 'clone'].includes(intent) || /(준비|세팅|셋팅|캠페인|전략|소재\s*(를|을)?\s*(만들|제작)|신규\s*광고\s*소재|영상.*(만들|제작)|상세\s*페이지.*(만들|제작))/.test(text));
    const needAcct = !connectedAccts(S).length && /(기존\s*광고|광고\s*성과|성과\s*분석|roas|효율이\s*낮은|광고비\s*분석)/i.test(text);
    if (needProd) { await say(convId, { text: '이 업무를 하려면 먼저 어떤 제품인지 알아야 해요. 제품 정보부터 확인할게요.' }); envFlow(convId, { only: 'biz', then: text }); return; }
    if (needAcct) { await say(convId, { text: '기존 광고 성과를 보려면 광고 계정 연결이 필요해요. 광고 계정부터 연결할게요.' }); envFlow(convId, { only: 'ads', then: text }); return; }
  }
  if (ENV_FIRST_TASKS.some((x) => x.replace(/\s/g, '') === text.replace(/\s/g, '')) || /^(기존\s*광고\s*성과\s*분석|효율이\s*낮은\s*광고\s*개선|신규\s*광고\s*소재\s*제작)/.test(text.trim())) {
    try { if (await envFirstTask(convId, text)) return; } catch (e) { console.error(e); }
  }
  if (/^성과가\s*좋은\s*광고\s*소재\s*찾아/.test(text.trim())) { text = '반응이 좋은 광고 소재 찾아줘'; intent = detectIntent(text); }
  if (/^경쟁사\s*광고\s*조사/.test(text.trim())) { text = '경쟁사 광고 찾아줘'; intent = detectIntent(text); }
  if (/^이번\s*주\s*광고\s*캠페인\s*준비하기$/.test(text.trim())) text = '이번 주 광고 캠페인을 준비해 줘';
  // 플러그인: '구글 드라이브 연결해 줘' · '연결된 플러그인 알려줘' (광고 계정 연결은 따로 처리해요)
  const plMatch = pluginByText(text);
  if (!/광고\s*계정/.test(text) && ((plMatch && /(연결|연동|붙여|추가|해제|끊어)/.test(text)) || /플러그인/.test(text))) {
    try { return await pluginFlow(convId, text, plMatch); } catch (e) { console.error(e); }
  }
  // 크레딧이 많이 드는 제작 요청: 광고 영상 · 상세페이지
  if (/(영상|비디오)/.test(text) && /(만들|제작)/.test(text) && !/(분석|찾아|탐색)/.test(text)) { try { return await creditTaskFlow(convId, text, 'bloom_video'); } catch (e) { console.error(e); } }
  if (/상세\s*페이지/.test(text) && /(만들|제작)/.test(text)) { try { return await creditTaskFlow(convId, text, 'bloom_detail'); } catch (e) { console.error(e); } }
  // '이번 주 신제품 광고를 준비하고 팀원들에게 공유해 줘' → 신제품을 골라 에이전트 팀 프로젝트로 맡겨요
  if (/신제품/.test(text) && /(준비|맡겨)/.test(text) && !parseTargets(text, { ctxWs: lastWsOf(convId) }).bulk) {
    try { return await projectFlow(convId, text); } catch (e) { console.error(e); }
  }
  // 멀티 프로젝트: 확인을 기다리던 제품 선택, 여러 업체 · 제품 요청, 조건으로 찾는 일괄 준비
  if (!['history', 'status', 'cancel', 'permission', 'handoff', 'thanks', 'hello'].includes(intent) && text.trim()) {
    const pick = !['search', 'analyze'].includes(intent) && matchBatchChoice(convId, text);
    if (pick) { G.chooseBatch(pick.batchId, pick.itemId, pick.productIds, { typed: true }); return; }
    const tg = parseTargets(text, { ctxWs: lastWsOf(convId) });
    const work = /(준비|세팅|셋팅|캠페인|집행|맡겨|광고\s*(해|만들)|광고도|광고를)/.test(text);
    const n = tg.products.length + tg.groups.length;
    try {
      // 프로젝트에 캠페인 더하기: '비타C 세럼 리타겟팅 캠페인도 추가해 줘'
      const kind = /(리타겟팅|리마케팅|재방문)/.test(text) ? 'retarget' : /(인지도|브랜딩|도달)/.test(text) ? 'awareness' : /(신규\s*고객|확장)/.test(text) ? 'prospect' : null;
      if (kind && tg.products.length === 1 && /캠페인/.test(text) && /(추가|하나\s*더|더\s*만들|도\s*만들|도\s*세팅|도\s*준비)/.test(text)) return await addCampaignFlow(convId, tg.products[0], kind);
      // 첫 대화 추천 업무: 광고 전략 찾기 (Cloud · Bloom) · 지금 개선할 업무 찾기 (Scout)
      if (/전략/.test(text) && /(찾|세워|짜|추천|제안|알려|만들)/.test(text) && !/소재/.test(text)) return await strategyFlow(convId, tg);
      if (/(개선|놓치|놓친|해\s*두면\s*좋|하면\s*좋은|할\s*만한)/.test(text) && /(업무|일|찾|알려)/.test(text) && !/소재/.test(text)) return await scoutFlow(convId);
      if (tg.bulk && /(준비|세팅|셋팅|캠페인|집행|맡겨)/.test(text)) return await bulkFlow(convId, text, tg);
      if (!['search', 'analyze', 'modify', 'budget', 'clone'].includes(intent) && work && (n >= 2 || tg.groups.length >= 1)) return await multiFlow(convId, text, tg);
      // 등록된 제품 하나를 '준비' · '맡겨' · '집행'하면 에이전트 팀 프로젝트로 맡겨요
      if (['setup', 'project', 'general'].includes(intent) && n === 1 && tg.products.length === 1 && /(준비|맡겨|집행)/.test(text)) return await projectFlow(convId, text);
    } catch (e) {
      console.error(e);
      await say(convId, { type: 'error', title: '요청을 처리하지 못했어요', desc: '잠시 후 다시 말씀해 주세요.' });
      return;
    }
  }
  if (!text.trim()) {
    if (creativesAtt.length) { await say(convId, { text: `소재 ${creativesAtt.length}개를 받았어요. 어떤 걸 도와드릴까요?`, quick: ['이 소재 분석해 줘', '이 소재로 메타 광고 세팅해 줘'] }); return; }
    if (atts.length) { await say(convId, { text: '파일을 받았어요. 업로드한 파일 내용은 아직 분석하지 못해요. 무엇을 도와드릴까요?', quick: ['반응이 좋은 광고 소재 찾아줘'] }); return; }
  }
  if (intent === 'general' && creativesAtt.length) intent = 'analyze';
  const F = {
    setup: () => setupFlow(convId, text, atts, accountId),
    project: () => projectFlow(convId, text),
    modify: () => modifyFlow(convId, text),
    activate: () => activateFlow(convId, text),
    clone: () => cloneFlow(convId, text),
    budget: () => budgetFlow(convId, text),
    search: () => searchFlow(convId, text),
    analyze: () => analyzeFlow(convId, text, atts),
    history: () => historyFlow(convId),
    status: () => statusFlow(convId),
    cancel: () => cancelFlow(convId),
    permission: () => permissionFlow(convId, text),
    handoff: () => handoffFlow(convId, text),
    thanks: () => say(convId, { text: '천만에요. 필요한 업무가 생기면 언제든 말씀해 주세요.' }),
    hello: () => say(convId, { text: greeting() }),
    general: () => say(convId, { text: '제가 도와드릴 수 있는 업무로 다시 말씀해 주시겠어요? 이런 요청을 할 수 있어요.', quick: ['이번 주에 사용할 메타 광고를 세팅해 줘', '반응이 좋은 광고 소재 찾아줘', '캠페인 예산 바꿔 줘', '진행 중인 업무 알려줘'] }),
  };
  try { await F[intent](); } catch (e) {
    console.error(e);
    await say(convId, { type: 'error', title: '요청을 처리하지 못했어요', desc: '잠시 후 다시 말씀해 주세요.' });
  }
}

// ---------- execution simulation ----------
async function runDraft(draftId, { auto, by = 'u1', note, silent } = {}) {
  const d = S.drafts[draftId];
  const f = d.fields;
  const runId = uid('run');
  const items = [
    { id: 'cmp', type: 'campaign', name: f.name, status: 'pending' },
    { id: 'set', type: 'adset', name: f.adsetName, status: 'pending' },
    ...f.creatives.map((c, i) => ({ id: `ad${i}`, type: 'ad', name: `${f.adName}_${pad(i + 1)}`, creativeId: c, status: 'pending' })),
  ];
  const at = nowIso();
  const approval = auto ? { by: 'KRILL', at, method: note || '알아서 진행 · 일시중지 상태 생성 (광고비 없음)', auto: true } : { by: nameOf(by), at, method: by !== ownerOf(d.convId) ? `${nameOf(ownerOf(d.convId))}님의 승인 요청 · 결정 카드` : '광고 생성 승인 화면' };
  const tid = newTask(d.convId, { kind: 'execute', title: `${f.name} 생성`, steps: [['캠페인 생성', '광고 캠페인 생성 중'], ['광고 세트 생성', '광고 세트 생성 중'], ['광고 소재 등록', '광고 소재 등록 중']] , silent });
  set((s) => {
    s.runs[runId] = { id: runId, draftId, convId: d.convId, campaignId: d.campaignId, taskId: tid, status: 'running', stage: 'campaign', startedAt: at, items, approval, execId: d.execId, outcome: s.settings.outcome };
    const dd = s.drafts[draftId];
    dd.status = 'running';
    dd.runId = runId;
    s.tasks[tid].runId = runId;
    s.tasks[tid].draftId = draftId;
    const cp = s.campaigns.find((c) => c.id === dd.campaignId);
    if (cp) { cp.status = 'running'; cp.updatedAt = at; }
    const ex = s.executions.find((e) => e.id === dd.execId);
    if (ex) {
      Object.assign(ex, { status: 'running', at, approval, approvalNote: null });
      ex.log = ex.log.filter((l) => l.s !== 'wait');
      ex.log.push({ at, s: 'done', t: auto ? (note || '알아서 진행 · 일시중지 상태 생성 (광고비 없음)') : `사용자 승인 · ${nameOf(by)}` });
    }
  });
  const outcome = S.settings.outcome;
  const setItem = (id, status, extra = {}) => set((s) => {
    const r = s.runs[runId];
    const it = r.items.find((x) => x.id === id);
    Object.assign(it, { status, ...extra, at: nowIso() });
    if (status === 'running') r.stage = it.type;
  });
  await prepare(tid, 400);
  patchTask(tid, (t) => { t.status = 'executing'; t.steps[0].status = 'running'; t.activity = t.steps[0].act; });
  setItem('cmp', 'running');
  await sleep(1300);
  if (outcome === 'fail') {
    setItem('cmp', 'failed', { error: '광고 계정의 결제 수단을 확인할 수 없어요. Meta 광고 관리자에서 결제 정보를 확인한 뒤 다시 시도해 주세요.' });
    set((s) => { s.runs[runId].items.forEach((x) => { if (x.status === 'pending') x.status = 'skipped'; }); });
    patchTask(tid, (t) => { t.steps[0].status = 'error'; t.steps[0].detail = '결제 수단 확인 실패'; });
    return finishRun(runId);
  }
  setItem('cmp', 'success');
  patchTask(tid, (t) => { t.steps[0].status = 'done'; t.steps[0].at = nowIso(); t.steps[0].detail = '일시중지 상태'; t.steps[1].status = 'running'; t.activity = t.steps[1].act; });
  setItem('set', 'running');
  await sleep(1100);
  setItem('set', 'success');
  patchTask(tid, (t) => { t.steps[1].status = 'done'; t.steps[1].at = nowIso(); t.steps[1].detail = f.adsetName; t.steps[2].status = 'running'; t.activity = t.steps[2].act; });
  const ads = items.filter((x) => x.type === 'ad');
  for (let i = 0; i < ads.length; i++) {
    setItem(ads[i].id, 'running');
    patchTask(tid, (t) => { t.steps[2].detail = `광고 ${i + 1}/${ads.length} 등록 중`; });
    await sleep(900);
    if (outcome === 'partial' && i === ads.length - 1) setItem(ads[i].id, 'failed', { error: '광고 소재 업로드 중 응답 시간이 초과됐어요. 일시적인 문제일 수 있어요.' });
    else setItem(ads[i].id, 'success');
  }
  const okN = S.runs[runId].items.filter((x) => x.type === 'ad' && x.status === 'success').length;
  patchTask(tid, (t) => { t.steps[2].status = okN === ads.length ? 'done' : 'error'; t.steps[2].at = nowIso(); t.steps[2].detail = `광고 ${okN}/${ads.length}`; });
  return finishRun(runId);
}

function summarizeRun(r) {
  const by = (t) => r.items.filter((x) => x.type === t);
  const ok = (t) => by(t).filter((x) => x.status === 'success').length;
  return { cmp: [ok('campaign'), by('campaign').length], set: [ok('adset'), by('adset').length], ad: [ok('ad'), by('ad').length] };
}

async function finishRun(runId, { retry } = {}) {
  const at = nowIso();
  let status;
  set((s) => {
    const r = s.runs[runId];
    const failed = r.items.filter((x) => x.status === 'failed').length;
    const cmpFail = r.items.find((x) => x.type === 'campaign').status !== 'success';
    status = cmpFail ? 'failed' : failed ? 'partial' : 'success';
    r.status = status;
    r.stage = 'done';
    r.finishedAt = at;
    const d = s.drafts[r.draftId];
    d.status = status === 'failed' ? 'failed' : status === 'partial' ? 'partial' : 'created';
    const cp = s.campaigns.find((c) => c.id === r.campaignId);
    if (cp) {
      cp.status = status === 'failed' ? 'failed' : 'paused';
      cp.updatedAt = at;
      cp.ads = r.items.filter((x) => x.type === 'ad').map((x) => ({ name: x.name, creativeId: x.creativeId, status: x.status === 'success' ? 'paused' : 'failed' }));
    }
    const sm = summarizeRun(r);
    const ex = s.executions.find((e) => e.id === r.execId);
    if (ex) {
      ex.status = status === 'success' ? 'done' : status;
      ex.changes = [
        { k: '캠페인', b: '—', a: sm.cmp[0] ? '1개 생성 (일시중지)' : '생성 실패' },
        { k: '광고 세트', b: '—', a: sm.set[0] ? `${sm.set[0]}개 생성` : '생성 안 됨' },
        { k: '광고', b: '—', a: `${sm.ad[0]}/${sm.ad[1]}개 생성` },
      ];
      if (!retry) {
        for (const it of r.items) {
          const lbl = { campaign: '캠페인', adset: '광고 세트', ad: '광고' }[it.type];
          if (it.status === 'success') ex.log.push({ at: it.at, s: 'done', t: `${lbl} 생성 완료 · ${it.name}` });
          if (it.status === 'failed') ex.log.push({ at: it.at, s: 'err', t: `${lbl} 생성 실패 · ${it.error}` });
          if (it.status === 'skipped') ex.log.push({ at, s: 'skip', t: `${lbl} 건너뜀 · ${it.name}` });
        }
      }
    }
  });
  const r = S.runs[runId];
  finishTask(r.taskId, status === 'success' ? 'done' : status);
  const convId = r.convId;
  const dr = S.drafts[r.draftId];
  if (!retry && dr?.handoffFrom) {
    const fromConv = threadOf(dr.handoffFrom);
    const lb = { success: '광고 생성 완료', partial: '일부 항목 실패', failed: '광고 생성 실패' }[status];
    sys(fromConv, `${nameOf(ownerOf(convId))}님이 넘겨받은 '${dr.fields.name}' 업무 · ${lb}`);
    notify(status === 'success' ? 'done' : status === 'partial' ? 'partial' : 'failed', fromConv, null, `${nameOf(ownerOf(convId))}님이 넘겨받은 업무를 진행했어요`, `${dr.fields.name} · ${lb}`);
  }
  if (retry) return r;
  if (dr?.projectId && S.projects[dr.projectId]) { await projectRunDone(dr.projectId, r, status); return r; }
  if (status === 'success') {
    const daily = S.campaigns.find((c) => c.id === r.campaignId)?.dailyBudget;
    if (spendOk(convId, daily)) {
      await say(convId, { text: `업무가 완료됐어요. 일 예산 ${won(daily)}이 설정한 예산(일 ${won(wk(convId).spendCap)}) 안이라 바로 집행할게요.` });
      addMsg(convId, { from: 'abloo', type: 'result', runId });
      G.activate(r.campaignId, { runId, convId, by: 'abloo' });
      notify('done', convId, r.taskId, '광고를 만들고 집행을 시작했어요', `${S.campaigns.find((c) => c.id === r.campaignId)?.name} · 설정한 예산 안`);
      return r;
    }
    await say(convId, { text: '업무가 완료됐어요. 캠페인은 일시중지 상태로 만들어서 아직 광고비가 나가지 않아요.' });
    addMsg(convId, { from: 'abloo', type: 'result', runId });
    addMsg(convId, { from: 'abloo', type: 'approval', kind: 'activate', campaignId: r.campaignId, runId, status: 'pending', text: wk(convId).adSpend === 'auto' ? `일 예산이 설정한 예산(일 ${won(wk(convId).spendCap)})을 넘어서 먼저 여쭤봐요. 활성화하면 광고비가 집행돼요.` : '광고를 시작하려면 활성화를 승인해 주세요. 활성화하면 광고비가 집행돼요.' });
    notify('done', convId, r.taskId, '광고 생성을 완료했어요', `${S.campaigns.find((c) => c.id === r.campaignId)?.name} · 일시중지`);
  } else if (status === 'partial') {
    await say(convId, { text: '광고 생성을 마쳤지만 일부 항목이 빠졌어요.' });
    addMsg(convId, { from: 'abloo', type: 'result', runId });
    addMsg(convId, { from: 'abloo', type: 'error', kind: 'run', runId, status: 'open', title: '일부 작업을 완료하지 못했어요', desc: '해당 항목만 다시 시도할 수 있어요.' });
    notify('partial', convId, r.taskId, '일부 작업을 완료하지 못했어요', '실패한 항목만 다시 시도할 수 있어요');
  } else {
    await say(convId, { type: 'error', kind: 'run', runId, status: 'open', title: '광고를 생성하지 못했어요', desc: '실패 원인을 확인한 뒤 다시 시도해 주세요.' });
    notify('failed', convId, r.taskId, '광고를 생성하지 못했어요', '실패 원인을 확인해 주세요');
  }
  return r;
}

function logExec({ title, type, convId, log }) {
  const at = nowIso();
  set((s) => { s.executions.unshift({ id: uid('ex'), title, type, requester: nameOf(ownerOf(convId)), accountId: null, at, status: 'done', campaignId: null, convId, changes: [], approval: null, approvalNote: '승인 불필요 · 조회 업무', log: log.map((l) => ({ at, ...l })) }); });
}

// ---------- 에이전트 팀 · 프로젝트 실행 (PRD v0.1) ----------
// 마스터 AI(KRILL)가 일을 나눠 맡기고, 에이전트는 플랜 한도(동시 실행 수)까지 여러 업무를 함께 해요.
// 광고비가 나가기 직전(일시중지 상태 광고 생성)까지는 사용자 확인 없이 진행하고, 광고 활성화 · 예산 증액만 승인받아요.
// 도구 화면과 데이터는 모두 Mock 시뮬레이션이에요. 실제 광고 API를 호출하지 않아요.
export const JOB_LIVE = ['running', 'reviewing'];
export const JOB_WAIT = ['queued', 'planning', 'paused'];
export const JOB_ASK = ['needs_input', 'needs_approval'];
const runners = new Set();
const jpatch = (id, fn) => set((s) => { const j = s.jobs?.[id]; if (!j) return; fn(j, s); j.updatedAt = nowIso(); });
const ppatch = (id, fn) => set((s) => { const p = s.projects?.[id]; if (!p) return; fn(p, s); p.updatedAt = nowIso(); });
const jlog = (j, t, s = 'done') => { j.log.push({ at: nowIso(), t, s }); };

// ---------- 플랜 · 크레딧 (결제 API 연결 전 · 시뮬레이션) ----------
// 크레딧은 계정 단위로 관리해요. 업무를 시작하기 전에 필요한 만큼 확보하고, 끝나면 실제 사용량만 정산해요.
const billSet = (fn) => { set((s) => { fn(s.bill, s); }); saveBilling(S.bill); };
const defMethodOf = (b) => (b?.methods || []).find((m) => m.isDefault) || (b?.methods || [])[0] || null;
const methodText = (m) => (m ? `${m.label} ·· ${m.last4}` : '');
const receiptNo = () => `KR-${toDayStr(new Date()).replace(/-/g, '')}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
// 확보 (scheduleAll 안에서 상태 사본 s에 바로 써요)
function reserveIn(s, j, need, autoBought) {
  const b = s.bill;
  const at = nowIso();
  let avail = available(b);
  if (avail < need) {
    const p = planDef(b.plan);
    const w = wk(j.convId);
    const method = defMethodOf(b);
    if (b.autoBuy?.month !== monthKey()) b.autoBuy = { month: monthKey(), spent: 0 };
    const buyN = Math.max(BUY_MIN, Math.ceil((need - avail) / 100) * 100);
    const cost = buyN * CREDIT_PRICE;
    // 자동 구매: 유료 플랜 + 결제 수단 등록 + '알아서 사용하기' 동의 + 월 한도 안일 때만
    if (p.buy && method && w.extraCost === 'auto' && b.autoBuy.spent + cost <= w.extraCap) {
      b.credits.extra += buyN;
      b.autoBuy.spent += cost;
      b.payments.unshift({ id: uid('pay'), at, item: `추가 크레딧 ${fmtCr(buyN)} 자동 구매`, kind: 'credit', auto: true, credits: buyN, amount: cost, status: 'paid', method: methodText(method), receipt: receiptNo() });
      b.ledger.unshift({ id: uid('lg'), at, kind: 'purchase', credits: buyN, amount: cost, auto: true });
      autoBought?.push({ convId: j.convId, n: buyN, won: cost });
      avail = available(b);
    } else {
      return { ok: false, need, short: need - avail, kind: p.id === 'free' ? 'free' : p.buy && method && w.extraCost === 'auto' ? 'cap' : 'paid' };
    }
  }
  b.reserved[j.id] = need;
  j.credit = { cost: need, state: 'reserved', at };
  j.log.push({ at, t: `크레딧 ${fmtCr(need)} 확보 · Shield 사용 범위 확인`, s: 'run' });
  return { ok: true };
}
// 정산: 완료는 전부, 중단은 진행한 만큼, 오류로 멈춘 업무는 차감하지 않아요. 같은 업무는 한 번만 정산해요.
function settleCredits() {
  const b = S.bill;
  if (!b?.reserved) return;
  const ids = Object.keys(b.reserved).filter((id) => { const j = S.jobs?.[id]; return !j || JOB_END.includes(j.status); });
  if (!ids.length) return;
  const at = nowIso();
  set((s) => {
    for (const id of ids) {
      const amt = s.bill.reserved[id] || 0;
      delete s.bill.reserved[id];
      if (s.bill.settled[id]) continue;
      const j = s.jobs?.[id];
      let charged = 0;
      let settle = 'refund';
      if (j && ['done', 'partial'].includes(j.status)) { charged = amt; settle = 'full'; }
      else if (j && j.status === 'stopped') { charged = Math.min(amt, Math.ceil((amt * (j.step || 0)) / Math.max(1, j.stepsN || 1))); settle = charged ? 'partial' : 'refund'; }
      const fromBase = Math.min(charged, baseLeft(s.bill));
      s.bill.credits.used += fromBase;
      s.bill.credits.extra = Math.max(0, s.bill.credits.extra - (charged - fromBase));
      s.bill.settled[id] = at;
      const pr = j?.projectId && s.projects?.[j.projectId];
      s.bill.ledger.unshift({ id: uid('lg'), at, kind: 'use', jobId: id, agent: j?.agent || 'master', task: (j && (j.key === 'create' ? `광고 이미지 ${(j.params?.idx || [0, 1, 2, 3, 4]).length}종 생성` : CREDIT_TASK[j.key])) || j?.title || '업무', title: j?.title || '', wsId: pr?.wsId || null, ws: (pr?.wsId && wsById(pr.wsId)?.name) || pr?.brand || '', product: pr?.product || '', projectId: pr?.id || null, project: pr?.title || '', reserved: amt, charged, jobStatus: j?.status || 'failed', settle });
      if (j) {
        j.credit = { ...(j.credit || {}), state: 'settled', charged, settle };
        j.log.push({ at, t: settle === 'full' ? `크레딧 ${fmtCr(charged)} 정산` : settle === 'partial' ? `크레딧 ${fmtCr(charged)} 정산 · 남은 ${fmtCr(amt - charged)} 반환` : `크레딧 ${fmtCr(amt)} 반환 · ${j.status === 'failed' ? '오류로 멈춰서 차감하지 않았어요' : '시작 전에 멈춰서 차감하지 않았어요'}`, s: 'done' });
      }
    }
    const keys = Object.keys(s.bill.settled);
    if (keys.length > 600) keys.slice(0, keys.length - 600).forEach((k) => delete s.bill.settled[k]);
  });
  saveBilling(S.bill);
}
setInterval(() => { try { settleCredits(); } catch (e) { /* noop */ } }, 1000);
const creditWaiting = (convId) => Object.values(S.jobs || {}).filter((j) => j.status === 'queued' && j.waitKind === 'credit' && (!convId || j.convId === convId));
// 크레딧이 모자랄 때: 무료 · 유료 · 추가 결제 한도 초과를 나눠서 알려 드려요 (대화마다 카드 하나)
const creditAsking = new Set();
async function askCredit(convId, { kind, projectId }) {
  const c = conv(S, convId);
  if (!c || creditAsking.has(convId)) return;
  if (c.messages.some((m) => m.type === 'credit' && m.status === 'pending')) return;
  creditAsking.add(convId);
  try {
    const waiting = creditWaiting(convId);
    if (!waiting.length) return;
    const b = S.bill;
    const first = waiting[0];
    const t = first.title;
    const tt = `'${t}'${josa(t.replace(/[^가-힣a-zA-Z0-9]+$/, '') || t, '을', '를').slice(-1)}`;
    const text = kind === 'free'
      ? (available(b) <= 0 ? '이번 달 무료 크레딧을 모두 사용했어요. 더 많은 업무를 맡기고 싶다면 플랜을 업그레이드해 주세요.' : `이번 달 무료 크레딧이 ${fmtCr(available(b))} 크레딧 남아서 ${tt} 시작할 수 없어요. 더 많은 업무를 맡기고 싶다면 플랜을 업그레이드해 주세요. 남은 크레딧으로 할 수 있는 업무는 계속 진행해요.`)
      : kind === 'cap'
        ? `${tt} 마치려면 크레딧을 더 사야 하는데, 이번 달 추가 결제 한도(월 ${won(wk(convId).extraCap)})를 넘어서 이 업무만 멈췄어요. 이번만 추가 구매를 승인해 주시면 이어서 할게요.`
        : `${tt} 마치려면 크레딧이 조금 더 필요해요. 다른 에이전트들은 가능한 업무를 계속 진행하고 있을게요.`;
    await say(convId, { text }, 700);
    const mid = addMsg(convId, { from: 'abloo', type: 'credit', kind, projectId: projectId || null, status: 'pending' });
    notify('action', convId, null, kind === 'free' ? '무료 크레딧이 부족해요' : kind === 'cap' ? '추가 결제 한도를 넘었어요' : '크레딧이 부족해요', `${waiting.length}개 업무가 크레딧을 기다려요`, { msgId: mid });
  } finally {
    creditAsking.delete(convId);
  }
}
// 동시 실행 한도: 새로 맡긴 업무가 기존 업무 때문에 기다릴 때 한 번 알려요 (업그레이드를 강요하지 않아요)
let slotAskAt = 0;
async function askSlots(convId, { agent, kind }) {
  if (Date.now() - slotAskAt < 60000) return;
  slotAskAt = Date.now();
  const p = planOf(S);
  const a = AGENTS[agent];
  const k = a?.ko || a?.name || '';
  const iga = `${a?.name || '에이전트'}${josa(k, '이', '가').slice(k.length)}`;
  const text = kind === 'total'
    ? `에이전트 팀이 동시에 처리할 수 있는 업무(전체 ${p.total}개)를 모두 진행하고 있어요. 새로 맡겨주신 업무는 기존 작업이 끝나는 대로 시작할게요.`
    : `${iga} 동시에 처리할 수 있는 업무를 모두 진행하고 있어요. 새로 맡겨주신 업무는 기존 작업이 끝나는 대로 시작할게요.`;
  await say(convId, { text }, 600);
  addMsg(convId, { from: 'abloo', type: 'slots', agent, kind, status: 'pending' });
}
// 크레딧이 채워지거나 플랜이 바뀌면: 기다리던 업무를 다시 확인해서 이어서 해요
async function afterCreditUp(why, convId0) {
  const before = creditWaiting().length + Object.values(S.jobs || {}).filter((j) => j.status === 'queued' && j.waitKind === 'slot').length;
  scheduleAll();
  const resumed = before - (creditWaiting().length + Object.values(S.jobs || {}).filter((j) => j.status === 'queued' && j.waitKind === 'slot').length);
  const convId = convId0 || threadOf('u1');
  set((s) => { for (const c of s.conversations) for (const m of c.messages) if (m.type === 'credit' && m.status === 'pending' && !Object.values(s.jobs || {}).some((j) => j.convId === c.id && j.status === 'queued' && j.waitKind === 'credit')) m.status = 'resolved'; });
  if (!why) return;
  await say(convId, { text: `${why}${resumed > 0 ? ` 기다리던 업무 ${resumed}개를 바로 이어서 시작할게요.` : creditWaiting().length ? ` 아직 크레딧을 기다리는 업무가 ${creditWaiting().length}개 있어요.` : ''}` }, 500);
}
// 예상 사용량 — Master AI가 업무를 나눈 뒤 에이전트별로 묶어서 보여 줘요
const EST_ORDER = ['cloud', 'bloom', 'flow', 'block', 'shield', 'scout'];
function estimateOf(jobs) {
  const by = {};
  for (const j of jobs) {
    const cr = jobCredit(j);
    const a = j.agent;
    by[a] = by[a] || { agent: a, credits: 0, tasks: [] };
    by[a].credits += cr;
    const t = j.key === 'create' ? `광고 이미지 ${(j.params?.idx || [0, 1, 2, 3, 4]).length}종` : CREDIT_TASK[j.key] || j.title;
    if (!by[a].tasks.includes(t)) by[a].tasks.push(t);
  }
  const items = EST_ORDER.filter((a) => by[a]).map((a) => {
    const x = by[a];
    const imgs = x.tasks.filter((t) => /^광고 이미지/.test(t));
    const n = imgs.reduce((acc, t) => acc + Number((t.match(/(\d+)종/) || [0, 0])[1]), 0);
    const tasks = [...x.tasks.filter((t) => !/^광고 이미지/.test(t)), ...(n ? [`광고 이미지 ${n}종 제작`] : [])];
    return { agent: a, label: tasks.join(' · '), credits: x.credits };
  });
  return { items, total: items.reduce((a, x) => a + x.credits, 0) };
}
async function postEstimate(convId, jobs, { force } = {}) {
  const est = estimateOf(jobs);
  if (!est.total || (!force && est.total < 30)) return est;
  const avail = available(S.bill);
  const enough = avail >= est.total;
  addMsg(convId, { from: 'abloo', type: 'credit_est', items: est.items, total: est.total, balance: avail, plan: S.bill.plan });
  await say(convId, { text: enough ? '보유한 크레딧 안에서 진행할 수 있어요. 바로 시작할게요.' : S.bill.plan === 'free' ? `이번 달 무료 크레딧(${fmtCr(avail)})으로는 일부만 진행할 수 있어요. 남은 크레딧 안에서 먼저 진행하고, 부족해지면 알려 드릴게요.` : `보유 크레딧(${fmtCr(avail)})이 예상 사용량보다 적어요. 가능한 업무부터 진행하고, 부족해지면 알려 드릴게요.` }, 500);
  return est;
}
// 영상 · 상세페이지처럼 크레딧이 많이 드는 단독 제작 업무 — 제품의 프로젝트에 더해요
function ensureProjectFor(np, convId) {
  const live = activeProjectOf(np.id) || Object.values(S.projects || {}).find((p) => p.productId === np.id && p.kind === 'ops');
  if (live) return live.id;
  let id = null;
  set((s) => { id = opsProjectFor(s, { productId: np.id, wsId: np.ws, accountId: np.accountId, convId, createdAt: nowIso() }).id; });
  return id;
}
async function creditTaskFlow(convId, text, key) {
  let np = parseNewProduct(text) || (parseTargets(text, { ctxWs: lastWsOf(convId) }).products[0] && productById(parseTargets(text, { ctxWs: lastWsOf(convId) }).products[0]));
  const label = key === 'bloom_video' ? '광고 영상 1종' : '상세페이지';
  if (!np) {
    const options = PRODUCTS.slice(0, 6).map((p) => ({ id: p.id, label: `${p.brand} · ${p.name}`, sub: p.status === 'new' ? '신제품' : '판매 중' }));
    const v = await ask(convId, { type: 'question', text: `어떤 제품의 ${label}${key === 'bloom_video' ? '을' : '를'} 만들까요?`, options }, { kind: 'choice', options, hint: '목록에서 제품을 골라 주세요.' });
    if (v == null) return;
    np = productById(v);
  }
  const pid = ensureProjectFor(np, convId);
  const pr = S.projects[pid];
  const cost = CREDIT_COST[key];
  await say(convId, { text: `${np.name} ${label} 제작을 Bloom에게 맡길게요. ${fmtCr(cost)} 크레딧이 드는 업무라 시작 전에 예상 사용량을 정리했어요.` }, 800);
  const j = makeJob({ convId, projectId: pid, key, P: pr.params, ord: 60 });
  set((s) => { s.jobs[j.id] = j; s.projects[pid].jobs[`${key}_${j.id}`] = j.id; });
  await postEstimate(convId, [j], { force: true });
  addMsg(convId, { from: 'abloo', type: 'jobdone', jobId: j.id });
  scheduleAll();
}


// ---------- 성과 관리 ----------
const perfSet = (fn) => { set((s) => { s.perf = s.perf || loadPerf(); fn(s.perf, s); }); savePerf(S.perf); };
setTimeout(() => { try { madeCreatives(S); } catch (e) { /* noop */ } }, 0);
// 성과 개선 · 소재 제작 업무를 담당 에이전트에게 배정해요 (브리핑 추천 업무와 같은 방식)
function createTaskJob(t, by = 'u1', label = '성과 관리') {
  const np = t.productId ? productById(t.productId) : null;
  let pid = null;
  if (np) pid = ensureProjectFor(np, MAIN);
  else { const ws = wsById(t.wsId) || WORKSPACES[0]; set((s) => { pid = ws ? opsProjectFor(s, { productId: null, wsId: ws.id, accountId: ws.defaultAccount, convId: MAIN, createdAt: nowIso() }).id : envProjectFor(s).id; }); }
  const pr = S.projects[pid];
  const j = makeJob({ convId: MAIN, projectId: pid, key: t.key, title: t.title, params: t.params || null, P: pr?.params || {}, ord: 72, agent: t.agent });
  j.perfTask = t.sig || null;
  jlog(j, `${label} · ${nameOf(by)}님이 맡김`, 'user');
  set((s) => { s.jobs[j.id] = j; s.projects[pid].jobs[`perf_${j.id}`] = j.id; });
  return j;
}

// ---------- 업무 루틴 · 일일 브리핑 ----------
// 설정한 업무 시작 · 퇴근 시간에 KRILL이 먼저 브리핑을 보내요. 같은 날짜 · 종류의 브리핑은 한 번만 보내요.
const routineSet = (fn) => { set((s) => { s.routine = s.routine || loadRoutine(); fn(s.routine, s); }); saveRoutine(S.routine); };
const briefSet = (fn) => { set((s) => { s.brief = s.brief || loadBriefs(); fn(s.brief, s); }); saveBriefs(S.brief); };
function offHoldOf(s) { return !!s.routine && !s.routine.offHours && isOffHours(s.routine, s.brief?.offSim); }
const KIND_KO = { morning: '아침 브리핑', evening: '퇴근 브리핑' };

// 업무 시간 외 자율 실행이 꺼져 있으면 진행 중인 업무를 안전한 지점에서 멈추고, 업무 시간이 되면 이어서 해요
function applyOffHours() {
  const off = offHoldOf(S);
  const jobs = Object.values(S.jobs || {});
  if (off) {
    const live = jobs.filter((j) => JOB_LIVE.includes(j.status) && j.agent !== 'shield' && !j.draftId && !j.pauseReq && !j.offOk);
    if (!live.length) return 0;
    set((s) => { live.forEach((j0) => { const j = s.jobs[j0.id]; j.pauseReq = true; j.offPaused = true; jlog(j, '업무 시간 외 · 지금 단계를 마치고 멈춰요', 'wait'); }); });
    return live.length;
  }
  const back = jobs.filter((j) => j.offPaused && (j.status === 'paused' || j.pauseReq));
  if (!back.length) return 0;
  set((s) => {
    back.forEach((j0) => {
      const j = s.jobs[j0.id];
      j.offPaused = false;
      if (j.status === 'paused') { j.status = 'queued'; j.action = '업무 시간이 돼서 이어서 할 순서를 기다리는 중'; } else j.pauseReq = false;
      jlog(j, '업무 시간 · 멈춘 지점부터 이어서 진행', 'done');
    });
  });
  scheduleAll();
  return back.length;
}

function deliverBrief(kind, { manual = false } = {}) {
  const r = S.routine || loadRoutine();
  const plan = briefPlan(S.bill?.plan);
  const b = makeBrief(S, { kind, routine: r, store: S.brief || loadBriefs(), planId: S.bill?.plan || 'free', now: new Date(), manual });
  // 전달 채널: 기본은 KRILL 채팅, 외부 채널은 플러그인이 연결되고 발송 권한이 있을 때만 (Team 플랜)
  const chans = [{ id: 'chat', ok: true }];
  const cards = [];
  for (const ch of (r.channels || []).filter((c) => c !== 'chat')) {
    const meta = CHANNELS.find((x) => x.id === ch);
    if (!meta) continue;
    const conn = usableConn(S.plug, meta.plugin, {});
    if (!plan.external) { chans.push({ id: ch, ok: false, why: 'Team 플랜에서 외부 채널로 보낼 수 있어요' }); continue; }
    if (!conn) { chans.push({ id: ch, ok: false, why: `${meta.label} 연결이 필요해요` }); cards.push({ pluginId: meta.plugin, perm: 'exec', missingPerm: false }); continue; }
    if (!canUse(conn, 'exec')) { chans.push({ id: ch, ok: false, why: `${meta.label} 발송 권한이 꺼져 있어요` }); cards.push({ pluginId: meta.plugin, perm: 'exec', missingPerm: true }); continue; }
    chans.push({ id: ch, ok: true, to: conn.account, note: b.wsIds.length > 1 ? '업체별 비용 정보는 빼고 요약만 보냈어요' : '' });
  }
  b.delivery = { channels: chans, status: 'delivered' };
  const dKey = `${b.dateKey}:${kind}`;
  briefSet((x) => { x.items.unshift(b); if (!manual) x.done[dKey] = b.id; });
  addMsg(MAIN, { from: 'abloo', type: 'brief', briefId: b.id, kind });
  const sent = chans.filter((c) => c.id !== 'chat' && c.ok);
  if (sent.length) {
    plugSet((p) => {
      sent.forEach((c) => {
        const meta = CHANNELS.find((x) => x.id === c.id);
        const conn = usableConn(p, meta.plugin, {});
        p.uses.unshift({ id: uid('pu'), at: nowIso(), pluginId: meta.plugin, connId: conn?.id || null, agent: 'flow', jobId: null, act: `${KIND_KO[kind]} 전달`, perm: 'exec', projectId: null, projectTitle: KIND_KO[kind], wsId: null, n: 1, ok: true, sent: true });
      });
    });
    sys(MAIN, `${josa(KIND_KO[kind], '을', '를')} ${sent.map((c) => CHANNELS.find((x) => x.id === c.id).label).join(' · ')}에도 보냈어요${sent.some((c) => c.note) ? ' · 업체별 비용 정보는 빼고 요약만 보냈어요' : ''}`);
  }
  cards.forEach((c) => askPlugin(MAIN, { pluginId: c.pluginId, perm: c.perm, missingPerm: c.missingPerm, required: false }));
  notify('done', MAIN, null, `${josa(KIND_KO[kind], '이', '가')} 도착했어요`, kind === 'morning' ? `추천 업무 ${b.tasks.length}개 · 인사이트 ${b.insights.length}개` : `완료한 업무 ${b.impact.done}개 · 오늘 광고 ROAS ${b.perfToday.total.roas}%`, { briefId: b.id });
  return b.id;
}

let briefBusy = false;
function briefTick() {
  if (briefBusy || !S.prefs?.onbDone || !S.routine) return;
  briefBusy = true;
  try {
    applyOffHours();
    dueBriefs(S.routine, S.brief?.done).forEach((d) => deliverBrief(d.kind));
  } finally { briefBusy = false; }
}
setTimeout(() => { try { briefTick(); } catch (e) { /* noop */ } }, 1500);
setInterval(() => { try { briefTick(); } catch (e) { /* noop */ } }, 15000);

// 중요 이슈: Shield가 먼저 확인하고 해결할 수 있으면 해결해요. 사용자 판단이 필요할 때만 물어봐요.
const ISSUE_KINDS = ['spend', 'account', 'policy', 'abnormal', 'drop', 'payment', 'automation'];
function issueOf(kind, s) {
  const r = s.routine || ROUTINE_DEFAULT;
  const wsIds = (r.targets === 'all' || !Array.isArray(r.targets) ? WORKSPACES.map((w) => w.id) : r.targets).slice(0, Math.max(1, planOf(s).ws || 1));
  const ws = wsById(wsIds[(s.brief?.issueN || 0) % wsIds.length]) || WORKSPACES[0];
  const cp = (s.campaigns || []).find((c) => c.status === 'active') || { name: '운영 중인 캠페인' };
  const cap = ws.budget?.autoCap || 100000;
  const M = {
    spend: { title: '광고비 과다 지출', body: `${ws.name}의 오늘 광고비가 자동 집행 한도(일 ${won(cap)})의 92%에 도달했어요.`, auto: '추가 증액과 새 광고 활성화를 멈췄어요. 이미 집행 중인 광고는 승인된 운영 규칙대로 유지해요.', need: false },
    account: { title: '광고 계정 연결 오류', body: `${ws.name} Meta 광고 계정의 연결이 만료돼 성과 데이터를 받지 못하고 있어요.`, auto: '세 번 다시 시도했지만 계정 소유자의 재인증이 필요해요. 그동안 이 계정의 새 업무는 기다리고 다른 업체 업무는 계속해요.', need: true, actions: [{ id: 'reconnect', label: '광고 계정 다시 연결' }, { id: 'later', label: '나중에 하기' }] },
    policy: { title: '광고 정책 위반 위험', body: `${ws.name} 신규 소재 문구에 효능을 단정하는 표현이 있어 광고 심사에서 거절될 수 있어요.`, auto: 'Bloom에게 문구 수정을 요청해 업체 가이드에 맞는 표현으로 바꿨어요. 수정본은 Shield 검수를 다시 통과했어요.', need: false },
    abnormal: { title: '비정상적인 광고 집행', body: `'${cp.name}'에서 30분 동안 노출은 늘었지만 클릭이 0건이에요. 랜딩 페이지 오류일 수 있어요.`, auto: '광고비가 새지 않게 해당 광고 세트를 일시중지했어요. 다시 켤지 정해 주세요.', need: true, actions: [{ id: 'keep', label: '일시중지 유지' }, { id: 'resume', label: '다시 켜기' }] },
    drop: { title: '급격한 성과 하락', body: `${ws.name}의 최근 3시간 ROAS가 전일 같은 시간대보다 41% 낮아요.`, auto: '기존 운영 목표 범위라 Cloud에게 원인 분석을 맡겼어요. 결과는 퇴근 브리핑에 함께 정리할게요.', need: false },
    payment: { title: '추가 결제 및 권한 확인 필요', body: '대기 중인 업무에 필요한 크레딧이 남은 크레딧보다 많아요.', auto: '설정한 추가 비용 한도 밖이라 결제하지 않고 해당 업무만 기다리게 했어요.', need: true, actions: [{ id: 'billing', label: '플랜 및 사용량 보기' }, { id: 'later', label: '나중에 하기' }] },
    automation: { title: '자동화 실행 실패', body: '주간 성과 리포트를 Google Sheets에 저장하는 중 오류가 났어요.', auto: 'Flow가 한 번 더 시도해서 저장을 마쳤어요. 같은 오류가 반복되면 알려 드릴게요.', need: false },
  };
  return { kind, wsId: ws.id, ws: ws.name, ...M[kind] };
}

export function briefById(state, id) { return (state.brief?.items || []).find((b) => b.id === id) || null; }
export const briefUnread = (state) => (state.brief?.items || []).filter((b) => !b.read).length;
export const offHoursNow = (state) => isOffHours(state.routine, state.brief?.offSim);

// ---------- 플러그인 (Mock) ----------
// 에이전트는 연결된 플러그인을 승인된 권한 안에서 확인 없이 써요. 연결 · 새 권한이 필요할 때만 물어봐요.
// 업무의 업체 전용 계정 → 팀 공용 → 개인용 순서로 고르고, 다른 업체 계정은 쓰지 않아요.
const plugSet = (fn) => { set((s) => { s.plug = s.plug || { conns: {}, uses: [], done: {} }; fn(s.plug, s); }); savePlugins(S.plug); };
const plog = (j, t, s, p) => { j.log.push({ at: nowIso(), t, s, p }); };
function plugCtx(j) {
  const pr = j.projectId && S.projects?.[j.projectId];
  return { wsId: pr?.wsId || null, userId: ownerOf(j.convId), product: pr?.product || j.params?.product || '', brand: pr?.brand || '', cat: pr?.params?.cat || '' };
}
const pluginStepOf = (e, pl) => ({ act: `${pl.name} · ${e.act} 중`, ms: e.ms || 1500, plugin: e.p, perm: e.perm, pact: e.act, required: !!e.required, once: !!e.once, log: `${pl.name} · ${e.act}` });
// 업무를 시작할 때: 쓸 수 있는 플러그인 단계를 넣고, 연결 안 된 권장 플러그인은 건너뛰어요. 필수는 그 단계에서 기다려요.
function preparePlugins(id) {
  const j = S.jobs?.[id];
  if (!j || j.plugReady) return;
  const entries = j.step > 0 ? [] : JOB_PLUGINS[j.key] || [];
  const ctx = plugCtx(j);
  const head = [];
  const tail = [];
  const notes = [];
  const missed = [];
  for (const e of entries) {
    const pl = PLUGIN_BY[e.p];
    const conn = usableConn(S.plug, e.p, ctx);
    if (e.required || canUse(conn, e.perm)) (e.at === 'end' ? tail : head).push(pluginStepOf(e, pl));
    else if (e.ask) { missed.push(e.p); notes.push([conn ? `${pl.name} ${PERM_META[e.perm].label} 권한이 꺼져 있어 '${e.act}' 없이 진행` : `${pl.name} 연결 안 됨 · '${e.act}' 없이 진행`, e.p]); }
  }
  jpatch(id, (x) => {
    x.plugReady = true;
    x.plugMissed = missed;
    if (head.length || tail.length) { x.steps = [...head, ...stepsOf(x), ...tail]; x.stepsN = x.steps.length; }
    notes.forEach(([t, p]) => plog(x, t, 'skip', p));
  });
}
// 아직 지나지 않은 필수 플러그인 단계가 쓸 수 없는 상태인지
function pluginBlock(s, j) {
  const pr = j.projectId && s.projects?.[j.projectId];
  const req = j.plugReady ? (j.steps || []).slice(j.step).filter((x) => x.plugin && x.required).map((x) => ({ p: x.plugin, perm: x.perm })) : (JOB_PLUGINS[j.key] || []).filter((e) => e.required);
  for (const r of req) {
    if (pr?.plugSkip?.[r.p]) return { skip: r.p };
    const conn = usableConn(s.plug, r.p, { wsId: pr?.wsId || null, userId: ownerOf(j.convId) });
    if (!canUse(conn, r.perm)) return { p: r.p, perm: r.perm, conn };
  }
  return null;
}
const plugWhy = (pb) => { const pl = PLUGIN_BY[pb.p]; return pb.conn ? `${pl.name} ${PERM_META[pb.perm].label} 권한 승인을 기다려요` : `${pj(pl, '이', '가')} 연결되기를 기다려요`; };
// 플러그인 단계 직전: 연결 · 권한 확인 → 오류면 자동 복구 → 중복 실행 방지
async function pluginGate(id, st) {
  const j = S.jobs[id];
  const pl = PLUGIN_BY[st.plugin];
  const ctx = plugCtx(j);
  const pr = j.projectId && S.projects[j.projectId];
  const conn = usableConn(S.plug, st.plugin, ctx);
  if (!canUse(conn, st.perm)) {
    const why = conn ? `${pl.name} ${PERM_META[st.perm].label} 권한이 없어요` : `${pl.name} 연결이 없어요`;
    if (st.required) {
      if (pr?.plugSkip?.[st.plugin]) {
        jpatch(id, (x) => { x.status = 'stopped'; x.pluginNow = null; x.finishedAt = nowIso(); x.action = `${pl.name} 없이 진행하기로 해서 건너뛰었어요`; plog(x, `${why} · 연결 없이 진행하기로 해서 이 업무는 건너뜀`, 'skip', st.plugin); });
        scheduleAll();
        return 'stop';
      }
      jpatch(id, (x) => { x.status = 'queued'; x.pluginNow = null; x.waitReason = `${plugWhy({ p: st.plugin, perm: st.perm, conn })} · 연결되면 바로 이어서 해요`; x.waitKind = 'plugin'; x.waitFor = x.agent; x.action = x.waitReason; plog(x, `${why} · 이 업무만 기다리고 다른 업무는 계속해요`, 'wait', st.plugin); });
      askPlugin(j.convId, { pluginId: st.plugin, projectId: j.projectId, wsId: ctx.wsId, perm: st.perm, required: true, missingPerm: !!conn });
      scheduleAll();
      return 'hold';
    }
    jpatch(id, (x) => { plog(x, `${why} · 이 단계는 건너뛰고 진행`, 'skip', st.plugin); });
    return 'skip';
  }
  if (conn.status === 'error') {
    jpatch(id, (x) => { x.pluginNow = st.plugin; x.plugConn = conn.id; x.action = `${pl.name} 연결 오류 · 자동으로 다시 연결하는 중`; plog(x, `${pl.name} 연결 오류 · 자동 복구 시도`, 'warn', st.plugin); });
    if (!(await waitMs(id, 1600))) return 'stop';
    plugSet((p) => { const c = p.conns[conn.id]; if (c && c.status === 'error') { c.status = 'connected'; c.recoveredAt = nowIso(); } });
    jpatch(id, (x) => { plog(x, `${pl.name} 자동 복구 완료 · 이어서 진행`, 'run', st.plugin); });
  }
  if (st.once && S.plug.done?.[`${j.projectId || id}|${st.plugin}|${st.pact}`]) {
    jpatch(id, (x) => { plog(x, `이미 ${pl.name}에 반영한 결과라 다시 보내지 않았어요 · 중복 방지`, 'skip', st.plugin); });
    return 'skip';
  }
  return 'go';
}
// 플러그인 단계를 마치면 사용 이력을 남겨요 (어느 업체 · 프로젝트에서 어떤 계정을 썼는지)
function recordPluginUse(id, st, conn) {
  const j = S.jobs[id];
  const pl = PLUGIN_BY[st.plugin];
  const ctx = plugCtx(j);
  const pr = j.projectId && S.projects[j.projectId];
  const res = j.pluginLive?.pluginId === st.plugin ? j.pluginLive : PLUGIN_TRANSPORT.mock.run(st.plugin, st.perm, ctx);
  const at = nowIso();
  plugSet((p) => {
    p.uses.unshift({ id: uid('pu'), at, pluginId: st.plugin, connId: conn.id, agent: j.agent, jobId: id, act: st.pact, perm: st.perm, projectId: j.projectId || null, projectTitle: pr?.title || j.title, wsId: ctx.wsId, n: res.items.length, ok: true, sent: !!res.sent });
    p.uses = p.uses.slice(0, 120);
    if (p.conns[conn.id]) p.conns[conn.id].lastUsedAt = at;
    if (st.once) p.done[`${j.projectId || id}|${st.plugin}|${st.pact}`] = at;
  });
  const ws = ctx.wsId && wsById(ctx.wsId);
  jpatch(id, (x) => {
    x.pluginNow = null;
    x.plugins = [...(x.plugins || []).filter((u) => !(u.pluginId === st.plugin && u.act === st.pact)), { pluginId: st.plugin, connId: conn.id, account: conn.account, scope: conn.scope, scopeText: scopeLabel(conn, ws?.name), perm: st.perm, act: st.pact, op: res.op, items: res.items, unit: res.unit, sent: !!res.sent, at }];
    plog(x, `${pl.name} · ${st.pact} · ${res.unit} ${res.items.length}개 (${PERM_META[st.perm].label} · ${scopeLabel(conn, ws?.name)})`, 'done', st.plugin);
  });
}
// 연결이나 권한이 필요할 때 채팅에서 바로 연결할 수 있는 카드를 보여 줘요 (같은 카드는 한 번만)
const plugAsking = new Set();
async function askPlugin(convId, { pluginId, projectId, wsId, perm = 'read', required, missingPerm }) {
  const pl = PLUGIN_BY[pluginId];
  const pr = projectId && S.projects?.[projectId];
  const cardWs = pl.scope === 'team' ? null : wsId || null;
  const key = `${convId}|${pluginId}|${cardWs || ''}`;
  const c = conv(S, convId);
  if (!pl || !c || plugAsking.has(key) || pr?.plugSkip?.[pluginId]) return;
  if (c.messages.some((m) => m.type === 'plugin' && m.pluginId === pluginId && (m.wsId || null) === cardWs && m.status === 'pending')) return;
  plugAsking.add(key);
  try {
    if (pr?.quiet) {
      sys(convId, `${pr.product} · ${pl.name} ${missingPerm ? `${PERM_META[perm].label} 권한 없음` : '연결 안 됨'} · ${required ? '이 업무만 연결을 기다리고 나머지는 계속해요' : '연결 없이 먼저 진행해요'}`);
      if (required) notify('action', convId, null, `${pj(pl, '이', '가')} 필요해요`, `${pr.product} · ${pl.purpose}`, { projectId });
      return;
    }
    const text = missingPerm
      ? `${pl.name}은 연결돼 있지만 ${PERM_META[perm].label} 권한이 꺼져 있어요. ${required ? '이 업무만 권한을 기다리고, 나머지 업무는 계속 진행해요.' : '권한이 없으면 이 단계는 건너뛰고 진행해요.'}`
      : pl.ask?.say || `${pj(pl, '을', '를')} 연결하면 ${pl.purpose}에 쓸 수 있어요. 연결하지 않아도 나머지 업무는 계속 진행해요.`;
    await say(convId, { text }, 700);
    const mid = addMsg(convId, { from: 'abloo', type: 'plugin', pluginId, projectId: projectId || null, wsId: cardWs, perm, required: !!required, missingPerm: !!missingPerm, status: 'pending' });
    notify('action', convId, null, required ? `${pl.name} 연결이 필요해요` : `${pj(pl, '을', '를')} 연결하면 이어서 활용해요`, pr ? pr.title : pl.purpose, { msgId: mid });
  } finally {
    plugAsking.delete(key);
  }
}
// 프로젝트를 시작할 때 Master AI가 필요한 플러그인을 판단해요 — 필수(공유)를 먼저, 권장은 그다음
async function askMissingPlugins(pid) {
  const pr = S.projects?.[pid];
  if (!pr) return;
  const keys = [...new Set(Object.values(pr.jobs).map((id) => S.jobs[id]?.key).filter(Boolean))];
  const need = [];
  for (const k of keys) {
    for (const e of JOB_PLUGINS[k] || []) {
      if (!(e.ask || e.required) || need.some((n) => n.p === e.p)) continue;
      const conn = usableConn(S.plug, e.p, { wsId: pr.wsId, userId: ownerOf(pr.convId) });
      if (!canUse(conn, e.perm)) need.push({ ...e, conn });
    }
  }
  need.sort((a, b) => (b.required ? 1 : 0) - (a.required ? 1 : 0));
  for (const e of need) await askPlugin(pr.convId, { pluginId: e.p, projectId: pid, wsId: pr.wsId, perm: e.perm, required: !!e.required, missingPerm: !!e.conn });
}
// 연결이 늦게 끝났을 때: 연결 없이 지나간 단계를 담당 에이전트가 보완해요 (같은 보완은 한 번만)
function makeCatchups(pid, pluginId) {
  const pr = S.projects?.[pid];
  if (!pr) return [];
  const missed = Object.values(pr.jobs).map((id) => S.jobs[id]).filter((j) => j && (j.plugMissed || []).includes(pluginId) && ['done', 'partial'].includes(j.status));
  if (!missed.length) return [];
  const byAgent = {};
  missed.forEach((j) => { (byAgent[j.agent] = byAgent[j.agent] || []).push(j); });
  const pl = PLUGIN_BY[pluginId];
  const made = [];
  set((s) => {
    for (const [ag, list] of Object.entries(byAgent)) {
      const src = list[0];
      const e = (JOB_PLUGINS[src.key] || []).find((x) => x.p === pluginId);
      if (!e || s.projects[pid].jobs[`catch_${pluginId}_${ag}`]) continue;
      const j = makeJob({ convId: pr.convId, projectId: pid, key: 'plugin_catchup', title: `${pj(pl, '으로', '로')} 보완 · ${e.act}`, params: { label: `${e.act} 보완`, sub: `${pl.name} · 연결 뒤 이어서 진행`, evidence: pl.name }, P: pr.params, ord: 95, agent: ag });
      j.tool = src.tool;
      j.tab = src.tab;
      j.steps = [pluginStepOf(e, pl), ...j.steps];
      j.stepsN = j.steps.length;
      j.plugReady = true;
      s.jobs[j.id] = j;
      s.projects[pid].jobs[`catch_${pluginId}_${ag}`] = j.id;
      list.forEach((x) => { s.jobs[x.id].plugMissed = (s.jobs[x.id].plugMissed || []).filter((p) => p !== pluginId); });
      made.push(j.id);
    }
  });
  return made;
}
// 연결이 끝나면 기다리던 업무를 다시 요청하지 않아도 이어서 해요
async function resumeAfterConnect(pluginId, { convId, projectId, perm } = {}) {
  const pl = PLUGIN_BY[pluginId];
  const done = perm ? `${pl.name} ${PERM_META[perm].label} 권한을 켰어요.` : `${pj(pl, '을', '를')} 연결했어요.`;
  const waiting = Object.values(S.jobs || {}).filter((j) => j.status === 'queued' && j.waitKind === 'plugin' && (j.steps || []).slice(j.step).some((x) => x.plugin === pluginId));
  const upcoming = projectId ? Object.values(S.projects?.[projectId]?.jobs || {}).map((id) => S.jobs[id]).filter((j) => j && !j.plugReady && !JOB_END.includes(j.status) && (JOB_PLUGINS[j.key] || []).some((e) => e.p === pluginId)) : [];
  const caught = projectId ? makeCatchups(projectId, pluginId) : [];
  scheduleAll();
  if (!convId) return;
  const ids = (list) => [...new Set(list.map((j) => j.agent))];
  const names = (list) => ids(list).map(agentName).join(' · ');
  const iga = (list) => { const a = AGENTS[ids(list).slice(-1)[0]] || AGENTS.master; const k = a.ko || a.name; return `${names(list)}${josa(k, '이', '가').slice(k.length)}`; };
  const catchJobs = caught.map((id) => S.jobs[id]).filter(Boolean);
  let text;
  if (waiting.length) text = `${done} 기다리던 ${names(waiting)}의 업무를 바로 이어서 할게요.`;
  else if (catchJobs.length) text = `${done} 연결 없이 지나간 단계는 ${iga(catchJobs)} ${pj(pl, '으로', '로')} 보완할게요. 다른 결과는 그대로예요.`;
  else if (upcoming.length) text = `${done} ${iga(upcoming)} 다음 단계에서 바로 활용할게요.`;
  else text = `${done} 앞으로 맡기는 업무에서 필요한 에이전트가 알아서 활용해요.`;
  await say(convId, { text }, 600);
}
function agentName(k) { return AGENTS[k]?.name || k; }
const paramsOf = (j) => ({ ...((j.projectId && S.projects?.[j.projectId]?.params) || {}), ...(j.params || {}) });
// 함수 선언 — 초기화(예시 데이터 만들기) 중에도 써요. 상태가 아직 없으면 Free로 봐요.
export function planOf(state) { return planDef(state?.bill?.plan); }
function curPlan() { try { return planOf(S); } catch (e) { return planDef('free'); } }
// 업무가 에이전트의 자리(동시 실행 한도)를 차지하는지 — 일시정지하면 자리를 내주고, 재개하면 자리가 날 때 이어서 해요
export const occupies = (j) => ['running', 'reviewing', 'user_control'].includes(j.status);
export const busyOf = (state, agent) => Object.values(state.jobs || {}).filter((j) => j.agent === agent && occupies(j)).length;
const stepsOf = (j) => j.steps || buildSteps(j.key, paramsOf(j), j.params || {});

function makeJob({ convId, projectId, key, params, status = 'queued', title, opportunityId, P, ord = 0, agent }) {
  const sc = JOB_SCRIPTS[key];
  const id = uid('jb');
  const at = nowIso();
  const steps = buildSteps(key, P || {}, params || {});
  const ag = agent || sc.agent;
  return {
    id, key, group: groupOfKey(key), ord, convId, projectId, opportunityId: opportunityId || null, agent: ag, tool: sc.tool, tab: sc.tab, title: title || sc.title, goal: sc.goal, doneWhen: sc.doneWhen, stage: sc.stage,
    status, waitReason: null, waitKind: null, waitFor: null, deps: [], step: 0, steps, stepsN: steps.length, action: '시작 대기', pauseReq: false, takeReq: false, revalidate: false,
    log: [{ at, t: `${agentName(ag)}에게 배정`, s: 'wait' }], artifacts: [], evidence: [], edits: [], createdAt: at, updatedAt: at, startedAt: null, finishedAt: null, params: params || null,
  };
}

// 모든 프로젝트의 대기 업무를 살펴서, 선행 업무가 끝났고 에이전트 자리가 남아 있으면 바로 시작해요.
// 자리가 모자라면 업체 · 프로젝트별로 고르게 나눠요 (한 업체가 에이전트를 독점하지 않게).
// 광고 계정이 필요한 외부 실행(광고 생성 · 활성화)만 계정 상태를 기다리고, 나머지 업무는 계속해요.
const EXTERNAL = ['block', 'block_live', 'block_more'];
function scheduleAll() {
  const toStart = [];
  const gatesToAsk = [];
  const connectAsk = [];
  const plugAsk = [];
  const creditAsk = [];
  const slotAsk = [];
  const autoBought = [];
  set((s) => {
    if (!s.jobs) return;
    const base = planOf(s).slots;
    // 플랜의 에이전트별 한도와 전체 한도를 함께 적용해요
    const totalCap = planOf(s).total || 99;
    // 실행 슬롯 부족 테스트: 에이전트별 동시 실행 한도를 잠시 낮춰요
    const capOfJob = () => (s.simCap ? Math.min(base, s.simCap) : base);
    const busy = {};
    const busyW = {};
    const busyP = {};
    let totalBusy = 0;
    const wsOf = (j) => s.projects?.[j.projectId]?.wsId || 'none';
    for (const j of Object.values(s.jobs)) {
      if (!occupies(j)) continue;
      if (!j.driven) totalBusy += 1;
      busy[j.agent] = (busy[j.agent] || 0) + 1;
      busyW[`${j.agent}|${wsOf(j)}`] = (busyW[`${j.agent}|${wsOf(j)}`] || 0) + 1;
      busyP[`${j.agent}|${j.projectId}`] = (busyP[`${j.agent}|${j.projectId}`] || 0) + 1;
    }
    const q = Object.values(s.jobs)
      .filter((j) => j.status === 'queued' && !j.driven && !['planning', 'stopped'].includes(s.projects?.[j.projectId]?.status))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : (a.ord || 0) - (b.ord || 0)));
    const at = nowIso();
    const ready = [];
    const hold = (j, why, kind, who) => { if (j.waitReason !== why) { j.waitReason = why; j.waitKind = kind; j.waitFor = who; j.action = why; j.updatedAt = at; } };
    // 업무 시간 외 자율 실행이 꺼져 있으면 새 업무는 다음 업무 시작 시간까지 기다려요 (Shield의 안전 모니터링은 계속해요)
    const offHold = offHoldOf(s);
    for (const j of q) {
      if (offHold && j.agent !== 'shield' && !j.offOk) {
        hold(j, `업무 시간 외라 다음 업무 시작 시간(${s.routine.start})에 이어서 해요`, 'offhours', 'master');
        continue;
      }
      const deps = j.deps.map((d) => s.jobs[d]).filter(Boolean);
      const broken = deps.find((d) => ['stopped', 'failed'].includes(d.status));
      if (broken) {
        j.status = 'stopped'; j.action = '선행 업무가 멈춰 시작하지 않았어요'; j.finishedAt = at; j.updatedAt = at;
        jlog(j, `${agentName(broken.agent)} 업무 중단으로 시작하지 않음`, 'skip');
        continue;
      }
      const open = deps.find((d) => !['done', 'partial'].includes(d.status));
      const pr = s.projects?.[j.projectId];
      if (!open && j.key === 'create' && pr?.mode === 'review' && pr.gates?.plan !== 'ok') {
        if (!pr.gates?.plan) { pr.gates = { ...(pr.gates || {}), plan: 'pending' }; gatesToAsk.push([pr.id, 'plan']); }
        hold(j, '기획 확정을 기다려요 · 사용자 확인', 'gate', 'master');
        continue;
      }
      if (open) {
        hold(j, open.status === 'paused' ? `${agentName(open.agent)}의 업무가 일시정지돼 기다려요` : open.status === 'user_control' ? `${agentName(open.agent)} 업무를 직접 제어하는 중이라 기다려요` : JOB_SCRIPTS[j.key].wait?.[open.group] || `${agentName(open.agent)}의 ${open.title}을 기다려요`, 'dep', open.agent);
        continue;
      }
      if (EXTERNAL.includes(j.key) && pr) {
        const acc = accountById(s, pr.accountId);
        const issue = accountIssue(acc);
        if (issue) {
          hold(j, `${acc?.name || '광고 계정'} ${issue} · 연결되면 바로 이어서 해요`, 'account', 'flow');
          if (!pr.connectAsked) { pr.connectAsked = true; connectAsk.push(pr.id); }
          continue;
        }
      }
      // 필수 플러그인(예: 팀원 공유의 Slack)이 없으면 이 업무만 기다려요. 연결하지 않기로 했으면 건너뛰어요.
      const pb = pluginBlock(s, j);
      if (pb?.skip) {
        j.status = 'stopped'; j.finishedAt = at; j.updatedAt = at; j.action = `${PLUGIN_BY[pb.skip].name} 없이 진행하기로 해서 건너뛰었어요`;
        j.log.push({ at, t: `${PLUGIN_BY[pb.skip].name} 연결 없이 진행하기로 해서 이 업무는 건너뜀`, s: 'skip', p: pb.skip });
        continue;
      }
      if (pb) {
        hold(j, `${plugWhy(pb)} · 연결되면 바로 이어서 해요`, 'plugin', j.agent);
        if (!plugAsk.some((x) => x.p === pb.p && x.convId === j.convId)) plugAsk.push({ ...pb, convId: j.convId, projectId: j.projectId, wsId: pr?.wsId || null });
        continue;
      }
      ready.push(j);
    }
    // 에이전트마다: 자리가 남은 만큼, 지금 덜 쓰고 있는 업체 · 프로젝트의 업무부터 시작해요
    const byAgent = {};
    ready.forEach((j) => { (byAgent[j.agent] = byAgent[j.agent] || []).push(j); });
    for (const [ag, list] of Object.entries(byAgent)) {
      const left = list.slice();
      while (left.length) {
        let k = 0;
        for (let x = 1; x < left.length; x += 1) {
          const a = left[x]; const b = left[k];
          const wa = busyW[`${ag}|${wsOf(a)}`] || 0; const wb = busyW[`${ag}|${wsOf(b)}`] || 0;
          const pa = busyP[`${ag}|${a.projectId}`] || 0; const pb = busyP[`${ag}|${b.projectId}`] || 0;
          if (wa < wb || (wa === wb && pa < pb)) k = x;
        }
        const j = left.splice(k, 1)[0];
        const cap = capOfJob(j);
        // 다른 프로젝트의 업무 때문에 새 업무가 기다리면 한 번 알려 드려요
        const otherBusy = (pred) => Object.values(s.jobs).some((x) => occupies(x) && !x.driven && x.projectId !== j.projectId && pred(x));
        if ((busy[ag] || 0) >= cap) {
          hold(j, `${agentName(ag)}의 동시 실행 한도 ${cap}개가 모두 쓰이고 있어요`, 'slot', ag);
          const pj0 = s.projects?.[j.projectId];
          if (pj0 && !pj0.slotAsked && otherBusy((x) => x.agent === ag)) { pj0.slotAsked = true; slotAsk.push({ convId: j.convId, agent: ag, kind: 'slot' }); }
          continue;
        }
        if (totalBusy >= totalCap) {
          hold(j, `전체 동시 실행 한도 ${totalCap}개가 모두 쓰이고 있어요`, 'slot', ag);
          const pj0 = s.projects?.[j.projectId];
          if (pj0 && !pj0.slotAsked && otherBusy(() => true)) { pj0.slotAsked = true; slotAsk.push({ convId: j.convId, agent: ag, kind: 'total' }); }
          continue;
        }
        // 크레딧: 시작 전에 필요한 만큼 확보해요. 모자라면 이 업무만 기다려요.
        if (jobCredit(j) > 0 && !s.bill.reserved[j.id] && !s.bill.settled[j.id]) {
          const r = reserveIn(s, j, jobCredit(j), autoBought);
          if (!r.ok) {
            hold(j, `크레딧이 부족해 기다려요 · ${fmtCr(r.need)} 크레딧 필요`, 'credit', ag);
            if (!creditAsk.some((x) => x.convId === j.convId)) creditAsk.push({ convId: j.convId, kind: r.kind, projectId: j.projectId });
            continue;
          }
        }
        totalBusy += 1;
        busy[ag] = (busy[ag] || 0) + 1;
        busyW[`${ag}|${wsOf(j)}`] = (busyW[`${ag}|${wsOf(j)}`] || 0) + 1;
        busyP[`${ag}|${j.projectId}`] = (busyP[`${ag}|${j.projectId}`] || 0) + 1;
        const resumed = !!j.startedAt && j.step > 0;
        const plugWait = j.waitKind === 'plugin';
        Object.assign(j, { status: 'running', waitReason: null, waitKind: null, waitFor: null, startedAt: j.startedAt || at, updatedAt: at, action: j.step > 0 ? '이어서 진행하는 중' : '시작하는 중' });
        jlog(j, plugWait ? (resumed ? '필요한 플러그인 연결 확인 · 이어서 진행' : `${agentName(ag)} 업무 시작 · 필요한 플러그인 연결 확인`) : resumed ? `자리가 나서 이어서 진행${cap > 1 ? ` · 동시 실행 ${busy[ag]}/${cap}` : ''}` : `${agentName(ag)} 업무 시작 · ${TOOLS[j.tool].name} ${j.tab} 탭${cap > 1 ? ` · 동시 실행 ${busy[ag]}/${cap}` : ''}`, 'run');
        toStart.push(j.id);
      }
    }
  });
  toStart.forEach((id) => runJob(id));
  gatesToAsk.forEach(([pid, g]) => askGate(pid, g));
  connectAsk.forEach((pid) => askConnect(pid));
  plugAsk.forEach((x) => askPlugin(x.convId, { pluginId: x.p, projectId: x.projectId, wsId: x.wsId, perm: x.perm, required: true, missingPerm: !!x.conn }));
  saveBilling(S.bill);
  autoBought.forEach((x) => sys(x.convId, `플랜 외 추가 비용 · 크레딧 ${fmtCr(x.n)} 자동 구매 (${won(x.won)}) · 설정한 월 한도 안이라 바로 이어서 해요`));
  creditAsk.forEach((x) => askCredit(x.convId, x));
  slotAsk.forEach((x) => askSlots(x.convId, x));
  Object.keys(S.projects || {}).forEach(refreshProject);
  Object.keys(S.batches || {}).forEach(checkBatch);
}
const schedule = () => scheduleAll();

// '주요 단계 함께 확인하기': 기획 확정 · 결과물 적용 단계에서 의견을 여쭤봐요
async function askGate(pid, gate) {
  const pr = S.projects[pid];
  if (!pr) return;
  const text = `${pr.quiet ? `${pr.product} · ` : ''}${gate === 'plan'
    ? 'Cloud의 분석과 Bloom의 성장 전략이 나왔어요. 이 방향으로 소재를 만들까요? 확인해 주시면 바로 이어서 할게요.'
    : '이 세팅으로 광고를 만들까요? 일시중지 상태로 만들어서 광고비는 나가지 않아요.'}`;
  await say(pr.convId, { text }, 700);
  const mid = addMsg(pr.convId, { from: 'abloo', type: 'pgate', gate, projectId: pid, status: 'pending' });
  ppatch(pid, (p) => { p.gates = { ...(p.gates || {}), [gate]: 'pending', [`${gate}Msg`]: mid }; });
  refreshProject(pid);
  notify('action', pr.convId, null, gate === 'plan' ? '기획 확정이 필요해요' : '결과물 적용 확인이 필요해요', pr.title, { msgId: mid });
}

// 프로젝트 상태는 업무 상태에서 계산해요
function refreshProject(pid) {
  set((s) => {
    const p = s.projects?.[pid];
    if (!p || p.kind === 'ops' || ['planning', 'stopped', 'done', 'partial', 'failed', 'live'].includes(p.status)) return;
    const core = Object.values(p.jobs).map((id) => s.jobs[id]).filter((j) => j && !j.opportunityId && !j.driven && j.key !== 'block_more' && !JOB_SCRIPTS[j.key]?.aux);
    const act = ['running', 'reviewing', 'queued', 'paused', 'user_control', 'needs_approval', 'needs_input'];
    if (core.some((j) => j.status === 'stopped') && !core.some((j) => act.includes(j.status))) { p.status = 'stopped'; return; }
    if (Object.values(p.gates || {}).includes('pending') || core.some((j) => j.status === 'needs_input')) p.status = 'needs_input';
    else if (core.some((j) => j.status === 'needs_approval')) p.status = 'needs_approval';
    else if (core.some((j) => JOB_LIVE.includes(j.status) || j.status === 'user_control')) p.status = 'running';
    else if (core.some((j) => j.status === 'paused')) p.status = 'paused';
    else if (core.some((j) => j.status === 'queued')) p.status = 'running';
  });
}

async function waitMs(id, ms) {
  let t = 0;
  while (t < ms) {
    await sleep(200);
    t += 200;
    const j = S.jobs?.[id];
    if (!j || j.status === 'stopped') return false;
  }
  return true;
}
// 안전한 지점: 단계 사이에서만 멈추고, 사용자가 제어하는 동안은 기다려요
async function safePoint(id) {
  let j = S.jobs?.[id];
  if (!j || j.status === 'stopped') return false;
  if (j.pauseReq) {
    const done = stepsOf(j)[j.step - 1]?.act?.replace(/ 중$/, '') || '시작 전';
    if (j.takeReq) jpatch(id, (x) => { x.status = 'user_control'; x.pauseReq = false; x.takeReq = false; x.action = `${nameOf(x.controlBy || 'u1')}님이 직접 제어하는 중`; jlog(x, `직접 제어로 전환 · '${done}' 단계 뒤에서 넘겨받음`, 'user'); });
    else jpatch(id, (x) => { x.status = 'paused'; x.pauseReq = false; x.action = '일시정지됨 · 안전한 지점에서 멈췄어요'; jlog(x, `일시정지 적용 · '${done}' 단계 뒤에서 멈춤`, 'wait'); });
    scheduleAll();
  }
  // 일시정지 · 직접 제어 중이거나, 재개 뒤 자리가 나기를 기다리는 동안은 멈춰 있어요
  while (S.jobs?.[id] && ['paused', 'user_control', 'queued'].includes(S.jobs[id].status)) await sleep(250);
  j = S.jobs?.[id];
  if (!j || j.status === 'stopped') return false;
  if (j.revalidate) {
    jpatch(id, (x) => { x.status = 'running'; x.action = '바뀐 화면을 다시 확인하는 중'; });
    if (!(await waitMs(id, 1300))) return false;
    jpatch(id, (x) => { x.revalidate = false; jlog(x, x.edits.length ? `사용자 변경 ${x.edits.length}개 확인 · 이어서 진행` : '변경 없음 확인 · 이어서 진행', 'run'); });
  }
  return true;
}

async function runJob(id) {
  if (runners.has(id) || !S.jobs?.[id]) return;
  runners.add(id);
  try {
    refreshProject(S.jobs[id].projectId);
    preparePlugins(id);
    while (S.jobs[id] && S.jobs[id].step < stepsOf(S.jobs[id]).length) {
      if (!(await safePoint(id))) return;
      const i = S.jobs[id].step;
      const st = stepsOf(S.jobs[id])[i];
      if (st.plugin) {
        const g = await pluginGate(id, st);
        if (g === 'hold' || g === 'stop') return;
        if (g === 'skip') { jpatch(id, (x) => { x.step = i + 1; x.pluginNow = null; }); continue; }
        const c0 = usableConn(S.plug, st.plugin, plugCtx(S.jobs[id]));
        const live = PLUGIN_TRANSPORT.mock.run(st.plugin, st.perm, plugCtx(S.jobs[id]));
        jpatch(id, (x) => { x.status = 'running'; x.action = st.act; x.pluginNow = st.plugin; x.plugConn = c0?.id || null; x.pluginLive = { pluginId: st.plugin, perm: st.perm, act: st.pact, account: c0?.account, ...live }; x.plugStepAt = Date.now(); });
        if (!(await waitMs(id, st.ms))) return;
        // 연결이 해제되면 바로 사용을 멈춰요
        const c1 = usableConn(S.plug, st.plugin, plugCtx(S.jobs[id]));
        if (!canUse(c1, st.perm) || c1.id !== c0?.id) {
          if (st.required) { const g2 = await pluginGate(id, st); if (g2 === 'hold' || g2 === 'stop') return; }
          jpatch(id, (x) => { x.step = i + 1; x.pluginNow = null; plog(x, `${PLUGIN_BY[st.plugin].name} 연결이 바뀌어 사용을 멈췄어요 · 이 단계는 연결 없이 진행`, 'warn', st.plugin); });
          continue;
        }
        recordPluginUse(id, st, c1);
        jpatch(id, (x) => { x.step = i + 1; });
        continue;
      }
      jpatch(id, (x) => { x.status = st.review ? 'reviewing' : 'running'; x.action = st.act; });
      if (!(await waitMs(id, st.ms))) return;
      jpatch(id, (x) => { x.step = i + 1; jlog(x, st.log, st.s || 'done'); });
    }
    if (!(await safePoint(id))) return;
    await finishJob(id);
  } catch (e) {
    console.error(e);
    jpatch(id, (j) => { j.status = 'failed'; j.action = '업무를 마치지 못했어요'; jlog(j, '오류로 멈췄어요', 'err'); });
    scheduleAll();
  } finally {
    runners.delete(id);
  }
}

// Scout: 근거가 있는 조회 업무만 찾아요 (멈춘 캠페인, 초안으로 남은 캠페인, 오래 노출된 소재)
function findOpportunities(s, pr) {
  const used = new Set(Object.values(s.opportunities || {}).map((o) => o.campaignId));
  const acc = pr.accountId;
  const mine = s.campaigns.filter((c) => c.accountId === acc && !used.has(c.id));
  const perfOf = (c) => (c.ads || []).map((a) => creativeById(a.creativeId)).filter((x) => x?.perf).sort((a, b) => b.perf.roas - a.perf.roas)[0];
  const base = { agent: 'cloud', cost: '조회만 해요 · 광고비가 들지 않고 바꾸는 항목이 없어서 확인 없이 시작했어요.' };
  const out = [];
  const paused = mine.find((c) => c.status === 'paused' && perfOf(c));
  if (paused) {
    const cr = perfOf(paused);
    out.push({ ...base, kind: 'paused', campaignId: paused.id, cpName: paused.name, title: `멈춘 캠페인 '${paused.name}' 재점검`, reason: `${fmtDate(paused.updatedAt.slice(0, 10))}에 일시중지한 뒤로 다시 켜지 않았어요. 이 캠페인의 소재(${cr.title})는 같은 계정에서 CTR ${cr.perf.ctr}% · ROAS ${cr.perf.roas}%를 내고 있어요.`, dataAt: `${cr.perf.period} 광고 계정 데이터`, effect: '다시 켤지 판단할 근거 3개를 정리해요. 2분쯤 걸려요.' });
  }
  const draft = mine.find((c) => c.status === 'draft');
  if (draft) {
    out.push({ ...base, kind: 'draft', campaignId: draft.id, cpName: draft.name, title: `초안으로 멈춘 '${draft.name}' 점검`, reason: `${fmtDate(draft.updatedAt.slice(0, 10))} 이후 초안 상태로 남아 있어요. 시작일(${fmtDate(draft.startDate)})까지 세팅을 마치지 않으면 일정이 밀려요.`, dataAt: '캠페인 관리 데이터', effect: '빠진 항목과 일정 위험을 정리해요. 2분쯤 걸려요.' });
  }
  const tired = mine.find((c) => c.status === 'active' && (c.ads || []).some((a) => (creativeById(a.creativeId)?.activeDays || 0) >= 30));
  if (tired) {
    const cr = (tired.ads || []).map((a) => creativeById(a.creativeId)).filter((x) => x?.perf && x.activeDays >= 30)[0];
    if (cr) out.push({ ...base, kind: 'fatigue', campaignId: tired.id, cpName: tired.name, title: `'${tired.name}' 소재 피로도 점검`, reason: `같은 소재(${cr.title})가 ${cr.activeDays}일째 노출되고 있어요. 오래 노출되면 반응이 떨어지기 쉬워서 지금 성과(CTR ${cr.perf.ctr}%)를 기준으로 교체 시점을 확인해 둘게요.`, dataAt: `${cr.perf.period} 광고 계정 데이터`, effect: '소재 교체가 필요한지 판단할 근거를 정리해요. 2분쯤 걸려요.' });
  }
  return out.slice(0, curPlan().scout === 'adv' ? 3 : 1);
}

async function finishJob(id) {
  const j = S.jobs[id];
  const sc = JOB_SCRIPTS[j.key];
  const P = paramsOf(j);
  const pr = j.projectId && S.projects[j.projectId];
  if (j.key === 'block' && pr) {
    const acc = accountOf(pr.accountId);
    if (!acc || acc.perm !== 'write') {
      jpatch(id, (x) => { x.status = 'failed'; x.action = '광고 생성 권한이 없어요'; jlog(x, '광고 계정 권한 확인 실패 · 생성 권한 없음', 'err'); });
      await say(pr.convId, { type: 'error', title: '광고 생성 권한이 없어요', desc: '광고 계정 연동에서 광고 생성 및 수정 권한을 받으면 이어서 만들 수 있어요.', actions: [{ label: '광고 계정 연동 열기', nav: 'accounts' }] });
      scheduleAll();
      return;
    }
    let draftId = j.draftId && S.drafts[j.draftId] && ['pending', 'draft'].includes(S.drafts[j.draftId].status) ? j.draftId : null;
    if (!draftId) {
      const fields = buildFields({ platform: 'meta', acc, parsed: { product: pr.product, objective: pr.objective || 'sales', budget: pr.budget, age: P.age, gender: P.gender }, creatives: aiCreativesOf(pr.productId) });
      draftId = registerDraft(pr.convId, { platform: 'meta', acc, fields, kind: 'setup', taskId: null, baseLabel: 'Block 제안', product: pr.product, projectId: pr.id });
      set((s) => { s.drafts[draftId].projectId = pr.id; s.projects[pr.id].draftId = draftId; });
    }
    jpatch(id, (x) => { x.draftId = draftId; x.status = 'reviewing'; x.action = 'KRILL이 세팅을 검수하는 중'; x.artifacts = sc.artifacts(P, x); x.evidence = sc.evidence(P, x); jlog(x, '세팅 구성 완료 · KRILL 검수 요청', 'run'); });
    await masterReview(pr.id);
    return;
  }
  if (j.key === 'block_more' && pr) {
    const k = CAMPAIGN_KINDS[P.kind] || CAMPAIGN_KINDS.retarget;
    const acc = accountOf(pr.accountId);
    if (!acc || acc.perm !== 'write') {
      jpatch(id, (x) => { x.status = 'failed'; x.finishedAt = nowIso(); x.action = '광고 생성 권한이 없어요'; jlog(x, '광고 계정 권한 확인 실패 · 생성 권한 없음', 'err'); });
      sys(pr.convId, `${pr.product} · ${k.label} 캠페인을 만들지 못했어요 · 광고 계정 생성 권한이 없어요`);
      scheduleAll();
      return;
    }
    const cid = uid('cp');
    const exId = uid('ex');
    const at = nowIso();
    const ref = campaignsOfProject(S, pr)[0];
    const crs = aiCreativesOf(pr.productId).length ? aiCreativesOf(pr.productId) : (ref?.ads || []).map((a) => a.creativeId).filter(Boolean);
    const short = (pr.product || '').replace(/\s+/g, '');
    const name = `${short}_${k.code}_${toDayStr(new Date()).slice(2).replace(/-/g, '')}`;
    set((s) => {
      s.campaigns.unshift({
        id: cid, productId: pr.productId || null, name, platform: acc.platform || 'meta', accountId: acc.id, objective: k.objective, dailyBudget: P.kindBudget, lifetimeBudget: null,
        status: 'paused', createdAt: at, updatedAt: at, source: 'aglow', startDate: toDayStr(addDays(new Date(), 1)), endDate: null,
        adsets: [{ name: `${pr.product} ${k.label}`, age: P.age || [25, 54], gender: P.gender || 'all', region: k.region }],
        ads: crs.slice(0, 5).map((c, i) => ({ name: `${short}_${k.code}_${pad(i + 1)}`, creativeId: c, status: 'paused' })),
        execIds: [exId], convId: pr.convId, draftId: null, kind: k.id,
      });
      attachCampaign(s, s.campaigns[0], pr.id);
      s.executions.unshift({
        id: exId, title: `${name} 생성`, type: '캠페인 추가', requester: 'Block', accountId: acc.id, at, status: 'success', campaignId: cid, convId: pr.convId,
        changes: [{ k: '캠페인', b: '—', a: `1개 생성 (일시중지 · ${k.label})` }, { k: '일 예산', b: '—', a: won(P.kindBudget) }],
        approval: null, approvalNote: '광고비가 나가지 않는 일시중지 상태라 확인 없이 만들었어요',
        log: [{ at, s: 'done', t: `Block · ${k.label} 캠페인 생성 · 일시중지 상태` }],
      });
    });
    jpatch(id, (x) => { x.status = 'done'; x.finishedAt = nowIso(); x.action = `${k.label} 캠페인 생성 · 일시중지`; x.artifacts = sc.artifacts(P, x); x.evidence = sc.evidence(P, x); x.campaignId = cid; jlog(x, `캠페인 생성 완료 · ${name} · 일시중지 상태`); });
    scheduleAll();
    await say(pr.convId, { type: 'jobdone', jobId: id, text: `Block이 ${pr.product} 프로젝트에 ${k.label} 캠페인을 추가했어요. 광고비가 나가지 않는 일시중지 상태예요.\n- 캠페인: ${name}\n- 일 예산: ${won(P.kindBudget)} · ${k.adset}\n켜려면 프로젝트 화면에서 캠페인을 열어 요청해 주세요.` }, 500);
    notify('done', pr.convId, null, `${k.label} 캠페인을 추가했어요`, `${pr.product} · 일시중지 상태`, { jobId: id });
    return;
  }
  if (j.key === 'scout') {
    const opps = pr ? findOpportunities(S, pr) : [];
    if (opps.length) {
      const at = nowIso();
      const made = [];
      for (const o of opps) {
        const oid = uid('op');
        const job = makeJob({ convId: j.convId, projectId: pr.id, key: 'recheck', title: o.title, params: { cpName: o.cpName }, opportunityId: oid, P: {}, ord: 90, agent: o.agent });
        set((s) => {
          s.opportunities[oid] = { id: oid, ...o, projectId: pr.id, convId: j.convId, foundBy: id, status: 'accepted', auto: true, jobId: job.id, at, decidedAt: at };
          s.jobs[job.id] = job;
          s.projects[pr.id].jobs[`opp_${oid}`] = job.id;
        });
        made.push(oid);
      }
      jpatch(id, (x) => { x.status = 'done'; x.finishedAt = nowIso(); x.action = `할 일 ${made.length}개를 찾아 맡김`; x.artifacts = opps.map((o) => ({ k: 'idea', label: '조회 업무 자동 시작', sub: o.title })); x.evidence = [...new Set(opps.map((o) => o.dataAt))]; jlog(x, `근거 있는 조회 업무 ${made.length}개 · Cloud에게 바로 맡김`); });
      scheduleAll();
      await say(j.convId, { text: `${pr.quiet ? `${pr.product} 업무 중에 ` : ''}Scout가 지금 해 두면 좋은 일을 ${made.length}개 찾아서 Cloud에게 바로 맡겼어요. 조회만 하고 바꾸는 건 없어서 확인 없이 시작했어요. 원하지 않으면 카드에서 중단할 수 있어요.` }, 700);
      for (const oid of made) {
        const mid = addMsg(j.convId, { from: 'abloo', type: 'scout', oppId: oid });
        set((s) => { s.opportunities[oid].msgId = mid; });
      }
    } else {
      jpatch(id, (x) => { x.status = 'done'; x.finishedAt = nowIso(); x.action = '제안할 일이 없어요'; jlog(x, '근거가 충분한 일이 없어 맡기지 않았어요'); });
      scheduleAll();
    }
    return;
  }
  jpatch(id, (x) => { x.status = 'done'; x.finishedAt = nowIso(); x.action = j.key === 'block_live' ? '광고 집행 중 · 운영 모니터링' : j.key === 'shield_risk' ? '위험 수준 낮음 · 활성화 가능' : '업무 완료'; x.artifacts = sc.artifacts(P, x); x.evidence = sc.evidence(P, x); jlog(x, '업무 완료'); });
  scheduleAll();
  if (/^env_/.test(j.key)) envCollectDone(S.jobs[id]);
  if (j.key === 'shield_risk' && pr) {
    if (!pr.quiet) await say(pr.convId, { text: `Shield가 활성화 전 위험을 점검했어요. 위험 수준은 낮아요.\n- 예산 상한: 일 ${won(pr.budget)} · 30일 최대 ${won(pr.budget * 30)}\n- 타깃 중복 12% · 학습 기간 3~5일은 성과가 흔들릴 수 있어요\n- 일 예산 80% 소진, CPA 급등 때 바로 알려 드려요` }, 900);
    await requestActivation(pr.id);
    return;
  }
  if (['bloom_video', 'bloom_detail'].includes(j.key)) {
    await say(j.convId, { type: 'jobdone', jobId: id, text: `Bloom이 ${pr?.product ? `${pr.product} ` : ''}${j.key === 'bloom_video' ? '광고 영상 1종' : '상세페이지 시안'}을 만들었어요. 크레딧 ${fmtCr(jobCredit(j))}을 사용했어요.` }, 600);
    notify('done', j.convId, null, j.key === 'bloom_video' ? '광고 영상을 만들었어요' : '상세페이지 시안을 만들었어요', pr?.product || '', { jobId: id });
  }
  if (j.key === 'recheck') {
    const o = j.opportunityId && S.opportunities[j.opportunityId];
    if (o) set((s) => { s.opportunities[o.id].status = 'done'; });
    await say(j.convId, { type: 'jobdone', jobId: id, text: `Cloud가 '${o?.cpName || j.title}' 점검을 마쳤어요. 조회만 했고 캠페인 설정은 바꾸지 않았어요.` }, 700);
    notify('done', j.convId, null, 'Scout가 찾은 업무를 마쳤어요', j.title, { jobId: id });
  }
}

// 마스터 검수 → 광고비가 나가지 않는 일시중지 상태로 바로 만들어요 (활성화만 승인)
async function masterReview(pid) {
  const pr = S.projects[pid];
  const convId = pr.convId;
  const blockId = pr.jobs.block;
  const hasCheck = Object.values(pr.jobs).some((id) => ['shield_check', 'block_check'].includes(S.jobs[id]?.key));
  ppatch(pid, (p) => { p.stage = 'review'; });
  if (pr.quiet) sys(convId, `${pr.product} · Block 광고 세팅 완료 · KRILL 검수 통과 (소재 5개 · 일 예산 ${won(pr.budget)})`);
  else await say(convId, { text: `Block이 광고 세팅을 마쳤어요. 결과를 확인하고 다음 단계를 결정했어요.\n- 소재: Bloom이 만든 5개 모두 Shield 품질 검수 통과\n- 세팅: 캠페인 1 · 광고 세트 1 · 광고 5개, 일 예산 ${won(pr.budget)}${hasCheck ? '\n- 점검: Shield 집행 전 점검 통과 (전환 추적 · 랜딩 · 광고 정책)' : ''}${pr.mode === 'review' ? '' : '\n광고비가 나가지 않는 일시중지 상태라 확인 없이 바로 만들어 둘게요.'}` }, 1400);
  if (pr.mode === 'review' && pr.gates?.apply !== 'ok') {
    jpatch(blockId, (x) => { x.status = 'needs_input'; x.action = '결과물 적용 확인 대기'; jlog(x, '주요 단계 확인 · 결과물 적용 전에 여쭤봐요', 'wait'); });
    await askGate(pid, 'apply');
    return;
  }
  createPaused(pid);
}
function createPaused(pid, by) {
  const pr = S.projects[pid];
  if (!pr.quiet || by) sys(pr.convId, `${pr.quiet ? `${pr.product} · ` : ''}${by ? `${nameOf(by)}님이 결과물 적용을 확인했어요 · 일시중지 상태로 광고를 만들어요` : 'KRILL 결정 · 광고비가 나가기 전 단계라 확인 없이 일시중지 상태로 광고를 만들어요'}`);
  jpatch(pr.jobs.block, (x) => { x.status = 'running'; x.action = 'AD SETTING에서 광고 만드는 중 · 일시중지 상태'; jlog(x, by ? `결과물 적용 확인 · ${nameOf(by)} · 일시중지 상태로 생성 시작` : 'KRILL 검수 통과 · 일시중지 상태로 생성 시작', 'run'); });
  ppatch(pid, (p) => { p.stage = 'create'; });
  refreshProject(pid);
  runDraft(pr.draftId, by ? { by, silent: pr.quiet } : { auto: true, note: '에이전트 팀 자동 진행 · 광고비 직전까지 (일시중지 상태)', silent: pr.quiet });
}
// 플랜 외 추가 비용: 추가 세션으로 소재 5개를 모두 동시에 만들어요 (Mock 금액)
const SESSION_COST = 2000;
function resplitCreate(pid, slots) {
  let ok = false;
  set((s) => {
    const p = s.projects[pid];
    const all = Object.entries(p.jobs).map(([k, id]) => [k, s.jobs[id]]).filter(([, j]) => j);
    const old = all.filter(([, j]) => ['create', 'shield_review'].includes(j.key));
    if (old.some(([, j]) => j.startedAt)) return;
    old.forEach(([k, j]) => { delete p.jobs[k]; delete s.jobs[j.id]; });
    const specs = planJobs(slots).filter((sp) => ['create', 'shield_review'].includes(sp.key));
    const preDeps = all.filter(([, j]) => ['cloud', 'draft'].includes(j.group)).map(([, j]) => j.id);
    const made = {};
    specs.forEach((sp, i) => {
      const j = makeJob({ convId: p.convId, projectId: pid, key: sp.key, title: sp.title, params: { idx: sp.idx, session: sp.session, sessions: sp.sessions }, P: p.params, ord: 20 + i });
      j.deps = sp.key === 'create' ? preDeps : [made[`create_${sp.session}`]];
      made[`${sp.key}_${sp.session}`] = j.id;
      s.jobs[j.id] = j;
      p.jobs[`${sp.key}_${sp.session}`] = j.id;
    });
    const blk = s.jobs[p.jobs.block];
    if (blk) blk.deps = [...Object.entries(made).filter(([k]) => k.startsWith('shield_review')).map(([, id]) => id), ...all.filter(([, j]) => j.key === 'shield_check').map(([, j]) => j.id)];
    ok = true;
  });
  return ok;
}

// 프로젝트와 업무를 만들어요 (상태 변경 없이 객체만) — 플랜 한도에 맞춰 일을 나눠요
// 프로젝트는 업체(wsId) · 제품 · 광고 계정 범위를 명시적으로 가져요. 다른 업체 자료는 쓰지 않아요.
function buildProject(convId, np, budget, acc, slots, opts = {}) {
  const ai = aiCreativesOf(np.id).map(creativeById);
  const issue = accountIssue(acc);
  const objective = np.rule?.objective || 'sales';
  const params = {
    title: `${np.name} ${np.status === 'new' ? '출시 광고' : '광고'}`, product: np.name, productId: np.id, brand: np.brand, accountId: np.accountId, accountName: acc?.name || '광고 계정', accountOk: !issue, accountIssue: issue, cat: np.cat,
    radarN: (RADAR_ROWS[np.cat] || []).length * 2, appeals: np.appeals || ['사용 장면', '성분 수치', '기간 체감'],
    hooks: ai.map((c) => c.hook.join(' ')), target: np.target, age: np.age, gender: np.gender, objective, spec: np.spec,
    budget, budgetLabel: won(budget), monthLabel: won(budget * 30), dateLabel: '내일 시작 · 종료일 없음',
  };
  const pid = uid('pj');
  const at = nowIso();
  const specs = [...planJobs(slots), ...(opts.share ? [{ key: 'flow_share' }] : [])];
  const built = specs.map((sp, i) => makeJob({ convId, projectId: pid, key: sp.key, title: sp.title, params: sp.idx ? { idx: sp.idx, session: sp.session, sessions: sp.sessions } : null, P: params, ord: i }));
  const jobs = {};
  built.forEach((j) => { jobs[j.params?.session ? `${j.key}_${j.params.session}` : j.key] = j.id; });
  specs.forEach((sp, i) => {
    const j = built[i];
    if (sp.after && jobs[sp.after]) { j.deps = [jobs[sp.after]]; return; }
    const want = JOB_SCRIPTS[j.key].deps;
    j.deps = built.filter((x) => x.id !== j.id && want.includes(x.group)).map((x) => x.id);
  });
  const plan = curPlan().id;
  const project = {
    id: pid, convId, title: params.title, product: np.name, productId: np.id, brand: np.brand, wsId: np.ws, accountId: np.accountId, platform: 'meta', objective, budget, params, plan, slots,
    status: 'running', stage: 'plan', createdAt: at, updatedAt: at, jobs, batchId: opts.batchId || null, execMode: opts.execMode || 'prepare', quiet: !!opts.batchId, campaignIds: [],
  };
  return { project, jobs: built };
}
function createProject(convId, np, budget, slots, opts = {}) {
  const { project, jobs } = buildProject(convId, np, budget, accountOf(np.accountId), slots || planOf(S).slots, opts);
  set((s) => {
    s.projects[project.id] = project;
    for (const j of jobs) s.jobs[j.id] = j;
    // 같은 제품의 운영 프로젝트(기존 캠페인 묶음)가 있으면 새 프로젝트로 합쳐요 — 제품 하나에 프로젝트 하나
    const ops = Object.values(s.projects).find((p) => p.kind === 'ops' && p.productId === np.id);
    if (ops) {
      const pr = s.projects[project.id];
      pr.campaignIds = [...ops.campaignIds, ...(pr.campaignIds || [])];
      for (const cid of ops.campaignIds) { const c = s.campaigns.find((x) => x.id === cid); if (c) c.projectId = pr.id; }
      for (const [k, jid] of Object.entries(ops.jobs || {})) { if (s.jobs[jid]) { s.jobs[jid].projectId = pr.id; pr.jobs[k] = jid; } }
      delete s.projects[ops.id];
    }
  });
  return project.id;
}
// 이 제품으로 이미 진행 중이거나 운영 중인 프로젝트 — 같은 요청을 다시 받아도 새로 만들지 않아요
const LIVE_PROJECT = ['planning', 'running', 'paused', 'needs_input', 'needs_approval', 'live', 'done'];
function activeProjectOf(productId) {
  return Object.values(S.projects || {}).filter((p) => p.productId === productId && LIVE_PROJECT.includes(p.status)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0] || null;
}
// '준비해 줘'는 광고를 켜는 것까지 넓혀 해석하지 않아요. '집행해 줘'일 때만 허용 범위 안에서 켜요.
const execModeOf = (text) => (parseTargets(text).run ? 'run' : 'prepare');

async function projectFlow(convId, text) {
  let np = parseNewProduct(text);
  const writable = (id) => accountOf(id)?.perm === 'write';
  if (!np) {
    const options = NEW_PRODUCTS.filter((p) => p.status === 'new').map((p) => ({ id: p.id, label: `${p.brand} · ${p.name}`, sub: writable(p.accountId) ? `${accountOf(p.accountId).name} · 광고 생성·수정 권한` : '광고 생성 권한이 있는 계정이 연결되어 있지 않아요', disabled: !writable(p.accountId) }));
    if (!options.some((o) => !o.disabled)) {
      await say(convId, { type: 'error', title: '광고를 만들 수 있는 계정이 없어요', desc: '광고 계정 연동에서 Meta 계정을 연결하고 광고 생성 및 수정 권한을 받아 주세요.', actions: [{ label: '광고 계정 연동 열기', nav: 'accounts' }] });
      return;
    }
    const v = await ask(convId, { type: 'question', text: '어떤 신제품의 광고를 준비할까요?', sub: '연결된 광고 계정으로 준비할 수 있는 상품이에요.', options }, { kind: 'choice', options, hint: '목록에서 상품을 골라 주세요.' });
    if (v == null) return;
    np = NEW_PRODUCTS.find((p) => p.id === v);
  }
  // 광고 계정이 없거나 생성 권한이 없어도 분석 · 소재 제작은 먼저 하고, 광고 생성만 계정 연결을 기다려요
  const noAcc = !writable(np.accountId);
  // 같은 제품으로 진행 중인 프로젝트가 있으면 새로 만들지 않고 이어서 해요
  const dup = activeProjectOf(np.id);
  if (dup) {
    await say(convId, { text: `'${np.name}' 프로젝트가 이미 ${dup.status === 'live' ? '운영 중' : '진행 중'}이에요. 같은 광고를 새로 만들지 않고 기존 프로젝트를 이어서 할게요.` }, 800);
    addMsg(convId, { from: 'abloo', type: 'project', projectId: dup.id });
    return;
  }
  const budget = parseBudget(text) || np.rule?.daily || 100000;
  const plan = planOf(S);
  const execMode = execModeOf(text);
  // '팀원들에게 공유해 줘' → Flow가 팀 채널에 결과를 공유하는 업무를 더해요 (Slack 플러그인)
  const share = SHARE_RE.test(text);
  const issue = accountIssue(accountOf(np.accountId));
  if (noAcc) await say(convId, { text: `${np.brand}에는 ${accountOf(np.accountId) ? `광고 생성 권한이 있는 계정이 없어요 (${accountOf(np.accountId).name} · 읽기 권한)` : '아직 연결된 광고 계정이 없어요'}. 분석 · 소재 제작 · 검수는 먼저 진행하고, Block의 광고 생성만 계정 연결을 기다릴게요.` });
  await say(convId, { text: `좋아요. '${np.name}' ${np.status === 'new' ? '출시 ' : ''}광고를 에이전트 팀과 나눠서 준비할게요. 광고비가 나가기 직전까지, 소재 5개 제작부터 일시중지 상태 광고 생성까지 확인 없이 마쳐 둘게요. ${execMode === 'run' ? '집행까지 요청하셔서, 설정한 예산과 권한 안이면 바로 켜고 아니면 그때 여쭤볼게요.' : '광고를 켜는 활성화만 승인해 주세요.'}${share ? ' 준비한 결과는 Flow가 팀원들에게 공유할게요.' : ''}${plan.slots > 1 ? ` ${plan.name} 플랜이라 에이전트마다 동시에 ${plan.slots}개까지 나눠서 해요.` : ''}${issue ? ` ${accountOf(np.accountId)?.name || '광고 계정'} ${issue === '연결 만료' ? '연결이 만료돼서' : '연결이 필요해서'} 광고 생성만 연결 뒤에 하고, 나머지는 먼저 진행할게요.` : ''}` }, 1100);
  const w = wk(convId);
  const extraN = 0; // 예전 '추가 세션' 결제는 크레딧 시스템으로 바뀌었어요
  const cost = extraN * SESSION_COST;
  const autoExtra = extraN > 0 && w.extraCost === 'auto' && w.extraUsed + cost <= w.extraCap;
  const pid = createProject(convId, np, budget, autoExtra ? plan.slots + extraN : undefined, { execMode, share });
  ppatch(pid, (p) => { p.mode = w.mode; p.request = text; if (autoExtra) { p.boost = extraN; p.extraCost = cost; } });
  // 예상 크레딧을 산정해서 보여 주고, 보유량 안이면 바로 시작해요
  await postEstimate(convId, Object.values(S.projects[pid].jobs).map((id) => S.jobs[id]).filter(Boolean));
  if (autoExtra && ownerOf(convId) === 'u1') setPrefs({ extraUsed: w.extraUsed + cost });
  const planId = addMsg(convId, { from: 'abloo', type: 'plan', projectId: pid });
  const progId = addMsg(convId, { from: 'abloo', type: 'project', projectId: pid });
  ppatch(pid, (p) => { p.planMsgId = planId; p.progressMsgId = progId; p.stage = 'run'; });
  if (autoExtra) sys(convId, `플랜 외 추가 비용 ${won(cost)} · 설정한 한도(월 ${won(w.extraCap)}) 안이라 Bloom · Shield 추가 세션 ${extraN}개를 바로 썼어요`);
  scheduleAll();
  if (extraN > 0 && !autoExtra) {
    const mid = addMsg(convId, { from: 'abloo', type: 'pextra', projectId: pid, sessions: extraN, cost, status: 'pending', over: w.extraCost === 'auto' });
    ppatch(pid, (p) => { p.extraMsgId = mid; });
  }
  await askMissingPlugins(pid);
}
const SHARE_RE = /(공유|슬랙|slack|팀원(들)?(에게|한테|과|와|이랑))/i;

// 광고 생성이 끝나면: 실패한 항목은 한 번 더 시도하고, 광고 활성화(광고비 발생)만 승인 요청해요
async function projectRunDone(pid, r, status) {
  const pr = S.projects[pid];
  if (pr.status === 'stopped') { ppatch(pid, (p) => { p.runId = r.id; }); return; }
  const convId = pr.convId;
  const blockId = pr.jobs.block;
  let run = r;
  let st = status;
  if (st !== 'success' && !pr.retried) {
    ppatch(pid, (p) => { p.retried = true; });
    const failed = run.items.filter((x) => x.status === 'failed');
    jpatch(blockId, (x) => { x.action = '실패한 항목 다시 시도 중'; jlog(x, `생성 실패 ${failed.length}개 · 한 번 더 시도`, 'warn'); });
    if (pr.quiet) sys(convId, `${pr.product} · ${failed.some((x) => x.type === 'campaign') ? '캠페인' : `광고 ${failed.length}개`} 생성 실패 · Block이 한 번 더 시도해요`);
    else await say(convId, { text: `${failed.some((x) => x.type === 'campaign') ? '캠페인' : `광고 ${failed.length}개`}를 만들지 못해서 Block이 한 번 더 시도할게요. 광고비가 나가지 않는 단계라 확인 없이 진행해요.` }, 800);
    if (failed.some((x) => x.type === 'campaign')) await G.retryItem(run.id, 'cmp', undefined, { silent: true });
    else for (const it of failed) await G.retryItem(run.id, it.id, undefined, { silent: true });
    run = S.runs[r.id];
    st = run.status;
  }
  const sm = summarizeRun(run);
  if (st !== 'success') {
    jpatch(blockId, (x) => { x.status = st === 'partial' ? 'partial' : 'failed'; x.finishedAt = nowIso(); x.action = st === 'partial' ? `광고 ${sm.ad[0]}/${sm.ad[1]}개 생성 · 일부 실패` : '광고를 만들지 못했어요'; jlog(x, '다시 시도했지만 실패한 항목이 있어요', 'err'); });
    ppatch(pid, (p) => { p.status = st === 'partial' ? 'partial' : 'failed'; p.stage = 'done'; p.runId = run.id; });
    await say(convId, { type: 'error', kind: 'run', runId: run.id, status: 'open', title: `${pr.quiet ? `${pr.product} · ` : ''}광고를 모두 만들지 못했어요`, desc: `소재와 세팅은 그대로 있어요. 실패 원인을 확인한 뒤 다시 시도해 주세요.${pr.quiet ? ' 다른 제품의 업무는 계속 진행해요.' : ''}` });
    notify('failed', convId, run.taskId, '광고를 모두 만들지 못했어요', pr.title);
    checkBatch(pr.batchId);
    return;
  }
  jpatch(blockId, (x) => {
    x.status = 'done'; x.finishedAt = nowIso(); x.action = '일시중지 상태로 생성 완료';
    x.artifacts = [{ k: 'doc', label: '광고 세팅 · 일시중지', sub: `캠페인 ${sm.cmp[0]} · 광고 세트 ${sm.set[0]} · 광고 ${sm.ad[0]}/${sm.ad[1]}` }];
    jlog(x, `광고 생성 · 캠페인 ${sm.cmp[0]} · 광고 세트 ${sm.set[0]} · 광고 ${sm.ad[0]}/${sm.ad[1]} · 일시중지`);
  });
  ppatch(pid, (p) => { p.stage = 'risk'; p.runId = run.id; });
  scheduleAll();
  // Shield의 활성화 전 위험 점검이 끝나면 KRILL이 활성화 승인을 요청해요 (finishJob · shield_risk)
  if (!Object.values(S.projects[pid].jobs).some((id) => S.jobs[id]?.key === 'shield_risk')) await requestActivation(pid);
}
// 광고비가 나가는 활성화만 승인받아요: 결과 카드 + 활성화 승인 카드 + Block의 활성화 업무(승인 대기)
async function requestActivation(pid) {
  const pr = S.projects[pid];
  const convId = pr.convId;
  const run = S.runs[pr.runId];
  if (!run || pr.approvalMsgId || pr.stage === 'activate') return;
  const at = nowIso();
  // '준비만' 맡긴 묶음 프로젝트는 켜는 일이 선택이라 승인 대기 업무를 만들지 않아요 (활성화하면 그때 Block이 켜요)
  if (!(pr.quiet && pr.execMode !== 'run')) {
    const live = makeJob({ convId, projectId: pid, key: 'block_live', P: pr.params, ord: 99, status: 'needs_approval' });
    live.action = '광고 활성화 승인 대기 · 광고비 발생';
    live.log.push({ at, t: '활성화하면 광고비가 나가서 승인을 기다려요', s: 'wait' });
    set((s) => { s.jobs[live.id] = live; s.projects[pid].jobs.block_live = live.id; });
  }
  ppatch(pid, (p) => { p.status = 'needs_approval'; p.stage = 'activate'; p.readyAt = at; });
  // '준비해 줘'로 맡긴 일은 켜지 않아요. '집행해 줘'일 때만 설정한 예산 · 업체 한도 안에서 바로 켜요.
  const chk = pr.execMode === 'run' ? (planOf(S).autoSpend ? spendCheck(convId, pr.budget, pr.wsId) : { ok: false, why: 'plan' }) : { ok: false, why: 'prepare' };
  const autoSpend = chk.ok;
  if (pr.quiet) {
    ppatch(pid, (p) => { p.spendNote = autoSpend ? '설정한 예산 안 · 자동 집행' : chk.why === 'prepare' ? '준비만 요청 · 켜지 않았어요' : chk.why === 'ask' ? '활성화 승인 필요' : spendWhy(chk); });
    if (autoSpend) {
      G.activate(run.campaignId, { runId: run.id, convId, by: 'abloo' });
      notify('done', convId, run.taskId, '광고 집행을 시작했어요', `${pr.product} · 설정한 예산 안`, { projectId: pid });
    } else notify('action', convId, run.taskId, `${pr.product} 광고 준비를 마쳤어요`, '켜려면 활성화를 승인해 주세요 · 광고비가 나가는 단계예요', { projectId: pid, msgId: S.batches?.[pr.batchId]?.msgId });
    checkBatch(pr.batchId);
    return;
  }
  const askWhy = chk.why === 'prepare' ? (wk(convId).adSpend === 'auto' ? ' 준비만 요청하셔서 설정한 예산 안이어도 광고는 켜지 않았어요.' : '') : chk.why === 'ask' ? '' : chk.why === 'plan' ? ` ${spendWhy(chk)} 활성화를 승인해 주시면 켤게요.` : ` 일 예산이 ${spendWhy(chk)} 여쭤봐요.`;
  await say(convId, { text: autoSpend ? `'${pr.title}' 준비를 모두 마쳤어요. 일 예산 ${won(pr.budget)}이 설정한 예산(일 ${won(chk.cap)}) 안이라 바로 집행할게요. 언제든 일시중지할 수 있어요.` : `'${pr.title}' 준비를 모두 마쳤어요. 광고는 일시중지 상태로 만들어 두어서 아직 광고비가 나가지 않아요. 광고를 시작하려면 활성화만 승인해 주세요.${askWhy}` }, 900);
  const mid = addMsg(convId, { from: 'abloo', type: 'presult', projectId: pid, runId: run.id });
  const exp = new Date(parseDay(at).getTime() + 24 * 3600 * 1000);
  const amid = addMsg(convId, { from: 'abloo', type: 'pactivate', projectId: pid, campaignId: run.campaignId, runId: run.id, status: 'pending', expiresAt: `${toDayStr(exp)}T${pad(exp.getHours())}:${pad(exp.getMinutes())}:00` });
  ppatch(pid, (p) => { p.resultMsgId = mid; p.approvalMsgId = amid; });
  if (autoSpend) {
    G.activate(run.campaignId, { runId: run.id, convId, by: 'abloo' });
    notify('done', convId, run.taskId, '광고 집행을 시작했어요', `${pr.title} · 설정한 예산 안`, { msgId: amid, projectId: pid });
    return;
  }
  notify('action', convId, run.taskId, '광고 활성화 승인이 필요해요', `${pr.title} · 광고비가 나가는 단계예요`, { msgId: amid, projectId: pid });
}
const projectOfCampaign = (campaignId) => Object.values(S.projects || {}).find((p) => p.draftId && S.drafts[p.draftId]?.campaignId === campaignId);

// 예시 데이터: Pro 플랜으로 나눠서 진행하다가 소재 세션 하나를 사용자가 일시정지한 프로젝트
function demoProject(d) {
  const np = NEW_PRODUCTS[0];
  const base = Date.now() - 10 * 60000;
  const t = (m) => { const x = new Date(base + m * 1000); return `${toDayStr(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}`; };
  const acc = d.platforms.flatMap((p) => p.accounts).find((x) => x.id === np.accountId);
  const { project, jobs } = buildProject(MAIN, np, 100000, acc, PLAN_DEFS.pro.slots);
  const pid = project.id;
  d.projects = { [pid]: project };
  d.jobs = Object.fromEntries(jobs.map((j) => [j.id, j]));
  d.opportunities = {};
  Object.assign(project, { createdAt: t(0), updatedAt: t(300), status: 'paused', stage: 'run' });
  const fill = (j, status, step, at0, at1, extra = {}) => {
    const sc = JOB_SCRIPTS[j.key];
    j.status = status; j.step = step; j.startedAt = status === 'queued' ? null : t(at0); j.updatedAt = t(at1); j.createdAt = t(0);
    j.log = [{ at: t(0), t: `${agentName(j.agent)}에게 배정`, s: 'wait' }];
    if (status !== 'queued') j.log.push({ at: t(at0), t: `${agentName(j.agent)} 업무 시작 · ${TOOLS[j.tool].name} ${j.tab} 탭`, s: 'run' });
    j.steps.slice(0, step).forEach((st, i) => j.log.push({ at: t(at0 + (i + 1) * ((at1 - at0) / Math.max(1, step))), t: st.log, s: 'done' }));
    if (status === 'done') { j.finishedAt = t(at1); j.action = '업무 완료'; j.artifacts = sc.artifacts(project.params, j); j.evidence = sc.evidence(project.params, j); j.log.push({ at: t(at1), t: '업무 완료', s: 'done' }); }
    Object.assign(j, extra);
  };
  const by = (k) => jobs.filter((j) => j.key === k);
  fill(by('flow')[0], 'done', 4, 2, 40);
  fill(by('flow_report')[0], 'done', 3, 42, 98);
  fill(by('cloud_comp')[0], 'done', 3, 42, 104);
  fill(by('cloud_perf')[0], 'done', 3, 42, 100);
  fill(by('cloud_aud')[0], 'done', 3, 42, 96);
  fill(by('draft')[0], 'done', 3, 42, 94);
  fill(by('shield_check')[0], 'done', 4, 42, 102);
  const sj = by('scout')[0];
  fill(sj, 'done', 3, 42, 110);
  const opps = findOpportunities(d, project);
  const msgsOpp = [];
  if (opps.length) {
    opps.forEach((o, n) => {
      const oid = uid('op');
      const rj = makeJob({ convId: MAIN, projectId: pid, key: 'recheck', title: o.title, params: { cpName: o.cpName }, opportunityId: oid, P: {}, ord: 90 + n, agent: o.agent });
      fill(rj, 'done', 3, 112, 168 + n * 6);
      d.jobs[rj.id] = rj;
      project.jobs[`opp_${oid}`] = rj.id;
      const om = { id: uid('m'), at: t(113 + n), from: 'abloo', type: 'scout', oppId: oid };
      d.opportunities[oid] = { id: oid, ...o, projectId: pid, convId: MAIN, foundBy: sj.id, status: 'done', auto: true, jobId: rj.id, at: t(111), decidedAt: t(111), msgId: om.id };
      msgsOpp.push(om);
    });
    Object.assign(sj, { action: `할 일 ${opps.length}개를 찾아 맡김`, artifacts: opps.map((o) => ({ k: 'idea', label: '조회 업무 자동 시작', sub: o.title })), evidence: [...new Set(opps.map((o) => o.dataAt))] });
    sj.log.splice(sj.log.length - 1, 0, { at: t(109), t: `근거 있는 조회 업무 ${opps.length}개 · Cloud에게 바로 맡김`, s: 'done' });
    msgsOpp.unshift({ id: uid('m'), at: t(112), from: 'abloo', type: 'text', text: `Scout가 지금 해 두면 좋은 일을 ${opps.length}개 찾아서 Cloud에게 바로 맡겼어요. 조회만 하고 바꾸는 건 없어서 확인 없이 시작했어요. 원하지 않으면 카드에서 중단할 수 있어요.` });
  } else Object.assign(sj, { action: '제안할 일이 없어요' });
  const cr = by('create');
  const rv = by('shield_review');
  const waitQ = (j, why, who) => Object.assign(j, { status: 'queued', waitReason: why, waitKind: 'dep', waitFor: who, action: why, updatedAt: t(300), createdAt: t(0), log: [{ at: t(0), t: `${agentName(j.agent)}에게 배정`, s: 'wait' }] });
  cr.forEach((j, n) => {
    if (n === 0) {
      fill(j, 'paused', 1, 106, 300, { action: '일시정지됨 · 안전한 지점에서 멈췄어요' });
      j.log.push({ at: t(296), t: '일시정지 요청 · 이서연 · 지금 단계를 마치고 멈춰요', s: 'user' }, { at: t(300), t: "일시정지 적용 · '소재 01 만들기' 단계 뒤에서 멈춤", s: 'wait' });
      waitQ(rv[n], 'Bloom의 업무가 일시정지돼 기다려요', 'bloom');
    } else {
      fill(j, 'done', j.steps.length, 106, 140 + n * 10);
      fill(rv[n], 'done', rv[n].steps.length, 142 + n * 10, 160 + n * 12);
    }
  });
  waitQ(by('block')[0], 'Shield의 소재 검수를 기다려요', 'shield');
  waitQ(by('shield_risk')[0], 'Block이 일시중지 상태로 광고를 만드는 중이에요', 'block');
  const mk = (at, m) => ({ id: uid('m'), at, ...m });
  const plan = mk(t(-2), { from: 'abloo', type: 'plan', projectId: pid });
  const prog = mk(t(0), { from: 'abloo', type: 'project', projectId: pid });
  project.planMsgId = plan.id; project.progressMsgId = prog.id;
  return [
    mk(t(-6), { from: 'user', type: 'text', text: '비타C 토너 패드 신제품 광고 소재 5개 만들고 광고 세팅까지 준비해 줘', attachments: [] }),
    mk(t(-3), { from: 'abloo', type: 'text', text: "좋아요. '비타C 토너 패드' 출시 광고를 에이전트 팀과 나눠서 준비할게요. 광고비가 나가기 직전까지, 소재 5개 제작부터 일시중지 상태 광고 생성까지 확인 없이 마쳐 둘게요. 광고를 켜는 활성화만 승인해 주세요. Pro 플랜이라 에이전트마다 동시에 4개까지 나눠서 해요." }),
    plan, prog, ...msgsOpp,
    mk(t(296), { from: 'system', type: 'system', text: `'${cr[0].title}' 업무 일시정지를 요청했어요 · Bloom` }),
  ];
}

// 새로고침 뒤: 진행 중이던 업무는 일시정지로 바꿔서 사용자가 재개하게 해요
function normalizeJobs(v) {
  v.projects = v.projects || {};
  for (const p of Object.values(v.projects)) if (!p.wsId) p.wsId = productById(p.productId)?.ws || null;
  v.jobs = v.jobs || {};
  v.opportunities = v.opportunities || {};
  for (const j of Object.values(v.jobs)) {
    // 대화로 맡긴 업무는 업무 카드의 상태를 그대로 따라요
    if (j.driven) {
      const t = j.taskId && v.tasks?.[j.taskId];
      const st = t ? TASK_TO_JOB[t.status] : 'done';
      if (st && st !== j.status && !JOB_END.includes(j.status)) { j.status = st; if (JOB_END.includes(st)) { j.finishedAt = j.finishedAt || nowIso(); j.action = t?.activity || '업무 완료'; } }
      continue;
    }
    if (['running', 'reviewing'].includes(j.status) && !j.draftId) {
      j.status = 'paused'; j.pauseReq = false; j.takeReq = false; j.action = '새로고침으로 일시정지했어요';
      j.startedAt = j.startedAt || nowIso();
      j.log.push({ at: nowIso(), t: '새로고침으로 일시정지 · 재개하면 이어서 진행해요', s: 'wait' });
    }
    if (['running', 'reviewing'].includes(j.status) && j.draftId) {
      const d = v.drafts?.[j.draftId];
      if (d && ['failed', 'partial'].includes(d.status)) { j.status = 'failed'; j.action = '새로고침으로 광고 생성이 멈췄어요'; }
      else if (d && d.status === 'created') { j.status = 'needs_approval'; j.action = '광고 활성화 승인 대기 · 광고비 발생'; }
      else if (d && ['pending', 'draft'].includes(d.status)) { j.status = 'paused'; j.action = '새로고침으로 일시정지했어요'; }
    }
  }
  return v;
}

// ---------- 멀티 프로젝트 (Batch) ----------
// 한 번의 요청을 업체 · 제품별 프로젝트로 나눠 함께 관리해요. Batch는 요청 묶음일 뿐, 업체별 권한을 합치거나 바꾸지 않아요.
// 확인이 필요한 제품이나 계정만 기다리고, 나머지 프로젝트는 계속 진행해요.
const REL_TEXT = {
  live: '캠페인은 그대로 유지하고',
  needs_approval: '광고 준비를 마치고 활성화 승인만 기다리는 상태라 그대로 두고',
  paused: '일시정지해 두신 업무는 그대로 두고',
  done: '캠페인은 일시중지 상태 그대로 두고',
  running: '업무는 지금 하던 대로 이어서 하고',
  needs_input: '업무는 확인을 기다리는 상태 그대로 두고',
  planning: '업무는 지금 하던 대로 이어서 하고',
};
// 프로젝트가 더 진행할 수 있는 일이 없는지 (사용자 확인 · 계정 연결 · 승인 대기 또는 종료)
function projectSettled(s, pr) {
  if (!pr) return true;
  if (!['running', 'planning'].includes(pr.status)) return true;
  const js = Object.values(pr.jobs).map((id) => s.jobs[id]).filter((j) => j && !j.opportunityId && !j.driven);
  if (js.some((j) => occupies(j))) return false;
  return js.filter((j) => j.status === 'queued').every((j) => ['account', 'dep', 'gate'].includes(j.waitKind)) && js.some((j) => j.status === 'queued' && j.waitKind === 'account');
}
export function batchItemState(s, it) {
  if (it.kind === 'choose') return { key: 'choose', label: '제품 확인 필요', tone: 'warning' };
  if (it.kind === 'missing') return { key: 'missing', label: '등록된 제품 없음', tone: 'neutral' };
  const pr = s.projects?.[it.projectId];
  if (!pr) return { key: 'gone', label: '—', tone: 'neutral' };
  const js = Object.values(pr.jobs).map((id) => s.jobs[id]).filter((j) => j && !j.opportunityId && !j.driven);
  const acct = js.some((j) => j.status === 'queued' && j.waitKind === 'account');
  if (pr.status === 'live') return { key: 'live', label: it.rel === 'keep' ? '운영 중' : '집행 중', tone: 'success' };
  if (pr.status === 'needs_approval') return pr.execMode === 'run' ? { key: 'ready', label: '활성화 승인 필요', tone: 'warning' } : { key: 'ready', label: '준비 완료 · 일시중지', tone: 'success' };
  if (acct && projectSettled(s, pr)) return { key: 'connect', label: '계정 연결 필요', tone: 'warning' };
  if (pr.status === 'needs_input') return { key: 'input', label: '확인 필요', tone: 'warning' };
  if (pr.status === 'paused') return { key: 'paused', label: '일시정지', tone: 'neutral' };
  if (pr.status === 'done') return { key: 'done', label: '세팅 완료 · 광고 일시중지', tone: 'success' };
  if (pr.status === 'failed') return { key: 'failed', label: '실패', tone: 'error' };
  if (pr.status === 'partial') return { key: 'partial', label: '일부 완료', tone: 'warning' };
  if (pr.status === 'stopped') return { key: 'stopped', label: '중단됨', tone: 'neutral' };
  return { key: 'running', label: acct ? '진행 중 · 계정 연결 대기' : '진행 중', tone: 'info' };
}
const splitSlots = (n) => { const base = planOf(S).slots; return Math.max(1, Math.min(base, Math.floor(base / Math.max(1, n)))); };
function newBatch(convId, { request, execMode, source }) {
  const id = uid('bt');
  const at = nowIso();
  set((s) => { s.batches[id] = { id, convId, request, execMode, source: source || 'chat', items: [], settled: {}, reports: [], createdAt: at, updatedAt: at }; });
  return id;
}
// 제품 하나를 묶음에 넣어요: 진행 중인 프로젝트가 있으면 이어서, 없으면 새로 만들어요 (같은 광고를 두 번 만들지 않아요)
function batchItemFor(bid, productId, slots) {
  const b = S.batches[bid];
  const np = productById(productId);
  const ex = activeProjectOf(productId);
  if (ex) return { id: uid('bi'), kind: 'existing', rel: ex.status === 'live' ? 'keep' : 'continue', productId, wsId: np.ws, projectId: ex.id };
  const pid = createProject(b.convId, np, np.rule?.daily || 50000, slots, { batchId: bid, execMode: b.execMode });
  return { id: uid('bi'), kind: 'new', productId, wsId: np.ws, projectId: pid };
}
const lastWsOf = (convId) => Object.values(S.projects || {}).filter((p) => p.convId === convId && p.kind !== 'ops').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]?.wsId || null;
const nameList = (ids) => ids.map((id) => productById(id)?.name).filter(Boolean);
const joinNames = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')}, ${names[names.length - 1]}`);

const agentsIga = (ids) => { const a = AGENTS[ids[ids.length - 1]] || AGENTS.master; const k = a.ko || a.name; return `${ids.map((x) => AGENTS[x]?.name || x).join(' · ')}${josa(k, '이', '가').slice(k.length)}`; };
// 채팅으로 플러그인 연결 요청 · 연결 현황 확인
async function pluginFlow(convId, text, pl) {
  const tg = parseTargets(text, { ctxWs: lastWsOf(convId) });
  const wsId = tg.wss[0] || (tg.products[0] && productById(tg.products[0])?.ws) || null;
  if (!pl) {
    const conns = Object.values(S.plug?.conns || {});
    await say(convId, { text: conns.length ? `지금 ${new Set(conns.map((c) => c.pluginId)).size}개 서비스가 연결돼 있어요. 연결된 서비스는 업무에 필요할 때 에이전트가 승인된 권한 안에서 알아서 활용해요.` : '아직 연결된 플러그인이 없어요. 자주 쓰는 서비스를 연결하면 에이전트의 업무 범위가 넓어져요.', quick: ['Slack 연결해 줘', 'Figma 연결해 줘'] }, 700);
    addMsg(convId, { from: 'abloo', type: 'plugins' });
    return;
  }
  const scopeWs = pl.scope === 'team' ? null : wsId;
  const conn = usableConn(S.plug, pl.id, { wsId: scopeWs, userId: ownerOf(convId) });
  if (/(해제|끊어)/.test(text)) {
    await say(convId, { text: conn ? `${pj(pl, '은', '는')} 플러그인 화면에서 연결을 해제할 수 있어요. 해제하면 에이전트가 바로 사용을 멈춰요.` : `${pj(pl, '은', '는')} 연결돼 있지 않아요.` }, 600);
    addMsg(convId, { from: 'abloo', type: 'plugin', pluginId: pl.id, projectId: null, wsId: scopeWs, perm: 'read', status: conn ? 'connected' : 'pending', connId: conn?.id || null, manual: true });
    return;
  }
  if (conn && (!scopeWs || conn.wsId === scopeWs)) {
    const ws = conn.wsId && wsById(conn.wsId);
    await say(convId, { text: `${pj(pl, '은', '는')} 이미 연결돼 있어요 (${scopeLabel(conn, ws?.name)} · ${conn.account}). 필요한 업무에서 에이전트가 알아서 활용해요.` }, 600);
    addMsg(convId, { from: 'abloo', type: 'plugin', pluginId: pl.id, projectId: null, wsId: scopeWs, perm: 'read', status: 'connected', connId: conn.id, manual: true });
    return;
  }
  await say(convId, { text: `${pj(pl, '을', '를')} 연결할게요. 연결하면 ${agentsIga(Object.keys(pl.agents))} ${pl.purpose}에 활용해요. 사용 범위와 권한을 고른 뒤 연결해 주세요.` }, 700);
  addMsg(convId, { from: 'abloo', type: 'plugin', pluginId: pl.id, projectId: null, wsId: scopeWs, perm: 'read', status: 'pending', manual: true });
}

async function multiFlow(convId, text, tg) {
  const execMode = tg.run ? 'run' : 'prepare';
  const choose = [];
  const missing = [];
  const auto = [];
  for (const g of tg.groups) {
    const cands = g.candidates.filter((id) => !tg.products.includes(id));
    if (cands.length === 1) auto.push(cands[0]);
    else if (!cands.length) missing.push(g);
    else choose.push({ ...g, candidates: cands });
  }
  const all = [...new Set([...tg.products, ...auto])];
  const existing = all.filter((id) => activeProjectOf(id));
  const fresh = all.filter((id) => !activeProjectOf(id));
  const bid = newBatch(convId, { request: text, execMode });
  const slots = splitSlots(fresh.length);
  const items = all.map((id) => batchItemFor(bid, id, slots));
  choose.forEach((g) => items.push({ id: uid('bi'), kind: 'choose', family: g.family, label: g.label, wsId: g.ws || productById(g.candidates[0])?.ws, candidates: g.candidates }));
  missing.forEach((g) => items.push({ id: uid('bi'), kind: 'missing', label: g.label, wsId: g.ws || null }));
  set((s) => { s.batches[bid].items = items; });
  // 답장: 기존 업무는 유지 · 새 업무는 따로 · 모호한 제품만 확인
  const REL = {
    live: (n) => `${n} 캠페인은 그대로 유지할게요.`,
    needs_approval: (n) => `${josa(n, '은', '는')} 활성화 승인만 남아 있어서 그대로 둘게요.`,
    paused: (n) => `${josa(n, '은', '는')} 일시정지해 두신 업무만 그대로 두고 나머지는 유지할게요.`,
    done: (n) => `${n} 캠페인은 일시중지 상태 그대로 둘게요.`,
    running: (n) => `${n} 업무는 지금 하던 대로 이어서 할게요.`,
  };
  const out = [];
  const byRel = {};
  existing.forEach((id) => { const st = activeProjectOf(id).status; const k = REL[st] ? st : 'running'; (byRel[k] = byRel[k] || []).push(productById(id).name); });
  if (existing.length && !fresh.length && !choose.length) out.push('요청하신 제품은 모두 이미 진행 중이라 같은 광고를 새로 만들지 않을게요.');
  Object.entries(byRel).forEach(([k, names]) => out.push(REL[k](joinNames(names))));
  if (fresh.length) out.push(`${joinNames(nameList(fresh))} 광고는 ${existing.length ? '따로 ' : ''}${fresh.length > 1 ? '제품별 프로젝트로 나눠서 ' : ''}준비할게요.`);
  const going = [...fresh, ...existing.filter((id) => ['running', 'planning', 'needs_input'].includes(activeProjectOf(id).status))];
  choose.forEach((g) => {
    const lab = g.family ? g.label : g.label;
    out.push(g.family ? `${lab} 제품 광고도 ${fresh.length || existing.length ? '따로 ' : ''}준비할게요. 등록된 ${josa(lab, '이', '가')} ${g.candidates.length}개라 어떤 제품인지 확인이 필요해요.` : `${josa(lab, '이', '가')} ${g.candidates.length}개라 어떤 제품인지 확인이 필요해요.`);
  });
  if (choose.length) out.push(going.length ? `확인해 주시는 동안 ${joinNames(nameList(going))} 업무는 계속할게요.` : '고르시면 바로 시작할게요.');
  missing.forEach((g) => out.push(`${josa(g.label, '은', '는')} 등록된 제품이 없어요. 업체 및 제품에서 등록하면 바로 준비할게요.`));
  if (fresh.length || choose.length) out.push(execMode === 'run' ? '광고는 설정한 예산과 권한 안일 때만 켜고, 넘으면 그때 여쭤볼게요.' : '준비만 하고 광고는 켜지 않아서 광고비는 나가지 않아요.');
  const issues = fresh.filter((id) => accountIssue(accountOf(productById(id).accountId)));
  if (issues.length) { const ns = nameList(issues); out.push(`${joinNames(ns)}${josa(ns[ns.length - 1], '은', '는').slice(ns[ns.length - 1].length)} 광고 계정 연결이 필요해서 광고 생성만 연결 뒤에 하고, 분석과 소재 제작은 먼저 할게요.`); }
  const t = out.join(' ');
  await say(convId, { text: t.trim() }, 1100);
  const mid = addMsg(convId, { from: 'abloo', type: 'batch', batchId: bid });
  set((s) => { s.batches[bid].msgId = mid; });
  scheduleAll();
  if (choose.length) notify('action', convId, null, '어떤 제품인지 확인해 주세요', choose.map((g) => `${g.label} 후보 ${g.candidates.length}개`).join(' · '), { msgId: mid });
}

// 조건으로 찾은 제품을 한꺼번에 검토할 때: 업체별로 고르고 일괄로 맡겨요
async function bulkFlow(convId, text, tg) {
  const scope = tg.wss.length ? tg.wss : WORKSPACES.map((w) => w.id);
  const ids = PRODUCTS.filter((p) => scope.includes(p.ws) && (p.weekly || p.status === 'new')).map((p) => p.id);
  if (!ids.length) { await say(convId, { text: '조건에 맞는 제품을 찾지 못했어요. 업체 및 제품에서 운영 일정과 신제품 등록을 확인해 주세요.' }); return; }
  const nWs = new Set(ids.map((id) => productById(id).ws)).size;
  await say(convId, { text: `Scout가 운영 일정과 신제품 등록을 확인해서 ${nWs}개 업체 · ${ids.length}개 제품을 찾았어요. 업체별로 확인하고 준비할 제품을 골라 주세요. 준비만 하면 광고비는 나가지 않아요.` }, 1200);
  addMsg(convId, { from: 'abloo', type: 'bulkprep', productIds: ids, execMode: tg.run ? 'run' : 'prepare', status: 'pending' });
}

// 확인을 기다리는 제품 선택에 대한 답(예: '수분 세럼', '둘 다')이면 그 묶음에 바로 반영해요
function matchBatchChoice(convId, text) {
  const open = Object.values(S.batches || {}).filter((b) => b.convId === convId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .flatMap((b) => b.items.filter((it) => it.kind === 'choose').map((it) => ({ b, it })));
  if (!open.length || text.length > 40) return null;
  for (const { b, it } of open) {
    const hit = it.candidates.filter((id) => productById(id).re.test(text));
    if (hit.length) return { batchId: b.id, itemId: it.id, productIds: hit };
    if (/(둘\s*다|전부|모두|전체|다\s*해|다\s*준비)/.test(text)) return { batchId: b.id, itemId: it.id, productIds: it.candidates };
  }
  return null;
}

// 묶음의 프로젝트가 모두 멈춰 설 때(완료 · 승인 대기 · 연결 대기) 업체별 결과를 한 번에 보고해요
function checkBatch(bid) {
  const b = bid && S.batches?.[bid];
  if (!b || b.checking) return;
  const fresh = b.items.filter((it) => it.kind === 'new');
  if (!fresh.length) return;
  let newly = false;
  const settledNow = {};
  for (const it of fresh) {
    const ok = projectSettled(S, S.projects[it.projectId]);
    settledNow[it.projectId] = ok;
    if (ok && !b.settled?.[it.projectId]) newly = true;
  }
  const changed = Object.keys(settledNow).some((k) => !!settledNow[k] !== !!b.settled?.[k]);
  if (!changed) return;
  set((s) => { s.batches[bid].settled = settledNow; });
  if (!newly || !Object.values(settledNow).every(Boolean)) return;
  set((s) => { s.batches[bid].checking = true; });
  setTimeout(() => postBatchReport(bid), 900);
}
async function postBatchReport(bid) {
  const b = S.batches[bid];
  const rows = b.items.map((it) => ({ itemId: it.id, productId: it.productId, wsId: it.wsId, projectId: it.projectId, ...batchItemState(S, it) }));
  const n = (k) => rows.filter((r) => r.key === k).length;
  const ready = n('ready') + n('done');
  const live = n('live');
  const lines = [];
  if (ready) lines.push(`${ready}개 제품의 캠페인 준비를 마쳤어요. 일시중지 상태라 광고비는 나가지 않아요.`);
  if (live) lines.push(`${live}개 제품은 광고가 집행 중이에요.`);
  if (n('connect')) lines.push(`${n('connect')}개 제품은 광고 계정 연결이 필요해요. 연결하면 광고 생성만 이어서 하면 돼요.`);
  if (n('choose')) lines.push(`${n('choose')}개 항목은 어떤 제품인지 확인을 기다리고 있어요.`);
  if (n('failed') + n('partial')) lines.push(`${n('failed') + n('partial')}개 제품은 다 마치지 못했어요. 실패한 작업만 다시 시도할 수 있어요.`);
  const prev = b.reports || [];
  await say(b.convId, { text: `${prev.length ? '업데이트된 결과예요. ' : ''}${lines.join(' ')}`.trim() || '요청하신 업무 결과예요.' }, 900);
  const mid = addMsg(b.convId, { from: 'abloo', type: 'breport', batchId: bid, rows });
  set((s) => {
    const x = s.batches[bid];
    x.checking = false;
    x.reports = [...(x.reports || []), mid];
    conv(s, b.convId)?.messages.forEach((m) => { if (m.type === 'breport' && m.batchId === bid && m.id !== mid) m.superseded = mid; });
  });
  const need = rows.filter((r) => ['ready', 'connect', 'choose'].includes(r.key) && !(r.key === 'ready' && S.projects[r.projectId]?.execMode !== 'run')).length;
  notify(need ? 'action' : 'done', b.convId, null, need ? '광고 준비 결과를 확인해 주세요' : '요청하신 광고 준비를 마쳤어요', `${new Set(rows.map((r) => r.wsId)).size}개 업체 · ${rows.length}개 제품`, { msgId: mid });
}

async function askConnect(pid) {
  const pr = S.projects[pid];
  if (!pr) return;
  const acc = accountOf(pr.accountId);
  if (pr.quiet) {
    sys(pr.convId, `${pr.product} · ${acc?.name || '광고 계정'} ${accountIssue(acc) || '연결 필요'} · 광고 생성만 연결을 기다리고 다른 업무는 계속해요`);
    notify('action', pr.convId, null, '광고 계정 연결이 필요해요', `${pr.product} · ${acc?.name || ''}`, { msgId: S.batches?.[pr.batchId]?.msgId, projectId: pid });
    return;
  }
  await say(pr.convId, { text: `${acc?.name || '광고 계정'} ${accountIssue(acc) === '연결 만료' ? '연결이 만료돼서' : '연결이 필요해서'} Block의 광고 생성만 기다리고 있어요. 분석 · 소재 제작 · 검수는 그대로 진행해요.` }, 700);
  const mid = addMsg(pr.convId, { from: 'abloo', type: 'pconnect', projectId: pid, accountId: pr.accountId });
  ppatch(pid, (p) => { p.connectMsgId = mid; });
  notify('action', pr.convId, null, '광고 계정 연결이 필요해요', `${pr.product} · ${acc?.name || ''}`, { msgId: mid, projectId: pid });
}

// ---------- global actions (모든 화면 공용) ----------
export const G = {
  // 메시지 전송: KRILL과의 대화는 하나의 스레드로 이어져요
  send(convId0, { text, attachments = [], accountId }) {
    const convId = convId0 && (convId0 === MAIN || convId0.startsWith('main_')) ? convId0 : MAIN;
    if (!conv(S, convId)) set((s) => { s.conversations.push(emptyThread(ownerOf(convId))); });
    // 오늘 첫 대화면 KRILL이 먼저 인사해요
    const c0 = conv(S, convId);
    const last = c0.messages[c0.messages.length - 1];
    if (!last || parseDay(last.at).toDateString() !== new Date().toDateString()) addMsg(convId, { from: 'abloo', type: 'text', text: greeting() });
    addMsg(convId, { from: 'user', type: 'text', text, attachments });
    const cr = attachments.filter((a) => a.type === 'creative').map((a) => a.id);
    if (cr.length) setCtx(convId, { lastCreativeIds: cr });
    const c = conv(S, convId);
    const p = c.ctx.pending;
    if (p) {
      if (p.kind === 'env_ads') {
        const pl = /(메타|meta|페이스북|인스타)/i.test(text) ? 'meta' : /(구글|google|유튜브)/i.test(text) ? 'google' : /(틱톡|tiktok)/i.test(text) ? 'tiktok' : /(네이버|naver)/i.test(text) ? 'naver' : /(카카오|kakao)/i.test(text) ? 'kakao' : /atms/i.test(text) ? 'atms' : null;
        if (pl && !/(나중|건너|완료)/.test(text)) { emit({ type: 'modal', modal: { type: 'connect', platformId: pl } }); say(convId, { text: `${PLATFORM_META[pl].name} 인증 창을 열었어요. 인증을 마치면 연결할 계정과 업체를 고를 수 있어요.` }); return convId; }
      }
      const v = parsePending(p, text);
      if (v !== undefined) { resolvePending(convId, p.msgId, v); return convId; }
      const intent = detectIntent(text, { hasActiveDraft: !!activeDraft(convId) });
      if (intent === 'general') { say(convId, { text: p.hint || '선택지에서 골라 주시거나 조금 더 구체적으로 말씀해 주세요.' }); return convId; }
      resolvePending(convId, p.msgId, null);
    }
    route(convId, text, attachments, accountId);
    return convId;
  },
  answerSetup(convId, msgId, values) {
    updMsg(convId, msgId, (m) => { m.values = values; });
    G.answer(convId, msgId, values, '이 설정으로 시작할게요');
  },
  answer(convId, msgId, value, label) {
    addMsg(convId, { from: 'user', type: 'text', text: label });
    resolvePending(convId, msgId, value);
  },
  setViewer(inst, convId) {
    set((s) => {
      if (convId) s.viewers[inst] = convId; else delete s.viewers[inst];
      const c = convId && conv(s, convId);
      if (c) { c.unread = 0; s.notifications.forEach((n) => { if (n.convId === convId) n.read = true; }); }
    });
  },
  markAllRead() { set((s) => { s.notifications.forEach((n) => { n.read = true; }); }); },
  deleteConv(convId) { set((s) => { s.conversations = s.conversations.filter((c) => c.id !== convId); }); },
  cancelTask(id) {
    const t = S.tasks[id];
    if (!t) return;
    const pend = conv(S, t.convId)?.ctx.pending;
    patchTask(id, (x) => { x.status = 'cancelled'; x.activity = '취소됨'; x.steps.forEach((st) => { if (st.status === 'running' || st.status === 'input') st.status = 'pending'; }); });
    if (pend) resolvePending(t.convId, pend.msgId, null);
    if (t.draftId) {
      set((s) => {
        const d = s.drafts[t.draftId];
        if (d && ['pending', 'draft'].includes(d.status)) {
          d.status = 'cancelled';
          s.campaigns = s.campaigns.filter((c) => c.id !== d.campaignId);
          const ex = s.executions.find((e) => e.id === d.execId);
          if (ex) { ex.status = 'cancelled'; ex.approvalNote = '사용자가 업무를 취소했어요'; ex.log = ex.log.filter((l) => l.s !== 'wait'); ex.log.push({ at: nowIso(), s: 'skip', t: '업무 취소' }); }
        }
      });
    }
    sys(t.convId, `'${t.title}' 업무를 취소했어요`);
  },
  toggleFav(id) {
    let on = false;
    set((s) => { const i = s.favorites.indexOf(id); if (i >= 0) s.favorites.splice(i, 1); else { s.favorites.push(id); on = true; } });
    return on;
  },
  setSettings(patch) { set((s) => { Object.assign(s.settings, patch); }); },
  applyDraftPatch(draftId, patch, source) {
    const changes = [];
    set((s) => {
      const d = s.drafts[draftId];
      if (!d || !['pending', 'draft'].includes(d.status)) return;
      for (const [k, v] of Object.entries(patch)) {
        if (same(d.fields[k], v)) continue;
        const before = d.fields[k];
        d.fields[k] = v;
        changes.push({ key: k, label: FIELD_META[k]?.label || k, b: describeValue(k, before, s), a: describeValue(k, v, s) });
        d.changeLog.push({ key: k, before, after: v, source, at: nowIso() });
      }
      if (changes.length) syncCampaignFromDraft(s, d);
    });
    return changes;
  },
  saveDraft(draftId) { set((s) => { const d = s.drafts[draftId]; d.status = 'draft'; d.savedAt = nowIso(); syncCampaignFromDraft(s, d); }); },
  ensureDraftForCampaign(cpId) {
    const cp = S.campaigns.find((c) => c.id === cpId);
    if (cp.draftId && S.drafts[cp.draftId]) return cp.draftId;
    const draftId = uid('d');
    set((s) => {
      const c = s.campaigns.find((x) => x.id === cpId);
      const first = c.ads[0]?.creativeId && creativeById(c.ads[0].creativeId);
      const fields = {
        name: c.name, objective: c.objective, accountId: c.accountId, budgetType: c.lifetimeBudget ? 'lifetime' : 'daily', budget: c.dailyBudget || c.lifetimeBudget,
        adsetName: c.adsets[0]?.name || '', age: c.adsets[0]?.age || [18, 65], gender: c.adsets[0]?.gender || 'all', region: c.adsets[0]?.region || '대한민국 전체',
        placements: 'auto', startDate: c.startDate, endDate: c.endDate, optimization: c.objective === 'sales' ? '구매' : '랜딩페이지 조회',
        adName: c.ads[0]?.name?.replace(/_\d+$/, '') || '소재', creatives: c.ads.map((a) => a.creativeId).filter(Boolean),
        primaryText: first?.primaryText || '', landingUrl: first?.landingUrl || '', cta: c.objective === 'sales' ? 'shop_now' : 'learn_more',
      };
      const execId = c.execIds.find((e) => s.executions.find((x) => x.id === e && x.status === 'waiting')) || null;
      s.drafts[draftId] = { id: draftId, convId: c.convId, platform: c.platform, kind: 'setup', status: c.status === 'pending' ? 'pending' : 'draft', campaignId: c.id, execId, runId: null, baseLabel: '저장된 초안', createdAt: c.createdAt, fields, original: clone(fields), changeLog: [] };
      c.draftId = draftId;
    });
    return draftId;
  },
  // 광고 생성 승인 → 실행 업무 시작
  async approveCreate(draftId, by = 'u1') {
    const d = S.drafts[draftId];
    if (d.taskId) finishTask(d.taskId, 'done', '승인 완료');
    if (d.projectId && S.projects[d.projectId]) {
      const pr = S.projects[d.projectId];
      set((s) => { conv(s, pr.convId)?.messages.forEach((m) => { if (m.type === 'papproval' && m.draftId === draftId && m.status === 'pending') { m.status = 'approved'; m.by = by; m.decidedAt = nowIso(); } }); });
      jpatch(pr.jobs.block, (x) => { x.status = 'running'; x.action = 'AD SETTING에서 광고 만드는 중 · 일시중지 상태'; jlog(x, `생성 승인 · ${nameOf(by)} · 광고 생성 시작`, 'user'); });
      ppatch(pr.id, (p) => { p.status = 'running'; p.stage = 'create'; });
    }
    if (d.convId) sys(d.convId, `${nameOf(by)}님이 광고 생성을 승인했어요`);
    if (!d.convId) {
      // 캠페인 관리에서 실행한 초안도 같은 대화에 결과를 남겨요
      set((s) => {
        s.drafts[draftId].convId = MAIN;
        const cp = s.campaigns.find((c) => c.id === d.campaignId);
        if (cp) cp.convId = MAIN;
        Object.assign(conv(s, MAIN).ctx, { lastDraftId: draftId, lastCampaignId: d.campaignId });
      });
      sys(MAIN, `${nameOf(by)}님이 캠페인 관리에서 광고 생성을 승인했어요`);
    }
    return runDraft(draftId, { by });
  },
  async retryItem(runId, itemId, creativeId, opts = {}) {
    const r0 = S.runs[runId];
    const target = r0.items.find((x) => x.id === itemId);
    set((s) => { s.runs[runId].status = 'running'; s.runs[runId].retrying = itemId; });
    patchTask(r0.taskId, (t) => { t.status = 'executing'; t.activity = '실패 항목 다시 시도 중'; });
    const setItem = (id, status, extra = {}) => set((s) => {
      const it = s.runs[runId].items.find((x) => x.id === id);
      Object.assign(it, { status, error: status === 'failed' ? it.error : undefined, ...extra, at: nowIso() });
      if (status === 'running') s.runs[runId].stage = it.type;
    });
    if (target.type === 'campaign') {
      for (const it of r0.items) { setItem(it.id, 'running'); await sleep(it.type === 'ad' ? 800 : 1000); setItem(it.id, 'success'); }
      patchTask(r0.taskId, (t) => { t.steps.forEach((st) => { st.status = 'done'; st.at = nowIso(); }); t.steps[2].detail = `광고 ${r0.items.filter((x) => x.type === 'ad').length}/${r0.items.filter((x) => x.type === 'ad').length}`; });
    } else {
      setItem(itemId, 'running', creativeId ? { creativeId } : {});
      await sleep(1300);
      setItem(itemId, 'success');
      const ads = S.runs[runId].items.filter((x) => x.type === 'ad');
      patchTask(r0.taskId, (t) => { const ok = ads.filter((x) => x.status === 'success').length; t.steps[2].status = ok === ads.length ? 'done' : 'error'; t.steps[2].detail = `광고 ${ok}/${ads.length}`; });
    }
    set((s) => {
      const ex = s.executions.find((e) => e.id === s.runs[runId].execId);
      const c = creativeId && creativeById(creativeId);
      if (ex) {
        ex.log = ex.log.filter((l) => !(l.s === 'err' && (target.type === 'campaign' || l.t.includes(target.name))) && l.s !== 'skip');
        ex.log.push({ at: nowIso(), s: 'done', t: target.type === 'campaign' ? '실패 항목 다시 시도 · 전체 생성 완료' : `다시 시도 · ${target.name} 등록 완료${c ? ` (소재 변경: ${c.brand})` : ''}` });
      }
      s.runs[runId].retrying = null;
    });
    const r = await finishRun(runId, { retry: true });
    if (opts.silent) return r;
    const pdr = S.drafts[r.draftId];
    if (pdr?.projectId && S.projects[pdr.projectId]) {
      set((s) => { conv(s, r.convId)?.messages.forEach((m) => { if (m.type === 'error' && m.runId === runId && r.status === 'success') m.status = 'resolved'; }); });
      await projectRunDone(pdr.projectId, r, r.status);
      return r;
    }
    const convId = r.convId;
    set((s) => { conv(s, convId)?.messages.forEach((m) => { if (m.type === 'error' && m.runId === runId && r.status === 'success') m.status = 'resolved'; }); });
    if (r.status === 'success') {
      const hasResult = conv(S, convId)?.messages.some((m) => m.type === 'result' && m.runId === runId);
      await say(convId, { text: '실패했던 항목을 다시 시도해서 모두 만들었어요.' });
      if (!hasResult) addMsg(convId, { from: 'abloo', type: 'result', runId });
      addMsg(convId, { from: 'abloo', type: 'approval', kind: 'activate', campaignId: r.campaignId, runId, status: 'pending', text: '광고를 시작하려면 활성화를 승인해 주세요. 활성화하면 광고비가 집행돼요.' });
      notify('done', convId, r.taskId, '실패 항목을 다시 만들었어요', '광고 활성화를 승인할 수 있어요');
    } else {
      await say(convId, { text: '다시 시도했지만 아직 실패한 항목이 있어요.' });
    }
  },
  activate(campaignId, { runId, msgId, convId, by = 'u1' } = {}) {
    const at = nowIso();
    let cp;
    set((s) => {
      cp = s.campaigns.find((c) => c.id === campaignId);
      cp.status = 'active';
      cp.updatedAt = at;
      cp.ads.forEach((a) => { if (a.status === 'paused') a.status = 'active'; });
      const exId = uid('ex');
      cp.execIds.push(exId);
      const n = cp.ads.filter((a) => a.status === 'active').length;
      s.executions.unshift({
        id: exId, title: `${cp.name} 광고 활성화`, type: '광고 활성화', requester: nameOf(ownerOf(convId || cp.convId)), accountId: cp.accountId, at, status: 'done', campaignId, convId: convId || cp.convId,
        changes: [{ k: '집행 상태', b: '일시중지', a: '활성화' }, { k: '활성화된 광고', b: '—', a: `${n}개` }],
        approval: by === 'abloo' ? { by: 'KRILL', at, method: `설정한 예산 안 자동 집행 · 일 ${won(prefOf(s, ownerOf(convId || cp.convId)).spendCap)} 이하`, auto: true } : { by: nameOf(by), at, method: by !== ownerOf(convId || cp.convId) ? '승인 요청 · 결정 카드' : '광고 활성화 승인 화면' },
        log: [{ at, s: 'done', t: by === 'abloo' ? '설정한 예산 안 자동 집행' : '사용자 활성화 승인' }, { at, s: 'done', t: `캠페인 · 광고 ${n}개 활성화` }],
      });
      if (runId && s.runs[runId]) s.runs[runId].activated = at;
      for (const c of s.conversations) for (const m of c.messages) if (((m.type === 'approval' && m.kind === 'activate') || m.type === 'pactivate') && m.campaignId === campaignId && m.status !== 'approved') { m.status = 'approved'; m.doneAt = at; m.by = by; if (by === 'abloo') m.autoSpend = true; }
    });
    const cid = convId || cp.convId;
    const pj = projectOfCampaign(campaignId);
    if (!pj) instantJob(cid, { key: 'task_activate', title: `${cp.name} 광고 활성화`, campaignId, by: by === 'abloo' ? null : `${nameOf(by)}님 승인`, logs: ['광고 계정 권한 확인', `캠페인 · 광고 ${cp.ads.filter((a) => a.status === 'active').length}개 활성화`] });
    if (pj) {
      let lid = pj.jobs.block_live;
      const who = by === 'abloo' ? '설정한 예산 안 자동 집행' : `활성화 승인 · ${nameOf(by)}`;
      if ((!lid || !S.jobs[lid]) && pj.quiet) {
        const lj = makeJob({ convId: pj.convId, projectId: pj.id, key: 'block_live', P: pj.params, ord: 99, status: 'queued' });
        set((s) => { s.jobs[lj.id] = lj; s.projects[pj.id].jobs.block_live = lj.id; });
        lid = lj.id;
      }
      if (lid && S.jobs[lid]) jpatch(lid, (x) => { x.status = 'queued'; x.action = '활성화 시작'; jlog(x, who, by === 'abloo' ? 'run' : 'user'); });
      else jpatch(pj.jobs.block, (x) => { x.status = 'done'; x.finishedAt = at; x.action = '광고 활성화 · 집행 시작'; jlog(x, `${who} · 광고 집행 시작`, 'user'); });
      ppatch(pj.id, (p) => { p.status = 'live'; p.stage = 'live'; p.activatedAt = at; p.autoSpent = by === 'abloo'; });
      scheduleAll();
    }
    if (cid && pj?.quiet) {
      sys(cid, by === 'abloo' ? `${pj.product} · 설정한 예산 안이라 KRILL이 광고를 집행했어요 · 일 ${won(pj.budget)}` : `${pj.product} · ${nameOf(by)}님이 광고 활성화를 승인했어요 · 일 ${won(pj.budget)}`);
    } else if (cid) {
      sys(cid, by === 'abloo' ? `설정한 예산(일 ${won(wk(cid).spendCap)}) 안이라 Block이 광고를 켰어요 · 언제든 일시중지할 수 있어요` : `${nameOf(by)}님이 광고 활성화를 승인했어요 · Block이 광고를 켰어요`);
      say(cid, { text: `Block이 '${cp.name}' 캠페인을 활성화했어요. 시작일부터 일 예산 안에서 광고가 게재돼요.` });
    }
  },
  laterActivate(convId, msgId) { updMsg(convId, msgId, (m) => { m.status = 'later'; }); },
  pause(campaignId) {
    const at = nowIso();
    const c0 = S.campaigns.find((c) => c.id === campaignId);
    if (c0) instantJob(c0.convId, { key: 'task_pause', title: `${c0.name} 일시중지`, campaignId, by: `${USER.name}님 요청`, logs: [`캠페인 · 광고 ${c0.ads.filter((a) => a.status === 'active').length}개 일시중지`] });
    set((s) => {
      const cp = s.campaigns.find((c) => c.id === campaignId);
      cp.status = 'paused';
      cp.updatedAt = at;
      cp.ads.forEach((a) => { if (a.status === 'active') a.status = 'paused'; });
      const exId = uid('ex');
      cp.execIds.push(exId);
      s.executions.unshift({ id: exId, title: `${cp.name} 일시중지`, type: '광고 일시중지', requester: USER.name, accountId: cp.accountId, at, status: 'done', campaignId, convId: null, changes: [{ k: '집행 상태', b: '활성화', a: '일시중지' }], approval: { by: USER.name, at, method: '일시중지 확인 모달' }, log: [{ at, s: 'done', t: '캠페인 일시중지' }] });
    });
  },
  async approveBudget(convId, msgId, { auto, by = 'u1' } = {}) {
    const m = conv(S, convId).messages.find((x) => x.id === msgId);
    updMsg(convId, msgId, (x) => { x.status = 'running'; });
    sys(convId, auto ? '알아서 진행 · 설정한 범위 안이라 Block에게 예산 변경을 맡겼어요' : `${nameOf(by)}님이 예산 변경을 승인했어요 · Block에게 맡겼어요`);
    const cp = S.campaigns.find((c) => c.id === m.campaignId);
    const tid = newTask(convId, { kind: 'execute', title: `${cp.name} 예산 변경`, steps: [['예산 변경 적용', '예산 변경 적용 중']], campaignId: cp.id });
    const at = nowIso();
    const exId = uid('ex');
    set((s) => {
      s.executions.unshift({ id: exId, title: `${cp.name} 일 예산 변경`, type: '예산 변경', requester: nameOf(ownerOf(convId)), accountId: cp.accountId, at, status: 'running', campaignId: cp.id, convId, changes: [{ k: '일 예산', b: won(m.prev), a: won(m.next) }], approval: auto ? { by: 'KRILL', at, method: '알아서 진행 · 설정한 조건 안 예산 변경', auto: true } : { by: nameOf(by), at, method: by !== ownerOf(convId) ? '승인 요청 · 결정 카드' : '채팅 내 변경 승인' }, log: [{ at, s: 'done', t: `변경 요청 확인 · ${won(m.prev)} → ${won(m.next)}` }, { at, s: 'done', t: auto ? '알아서 진행 · 설정한 조건 안' : '사용자 승인' }] });
      s.campaigns.find((c) => c.id === cp.id).execIds.push(exId);
    });
    await prepare(tid, 300);
    await runStep(tid, 0, 1300, `${won(m.prev)} → ${won(m.next)}`);
    const done = nowIso();
    set((s) => {
      const c = s.campaigns.find((x) => x.id === m.campaignId);
      c.dailyBudget = m.next;
      c.updatedAt = done;
      const ex = s.executions.find((e) => e.id === exId);
      ex.status = 'done';
      ex.log.push({ at: done, s: 'done', t: '캠페인 예산 변경 완료' });
    });
    finishTask(tid, 'done');
    updMsg(convId, msgId, (x) => { x.status = 'approved'; x.doneAt = done; x.execId = exId; });
    await say(convId, { text: `Block이 일 예산을 ${won(m.next)}으로 바꿨어요.` });
    notify('done', convId, tid, '예산 변경을 완료했어요', `${cp.name} · ${won(m.next)}`);
  },
  rejectApproval(convId, msgId) {
    updMsg(convId, msgId, (x) => { x.status = 'rejected'; });
    say(convId, { text: '알겠어요. 변경하지 않고 그대로 둘게요.' });
  },
  retrySearch(convId, msgId, text) {
    updMsg(convId, msgId, (x) => { x.status = 'resolved'; });
    searchFlow(convId, text, { retry: true });
  },
  connectPlatform(pid, { write, accountIds }) {
    const at = nowIso();
    set((s) => {
      const p = s.platforms.find((x) => x.id === pid);
      const found = (DISCOVERABLE[pid] || []).filter((a) => accountIds.includes(a.id));
      p.status = 'connected';
      p.connectedAt = p.connectedAt || at;
      p.connectedBy = p.connectedBy || USER.name;
      for (const a of found) if (!p.accounts.find((x) => x.id === a.id)) p.accounts.push({ ...a, perm: write ? 'write' : 'read', currency: 'KRW' });
      s.executions.unshift({ id: uid('ex'), title: `${PLATFORM_META[pid].name} 계정 연동`, type: '계정 연동', requester: USER.name, accountId: found[0]?.id || null, at, status: 'done', campaignId: null, convId: null, changes: [{ k: '연결된 계정', b: '—', a: `${found.length}개 (${write ? '광고 생성·수정' : '읽기'})` }], approval: { by: USER.name, at, method: '계정 연동 권한 동의' }, log: [{ at, s: 'done', t: `${found.length}개 계정 연결` }] });
    });
  },
  disconnectPlatform(pid) { set((s) => { const p = s.platforms.find((x) => x.id === pid); p.status = 'disconnected'; p.accounts = []; p.connectedAt = null; }); },
  upgradePerm(accountId) { set((s) => { for (const p of s.platforms) for (const a of p.accounts) if (a.id === accountId) a.perm = 'write'; }); },


  // 팀원 관리 — 초대하면 '초대 대기', 수락하면 업무를 넘길 수 있어요
  addMember({ name, email, role, perm, by = 'u1' }) {
    const id = uid('u');
    const at = nowIso();
    const nm = name.trim();
    const initials = nm.length === 3 ? nm.slice(1) : nm.length <= 2 ? nm : nm.slice(0, 2);
    set((s) => {
      s.members.push({ id, name: nm, initials, email: email.trim(), role, team: memberOf(by).team || '퍼포먼스 마케팅팀', color: PALETTE[s.members.length % PALETTE.length], perm, status: 'invited', invitedAt: at, invitedBy: by });
      s.conversations.push(emptyThread(id));
      s.memberPrefs[id] = normWork(DEFAULT_WORK);
    });
    // 프로토타입: 잠시 뒤 초대를 수락해요
    setTimeout(() => G.acceptMember(id), 3500);
    return id;
  },
  acceptMember(id) {
    const m = S.members.find((x) => x.id === id);
    if (!m || m.status !== 'invited') return;
    set((s) => { const x = s.members.find((y) => y.id === id); x.status = 'active'; x.joinedAt = nowIso(); });
    const inv = threadOf(m.invitedBy || 'u1');
    sys(inv, `${m.name}님이 팀에 들어왔어요. 이제 업무를 넘길 수 있어요`);
    notify('done', inv, null, `${m.name}님이 초대를 수락했어요`, `${m.role} · ${m.perm === 'write' ? '승인 가능' : '읽기만'}`);
  },
  updateMember(id, patch) { set((s) => { const x = s.members.find((y) => y.id === id); if (x) Object.assign(x, patch); }); },
  removeMember(id) {
    const busy = Object.values(S.handoffs).some((h) => h.status === 'pending' && (h.to === id || h.from === id));
    if (busy) return false;
    set((s) => { s.members = s.members.filter((x) => x.id !== id); });
    return true;
  },
  // 업무 넘기기: 보내는 사람 대화에는 보낸 카드, 받는 사람 대화에는 결정 카드가 생겨요
  handoff({ from = 'u1', to, kind = 'approval', target, note = '' }) {
    const id = uid('h');
    const at = nowIso();
    const fromConv = threadOf(from);
    const toConv = threadOf(to);
    const title = targetTitle(S, target, kind);
    const action = kind === 'task' ? '업무 인계' : ACTION_LABEL[target.type];
    set((s) => {
      s.handoffs[id] = { id, kind, from, to, target, note, title, action, status: 'pending', createdAt: at, fromConv, toConv };
      markTarget(s, s.handoffs[id], id);
      if (!conv(s, toConv)) s.conversations.push(emptyThread(to));
    });
    const outMsgId = addMsg(fromConv, { from: 'abloo', type: 'handoff', handoffId: id, side: 'out' });
    const tc = conv(S, toConv);
    const last = tc.messages[tc.messages.length - 1];
    if (!last || parseDay(last.at).toDateString() !== new Date().toDateString()) addMsg(toConv, { from: 'abloo', type: 'text', text: greeting() });
    addMsg(toConv, { from: 'abloo', type: 'text', text: kind === 'task' ? `${memberOf(to).initials}님, ${nameOf(from)}님이 '${title}' 업무를 넘겼어요. 지금까지 진행한 내용을 정리해 뒀어요.` : `${memberOf(to).initials}님, ${nameOf(from)}님이 ${action}을 요청했어요. 판단에 필요한 내용을 정리해 뒀어요.` });
    const inMsgId = addMsg(toConv, { from: 'abloo', type: 'handoff', handoffId: id, side: 'in' });
    set((s) => { Object.assign(s.handoffs[id], { outMsgId, inMsgId }); });
    notify('action', toConv, null, kind === 'task' ? '업무를 넘겨받았어요' : '결정이 필요한 요청이 왔어요', `${nameOf(from)} · ${title}`, { msgId: inMsgId, handoffId: id });
    return id;
  },
  cancelHandoff(id) {
    const h = S.handoffs[id];
    if (!h || h.status !== 'pending') return;
    set((s) => {
      Object.assign(s.handoffs[id], { status: 'cancelled', decidedAt: nowIso() });
      markTarget(s, h, null);
    });
    sys(h.toConv, `${nameOf(h.from)}님이 '${h.title}' 요청을 취소했어요`);
    sys(h.fromConv, `'${h.title}' 요청을 취소했어요`);
  },
  // 받는 사람의 결정: approve · changes · decline (승인 요청) / accept · return (업무 인계)
  async decideHandoff(id, decision, { note = '' } = {}) {
    const h = S.handoffs[id];
    if (!h || h.status !== 'pending') return;
    const who = nameOf(h.to);
    const t = h.target;
    set((s) => { Object.assign(s.handoffs[id], { status: HO_STATUS[decision], decidedAt: nowIso(), decisionNote: note }); });
    if (decision === 'approve') {
      if (t.type === 'draft') G.approveCreate(t.draftId, h.to);
      else if (t.type === 'activate') G.activate(t.campaignId, { runId: t.runId, msgId: t.msgId, convId: h.fromConv, by: h.to });
      else G.approveBudget(h.fromConv, t.msgId, { by: h.to });
      notify('done', h.fromConv, null, `${who}님이 승인했어요`, h.title, { msgId: h.outMsgId });
      await say(h.toConv, { text: `승인했어요. 진행 결과는 ${nameOf(h.from)}님 대화에 이어서 알려드릴게요.` }, 500);
      return;
    }
    if (decision === 'accept') {
      const d = S.drafts[t.draftId];
      set((s) => {
        const dd = s.drafts[t.draftId];
        dd.convId = h.toConv;
        dd.handoffFrom = h.from;
        const tk = dd.taskId && s.tasks[dd.taskId];
        if (tk) tk.convId = h.toConv;
        const cp = s.campaigns.find((c) => c.id === dd.campaignId);
        if (cp) cp.convId = h.toConv;
        const ex = s.executions.find((e) => e.id === dd.execId);
        if (ex) { ex.convId = h.toConv; ex.requester = who; ex.log.push({ at: nowIso(), s: 'done', t: `${nameOf(h.from)}님에게서 업무 인계` }); }
        Object.assign(conv(s, h.toConv).ctx, { lastDraftId: dd.id, lastCampaignId: dd.campaignId });
      });
      sys(h.fromConv, `${who}님이 '${h.title}' 업무를 맡았어요`);
      notify('done', h.fromConv, null, `${who}님이 업무를 맡았어요`, h.title, { msgId: h.outMsgId });
      await say(h.toConv, { text: '업무를 맡았어요. 아래 세팅에서 이어서 진행하면 돼요. 광고 생성과 활성화는 준호님 승인으로 진행돼요.'.replace('준호', memberOf(h.to).initials) }, 500);
      const sid = addMsg(h.toConv, { from: 'abloo', type: 'setup', draftId: d.id });
      if (d.taskId) set((s) => { if (s.tasks[d.taskId]) { s.tasks[d.taskId].msgId = sid; s.tasks[d.taskId].status = 'awaiting_approval'; s.tasks[d.taskId].activity = '사용자 확인 대기'; } });
      return;
    }
    // changes · decline · return → 보낸 사람에게 돌아가요
    set((s) => { markTarget(s, h, null); });
    const verb = { changes: '수정을 요청했어요', decline: '반려했어요', return: '업무를 돌려보냈어요' }[decision];
    const tail = decision === 'changes' ? '세팅을 고친 뒤 직접 승인하거나, 다시 요청할 수 있어요.' : decision === 'return' ? '업무는 그대로 서연님이 이어서 맡아요.'.replace('서연', memberOf(h.from).initials) : '세팅은 그대로 남아 있어요. 고치거나 업무를 취소할 수 있어요.';
    await say(h.fromConv, { text: `${who}님이 ${verb}.${note ? `\n“${note}”` : ''}\n${tail}` }, 600);
    notify('action', h.fromConv, null, `${who}님이 ${verb}`, h.title, { msgId: h.outMsgId });
    await say(h.toConv, { text: `${nameOf(h.from)}님에게 전달했어요.` }, 400);
  },
  // 대화 초기화: 스레드와 업무를 비우고 처음 상태로 (온보딩 완료 상태는 유지)
  resetAll() { waiters.clear(); S = init('fresh'); subs.forEach((f) => f()); persist(); },
  // 예시 데이터: 지난 업무 기록이 담긴 스레드로 바꿔요
  loadDemo() { waiters.clear(); S = init('demo'); subs.forEach((f) => f()); persist(); },
  // 첫 사용: 소개 화면을 마치면 온보딩 대화를 시작해요
  // 첫 사용: 다이브 인트로를 마치면 같은 스레드에서 온보딩 대화를 시작해요
  // ---------- 온보딩 (KRILL 온보딩 PRD) ----------
  // 브랜드 경험(심해 4단계)을 마치거나 건너뛰면 로그인으로 가요
  finishBrand() { setPrefs({ introDone: true }); },
  backToBrand() { setPrefs({ introDone: false }); },
  // 로그인 (Mock): 로그인만으로 플랜 결제나 광고 권한 승인이 되지 않아요
  signIn({ provider, email }) {
    const patch = { authed: true, authProvider: provider, authEmail: email || '' };
    if (!S.prefs.onbDone && !S.prefs.onbStep) patch.onbStep = 'name';
    setPrefs(patch);
  },
  signOut() { waiters.clear(); setPrefs({ authed: false }); },
  setAiName(name) {
    const n = (name || '').trim();
    setMasterName(n);
    setPrefs({ aiName: n });
  },
  setOnbStep(step) { setPrefs({ onbStep: step }); },
  setOnbMeta(patch) { setPrefs(Object.fromEntries(Object.entries(patch || {}).filter(([k]) => ['teamSeen', 'policyVersion', 'policyAt', 'onbPending'].includes(k)))); },
  // 개인화 완료: 자율 실행은 켜고, 추가 결제 · 광고비는 명시적으로 바꾸기 전까지 승인 필요예요
  completeOnboarding({ work, skipped } = {}) {
    const base = { mode: 'auto', extraCost: 'ask', adSpend: 'ask' };
    G.setWork(work ? { ...base, ...work } : base, 'u1');
    const at = nowIso();
    setPrefs({ onbDone: true, onbStep: null, onbPending: null, policyVersion: S.prefs.policyVersion || POLICY_VERSION, policyAt: S.prefs.policyAt || at, costSkipped: !!skipped });
    S = init('fresh');
    // 처음 사용하는 사용자: Free 플랜으로 시작하고, 메인 채팅에서 업무 환경을 대화로 준비해요
    if (S.prefs.startMode === 'new' && !S.env?.legacy) {
      S = { ...S, env: ENV_INIT() };
      saveEnv(S.env);
      applyScope();
      const plan = planOf(S);
      set((s) => {
        const c = conv(s, MAIN) || (s.conversations = [emptyThread()], s.conversations[0]);
        c.messages.push({ id: uid('m'), from: 'system', type: 'system', at, text: `${plan.name} 플랜이 적용됐어요 · 월 ${fmtCr(plan.credits)} 크레딧 · 결제 수단 없이 바로 쓸 수 있어요` });
        c.updatedAt = at;
      });
      persist();
      setTimeout(() => { envFlow(MAIN).catch((e) => console.error(e)); }, 500);
      return MAIN;
    }
    set((s) => {
      const c = conv(s, MAIN) || (s.conversations = [emptyThread()], s.conversations[0]);
      c.messages.push({
        id: uid('m'), from: 'abloo', type: 'text', at,
        text: `반가워요${USER.initials ? `, ${USER.initials}님` : ''}!\n저와 에이전트들이 함께 일할 준비가 되었어요.\n복잡한 마케팅 업무도 편하게 맡겨 주세요.\n\n어떤 일부터 함께 시작해 볼까요?`,
        quick: FIRST_TASKS,
      });
      c.updatedAt = at;
    });
    persist();
    return MAIN;
  },
  restartOnboarding() { waiters.clear(); envRunning = false; try { localStorage.removeItem(LS_STATE); } catch (e) { /* noop */ } clearBilling(); clearRoutine(); clearPerf(); clearEnv(); setPrefs({ introDone: false, onbDone: false, authed: false, startMode: null, onbPending: null, onbStep: null }); S = init('fresh'); S.bill = freshBilling('free'); saveBilling(S.bill); subs.forEach((f) => f()); },
  // 업무 진행 방식 · 확인 조건 바꾸기
  setWork(patch, uid = 'u1') {
    const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ['mode', 'extraCost', 'extraCap', 'adSpend', 'spendCap', 'wsShares'].includes(k)));
    if (uid === 'u1') { setPrefs(normWork({ ...S.prefs, ...pick(patch) })); scheduleAll(); return; }
    set((s) => { s.memberPrefs[uid] = normWork({ ...prefOf(s, uid), ...pick(patch) }); });
  },
  askSetup(convId) { return askSetup(convId); },

  // ---------- 에이전트 업무 제어 ----------
  pauseJob(id, by = 'u1') {
    const j = S.jobs[id];
    if (!j) return;
    if (JOB_LIVE.includes(j.status) && !j.draftId) {
      if (j.pauseReq) return;
      jpatch(id, (x) => { x.pauseReq = true; jlog(x, `일시정지 요청 · ${nameOf(by)} · 지금 단계를 마치고 멈춰요`, 'user'); });
      sys(j.convId, `'${j.title}' 업무 일시정지를 요청했어요 · ${agentName(j.agent)}`);
    } else if (j.status === 'queued') {
      jpatch(id, (x) => { x.status = 'paused'; x.action = '시작 전에 일시정지했어요'; jlog(x, `일시정지 · ${nameOf(by)} · 시작 전이라 바로 멈췄어요`, 'user'); });
      sys(j.convId, `'${j.title}' 업무를 일시정지했어요 · ${agentName(j.agent)}`);
      if (j.projectId) schedule(j.projectId);
    }
  },
  cancelPause(id) {
    const j = S.jobs[id];
    if (j?.pauseReq) jpatch(id, (x) => { jlog(x, x.takeReq ? '직접 제어 요청 취소' : '일시정지 요청 취소', 'user'); x.pauseReq = false; x.takeReq = false; });
  },
  // 실행 중에 직접 제어를 누르면 지금 단계를 마친 안전한 지점에서 넘겨받아요
  requestTakeOver(id, by = 'u1') {
    const j = S.jobs[id];
    if (!j || !TOOLS[j.tool]?.live) return;
    if (j.status === 'paused') { G.takeOver(id, by); return; }
    if (!JOB_LIVE.includes(j.status) || j.draftId || j.pauseReq) return;
    jpatch(id, (x) => { x.pauseReq = true; x.takeReq = true; x.controlBy = by; jlog(x, `직접 제어 요청 · ${nameOf(by)} · 지금 단계를 마치고 넘겨드려요`, 'user'); });
  },
  resumeJob(id, by = 'u1') {
    const j = S.jobs[id];
    if (!j || j.status !== 'paused') return;
    // 재개하면 대기열로 돌아가고, 선행 업무와 에이전트 자리가 준비되면 멈춘 지점부터 이어서 해요
    jpatch(id, (x) => { x.status = 'queued'; x.action = '이어서 할 순서를 기다리는 중'; jlog(x, `재개 · ${nameOf(by)}`, 'user'); });
    scheduleAll();
    sys(j.convId, `'${j.title}' 업무를 다시 시작했어요 · ${agentName(j.agent)}`);
    if (j.projectId) { schedule(j.projectId); refreshProject(j.projectId); }
  },
  takeOver(id, by = 'u1') {
    const j = S.jobs[id];
    if (!j || j.status !== 'paused' || !TOOLS[j.tool]?.live) return;
    jpatch(id, (x) => { x.status = 'user_control'; x.controlBy = by; x.action = `${nameOf(by)}님이 직접 제어하는 중`; jlog(x, `직접 제어 시작 · ${nameOf(by)}`, 'user'); });
    if (j.projectId) { schedule(j.projectId); refreshProject(j.projectId); }
  },
  userEdit(id, edit) {
    const j = S.jobs[id];
    if (!j || j.status !== 'user_control') return;
    jpatch(id, (x) => {
      const i = x.edits.findIndex((e) => e.key === edit.key);
      if (i >= 0) x.edits.splice(i, 1); else x.edits.push({ ...edit, at: nowIso() });
      jlog(x, `${i >= 0 ? '되돌림' : '직접 변경'} · ${edit.label}`, 'user');
    });
  },
  returnControl(id) {
    const j = S.jobs[id];
    if (!j || j.status !== 'user_control') return;
    jpatch(id, (x) => { x.status = 'running'; x.revalidate = true; x.controlBy = null; x.action = '바뀐 화면을 다시 확인하는 중'; jlog(x, `에이전트에게 돌려줌 · 변경 ${x.edits.length}개`, 'user'); });
    if (!runners.has(id)) runJob(id);
    if (j.projectId) { schedule(j.projectId); refreshProject(j.projectId); }
  },
  // 멀티 프로젝트 — 확인을 기다리던 제품 고르기 (다른 프로젝트는 그동안 계속 진행해요)
  chooseBatch(bid, itemId, productIds, { typed, by = 'u1' } = {}) {
    const b = S.batches?.[bid];
    const idx = b ? b.items.findIndex((x) => x.id === itemId && x.kind === 'choose') : -1;
    if (idx < 0 || !productIds?.length) return;
    const it = b.items[idx];
    const all = productIds.length === it.candidates.length && productIds.length > 1;
    if (!typed) addMsg(b.convId, { from: 'user', type: 'text', text: all ? `등록된 ${it.label} 전체` : nameList(productIds).join(', ') });
    const fresh = productIds.filter((id) => !activeProjectOf(id));
    const slots = splitSlots(fresh.length + Object.values(S.projects || {}).filter((p) => ['running'].includes(p.status)).length);
    const made = productIds.map((id) => batchItemFor(bid, id, slots));
    set((s) => { const x = s.batches[bid]; x.items.splice(idx, 1, ...made); x.updatedAt = nowIso(); });
    const names = joinNames(nameList(productIds));
    const dup = productIds.filter((id) => !fresh.includes(id));
    say(b.convId, { text: `${names}${josa(nameList(productIds).slice(-1)[0], '으로', '로').slice(nameList(productIds).slice(-1)[0].length)} 확인했어요. ${fresh.length ? `${joinNames(nameList(fresh))} 광고 준비를 바로 시작할게요.` : ''}${dup.length ? ` ${joinNames(nameList(dup))}${josa(nameList(dup).slice(-1)[0], '은', '는').slice(nameList(dup).slice(-1)[0].length)} 이미 진행 중이라 기존 업무를 이어서 할게요.` : ''}`.trim() }, 700);
    scheduleAll();
  },
  // 광고 일괄 준비 카드에서 고른 제품을 업체 · 제품별 프로젝트로 맡겨요
  async submitBulk(convId, msgId, { productIds, execMode }) {
    if (!productIds?.length) return;
    updMsg(convId, msgId, (m) => { m.status = 'done'; m.chosen = productIds; m.execMode = execMode; m.decidedAt = nowIso(); });
    addMsg(convId, { from: 'user', type: 'text', text: execMode === 'run' ? `승인 범위 안에서 ${productIds.length}개 제품 광고 준비 및 집행` : `${productIds.length}개 제품 광고 준비하기` });
    const bid = newBatch(convId, { request: `광고 일괄 준비 · ${productIds.length}개 제품`, execMode, source: 'bulk' });
    const fresh = productIds.filter((id) => !activeProjectOf(id));
    const slots = splitSlots(fresh.length);
    const items = productIds.map((id) => batchItemFor(bid, id, slots));
    set((s) => { s.batches[bid].items = items; s.batches[bid].bulkMsgId = msgId; });
    updMsg(convId, msgId, (m) => { m.batchId = bid; });
    const issues = fresh.filter((id) => accountIssue(accountOf(productById(id).accountId)));
    const nWs = new Set(productIds.map((id) => productById(id).ws)).size;
    await say(convId, { text: `${nWs}개 업체 · ${productIds.length}개 제품을 제품별 프로젝트로 나눠서 동시에 준비할게요.${fresh.length < productIds.length ? ` ${productIds.length - fresh.length}개는 이미 진행 중이라 기존 업무를 이어서 해요.` : ''}${issues.length ? ` ${joinNames(nameList(issues))}${josa(nameList(issues).slice(-1)[0], '은', '는').slice(nameList(issues).slice(-1)[0].length)} 광고 계정 연결이 필요해서 광고 생성만 연결 뒤에 해요.` : ''} ${execMode === 'run' ? '광고는 설정한 예산과 권한 안일 때만 켜요.' : '준비만 해서 광고비는 나가지 않아요.'}`.trim() }, 900);
    const mid = addMsg(convId, { from: 'abloo', type: 'batch', batchId: bid });
    set((s) => { s.batches[bid].msgId = mid; });
    scheduleAll();
  },
  // 연결이 만료된 광고 계정을 다시 연결해요 (Mock · 실제 계정에 접속하지 않아요). 기다리던 외부 실행만 이어서 해요.
  // ---------- 플러그인 (모두 시뮬레이션 · 실제 인증 정보나 외부 데이터는 바꾸지 않아요) ----------
  connectPlugin(pluginId, { scope = 'team', wsId = null, perms, by = 'u1', convId, msgId } = {}) {
    const pl = PLUGIN_BY[pluginId];
    if (!pl) return null;
    const ws = scope === 'ws' && wsId ? wsById(wsId) : null;
    if (scope === 'ws' && !ws) return null;
    // 같은 범위에 이미 연결된 계정이 있으면 새로 만들지 않고 그 계정을 써요
    const dup = connsOf(S.plug, pluginId).find((c) => c.scope === scope && (scope !== 'ws' || c.wsId === wsId) && (scope !== 'personal' || c.connectedBy === by));
    const id = dup?.id || uid('pc');
    const at = nowIso();
    const slug = ws ? (ws.siteUrl || '').replace(/^https?:\/\//, '').split('.')[0] || ws.id : null;
    const granted = Object.fromEntries(pl.perms.map((k) => [k, k === 'read' ? true : !!(perms ? perms[k] : pl.defaults.includes(k))]));
    plugSet((p) => {
      p.conns[id] = { ...(p.conns[id] || {}), id, pluginId, scope, wsId: scope === 'ws' ? wsId : null, account: p.conns[id]?.account || mockAccount(pluginId, scope, slug), perms: granted, status: 'connected', connectedAt: p.conns[id]?.connectedAt || at, reconnectedAt: dup ? at : null, connectedBy: by, lastUsedAt: p.conns[id]?.lastUsedAt || null };
    });
    let projectId = null;
    if (convId && msgId) updMsg(convId, msgId, (m) => { m.status = 'connected'; m.connId = id; projectId = m.projectId || null; });
    // '연결하지 않고 진행'했던 프로젝트도 이제 다시 쓸 수 있어요
    if (projectId) ppatch(projectId, (p) => { if (p.plugSkip) delete p.plugSkip[pluginId]; });
    // 같은 플러그인을 기다리던 다른 카드도 함께 정리해요 (이번 연결로 쓸 수 있게 된 것만)
    const resolved = [];
    set((s) => {
      for (const c of s.conversations) for (const m of c.messages) {
        if (m.type !== 'plugin' || m.pluginId !== pluginId || m.status !== 'pending' || m.id === msgId) continue;
        const pr = m.projectId && s.projects?.[m.projectId];
        if (canUse(usableConn(s.plug, pluginId, { wsId: pr?.wsId || m.wsId || null, userId: ownerOf(c.id) }), m.perm || 'read')) { m.status = 'connected'; m.connId = id; resolved.push({ convId: c.id, projectId: m.projectId || null }); }
      }
    });
    // 플러그인 화면에서 연결해도, 채팅에서 기다리던 업무가 있으면 그 대화에 이어서 알려 드려요
    const first = convId ? { convId, projectId } : resolved[0] || {};
    resumeAfterConnect(pluginId, first);
    return id;
  },
  disconnectPlugin(connId) {
    const c = S.plug?.conns?.[connId];
    if (!c) return;
    const pl = PLUGIN_BY[c.pluginId];
    plugSet((p) => { delete p.conns[connId]; });
    // 쓰던 업무는 즉시 사용을 멈춰요
    set((s) => {
      for (const j of Object.values(s.jobs || {})) {
        if (j.pluginNow === c.pluginId && j.plugConn === connId) { j.action = `${pl.name} 연결 해제 · 사용을 멈췄어요`; j.log.push({ at: nowIso(), t: `${pl.name} 연결 해제 · 사용을 바로 멈춤`, s: 'warn', p: c.pluginId }); }
      }
    });
  },
  reconnectPlugin(connId) {
    const c = S.plug?.conns?.[connId];
    if (!c) return;
    plugSet((p) => { Object.assign(p.conns[connId], { status: 'connected', reconnectedAt: nowIso() }); });
    scheduleAll();
  },
  setPluginPerm(connId, perm, on) {
    if (!S.plug?.conns?.[connId] || perm === 'read') return;
    plugSet((p) => { p.conns[connId].perms = { ...p.conns[connId].perms, [perm]: !!on }; });
    if (on) resumeAfterConnect(S.plug.conns[connId].pluginId, {});
  },
  setPluginScope(connId, scope, wsId) {
    const c = S.plug?.conns?.[connId];
    if (!c) return false;
    if (scope === 'ws' && !wsById(wsId)) return false;
    const clash = connsOf(S.plug, c.pluginId).some((x) => x.id !== connId && x.scope === scope && (scope !== 'ws' || x.wsId === wsId) && (scope !== 'personal' || x.connectedBy === c.connectedBy));
    if (clash) return false;
    plugSet((p) => { Object.assign(p.conns[connId], { scope, wsId: scope === 'ws' ? wsId : null }); });
    scheduleAll();
    return true;
  },
  // 시뮬레이션: 연결 오류를 일으켜 자동 복구를 확인해요
  breakPlugin(connId) {
    if (!S.plug?.conns?.[connId]) return;
    plugSet((p) => { p.conns[connId].status = 'error'; p.conns[connId].errorAt = nowIso(); });
  },
  // ---------- 플랜 · 크레딧 · 결제 (시뮬레이션 · 실제로 청구되지 않아요) ----------
  addPayMethod({ kind = 'card', label } = {}) {
    const id = uid('pm');
    const last4 = String(Math.floor(Math.random() * 9000) + 1000);
    billSet((b) => { const first = !b.methods.length; b.methods.push({ id, kind, label: (label || '').trim() || (kind === 'card' ? '신용카드' : '간편결제'), last4, isDefault: first, addedAt: nowIso() }); });
    return id;
  },
  removePayMethod(id) {
    billSet((b) => { const was = b.methods.find((m) => m.id === id)?.isDefault; b.methods = b.methods.filter((m) => m.id !== id); if (was && b.methods[0]) b.methods[0].isDefault = true; });
  },
  setDefaultPayMethod(id) { billSet((b) => { b.methods.forEach((m) => { m.isDefault = m.id === id; }); }); },
  setPayFail(on) { billSet((b) => { b.failNext = !!on; }); },
  // 결제 시뮬레이션 — 실패 테스트가 켜져 있으면 한 번 실패해요
  payNow({ item, kind, amount, methodId, credits }) {
    const b = S.bill;
    const m = b.methods.find((x) => x.id === methodId) || defMethodOf(b);
    const at = nowIso();
    if (!m) return { ok: false, reason: 'nomethod' };
    const fail = !!b.failNext;
    billSet((x) => { x.payments.unshift({ id: uid('pay'), at, item, kind, credits: credits || null, amount, status: fail ? 'failed' : 'paid', method: methodText(m), receipt: fail ? null : receiptNo(), reason: fail ? '카드사 승인 거절 (테스트)' : null }); if (fail) x.failNext = false; });
    return fail ? { ok: false, reason: 'declined' } : { ok: true };
  },
  buyCredits(n, methodId, { convId } = {}) {
    const p = planOf(S);
    const amt = Math.floor(Number(n) || 0);
    if (!p.buy) return { ok: false, reason: 'plan' };
    if (amt < BUY_MIN || amt > BUY_MAX) return { ok: false, reason: 'range' };
    const r = G.payNow({ item: `추가 크레딧 ${fmtCr(amt)}`, kind: 'credit', amount: amt * CREDIT_PRICE, methodId, credits: amt });
    if (!r.ok) return r;
    billSet((b) => { b.credits.extra += amt; b.ledger.unshift({ id: uid('lg'), at: nowIso(), kind: 'purchase', credits: amt, amount: amt * CREDIT_PRICE }); });
    afterCreditUp(creditWaiting().length ? `크레딧 ${fmtCr(amt)}을 충전했어요.` : null, convId);
    return { ok: true };
  },
  // 추가 결제 한도를 넘은 업무: 이번만 부족한 만큼 구매해요
  approveCreditOnce(convId, msgId) {
    const need = creditWaiting(convId).reduce((a, j) => a + jobCredit(j), 0) - available(S.bill);
    const n = Math.max(BUY_MIN, Math.ceil(Math.max(0, need) / 100) * 100);
    const r = G.buyCredits(n, null, { convId });
    if (r.ok) updMsg(convId, msgId, (m) => { m.status = 'resolved'; m.decided = 'buy'; });
    return { ...r, n };
  },
  cancelCreditJobs(convId, msgId) {
    const ids = creditWaiting(convId).map((j) => j.id);
    set((s) => { for (const id of ids) { const j = s.jobs[id]; j.status = 'stopped'; j.finishedAt = nowIso(); j.action = '크레딧 부족으로 취소했어요'; j.log.push({ at: nowIso(), t: '크레딧 부족 · 사용자가 대기 업무를 취소', s: 'user' }); } });
    updMsg(convId, msgId, (m) => { m.status = 'cancelled'; });
    scheduleAll();
    sys(convId, `크레딧을 기다리던 업무 ${ids.length}개를 취소했어요 · 차감된 크레딧은 없어요`);
  },
  creditDecision(convId, msgId, decided) {
    updMsg(convId, msgId, (m) => { m.status = 'decided'; m.decided = decided; });
    if (decided === 'wait') sys(convId, `다음 갱신일(${renewText(S.bill.renewAt)})에 크레딧이 채워지면 기다리던 업무를 이어서 할게요`);
    if (decided === 'partial') sys(convId, '지금 크레딧으로 할 수 있는 업무만 진행해요 · 크레딧이 채워지면 나머지를 이어서 해요');
  },
  slotDecision(convId, msgId) { updMsg(convId, msgId, (m) => { m.status = 'decided'; }); },
  // 플랜 변경: 상위 플랜은 결제 뒤 바로, 하위 플랜은 다음 갱신일부터 적용해요
  changePlan(toId, methodId, { convId } = {}) {
    const b = S.bill;
    const from = planDef(b.plan);
    const to = planDef(toId);
    if (to.id === from.id) return { ok: false, reason: 'same' };
    if (planRank(to.id) < planRank(from.id)) {
      billSet((x) => { x.scheduled = { plan: to.id, at: x.renewAt }; if (to.id === 'free') x.status = 'canceling'; });
      return { ok: true, mode: 'scheduled' };
    }
    const q = upgradeQuote(b, to.id);
    if (q.amount > 0) {
      const r = G.payNow({ item: from.price === 0 ? `${to.name} 플랜 구독 (월간)` : `${from.name} → ${to.name} 업그레이드 차액`, kind: 'plan', amount: q.amount, methodId });
      if (!r.ok) return r;
    }
    const now = new Date();
    billSet((x) => {
      if (from.price === 0) { x.startedAt = nowIso(); x.renewAt = toDayStr(addMonth(now)); x.credits.base = to.credits; x.credits.used = 0; }
      else x.credits.base += Math.max(0, to.credits - from.credits);
      x.plan = to.id; x.status = 'active'; x.scheduled = null;
      x.ledger.unshift({ id: uid('lg'), at: nowIso(), kind: 'plan', from: from.id, to: to.id, credits: from.price === 0 ? to.credits : to.credits - from.credits, amount: q.amount });
    });
    afterCreditUp(`${to.name} 플랜으로 바꿨어요. 크레딧과 에이전트별 동시 ${to.slots}개 · 전체 ${to.total}개 실행 한도가 바로 적용돼요.`, convId);
    return { ok: true, mode: 'now', amount: q.amount };
  },
  cancelSubscription() { billSet((b) => { if (b.plan !== 'free') { b.status = 'canceling'; b.scheduled = { plan: 'free', at: b.renewAt }; } }); },
  resumeSubscription() { billSet((b) => { b.status = 'active'; if (b.scheduled?.plan === 'free') b.scheduled = null; }); },
  cancelScheduled() { billSet((b) => { b.scheduled = null; b.status = 'active'; }); },
  // 월간 갱신 시뮬레이션: 예약된 변경 적용 → 기본 크레딧 다시 채움 (쓰지 않은 기본 크레딧은 넘어가지 않아요)
  simulateRenewal() {
    const b = S.bill;
    const next = planDef(b.scheduled?.plan || b.plan);
    const paid = next.price > 0;
    if (paid) {
      const r = G.payNow({ item: `${next.name} 플랜 구독 갱신 (월간)`, kind: 'plan', amount: next.price });
      if (!r.ok) return r;
    }
    const at = new Date(b.renewAt);
    billSet((x) => {
      x.plan = next.id; x.scheduled = null; x.status = 'active';
      x.startedAt = nowIso(); x.renewAt = toDayStr(addMonth(at > new Date() ? at : new Date()));
      x.credits.base = next.credits; x.credits.used = 0;
      x.autoBuy = { month: monthKey(), spent: 0 };
      x.ledger.unshift({ id: uid('lg'), at: nowIso(), kind: 'renew', plan: next.id, credits: next.credits });
    });
    afterCreditUp(creditWaiting().length ? `${next.name} 플랜 크레딧 ${fmtCr(next.credits)}이 새로 채워졌어요.` : null);
    return { ok: true };
  },
  // 채팅 카드에서 꺼져 있던 권한을 켜요 → 기다리던 업무를 이어서 해요
  grantPluginPerm(convId, msgId) {
    const m = conv(S, convId)?.messages.find((x) => x.id === msgId);
    if (!m || m.status !== 'pending') return;
    const pr = m.projectId && S.projects?.[m.projectId];
    const c = usableConn(S.plug, m.pluginId, { wsId: pr?.wsId || m.wsId || null, userId: ownerOf(convId) });
    if (!c) return;
    plugSet((p) => { p.conns[c.id].perms = { ...p.conns[c.id].perms, [m.perm]: true }; });
    updMsg(convId, msgId, (x) => { x.status = 'connected'; x.connId = c.id; });
    resumeAfterConnect(m.pluginId, { convId, projectId: m.projectId, perm: m.perm });
  },
  skipPlugin(convId, msgId) {
    const m = conv(S, convId)?.messages.find((x) => x.id === msgId);
    if (!m || m.status !== 'pending') return;
    const pl = PLUGIN_BY[m.pluginId];
    updMsg(convId, msgId, (x) => { x.status = 'skipped'; });
    if (m.projectId) ppatch(m.projectId, (p) => { p.plugSkip = { ...(p.plugSkip || {}), [m.pluginId]: true }; });
    scheduleAll();
    if (!m.projectId) return;
    say(convId, { text: m.required ? `${pl.name} 공유는 빼고 진행할게요. 준비가 끝나면 결과는 이 대화에 정리해 드릴게요. 나중에 연결하고 싶으면 플러그인 메뉴에서 연결할 수 있어요.` : `${pl.name} 없이 계속 진행할게요. 나중에 연결하면 그다음 업무부터 에이전트가 활용해요.` }, 500);
  },
  reconnectAccount(accountId) {
    const acc = accountOf(accountId);
    if (!acc || acc.conn !== 'expired') return;
    const at = nowIso();
    set((s) => {
      for (const p of s.platforms) for (const a of p.accounts) if (a.id === accountId) { delete a.conn; delete a.expiredAt; a.reconnectedAt = at; }
      for (const pr of Object.values(s.projects || {})) if (pr.accountId === accountId) pr.connectAsked = false;
      for (const c of s.conversations) for (const m of c.messages) if (m.type === 'pconnect' && m.accountId === accountId) m.status = 'done';
    });
    const waiting = Object.values(S.projects || {}).filter((p) => p.accountId === accountId && Object.values(p.jobs).some((id) => S.jobs[id]?.waitKind === 'account'));
    const convs = [...new Set(waiting.map((p) => p.convId))];
    convs.forEach((cid) => sys(cid, `${acc.name} 계정을 다시 연결했어요 · ${waiting.filter((p) => p.convId === cid).map((p) => p.product).join(', ')} 광고 생성을 이어서 해요`));
    scheduleAll();
  },
  // 프로젝트 단위 중단: 이 프로젝트의 업무만 멈추고, 다른 프로젝트는 계속 진행해요
  stopProject(pid, by = 'u1') {
    const pr = S.projects[pid];
    if (!pr || ['stopped'].includes(pr.status)) return;
    const at = nowIso();
    const running = Object.values(pr.jobs).map((id) => S.jobs[id]).filter((j) => j && j.draftId && S.drafts[j.draftId]?.status === 'running');
    set((s) => {
      for (const id of Object.values(pr.jobs)) {
        const j = s.jobs[id];
        if (!j || j.driven || JOB_END.includes(j.status) || running.some((x) => x.id === j.id)) continue;
        Object.assign(j, { status: 'stopped', pauseReq: false, takeReq: false, finishedAt: at, action: '프로젝트 중단', updatedAt: at });
        jlog(j, `프로젝트 중단 · ${nameOf(by)}`, 'user');
      }
      const p = s.projects[pid];
      p.status = 'stopped'; p.stage = 'stopped'; p.stoppedAt = at; p.updatedAt = at;
    });
    const cp = pr.draftId && S.campaigns.find((c) => c.id === S.drafts[pr.draftId]?.campaignId);
    sys(pr.convId, `${pr.title} 프로젝트를 중단했어요 · 다른 프로젝트는 계속 진행해요${cp?.status === 'active' ? ' · 이미 집행 중인 광고는 그대로예요' : ''}`);
    if (cp?.status === 'active') say(pr.convId, { text: `${pr.product}의 에이전트 업무는 멈췄지만, 이미 켜 둔 광고는 계속 게재돼요. 광고를 끄려면 캠페인에서 일시중지해 주세요.` }, 600);
    scheduleAll();
  },
  // 업체 · 제품 추가와 수정 (Mock 레지스트리 · 이 브라우저에 저장)
  saveWorkspace(id, fields) {
    // 처음 사용하는 사용자가 직접 추가한 업체도 업무 환경에 함께 등록해요
    const scoped = S.prefs.startMode === 'new' && S.env && !S.env.legacy;
    if (scoped && !id) setSaveTag('new');
    let wid;
    try { wid = saveWsCatalog(id, fields, nameOf(S.userId)); } finally { setSaveTag(null); }
    if (scoped && !S.env.ws.includes(wid)) { envSet((e) => { e.ws.push(wid); delete e.skip.biz; e.sources.push({ src: 'manual', wsId: wid, ok: true, at: nowIso() }); }); applyScope(); }
    set((s) => { s.catalogV = (s.catalogV || 0) + 1; for (const p of Object.values(s.projects || {})) if (p.wsId === wid) { p.brand = wsById(wid).name; if (p.params) p.params.brand = p.brand; } });
    return wid;
  },
  saveProduct(id, fields) {
    const scoped = S.prefs.startMode === 'new' && S.env && !S.env.legacy;
    if (scoped && !id) setSaveTag('new');
    let pid;
    try { pid = saveProductCatalog(id, fields); } finally { setSaveTag(null); }
    if (scoped && !S.env.products.includes(pid)) { envSet((e) => { e.products.push(pid); }); applyScope(); }
    syncAiCreatives();
    set((s) => { s.catalogV = (s.catalogV || 0) + 1; });
    return pid;
  },
  // 프로젝트에 캠페인을 하나 더 — Block이 같은 소재로 목적만 다르게 만들어요 (일시중지 상태)
  addCampaign(pid, kindId) {
    const pr = S.projects[pid];
    const k = CAMPAIGN_KINDS[kindId];
    if (!pr || !k) return null;
    const cps = campaignsOfProject(S, pr);
    const base = pr.budget || cps.find((c) => c.dailyBudget)?.dailyBudget || 50000;
    const budget = Math.max(10000, Math.round((base * k.budgetRate) / 10000) * 10000);
    const nAds = Math.min(5, aiCreativesOf(pr.productId).length || cps[0]?.ads.length || 3);
    const job = makeJob({ convId: pr.convId, projectId: pid, key: 'block_more', title: `${k.label} 캠페인 추가`, params: { kind: k.id, kindLabel: k.label, kindAdset: k.adset, kindBudget: budget, kindBudgetLabel: won(budget), nAds }, P: pr.params, ord: 80 });
    set((s) => {
      const first = s.projects[pid].jobs.block;
      if (first && s.jobs[first] && !['done', 'partial'].includes(s.jobs[first].status)) job.deps = [first];
      s.jobs[job.id] = job;
      s.projects[pid].jobs[`more_${job.id}`] = job.id;
      s.projects[pid].updatedAt = nowIso();
    });
    sys(pr.convId, `${pr.product} · ${k.label} 캠페인 추가를 Block에게 맡겼어요 · 일시중지 상태로 만들어요`);
    scheduleAll();
    return job.id;
  },
  stopJob(id, by = 'u1') {
    const j = S.jobs[id];
    if (!j || JOB_END.includes(j.status)) return;
    // 대화로 맡긴 업무는 대화의 업무 카드와 함께 취소해요
    if (j.driven) { if (j.taskId && S.tasks[j.taskId]) G.cancelTask(j.taskId); return; }
    const d = j.draftId && S.drafts[j.draftId];
    if (d && d.status === 'running') return;
    jpatch(id, (x) => { x.status = 'stopped'; x.pauseReq = false; x.finishedAt = nowIso(); x.action = '중단됨'; jlog(x, `중단 · ${nameOf(by)} · 이미 끝난 작업은 되돌리지 않아요`, 'user'); });
    if (d && ['pending', 'draft'].includes(d.status)) {
      set((s) => {
        const dd = s.drafts[d.id];
        dd.status = 'cancelled';
        s.campaigns = s.campaigns.filter((c) => c.id !== dd.campaignId);
        const ex = s.executions.find((e) => e.id === dd.execId);
        if (ex) { ex.status = 'cancelled'; ex.approvalNote = '사용자가 업무를 중단했어요'; ex.log = ex.log.filter((l) => l.s !== 'wait'); ex.log.push({ at: nowIso(), s: 'skip', t: '업무 중단' }); }
        conv(s, j.convId)?.messages.forEach((m) => { if (m.type === 'papproval' && m.draftId === d.id && m.status === 'pending') m.status = 'cancelled'; });
      });
    }
    if (j.opportunityId) set((s) => { if (s.opportunities[j.opportunityId]) s.opportunities[j.opportunityId].status = 'stopped'; });
    sys(j.convId, `'${j.title}' 업무를 중단했어요 · ${agentName(j.agent)}`);
    if (!j.projectId) return;
    const before = S.projects[j.projectId]?.status;
    schedule(j.projectId);
    refreshProject(j.projectId);
    const pr = S.projects[j.projectId];
    if (pr && pr.status === 'stopped' && before !== 'stopped') {
      const skipped = Object.values(pr.jobs).map((x) => S.jobs[x]).filter((x) => x.status === 'stopped' && x.id !== id && !x.startedAt).map((x) => x.title);
      say(j.convId, { text: `'${j.title}' 업무를 중단해서 ${skipped.length ? `${skipped.map((x) => `'${x}'`).join(', ')}${josa(skipped[skipped.length - 1], '은', '는').slice(skipped[skipped.length - 1].length)} 시작하지 않았어요` : '프로젝트를 여기서 마쳤어요'}. 이미 끝난 작업과 결과물은 그대로 남아 있어요. 광고 계정에는 아무것도 만들지 않았어요.` });
    }
  },
  // 최근 업무: 이름 변경 · 사이드바 상단 고정 · 보관 (보관은 사이드바에서 숨기기만 해요. 업무를 멈추거나 기록을 지우지 않아요)
  workMeta(id, patch) {
    set((s) => {
      s.workMeta = s.workMeta || {};
      const m = { ...(s.workMeta[id] || {}), ...patch };
      if (patch.pinned) m.pinnedAt = nowIso();
      if (patch.archived) { m.pinned = false; m.archivedAt = nowIso(); }
      if ('name' in patch && !String(patch.name || '').trim()) delete m.name;
      s.workMeta[id] = m;
    });
  },
  acceptOpportunity(oid, by = 'u1') {
    const o = S.opportunities[oid];
    if (!o || !['new', 'later'].includes(o.status)) return;
    const j = makeJob({ convId: o.convId, projectId: o.projectId, key: 'recheck', title: o.title, params: { cpName: o.cpName }, opportunityId: oid, P: {}, ord: 90, agent: o.agent || 'cloud' });
    set((s) => {
      s.jobs[j.id] = j;
      s.opportunities[oid].status = 'accepted';
      s.opportunities[oid].jobId = j.id;
      s.opportunities[oid].decidedAt = nowIso();
      if (o.projectId && s.projects[o.projectId]) s.projects[o.projectId].jobs[`opp_${oid}`] = j.id;
    });
    sys(o.convId, `Scout 제안을 ${agentName(j.agent)}에게 맡겼어요 · ${nameOf(by)}`);
    scheduleAll();
    return j.id;
  },
  // 주요 단계 확인 (기획 확정 · 결과물 적용)
  decideGate(pid, gate, by = 'u1') {
    const pr = S.projects[pid];
    if (!pr || pr.gates?.[gate] !== 'pending') return;
    updMsg(pr.convId, pr.gates[`${gate}Msg`], (m) => { m.status = 'ok'; m.by = by; m.decidedAt = nowIso(); });
    ppatch(pid, (p) => { p.gates = { ...p.gates, [gate]: 'ok' }; });
    if (gate === 'plan') { sys(pr.convId, `${nameOf(by)}님이 기획을 확정했어요 · Bloom이 소재를 만들기 시작해요`); scheduleAll(); }
    else createPaused(pid, by);
    refreshProject(pid);
  },
  // 플랜 외 추가 비용 (추가 세션) 결정
  decideExtra(pid, ok, by = 'u1') {
    const pr = S.projects[pid];
    if (!pr?.extraMsgId) return;
    const m = conv(S, pr.convId)?.messages.find((x) => x.id === pr.extraMsgId);
    if (!m || m.status !== 'pending') return;
    if (!ok) { updMsg(pr.convId, m.id, (x) => { x.status = 'declined'; x.decidedAt = nowIso(); }); sys(pr.convId, '추가 결제 없이 플랜 안에서 진행해요'); return; }
    const slots = planOf(S).slots + m.sessions;
    const applied = resplitCreate(pid, slots);
    if (!applied) { updMsg(pr.convId, m.id, (x) => { x.status = 'late'; x.decidedAt = nowIso(); }); sys(pr.convId, '소재 제작을 이미 시작해서 이번엔 추가 세션 없이 진행해요 · 결제하지 않았어요'); return; }
    ppatch(pid, (p) => { p.boost = m.sessions; p.extraCost = m.cost; });
    if (ownerOf(pr.convId) === 'u1') setPrefs({ extraUsed: (S.prefs.extraUsed || 0) + m.cost });
    updMsg(pr.convId, m.id, (x) => { x.status = 'paid'; x.by = by; x.decidedAt = nowIso(); });
    sys(pr.convId, `${nameOf(by)}님이 추가 결제를 확인했어요 · ${won(m.cost)} · Bloom · Shield 세션 ${m.sessions}개 추가`);
    scheduleAll();
  },
  // AI 서비스 플랜: 에이전트마다 동시에 맡을 수 있는 업무 수가 달라져요
  setPlan(plan) {
    if (!PLANS[plan]) return;
    setPrefs({ plan });
    scheduleAll();
  },
  // 광고 활성화(광고비 발생) 승인 요청을 거절하면 일시중지 상태로 그대로 둬요
  declineActivation(pid, msgId, by = 'u1') {
    const pr = S.projects[pid];
    if (!pr) return;
    updMsg(pr.convId, msgId, (m) => { m.status = 'rejected'; m.by = by; m.decidedAt = nowIso(); });
    jpatch(pr.jobs.block_live || pr.jobs.block, (x) => { x.status = pr.jobs.block_live ? 'stopped' : 'done'; x.finishedAt = nowIso(); x.action = '활성화하지 않음 · 일시중지 유지'; jlog(x, `활성화 거절 · ${nameOf(by)} · 일시중지 상태 유지`, 'user'); });
    ppatch(pid, (p) => { p.status = 'done'; p.stage = 'done'; });
    scheduleAll();
    if (pr.quiet) sys(pr.convId, `${pr.product} · 켜지 않기로 했어요 · 광고는 일시중지 상태로 남아요`);
    else say(pr.convId, { text: '알겠어요. 광고는 일시중지 상태로 그대로 둘게요. 광고비는 나가지 않아요. 시작하고 싶을 때 활성화해 달라고 말씀해 주세요.' });
  },
  snoozeOpportunity(oid) { set((s) => { const o = s.opportunities[oid]; if (o && o.status === 'new') { o.status = 'later'; o.decidedAt = nowIso(); } }); },
  dismissOpportunity(oid) { set((s) => { const o = s.opportunities[oid]; if (o && ['new', 'later'].includes(o.status)) { o.status = 'dismissed'; o.decidedAt = nowIso(); } }); },
  rejectProjectApproval(pid, msgId, by = 'u1') {
    const pr = S.projects[pid];
    if (!pr) return;
    const d = pr.draftId && S.drafts[pr.draftId];
    updMsg(pr.convId, msgId, (m) => { m.status = 'rejected'; m.by = by; m.decidedAt = nowIso(); });
    if (d && ['pending', 'draft'].includes(d.status)) {
      set((s) => {
        const dd = s.drafts[d.id];
        dd.status = 'cancelled';
        s.campaigns = s.campaigns.filter((c) => c.id !== dd.campaignId);
        const ex = s.executions.find((e) => e.id === dd.execId);
        if (ex) { ex.status = 'cancelled'; ex.approvalNote = '승인 요청을 거절했어요'; ex.log = ex.log.filter((l) => l.s !== 'wait'); ex.log.push({ at: nowIso(), s: 'skip', t: '승인 거절' }); }
      });
    }
    jpatch(pr.jobs.block, (x) => { x.status = 'stopped'; x.finishedAt = nowIso(); x.action = '승인 거절 · 광고를 만들지 않았어요'; jlog(x, `승인 거절 · ${nameOf(by)}`, 'user'); });
    ppatch(pid, (p) => { p.status = 'stopped'; p.stage = 'rejected'; });
    say(pr.convId, { text: '알겠어요. 광고는 만들지 않았어요. 소재 5개와 분석 리포트는 프로젝트에 남겨 둘게요. 조건을 바꿔서 다시 준비하려면 말씀해 주세요.' });
  },
  // 시작 화면: 처음 사용하는 사용자는 심해 온보딩부터, 숙련된 사용자는 이미 쓰던 상태(지난 대화 · 진행 중인 프로젝트 · Pro 플랜 · 업무 루틴)로 시작해요
  startAs(mode) {
    if (mode !== 'pro') {
      // 처음 사용하는 사용자: 업체 · 광고 계정 · 플러그인 없이 시작해요 (숙련된 사용자 데이터와 따로 관리)
      purgeTagged('new');
      saveEnv(ENV_INIT());
      const pl = emptyPlugins();
      savePlugins(pl);
      setPrefs({ startMode: 'new', startAt: nowIso() });
      set((s) => { s.plug = pl; s.env = ENV_INIT(); s.platforms = PLATFORMS_EMPTY(); s.campaigns = []; s.projects = {}; s.jobs = {}; s.workMeta = {}; });
      applyScope();
      return;
    }
    waiters.clear();
    envRunning = false;
    try { localStorage.removeItem(LS_STATE); } catch (e) { /* noop */ }
    clearBilling(); clearRoutine(); clearPerf(); clearEnv(); purgeTagged('new'); clearPlugins();
    const at = nowIso();
    setPrefs({
      startMode: 'pro', startAt: nowIso(), introDone: true, authed: true, authProvider: 'google', authEmail: 'seoyeon.lee@atomos.example.com', onbDone: true, onbStep: null, onbPending: null,
      teamSeen: 'viewed', policyVersion: POLICY_VERSION, policyAt: at, plan: 'pro', ...normWork({ ...DEFAULT_WORK, mode: 'auto', extraCost: 'auto', extraCap: 50000, adSpend: 'ask' }),
    });
    const tz = localTz();
    const z = zoned(tz);
    const r = { ...ROUTINE_DEFAULT, tz, setAt: `${dayKeyAdd(z.dateKey, -14)}T10:00:00`, since: { dateKey: dayKeyAdd(z.dateKey, -14), min: 0 } };
    saveRoutine(r);
    S = init('demo');
    // 지난 업무일의 아침 · 퇴근 브리핑을 기록에 남겨 둬요
    let d = new Date();
    do { d = addDays(d, -1); } while (!r.days.includes(d.getDay()));
    const mk = (kind, h) => { const now = new Date(d); now.setHours(h, 2, 0, 0); const b = makeBrief(S, { kind, routine: r, store: S.brief, planId: 'pro', now }); b.read = true; return b; };
    const mb = mk('morning', 9);
    const eb = mk('evening', 18);
    S = { ...S, brief: { ...S.brief, items: [eb, mb], done: { [`${mb.dateKey}:morning`]: mb.id, [`${eb.dateKey}:evening`]: eb.id } } };
    saveBriefs(S.brief);
    saveBilling(S.bill);
    subs.forEach((f) => f());
    persist();
    setTimeout(() => { try { briefTick(); } catch (e) { /* noop */ } }, 400);
  },
  // ---------- 업무 환경 설정 ----------
  envAnswer(convId, msgId, value, label) {
    updMsg(convId, msgId, (m) => { m.values = value; });
    if (label) addMsg(convId, { from: 'user', type: 'text', text: label });
    resolvePending(convId, msgId, value);
  },
  // 진행 상태 카드에서 이어서 하기 · 특정 단계만 다시 하기
  envResume(convId = MAIN, step = null) {
    const p = envPend(convId);
    if (p) return { msgId: p.msgId };
    if (envRunning || !S.env || S.env.legacy) return null;
    const ac = connectedAccts(S);
    const only = !step ? null : step === 'biz' ? 'biz' : step === 'ads' ? 'ads' : step === 'data' ? (ac.length ? 'data' : 'ads') : step === 'goal' ? 'goal' : step === 'spend' ? 'spendCard' : step === 'purpose' ? 'purpose' : null;
    if (only === 'data') envSet((e) => { e.dataChecked = false; });
    if (S.env.status === 'done' && !only) return null;
    envFlow(convId, { only });
    return null;
  },
  // 처음부터 다시 설정: 이미 등록한 업체 · 연결한 계정은 그대로 두고, 질문만 다시 시작해요
  envRestart(convId = MAIN) {
    const p = envPend(convId);
    if (p) resolvePending(convId, p.msgId, null);
    envSet((e) => { Object.assign(e, { status: 'idle', purposes: [], purposeText: '', skip: {}, goal: null, spendOk: false, spendSet: false, dataChecked: false, collect: null, plugAsked: false, doneAt: null, barHidden: false }); });
    setTimeout(() => { envFlow(convId).catch((e) => console.error(e)); }, 300);
  },
  envBar(patch) { envSet((e) => { Object.assign(e, patch); }); },
  // 광고 계정 연결 (매체 인증 뒤 고른 계정 · 연결할 업체) — 같은 계정은 한 번만 연결해요
  envConnect(pid, { rows = [], scopes = {} } = {}) {
    const uni = universeOf(pid);
    const at = nowIso();
    const reg = rows.filter((r) => r.register && r.wsId && !(S.env?.ws || []).includes(r.wsId));
    if (reg.length && S.env && !S.env.legacy) {
      envSet((e) => {
        for (const r of reg) {
          if (!e.ws.includes(r.wsId)) e.ws.push(r.wsId);
          for (const p of masterProductsOf(r.wsId)) if (!p.tag && !e.products.includes(p.id)) e.products.push(p.id);
          e.sources.push({ src: 'account', wsId: r.wsId, ok: true, at });
        }
      });
      applyScope();
    }
    let n = 0;
    set((s) => {
      let p = s.platforms.find((x) => x.id === pid);
      if (!p) { p = { id: pid, status: 'disconnected', accounts: [] }; s.platforms.push(p); }
      const before = new Set(connectedAccts(s).map((a) => a.id));
      for (const r of rows) {
        const u = uni.find((a) => a.id === r.accountId);
        if (!u || before.has(u.id)) continue;
        const perm = u.api === 'write' && scopes.manage !== false ? 'write' : 'read';
        p.accounts.push({
          id: u.id, name: u.name, extId: u.extId, brand: u.brand, brandShort: u.brandShort, perm, currency: u.currency, tz: u.tz, biz: u.biz, wsId: r.wsId || null, run: !!scopes.run && perm === 'write', via: u.via || null,
          ...(u.st === 'expired' ? { conn: 'expired', expiredAt: at } : {}), ...(u.st === 'disabled' ? { disabled: true } : {}),
        });
        n += 1;
        for (const c of CAMPAIGNS_INIT) if (c.accountId === u.id && ['active', 'paused'].includes(c.status) && !s.campaigns.some((x) => x.id === c.id)) s.campaigns.push(accountCampaign(c));
      }
      if (n) {
        p.status = 'connected';
        p.connectedAt = p.connectedAt || at;
        p.connectedBy = p.connectedBy || USER.name;
        s.executions.unshift({ id: uid('ex'), title: `${PLATFORM_META[pid].name} 계정 연동`, type: '계정 연동', requester: USER.name, accountId: rows[0]?.accountId || null, at, status: 'done', campaignId: null, convId: null, changes: [{ k: '연결된 계정', b: '—', a: `${n}개 (${scopes.manage !== false ? '조회 · 광고 관리' : '조회'})` }], approval: { by: USER.name, at, method: '매체 인증 · 권한 동의' }, log: [{ at, s: 'done', t: `${n}개 계정 연결` }] });
        assignCampaigns(s);
      }
    });
    if (S.env && !S.env.legacy && n) envSet((e) => { e.dataChecked = false; e.spendOk = false; });
    return n;
  },
  // ---------- 성과 관리 ----------
  delegateTask(t, { by = 'u1', label = '성과 관리', quiet = false } = {}) {
    if (Object.values(S.jobs || {}).some((j) => j.title === t.title && !['done', 'partial', 'failed', 'stopped'].includes(j.status))) return null;
    const j = createTaskJob(t, by, label);
    if (!quiet) sys(MAIN, `${label} · '${t.title}' 업무를 ${agentName(t.agent)}에게 맡겼어요${jobCredit(j) ? ` · 예상 ${fmtCr(jobCredit(j))} 크레딧` : ''}`);
    scheduleAll();
    return j.id;
  },
  setGoals(wsId, patch) { perfSet((p) => { p.goals[wsId] = { ...(p.goals[wsId] || {}), ...patch }; }); },
  analyzeTags(id) { perfSet((p) => { p.analyzed[id] = nowIso(); }); },
  // 설정 > 실행 결과 테스트: 에이전트 업무 플로우 (모두 화면 안의 시뮬레이션이에요)
  flowTest(kind, pid0) {
    const live = (p) => p && p.kind !== 'ops' && !['stopped', 'failed'].includes(p.status);
    const recent = Object.values(S.projects || {}).filter(live).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const jobsOf = (p) => Object.values(p?.jobs || {}).map((id) => S.jobs[id]).filter(Boolean);
    const pick = (pred) => (pid0 && S.projects[pid0] && pred(S.projects[pid0]) ? S.projects[pid0] : recent.find(pred));
    if (kind === 'start') {
      const np = NEW_PRODUCTS.find((p) => p.status === 'new' && !activeProjectOf(p.id) && accountOf(p.accountId)?.perm === 'write');
      if (!np) return { ok: false, msg: '새로 시작할 수 있는 신제품이 없어요' };
      return { ok: true, send: `${np.name} 신제품 광고 소재 5개 만들고 광고 세팅까지 준비해 줘` };
    }
    if (kind === 'pause') {
      const pr = pick((p) => jobsOf(p).some((j) => j.key === 'create' && ['running', 'reviewing', 'queued'].includes(j.status)));
      if (!pr) return { ok: false, msg: '일시정지할 소재 제작 과업이 없어요' };
      const j = jobsOf(pr).filter((x) => x.key === 'create' && ['running', 'reviewing', 'queued'].includes(x.status)).sort((a, b) => (JOB_LIVE.includes(b.status) ? 1 : 0) - (JOB_LIVE.includes(a.status) ? 1 : 0))[0];
      G.pauseJob(j.id, 'u1');
      return { ok: true, projectId: pr.id, msg: `${j.title} 일시정지를 요청했어요 · 지금 단계를 마치면 멈춰요` };
    }
    if (kind === 'resume') {
      const pr = pick((p) => jobsOf(p).some((j) => j.status === 'paused'));
      if (!pr) return { ok: false, msg: '일시정지된 과업이 없어요' };
      jobsOf(pr).filter((j) => j.status === 'paused').forEach((j) => G.resumeJob(j.id, 'u1'));
      return { ok: true, projectId: pr.id, msg: '일시정지한 과업을 재개했어요' };
    }
    if (kind === 'scout') {
      const pr = pick((p) => jobsOf(p).some((j) => j.key === 'scout'));
      if (!pr) return { ok: false, msg: 'Scout가 함께하는 프로젝트가 없어요' };
      const sj = jobsOf(pr).find((j) => j.key === 'scout');
      const n = jobsOf(pr).filter((j) => j.foundBy).length;
      if (n >= 2) return { ok: false, projectId: pr.id, msg: '이 프로젝트에는 Scout가 추가한 과업이 이미 2개 있어요' };
      const t = n ? { title: '경쟁 신제품 광고 추가 조사', why: '비슷한 시기에 출시한 경쟁 신제품 광고가 3개 늘었어요' } : { title: '추가 타깃 반응 분석', why: '20대 후반 반응이 예상보다 높아 타깃 근거를 보강하면 좋아요' };
      const j = makeJob({ convId: pr.convId, projectId: pr.id, key: 'cloud_aud', title: t.title, P: pr.params, ord: 30, agent: 'cloud' });
      Object.assign(j, { foundBy: sj.id, foundWhy: t.why, addedAt: nowIso() });
      jlog(j, `Scout가 찾은 일 · KRILL이 기존 목표와 권한 안이라 이 프로젝트에 추가`, 'run');
      set((s) => { s.jobs[j.id] = j; s.projects[pr.id].jobs[`scout_add_${j.id}`] = j.id; s.projects[pr.id].updatedAt = nowIso(); });
      sys(pr.convId, `Scout가 '${t.title}'이 필요하다고 찾았어요 · KRILL이 기존 목표와 권한 안이라 ${pr.product} 프로젝트에 과업으로 추가하고 Cloud에게 맡겼어요`);
      scheduleAll(); refreshProject(pr.id);
      return { ok: true, projectId: pr.id, msg: `'${t.title}' 과업을 추가했어요` };
    }
    if (kind === 'revise') {
      const pr = pick((p) => { const js = jobsOf(p); const b = js.find((j) => j.key === 'block'); return b && !['done', 'partial', 'running', 'reviewing', 'stopped'].includes(b.status) && js.some((j) => j.key === 'shield_review' && j.status === 'done' && !j.revise && !j.revOf); });
      if (!pr) return { ok: false, msg: '수정할 수 있는 검수 완료 소재가 없어요 · 광고 세팅 전 프로젝트에서 확인할 수 있어요' };
      const js = jobsOf(pr);
      const rv = js.find((j) => j.key === 'shield_review' && j.status === 'done' && !j.revise && !j.revOf);
      const src = js.find((j) => rv.deps.includes(j.id) && j.key === 'create');
      const idx = rv.params?.idx || src?.params?.idx || [0];
      const label = idx.map((i) => `0${i + 1}`).join(' · ');
      const reason = `소재 ${label} 문구가 광고 정책의 효능 표현 기준에 걸려요`;
      if (js.filter((j) => j.revOf).length >= 4) return { ok: false, projectId: pr.id, msg: '같은 프로젝트의 수정은 두 번까지만 다시 만들어요' };
      const fix = makeJob({ convId: pr.convId, projectId: pr.id, key: 'create', title: `광고 소재 ${label} 수정`, params: { ...(src?.params || {}), idx }, P: pr.params, ord: (src?.ord ?? 40) + 1 });
      const re = makeJob({ convId: pr.convId, projectId: pr.id, key: 'shield_review', title: `소재 ${label} 2차 검수`, params: { ...(rv.params || {}), idx }, P: pr.params, ord: (rv.ord ?? 50) + 1 });
      Object.assign(fix, { deps: [rv.id], revOf: src?.id || rv.id, version: 2, revReason: reason });
      Object.assign(re, { deps: [fix.id], revOf: rv.id, version: 2 });
      jlog(fix, `Shield 수정 요청 · ${reason}`, 'wait');
      set((s) => {
        s.jobs[rv.id].revise = { reason, at: nowIso() };
        s.jobs[rv.id].log.push({ at: nowIso(), t: `수정 필요 판단 · ${reason} · Bloom에게 수정 과업 배정`, s: 'err' });
        s.jobs[fix.id] = fix; s.jobs[re.id] = re;
        s.projects[pr.id].jobs[`create_rev_${fix.id}`] = fix.id;
        s.projects[pr.id].jobs[`shield_review_rev_${re.id}`] = re.id;
        const b = Object.values(s.projects[pr.id].jobs).map((id) => s.jobs[id]).find((j) => j?.key === 'block');
        if (b && !b.deps.includes(re.id)) b.deps.push(re.id);
        s.projects[pr.id].updatedAt = nowIso();
      });
      sys(pr.convId, `Shield가 ${reason}고 판단했어요 · 기존 검수 기록은 그대로 두고 Bloom의 수정 과업과 2차 검수를 추가했어요 · 2차 검수를 통과하면 광고 세팅을 이어가요`);
      scheduleAll(); refreshProject(pr.id);
      return { ok: true, projectId: pr.id, msg: `소재 ${label} 수정 과업을 추가했어요` };
    }
    if (kind === 'slot') {
      const on = !S.simCap;
      set((s) => { s.simCap = on ? 1 : null; });
      if (!on) scheduleAll();
      sys(MAIN, on ? '에이전트별 동시 실행 한도를 1개로 낮췄어요 · 자리가 나면 다음 과업이 자동으로 시작해요' : '동시 실행 한도를 플랜 기준으로 되돌렸어요');
      return { ok: true, msg: on ? '동시 실행 한도를 1개로 낮췄어요' : '동시 실행 한도를 되돌렸어요', on };
    }
    if (kind === 'perm') {
      const sim = (S.platforms || []).flatMap((p) => p.accounts).find((a) => a.permSim);
      if (sim) {
        set((s) => { const a = s.platforms.flatMap((p) => p.accounts).find((x) => x.id === sim.id); a.perm = a.permSim; delete a.permSim; });
        sys(MAIN, `${sim.name} 광고 생성 권한을 승인했어요 · 기다리던 광고 세팅 과업이 실행 조건을 다시 확인하고 이어서 해요`);
        scheduleAll();
        return { ok: true, msg: '실행 권한을 승인했어요', on: false };
      }
      const pr = pick((p) => jobsOf(p).some((j) => ['block', 'block_live'].includes(j.key) && !['done', 'partial', 'stopped', 'running'].includes(j.status)) && accountById(S, p.accountId)?.perm === 'write');
      if (!pr) return { ok: false, msg: '광고 세팅을 기다리는 프로젝트가 없어요' };
      set((s) => { const a = s.platforms.flatMap((p) => p.accounts).find((x) => x.id === pr.accountId); a.permSim = a.perm; a.perm = 'read'; s.projects[pr.id].connectAsked = false; });
      sys(pr.convId, `${accountById(S, pr.accountId)?.name || '광고 계정'}의 광고 생성 권한이 없어졌어요 · 광고 세팅 과업만 멈추고 나머지 과업은 계속해요`);
      scheduleAll();
      return { ok: true, projectId: pr.id, msg: '광고 집행 권한이 부족한 상태로 바꿨어요', on: true };
    }
    return { ok: false };
  },
  perfTest(kind) {
    const at = nowIso();
    const today = keyOf(new Date());
    const ev = (type, title, extra = {}) => perfSet((p) => { p.events.unshift({ id: uid('pe'), at, date: today, type, title, ...extra }); p.events = p.events.slice(0, 40); });
    if (kind === 'refresh') { G.refreshPerf(); perfSet((p) => { p.dataState = 'latest'; p.lastSync = at; }); return; }
    if (kind === 'win') { perfSet((p) => { p.overrides.o3 = 'boost'; }); sys(MAIN, "Cloud · 새 위닝 소재를 찾았어요 · '세럼 3종 · 내 피부 찾기'가 목표 ROAS를 안정적으로 넘고 있어요"); return; }
    if (kind === 'decline') { perfSet((p) => { p.overrides.o2 = 'down'; }); sys(MAIN, "Cloud · '수분크림 · 겨울 보습' 소재의 효율이 떨어지고 있어요 · 성과 관리에서 확인할 수 있어요"); return; }
    if (kind === 'fatigue') { perfSet((p) => { p.overrides.o1 = 'fatigue'; }); sys(MAIN, "Cloud · '비타C 세럼' 소재에서 반복 노출 증가와 CTR 하락이 함께 보여요 · 소재 피로 의심"); return; }
    if (kind === 'launch') {
      const n = (S.perf?.extraCamps || []).length + 1;
      const id = `pc_new${n}`;
      perfSet((p) => { p.extraCamps.push({ id, name: `그린데이 · 그래놀라 3종 비교 신규 ${n}`, wsId: 'ws_greenday', productId: 'np5', accountId: 'act_meta_2', platform: 'Meta', objective: 'sales', dailyBudget: 60000, status: 'active', spend: 55000, aov: 25800, ctr: 1.9, cvr: 0.04, freq: 1.1, startKey: today, source: 'aglow', ads: [{ cr: 'o8', w: 1, trend: 'new' }] }); });
      ev('launch', `그린데이 · 그래놀라 3종 비교 신규 ${n} 집행 시작`, { campId: id, agent: 'block' });
      sys(MAIN, `Block · 신규 광고 '그린데이 · 그래놀라 3종 비교 신규 ${n}' 집행을 시작했어요 · 성과는 수집 중이에요`);
      return;
    }
    if (kind === 'collecting') { perfSet((p) => { p.dataState = 'collecting'; }); sys(MAIN, '광고 계정 성과를 다시 받는 중이에요 · 최근 데이터는 성과 수집 중으로 보여요'); return; }
    if (kind === 'acctError') { perfSet((p) => { p.dataState = 'error'; p.lastSync = p.lastSync || at; }); G.raiseIssue('account'); return; }
    if (kind === 'made') {
      const n = (S.perf?.made || []).length + 1;
      const base = CREATIVES.find((c) => c.id === 'o1');
      const c = { ...base, id: `mk${n}`, title: `비타C 세럼 · 베리에이션 ${String.fromCharCode(65 + n)}`, registeredAt: today, activeDays: 0, variants: 1, made: true, perf: null, hook: ['3초 만에 보이는', '피부 톤 변화'] };
      perfSet((p) => { p.made.push(c); });
      madeCreatives(S);
      ev('creative', `${c.title} 제작`, { cr: c.id, agent: 'bloom' });
      sys(MAIN, `Bloom · 신규 소재 '${c.title}'를 만들었어요 · 광고 라이브러리 자사 광고에 추가됐어요`);
      return;
    }
    if (kind === 'scout') { scoutFlow(MAIN); return; }
    if (kind === 'impact') {
      const ws = WORKSPACES[0];
      const list = [{ key: 'create', agent: 'bloom', title: '위닝 소재 베리에이션 5종 제작', params: { idx: [0, 1, 2, 3, 4] } }, { key: 'cloud_perf', agent: 'cloud', title: '신규 소재 성과 분석 · 기존 소재 비교' }, { key: 'flow_report', agent: 'flow', title: '주간 성과 리포트 자동 정리' }];
      list.forEach((t, i) => {
        const j = createTaskJob({ ...t, wsId: ws.id, productId: 'np4' }, 'u1', 'AI 임팩트');
        set((s) => { const x = s.jobs[j.id]; x.status = 'done'; x.progress = 100; x.startedAt = at; x.finishedAt = at; x.updatedAt = at; x.action = '완료'; jlog(x, '완료', 'done'); });
      });
      sys(MAIN, '완료한 업무 3개가 AI 임팩트에 반영됐어요');
    }
  },
  // ---------- 업무 루틴 · 일일 브리핑 ----------
  // 저장한 설정은 다음 예정 브리핑부터 적용해요 (이미 지난 오늘의 브리핑 시각은 건너뛰어요)
  saveRoutine(patch, { quiet = false } = {}) {
    const next = { ...(S.routine || loadRoutine()), ...patch };
    if (Object.keys(routineErrors(next)).length) return false;
    const before = S.routine || {};
    const z = zoned(next.tz || localTz());
    routineSet((r) => { Object.assign(r, patch, { setAt: nowIso(), skipped: false, since: { dateKey: z.dateKey, min: z.min + 1 } }); });
    if (!quiet) sys(MAIN, `업무 루틴을 저장했어요 · 다음 예정 브리핑부터 적용돼요`);
    if (before.offHours !== S.routine.offHours || before.start !== S.routine.start || before.end !== S.routine.end || JSON.stringify(before.days) !== JSON.stringify(S.routine.days)) { applyOffHours(); scheduleAll(); }
    return true;
  },
  // 온보딩에서 '나중에 설정하기': 정기 브리핑은 꺼 두고, 설정에서 언제든 켤 수 있어요
  skipRoutine() { routineSet((r) => { Object.assign(r, { ...ROUTINE_DEFAULT, tz: r.tz || localTz(), morning: false, evening: false, skipped: true, setAt: null, since: null }); }); },
  runBrief(kind) { return deliverBrief(kind, { manual: true }); },
  markBriefRead(id) { if (briefById(S, id) && !briefById(S, id).read) briefSet((b) => { const x = b.items.find((i) => i.id === id); if (x) x.read = true; }); },
  markAllBriefsRead() { briefSet((b) => { b.items.forEach((x) => { x.read = true; }); }); },
  // 추천 업무 맡기기: 업무마다 담당 에이전트에게 배정하고, Back Stage에서 바로 확인할 수 있어요
  delegateBriefTasks(briefId, ids, by = 'u1') {
    const b = briefById(S, briefId);
    if (!b) return [];
    const list = (b.tasks || []).filter((t) => ids.includes(t.id) && t.status !== 'delegated');
    if (!list.length) return [];
    const made = [];
    for (const t of list) {
      const np = t.productId ? productById(t.productId) : null;
      let pid = null;
      if (np) pid = ensureProjectFor(np, MAIN);
      else { const ws = wsById(t.wsId); set((s) => { pid = opsProjectFor(s, { productId: null, wsId: t.wsId, accountId: ws?.defaultAccount, convId: MAIN, createdAt: nowIso() }).id; }); }
      const pr = S.projects[pid];
      const j = makeJob({ convId: MAIN, projectId: pid, key: t.key, title: t.title, params: t.params || null, P: pr?.params || {}, ord: 70, agent: t.agent });
      j.briefTask = t.id; j.briefId = briefId;
      jlog(j, `${KIND_KO[b.kind]} 추천 업무 · ${nameOf(by)}님이 맡김`, 'user');
      set((s) => { s.jobs[j.id] = j; s.projects[pid].jobs[`brief_${j.id}`] = j.id; });
      made.push({ t, j });
    }
    briefSet((x) => { const bb = x.items.find((i) => i.id === briefId); bb?.tasks.forEach((t) => { const m = made.find((y) => y.t.id === t.id); if (m) { t.status = 'delegated'; t.jobId = m.j.id; t.at = nowIso(); } }); });
    const cr = made.reduce((a, { j }) => a + jobCredit(j), 0);
    const byAg = {};
    made.forEach(({ j }) => { byAg[j.agent] = (byAg[j.agent] || 0) + 1; });
    sys(MAIN, `${KIND_KO[b.kind]} 추천 업무 ${made.length}개를 맡겼어요 · ${Object.entries(byAg).map(([a, n]) => `${agentName(a)} ${n}`).join(' · ')}${cr ? ` · 예상 ${fmtCr(cr)} 크레딧` : ''}`);
    scheduleAll();
    return made.map((m) => m.j.id);
  },
  laterBriefTasks(briefId, ids) { briefSet((x) => { const bb = x.items.find((i) => i.id === briefId); bb?.tasks.forEach((t) => { if (ids.includes(t.id) && t.status === 'new') t.status = 'later'; }); }); },
  reopenBriefTask(briefId, id) { briefSet((x) => { const t = x.items.find((i) => i.id === briefId)?.tasks.find((y) => y.id === id); if (t && t.status === 'later') t.status = 'new'; }); },
  // 테스트: 중요 이슈 발생 · 업무 시간 외 실행 · 광고 성과 데이터 갱신
  raiseIssue(kind0) {
    const kind = kind0 || ISSUE_KINDS[(S.brief?.issueN || 0) % ISSUE_KINDS.length];
    const is = { id: uid('is'), at: nowIso(), resolved: false, ...issueOf(kind, S) };
    if (!is.need) is.resolved = true;
    briefSet((b) => { b.issues.unshift(is); b.issueN = (b.issueN || 0) + 1; });
    if (S.routine?.alerts !== false) addMsg(MAIN, { from: 'abloo', type: 'issue', issueId: is.id });
    else sys(MAIN, `Shield · ${is.title} 확인 · ${is.need ? '확인이 필요해 퇴근 브리핑에 함께 정리할게요' : '자동으로 처리했어요'} (실시간 알림 꺼짐)`);
    if (is.need) notify('action', MAIN, null, `중요 이슈 · ${is.title}`, is.body, { issueId: is.id });
    return is.id;
  },
  issueDecision(id, choice, by = 'u1') {
    const is = (S.brief?.issues || []).find((x) => x.id === id);
    if (!is || is.resolved) return;
    const label = is.actions?.find((a) => a.id === choice)?.label || choice;
    briefSet((b) => { const x = b.issues.find((i) => i.id === id); if (x) { x.resolved = choice !== 'later'; x.choice = choice; x.decidedAt = nowIso(); x.by = by; } });
    sys(MAIN, `중요 이슈 '${is.title}' · ${label} · ${nameOf(by)}`);
  },
  setOffSim(on) {
    briefSet((b) => { b.offSim = !!on; });
    const autoOn = S.routine?.offHours !== false;
    const n = applyOffHours();
    if (on) sys(MAIN, autoOn ? '업무 시간 외로 바꿨어요 · 자율 실행이 켜져 있어 승인된 업무, 광고 운영과 모니터링을 그대로 이어가요' : `업무 시간 외로 바꿨어요 · 자율 실행이 꺼져 있어 새 업무는 다음 업무 시작 시간까지 기다려요${n ? ` · 진행 중인 업무 ${n}개는 안전한 지점에서 멈춰요` : ''} · 집행 중인 광고와 안전 모니터링은 그대로예요`);
    else sys(MAIN, `업무 시간으로 돌아왔어요${n ? ` · 멈춰 둔 업무 ${n}개를 이어서 해요` : ''}`);
    scheduleAll();
  },
  refreshPerf() {
    briefSet((b) => { b.perfTick = (b.perfTick || 0) + 1; b.freshAt = nowIso(); });
    sys(MAIN, '광고 성과 데이터를 새로 받아왔어요 · 다음 브리핑부터 반영돼요');
  },
};

// ---------- React binding ----------
export const InstCtx = createContext(null);
export function useStore() {
  const g = useSyncExternalStore(store.subscribe, store.get);
  const inst = useContext(InstCtx);
  const state = useMemo(() => ({ ...g, ...inst.ui }), [g, inst.ui]);
  return { state, actions: inst.actions, modal: inst.modal, toasts: inst.toasts, inst: inst.id };
}
export { conv as findConv, activeDraft };
