import { BriefMsg, IssueMsg } from './briefui.jsx';
import { EnvMsg, EnvBar, EnvHead } from './envui.jsx';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp, Plus, ImagePlus, LayoutGrid, Building2, X, FileText, Info, MoreVertical, ChevronLeft, ArrowRight, CircleCheck, CircleAlert, CircleX,
  LoaderCircle, Circle, ShieldCheck, Play, Pencil, Eye, RotateCcw, Ban, Search, Trash2, ListChecks, Bell, MessageCircle, Megaphone, Paperclip, Wallet,
  Menu as MenuIcon, MonitorPlay, FolderKanban, Rocket, Sparkles, Clock, TriangleAlert, SquarePen, Link2, Settings, ChevronRight, Forward, UserRound, Undo2, Eye as EyeIcon, Check, SlidersHorizontal, Lock, MessageCircleQuestion, Layers, Copy, ArrowDown,
} from 'lucide-react';
import { G, useStore, accountById, findConv, MAIN, threadOf, ownerOf, memberOf, nameOf, prefOf, canAct } from './store.jsx';
import { MODES, EXTRA_STEPS, SPEND_STEPS, WS_STEPS, LIMITS, DEFAULT_WORK, normWork, modeOf, checkpoints, capsOf, workErrors, workText } from './autonomy.js';
import { WORKSPACES } from './workspaces.js';
import {
  Button, IconButton, Tooltip, Dropdown, StatusBadge, TASK_STATUS, ACTIVE_TASK, WAITING_TASK, CAMPAIGN_STATUS, EXEC_STATUS, Note, useBreakpoint, Modal, Sheet,
} from './ui.jsx';
import { Avatar, AgentMotion, PlatformMark, Wordmark } from './brand.jsx';
import { IMG } from './assets.js';
import { CreativeArt } from './thumb.jsx';
import { creativeById, objLabel, OBJ_SHORT } from './agent.js';
import { PLATFORM_META, GENDERS, CREATIVES } from './data.js';
import { won, fmtDateTime, fmtTime, fmtDate, same, parseDay, secs } from './utils.js';
import { describeValue, validateDraft, FIELD_META, estimateCost } from './fields.js';
import { RunResult } from './draft.jsx';
import { TeamMsg, PlanMsg, ProjectMsg, ScoutMsg, ProjectApprovalMsg, ProjectActivateMsg, ProjectResultMsg, JobDoneMsg, ProjectGateMsg, ProjectExtraMsg, PROJECT_PROMPT, AgentAvatar } from './agents.jsx';
import { AGENTS } from './team.js';
import { BatchMsg, BulkPrepMsg, BatchReportMsg, ConnectMsg } from './multi.jsx';
import { PluginMsg, PluginListMsg } from './pluginsui.jsx';
import { CreditEstMsg, CreditMsg, SlotsMsg } from './billingui.jsx';

export const EXAMPLE_PROMPT = '이번 주에 사용할 메타 광고를 세팅해 줘.';
const SUGGEST = ['이번 주에 사용할 메타 광고를 세팅해 줘.', '반응이 좋은 광고 소재 찾아줘', '캠페인 예산 바꿔 줘', '최근 실행한 업무를 확인해 줘'];
// 채팅 홈 · 자주 맡기는 일 (보내는 문장은 SUGGEST와 같아요)
const IDEAS = [
  { icon: FolderKanban, title: '신제품 소재 제작부터 광고 세팅까지', sub: '에이전트 팀이 나눠서 광고비 직전까지 준비하고, 활성화만 승인받아요', q: PROJECT_PROMPT },
  { icon: Layers, title: '여러 업체 광고 한 번에 준비', sub: '이번 주 광고할 제품을 찾아 업체 · 제품별 프로젝트로 나눠서 동시에 준비해요', q: '이번 주 광고할 제품들을 찾아서 준비해 줘' },
  { icon: Megaphone, title: '이번 주 메타 광고 세팅', sub: '상품과 예산만 알려 주면 캠페인 초안을 만들어요', q: SUGGEST[0] },
  { icon: Search, title: '반응 좋은 광고 소재 찾기', sub: '라이브러리와 공개 광고에서 골라 와요', q: SUGGEST[1] },
  { icon: Wallet, title: '캠페인 예산 바꾸기', sub: '예산을 늘리는 일은 먼저 여쭤봐요', q: SUGGEST[2] },
  { icon: ListChecks, title: '최근 실행한 업무 확인', sub: '결과와 실패한 항목을 정리해요', q: SUGGEST[3] },
];
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

export function draftStatusKey(d) {
  return { pending: 'pending', draft: 'draft', running: 'running', created: 'paused', partial: 'paused', failed: 'failed', cancelled: 'draft' }[d.status];
}

// ---------- status helpers ----------
export function convStatus(state, convId) {
  const tasks = Object.values(state.tasks).filter((t) => t.convId === convId).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const act = tasks.find((t) => ACTIVE_TASK.includes(t.status));
  if (act) return { key: 'working', label: act.activity, icon: LoaderCircle, spin: true };
  const jl = Object.values(state.jobs || {}).filter((j) => j.convId === convId && ['running', 'reviewing', 'user_control'].includes(j.status));
  if (jl.length) return { key: 'working', label: `에이전트 ${new Set(jl.map((j) => j.agent)).size}명이 일하는 중`, icon: LoaderCircle, spin: true };
  if (Object.values(state.handoffs || {}).some((h) => h.toConv === convId && h.status === 'pending')) return { key: 'waiting', label: '결정이 필요한 요청이 있어요', icon: CircleAlert };
  const c = state.conversations.find((x) => x.id === convId);
  const pendingApproval = c?.messages.some((m) => ['approval', 'papproval', 'pactivate'].includes(m.type) && m.status === 'pending');
  if (tasks.some((t) => WAITING_TASK.includes(t.status)) || pendingApproval || c?.ctx?.pending) return { key: 'waiting', label: '사용자 확인 대기', icon: CircleAlert };
  const last = tasks[0];
  if (last && ['done', 'partial'].includes(last.status) && Date.now() - parseDay(last.updatedAt).getTime() < 15 * 60000) return { key: 'done', label: '업무 완료', icon: CircleCheck };
  return { key: 'idle', label: '대화 가능', icon: MessageCircle };
}
// 지금 화면을 보는 사람 (프로토타입에서는 팀원 화면으로 바꿔 볼 수 있어요)
export const meOf = (state) => state.userId || 'u1';
// 묶음 프로젝트가 조용히 만든 광고 생성 기록은 프로젝트 화면에서 봐요
export const mineTask = (state, t) => !t.silent && ownerOf(t.convId) === meOf(state);
export const myNotis = (state) => state.notifications.filter((n) => (n.to || 'u1') === meOf(state));
// 나에게 온, 아직 결정하지 않은 요청
export const pendingForMe = (state) => Object.values(state.handoffs || {}).filter((h) => h.to === meOf(state) && h.status === 'pending').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
export const hasWork = (state) => pendingForMe(state).length > 0 || Object.values(state.tasks).some((t) => mineTask(state, t) && (ACTIVE_TASK.includes(t.status) || WAITING_TASK.includes(t.status)));
const hoWaitLabel = (state, t) => {
  const d = t.draftId && state.drafts[t.draftId];
  const h = d?.handoffId && state.handoffs?.[d.handoffId];
  return h && h.status === 'pending' ? `${nameOf(h.to)}님 ${h.kind === 'task' ? '수락' : '결정'} 대기` : null;
};
export const activeTaskCount = (state) => Object.values(state.tasks).filter((t) => mineTask(state, t) && ACTIVE_TASK.includes(t.status)).length;
export function relTime(at) {
  const d = parseDay(at);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 50) return '방금';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return fmtTime(at);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return '어제';
  return `${d.getMonth() + 1}.${d.getDate()}`;
}
function preview(m) {
  if (!m) return '';
  if (m.from === 'user') return m.text ? `나: ${m.text}` : '나: [첨부]';
  return {
    text: m.text, question: m.text, task: '업무 진행 상황을 알려드렸어요', setup: '[광고 세팅 요약]', creatives: '[광고 소재 추천]', approval: '[승인 요청] 확인이 필요해요',
    result: '[실행 결과]', error: `[오류] ${m.title || ''}`, analysis: '[소재 분석 결과]', history: '[실행 내역]', system: m.text, diff: m.text, execRef: '[실행 기록]', autonomy: '[업무 진행 방식] 설정을 정리했어요', setupcard: '[업무 진행 방식] 설정해 주세요', pgate: '[확인 요청] 주요 단계', pextra: '[확인 요청] 플랜 외 추가 비용', handoff: '[업무 넘기기] 요청을 주고받았어요', accounts: '[광고 계정] 연결 상태를 확인했어요',
    batch: '[광고 운영 프로젝트] 업체 · 제품별 진행', bulkprep: '[광고 일괄 준비] 제품을 골라 주세요', breport: '[광고 준비 결과]', pconnect: '[확인 필요] 광고 계정 연결',
    team: '[에이전트 팀] 소개', plan: '[실행 계획]', project: '[프로젝트 진행]', scout: '[Scout 제안] 할 일을 찾았어요', papproval: '[승인 요청] 광고 생성', pactivate: '[승인 요청] 광고 활성화 · 광고비 발생', presult: '[프로젝트 결과]', jobdone: m.text,
  }[m.type] || '';
}

// 1초마다 다시 그려 상대 시간을 갱신해요
function useTick(ms = 15000) {
  const [, setT] = useState(0);
  useEffect(() => { const t = setInterval(() => setT((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

// ---------- conversation list ----------
export function TaskStrip({ compact, onPick }) {
  const { state, actions } = useStore();
  useTick();
  const tasks = Object.values(state.tasks).filter((t) => mineTask(state, t) && (ACTIVE_TASK.includes(t.status) || WAITING_TASK.includes(t.status))).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const inc = pendingForMe(state);
  if (!tasks.length && !inc.length) return compact ? null : <p className="conv-empty">진행 중인 업무가 없어요.</p>;
  return (
    <div className={`tasks ${compact ? 'tasks-compact' : ''}`}>
      {inc.map((h) => (
        <button key={h.id} className="tchip tone-warning is-incoming" onClick={() => { actions.openConv(h.toConv, { msgId: h.inMsgId }); onPick?.(); }}>
          <ShieldCheck aria-hidden="true" />
          <span className="tchip-m"><b className="ellipsis">{h.title}</b><span className="ellipsis">{nameOf(h.from)}님 {h.kind === 'task' ? '업무 인계' : '승인 요청'} · 결정 필요</span></span>
        </button>
      ))}
      {tasks.map((t) => {
        const s = TASK_STATUS[t.status];
        const I = s.icon;
        return (
          <button key={t.id} className={`tchip tone-${s.tone}`} onClick={() => { actions.openTask(t.id); onPick?.(); }}>
            <I className={s.spin ? 'spin' : ''} aria-hidden="true" />
            <span className="tchip-m"><b className="ellipsis">{t.title}</b><span className="ellipsis">{hoWaitLabel(state, t) || (WAITING_TASK.includes(t.status) ? s.label : t.activity)} · {relTime(t.updatedAt)}</span></span>
          </button>
        );
      })}
    </div>
  );
}

// 캠페인 · 실행 기록과 이어진 메시지를 대화에서 찾아요
export function findMsgFor(state, { draftId, campaignId, execId }) {
  const c = state.conversations.find((x) => x.id === threadOf(meOf(state)));
  if (!c) return null;
  const hit = c.messages.slice().reverse().find((m) => (draftId && m.draftId === draftId) || (campaignId && m.campaignId === campaignId) || (execId && m.execId === execId));
  return hit?.id || null;
}

// 최근 업무: 대화를 나누는 대신 업무 단위로 다시 찾아가요
export function RecentTasks({ limit = 6, onPick }) {
  const { state, actions } = useStore();
  useTick();
  const tasks = Object.values(state.tasks).filter((t) => mineTask(state, t) && !ACTIVE_TASK.includes(t.status) && !WAITING_TASK.includes(t.status)).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, limit);
  if (!tasks.length) return <p className="conv-empty">아직 끝난 업무가 없어요.</p>;
  return (
    <ul className="rtasks">
      {tasks.map((t) => {
        const s = TASK_STATUS[t.status];
        return (
          <li key={t.id}>
            <button className="rtask" onClick={() => { actions.openTask(t.id); onPick?.(); }}>
              <span className={`rt-dot tone-${s.tone}`} aria-hidden="true" />
              <span className="grow ellipsis">{t.title}</span>
              <time>{relTime(t.updatedAt)}</time>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// 프로필·더보기 (모바일): 알림, 실행 내역, 계정 연동, 설정
export function MoreMenu() {
  const { state, actions } = useStore();
  const me = memberOf(meOf(state));
  return (
    <Dropdown
      align="right"
      head={`${me.name} · ${me.team}`}
      items={[
        { id: 'noti', label: '알림', icon: Bell },
        { id: 'accounts', label: '광고 계정 연동', icon: Link2 },
        { id: 'settings', label: '진행 방식 · 설정', icon: SlidersHorizontal },
        { id: 'team', label: '팀원', icon: UserRound },
        { id: 'demo', label: '예시 대화 불러오기', icon: MessageCircle },
        { id: 'reset', label: '대화 처음부터 시작', icon: RotateCcw },
      ]}
      onSelect={(id) => (id === 'noti' ? actions.openPanel({ type: 'notifications' }) : id === 'settings' ? actions.setModal({ type: 'settings' }) : ['reset', 'demo', 'team'].includes(id) ? actions.setModal({ type: id }) : actions.nav(id))}
      renderTrigger={(t) => <button className="ibtn" onClick={t.toggle} aria-expanded={t.open} aria-haspopup="menu" aria-label="프로필 및 더보기"><span className="avatar" style={{ background: me.color }}>{me.initials}</span></button>}
    />
  );
}

// ---------- chat header ----------
// 모바일 전체 메뉴 버튼 (App의 MenuButton과 같은 동작)
function MenuBtn() {
  const { state, actions } = useStore();
  return (
    <button type="button" className="mm-btn" aria-label="전체 메뉴 열기" aria-expanded={!!state.navOpen} onClick={() => actions.setNavOpen(true)}>
      <MenuIcon aria-hidden="true" />
    </button>
  );
}

function ChatHeader() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const thread = threadOf(meOf(state));
  const st = convStatus(state, thread);
  const n = activeTaskCount(state);
  const I = st.icon;
  const notiN = myNotis(state).filter((x) => !x.read).length;
  return (
    <header className="chat-h">
      {bp === 'mobile' && <MenuBtn />}
      <Avatar size={40} status={st.key} label={`${AGENTS.master.name} 프로필`} />
      <div className="chat-h-m">
        <b>{AGENTS.master.name}</b>
        <span className={`chat-st st-${st.key}`} aria-live="polite">
          <I className={st.spin ? 'spin' : ''} aria-hidden="true" />{st.label}
          {n > 0 && <span className="c3"> · 업무 {n}</span>}
        </span>
      </div>
      {/* 에이전트 업무 버튼은 업무가 없어도 늘 보여요 */}
      {<IconButton icon={MonitorPlay} label="에이전트 업무" on={state.panel?.type === 'agentWork'} aria-pressed={state.panel?.type === 'agentWork'} onClick={() => (state.panel?.type === 'agentWork' ? actions.closePanel() : actions.openPanel({ type: 'agentWork' }))} />}
      <Tooltip text="알림" side="bottom">
        <button className={`ibtn ch-bell ${state.panel?.type === 'notifications' ? 'ibtn-on' : ''}`} aria-label={`알림${notiN ? ` ${notiN}개` : ''}`} aria-pressed={state.panel?.type === 'notifications'} onClick={() => (state.panel?.type === 'notifications' ? actions.closePanel() : actions.openPanel({ type: 'notifications' }))}><Bell aria-hidden="true" />{notiN > 0 && <i className="ibadge">{notiN}</i>}</button>
      </Tooltip>
    </header>
  );
}

// 진행 중인 업무 바 (태블릿 · 모바일 · 사이드바를 접었을 때)
function TaskBar() {
  const { state, actions } = useStore();
  useTick();
  const list = Object.values(state.tasks).filter((t) => mineTask(state, t) && (ACTIVE_TASK.includes(t.status) || WAITING_TASK.includes(t.status))).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const inc = pendingForMe(state);
  if (inc.length) {
    const h = inc[0];
    return (
      <button className="taskbar is-wait" onClick={() => actions.openConv(h.toConv, { msgId: h.inMsgId })}>
        <ShieldCheck aria-hidden="true" />
        <span className="grow ellipsis"><b>결정이 필요한 요청 {inc.length}</b> · {nameOf(h.from)}님 · {h.title}</span>
        <ChevronRight aria-hidden="true" />
      </button>
    );
  }
  const jobs = Object.values(state.jobs || {}).filter((j) => j.convId === threadOf(meOf(state)) && ['running', 'reviewing', 'user_control', 'queued', 'paused', 'needs_approval'].includes(j.status));
  if (!list.length && jobs.length) {
    const run = jobs.filter((j) => ['running', 'reviewing', 'user_control'].includes(j.status)).length;
    const ask = jobs.filter((j) => j.status === 'needs_approval').length;
    return (
      <button className={`taskbar ${ask ? 'is-wait' : ''}`} onClick={() => actions.openWork({})}>
        <MonitorPlay aria-hidden="true" />
        <span className="grow ellipsis"><b>에이전트 업무 {jobs.length}</b>{ask > 0 && <span className="tb-w"> · 승인 필요 {ask}</span>} · 실행 중 {run} · 대기 {jobs.length - run - ask}</span>
        <ChevronRight aria-hidden="true" />
      </button>
    );
  }
  if (!list.length) return null;
  const wait = list.filter((t) => WAITING_TASK.includes(t.status)).length;
  const t = list[0];
  const s = TASK_STATUS[t.status];
  const I = s.icon;
  return (
    <button className={`taskbar ${wait ? 'is-wait' : ''}`} onClick={() => { const w = list.find((x) => WAITING_TASK.includes(x.status)); if (list.length === 1 || w) actions.openTask((w || t).id); else actions.openWork({}); }}>
      <I className={s.spin ? 'spin' : ''} aria-hidden="true" />
      <span className="grow ellipsis"><b>진행 중인 업무 {list.length}</b>{wait > 0 && <span className="tb-w"> · 확인 필요 {wait}</span>} · {t.title} {WAITING_TASK.includes(t.status) ? s.label : t.activity}</span>
      <ChevronRight aria-hidden="true" />
    </button>
  );
}

// ---------- composer ----------
export function Composer({ convId }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const [text, setText] = useState('');
  const ta = useRef(null);
  const fileRef = useRef(null);
  const comp = state.composer;
  useEffect(() => {
    if (comp.preset) {
      setText(comp.preset.text);
      actions.setComposer({ preset: null });
      setTimeout(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 30);
    }
  }, [comp.preset?.n]);
  useEffect(() => { if (comp.focus && Date.now() - comp.focus < 1500) setTimeout(() => ta.current?.focus(), 30); }, [comp.focus]);
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    if (!text) return; // 비어 있을 땐 placeholder 줄바꿈으로 높이가 커지지 않게
    el.style.height = `${Math.min(bp === 'mobile' ? 120 : 160, el.scrollHeight)}px`;
  }, [text, bp]);
  const canSend = text.trim() || comp.attachments.length;
  const submit = () => {
    if (!canSend) return;
    actions.send(text.trim());
    setText('');
    if (bp === 'mobile') ta.current?.focus();
  };
  const onFiles = (e) => {
    const files = [...(e.target.files || [])].slice(0, 5);
    if (!files.length) return;
    const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
    actions.setComposer({ attachments: [...comp.attachments, ...files.map((f) => ({ type: 'file', name: f.name, size: kb(f.size), kind: f.type.startsWith('image') ? 'image' : 'file', url: f.type.startsWith('image') ? URL.createObjectURL(f) : null }))] });
    e.target.value = '';
  };
  const acc = comp.accountId && accountById(state, comp.accountId);
  return (
    <div className="composer-wrap">
      {(comp.attachments.length > 0 || acc) && (
        <div className="cmp-chips">
          {acc && <span className="cmp-acc"><Building2 aria-hidden="true" />{acc.name}<button aria-label="광고 계정 선택 해제" onClick={() => actions.setComposer({ accountId: null })}><X aria-hidden="true" /></button></span>}
          {comp.attachments.map((a, i) => (
            <span className="cmp-att" key={`${a.type}${a.id || a.name}${i}`}>
              <span className="th">{a.type === 'creative' ? <CreativeArt c={creativeById(a.id)} ratio="4:5" /> : a.url ? <img src={a.url} alt="" /> : <FileText aria-hidden="true" />}</span>
              <span className="nm">{a.type === 'creative' ? creativeById(a.id).brand : a.name}</span>
              <button aria-label="첨부 삭제" onClick={() => actions.setComposer({ attachments: comp.attachments.filter((_, j) => j !== i) })}><X aria-hidden="true" /></button>
            </span>
          ))}
        </div>
      )}
      <div className="composer">
        <input ref={fileRef} type="file" multiple hidden accept="image/*,video/*,.pdf,.csv,.xlsx" onChange={onFiles} />
        <Dropdown
          placement="top"
          width={248}
          items={[
            { id: 'file', label: '사진 · 파일', sub: '이미지, 영상, 문서를 보내요', icon: ImagePlus },
            { id: 'creative', label: '광고 소재 첨부', sub: '라이브러리에서 골라 보내요', icon: LayoutGrid },
            { id: 'account', label: '광고 계정 선택', sub: acc ? acc.name : '요청에 맞게 자동으로 골라요', icon: Building2 },
          ]}
          onSelect={(id) => (id === 'file' ? fileRef.current?.click() : id === 'creative' ? actions.setModal({ type: 'pickAttach' }) : actions.setModal({ type: 'pickAccount' }))}
          renderTrigger={(t) => <button className="cmp-plus" aria-label="첨부 및 광고 계정" aria-expanded={t.open} aria-haspopup="menu" onClick={t.toggle}><Plus aria-hidden="true" /></button>}
        />
        <label className="sr-only" htmlFor={`cmp-${convId || 'new'}`}>{AGENTS.master.name}에게 보낼 메시지</label>
        <textarea
          id={`cmp-${convId || 'new'}`}
          ref={ta}
          rows={1}
          value={text}
          placeholder={`${AGENTS.master.name}에게 메시지를 보내세요.`}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && bp !== 'mobile') { e.preventDefault(); submit(); } }}
          enterKeyHint="send"
        />
        <button className="cmp-send" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={submit} disabled={!canSend} aria-label="보내기"><ArrowUp aria-hidden="true" /></button>
      </div>
    </div>
  );
}

// 계정 선택 · 소재 첨부 (PC 모달, 모바일 시트)
export function PickAccount() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const cur = state.composer.accountId;
  const body = (
    <div className="stack-8">
      {[{ id: null, name: '자동 선택', sub: '요청 내용에 맞는 계정을 골라요' }, ...state.platforms.filter((p) => p.status === 'connected').flatMap((p) => p.accounts.map((a) => ({ ...a, sub: `${PLATFORM_META[p.id].name} · ${a.perm === 'write' ? '광고 생성·수정 권한' : '읽기 전용'}` })))].map((a) => (
        <button key={a.id || 'auto'} className="opt" aria-pressed={cur === a.id} onClick={() => { actions.setComposer({ accountId: a.id }); actions.closeModal(); }}>
          <span className="o-t"><b>{a.name}</b><span>{a.sub}</span></span>
          {cur === a.id && <CircleCheck width="18" height="18" color="#0038FF" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
  return bp === 'mobile' ? <Sheet open onClose={actions.closeModal} title="광고 계정 선택">{body}</Sheet> : <Modal open onClose={actions.closeModal} title="광고 계정 선택">{body}</Modal>;
}

export function PickAttach() {
  const { actions } = useStore();
  const bp = useBreakpoint();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState([]);
  const list = CREATIVES.filter((c) => !q.trim() || `${c.brand} ${c.title} ${c.category}`.includes(q.trim()));
  const body = (
    <>
      <div className="input-icon" style={{ marginBottom: 12 }}><Search aria-hidden="true" /><input className="input" type="search" placeholder="브랜드, 소재명 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="소재 검색" /></div>
      <div className="pick-grid">
        {list.map((c) => {
          const on = sel.includes(c.id);
          return (
            <button key={c.id} className={`pick ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== c.id) : [...sel, c.id])}>
              <span className="im"><CreativeArt c={c} ratio="4:5" />{on && <span className="ck"><CircleCheck aria-hidden="true" /></span>}</span>
              <b className="ellipsis">{c.brand}</b><span className="ellipsis">{c.format} · {c.source === 'own' ? '자사' : '외부'}</span>
            </button>
          );
        })}
      </div>
    </>
  );
  const footer = <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" disabled={!sel.length} onClick={() => { actions.attachCreatives(sel, { stay: true }); actions.closeModal(); }}>{sel.length ? `${sel.length}개 첨부` : '소재 선택'}</Button></>;
  return bp === 'mobile' ? <Sheet open onClose={actions.closeModal} title="광고 소재 첨부" footer={footer}>{body}</Sheet> : <Modal open onClose={actions.closeModal} title="광고 소재 첨부" size="lg" footer={footer}>{body}</Modal>;
}

// ---------- message types ----------
export function Bubble({ children, me }) { return <div className={`bubble ${me ? 'me' : 'ab'}`}>{children}</div>; }

// 줄바꿈 · '- ' 목록을 읽기 쉽게 나눠 보여줘요
export function RichText({ text }) {
  const blocks = [];
  let list = null;
  String(text || '').split('\n').forEach((ln) => {
    const li = ln.match(/^\s*[-•·]\s+(.*)$/);
    if (li) { if (!list) { list = []; blocks.push({ list }); } list.push(li[1]); return; }
    list = null;
    if (ln.trim()) blocks.push({ p: ln });
  });
  return blocks.map((b, i) => (b.list
    ? <ul className="b-list" key={i}>{b.list.map((x, k) => <li key={k}>{x}</li>)}</ul>
    : <p className="b-p" key={i}>{b.p}</p>));
}

// 선택지: 흰 카드 + 번호, 고르면 체크, 나머지는 흐리게
export function ChoiceList({ options, selected, done, onPick, numbered = true, label }) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map((o, i) => {
        const on = selected != null && selected === o.id;
        const c = o.creativeId && creativeById(o.creativeId);
        return (
          <button key={o.id} type="button" className={`choice ${on ? 'is-on' : ''} ${done && !on ? 'is-dim' : ''}`} disabled={(done && !on) || o.disabled} aria-pressed={on} onClick={() => { if (!done && !o.disabled) onPick(o); }}>
            {c ? <span className="ch-im"><CreativeArt c={c} ratio="4:5" /></span> : numbered && <span className="ch-n" aria-hidden="true">{i + 1}</span>}
            <span className="ch-t">
              <b>{o.label}{o.badge && <em className="ch-tag is-cur">{o.badge}</em>}{o.tag && <em className="ch-tag">{o.tag}</em>}{o.current && <em className="ch-tag is-cur">지금 설정</em>}</b>
              {o.sub && <span>{o.sub}</span>}
            </span>
            {on && <Check className="ch-ck" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

// 위임 수준별로 알아서 하는 일 / 먼저 여쭤보는 일
// 사용자가 개입하는 조건만 보여 줘요 (그 밖의 일은 알아서 진행해요)
export function PolicyView({ work, compact }) {
  const w = normWork(work);
  const list = checkpoints(w);
  return (
    <div className={`policy ${compact ? 'is-compact' : ''}`}>
      <div className="pol-g">
        <span className="pol-h"><CircleCheck aria-hidden="true" />알아서 해요</span>
        <p className="pol-none">{w.mode === 'auto' ? '정보 찾기 · 계획 · 소재 제작 · 광고 세팅 · 일시중지 상태 광고 생성까지 에이전트들이 판단해서 진행해요.' : '정보 찾기 · 분석 · 전략 · 세팅 준비까지 알아서 하고, 주요 단계에서 여쭤봐요.'}</p>
      </div>
      <div className="pol-g">
        <span className="pol-h"><MessageCircleQuestion aria-hidden="true" />이럴 때만 확인을 요청해요</span>
        <ul>{list.map((c) => <li key={c.id} className={c.auto ? 'is-auto' : ''}><b>{c.t}</b>{c.auto && <span className="pol-auto">한도 안 자동</span>}<span className="pol-d">{c.d}</span></li>)}</ul>
      </div>
    </div>
  );
}

// 업무 진행 방식 폼 — 온보딩 카드와 설정에서 같이 써요
// ---------- 금액 입력 (은행 앱처럼 직접 입력 + 누적 버튼) ----------
const numFmt = (n) => (n ? Number(n).toLocaleString('ko-KR') : '');
const stepLabel = (n) => (n >= 10000 ? `+${n / 10000}만` : `+${n / 1000}천`);
export function MoneyInput({ id, value, onChange, max, disabled, invalid, describedBy, label, size }) {
  const ref = useRef(null);
  const [text, setText] = useState(numFmt(value));
  useEffect(() => { if (Number(text.replace(/\D/g, '') || 0) !== (value || 0)) setText(numFmt(value)); }, [value]);
  const handle = (e) => {
    const el = e.target;
    const raw = el.value;
    const before = raw.slice(0, el.selectionStart ?? raw.length).replace(/\D/g, '').length;
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const n = digits ? parseInt(digits, 10) : 0;
    const t = numFmt(Math.min(n, max));
    setText(t);
    onChange(n);
    // 쉼표가 붙어도 입력하던 자리에 커서를 둬요
    requestAnimationFrame(() => {
      if (document.activeElement !== el) return;
      let pos = 0; let d = 0;
      while (pos < t.length && d < Math.min(before, t.replace(/\D/g, '').length)) { if (/\d/.test(t[pos])) d += 1; pos += 1; }
      try { el.setSelectionRange(pos, pos); } catch (err) { /* noop */ }
    });
  };
  return (
    <input ref={ref} id={id} className={`input money-in ${size === 'sm' ? 'is-sm' : ''}`} type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={text} onChange={handle}
      disabled={disabled} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-label={label} />
  );
}
export function AmountPanel({ id, label, value, steps, max, onChange, help, error, disabled, prefix }) {
  const [over, setOver] = useState(false);
  const set = (n) => { setOver(n > max); onChange(Math.min(max, Math.max(0, n))); };
  return (
    <div className={`wp-amt ${error ? 'is-err' : ''}`}>
      <div className="wp-amt-h">
        <label htmlFor={id}>{label}</label>
        <Button size="sm" variant="ghost" icon={RotateCcw} disabled={disabled || !value} onClick={() => set(0)}>초기화</Button>
      </div>
      <div className="input-suffix">
        <MoneyInput id={id} value={value} onChange={set} max={max} disabled={disabled} invalid={!!error} describedBy={`${id}-h`} />
        <span aria-hidden="true">원</span>
      </div>
      <div className="row-wrap wp-steps" role="group" aria-label={`${label} 더하기`}>
        {steps.map((st) => <button key={st} type="button" className="chip" disabled={disabled || value >= max} onClick={() => set((value || 0) + st)} aria-label={`${prefix} ${won(st)} 더하기`}>{stepLabel(st)} 원</button>)}
      </div>
      <p id={`${id}-h`} className={`wp-amt-help ${error || over ? 'is-err' : ''}`} aria-live="polite">{error || (over ? `최대 ${won(max)}까지 설정할 수 있어요.` : help)}</p>
    </div>
  );
}
// 전체 업체 합산 한도와 업체별 배분 — 업체별 금액을 바꾸면 합계가 전체 한도가 돼요
function SpendSplit({ v, setV, disabled, uid }) {
  const [open, setOpen] = useState(false);
  const caps = capsOf(v);
  const total = v.spendCap || 0;
  const setWs = (id, n) => {
    const next = { ...caps, [id]: Math.min(LIMITS.ws.max, Math.max(0, n)) };
    setV({ wsShares: next, spendCap: Object.values(next).reduce((a, b) => a + b, 0) });
  };
  return (
    <section className="wp-split" aria-labelledby={`wps-${uid}`}>
      <p className="wp-split-k" id={`wps-${uid}`}>광고비 집행 한도</p>
      <p className="wp-split-v"><b>{total ? numFmt(total) : 0}원</b> / 일</p>
      <p className="wp-split-s">전체 업체 합산 집행 한도 · {v.wsShares ? '업체별로 직접 나눴어요' : '기본 비율로 나눴어요'}</p>
      <ul className="wp-bars">
        {WORKSPACES.map((w) => {
          const c = caps[w.id] || 0;
          const pct = total ? Math.round((c / total) * 100) : 0;
          return (
            <li key={w.id}>
              <span className="wp-bar-h"><b>{w.name}</b><span>{c ? `${numFmt(c)}원` : '0원 · 매번 확인'}</span></span>
              <span className="wp-bar" role="img" aria-label={`${w.name} ${won(c)}, 전체의 ${pct}%`}><i style={{ width: `${pct}%`, background: w.color }} /></span>
            </li>
          );
        })}
      </ul>
      <button type="button" className="wp-split-more" aria-expanded={open} aria-controls={`wpd-${uid}`} disabled={disabled} onClick={() => setOpen(!open)}>
        <Settings aria-hidden="true" /><span className="grow">업체별 광고비 한도 상세 설정</span><ChevronRight aria-hidden="true" className="wp-chev" />
      </button>
      {open && (
        <div className="wp-split-d" id={`wpd-${uid}`}>
          <p className="wp-split-note">업체별 금액을 합친 값이 전체 한도가 돼요. 0원인 업체는 광고비를 집행하기 전에 매번 여쭤봐요. 업체 관리 화면의 정책과 함께 가장 작은 한도를 따라요.</p>
          {WORKSPACES.map((w) => (
            <div key={w.id} className="wp-wsrow">
              <label htmlFor={`wsc-${uid}-${w.id}`} className="wp-wsname"><i style={{ background: w.color }} aria-hidden="true" />{w.name}</label>
              <span className="input-suffix">
                <MoneyInput id={`wsc-${uid}-${w.id}`} size="sm" value={caps[w.id] || 0} max={LIMITS.ws.max} onChange={(n) => setWs(w.id, n)} disabled={disabled} />
                <span aria-hidden="true">원</span>
              </span>
              <span className="row-wrap wp-steps" role="group" aria-label={`${w.name} 한도 더하기`}>
                {WS_STEPS.map((st) => <button key={st} type="button" className="chip" disabled={disabled} onClick={() => setWs(w.id, (caps[w.id] || 0) + st)} aria-label={`${w.name} ${won(st)} 더하기`}>{stepLabel(st)} 원</button>)}
              </span>
            </div>
          ))}
          {v.wsShares && <span><Button size="sm" variant="ghost" icon={RotateCcw} disabled={disabled} onClick={() => setV({ wsShares: null })}>기본 비율로 다시 나누기</Button></span>}
        </div>
      )}
    </section>
  );
}
function CostSummary({ v, primaryCopy }) {
  const [copied, setCopied] = useState(null);
  const copy = async () => {
    const t = workText(v);
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
      } catch (e2) { ok = false; }
    }
    setCopied(ok ? 'ok' : 'fail');
    setTimeout(() => setCopied(null), 2400);
  };
  return (
    <section className="wp-sum">
      <p className="wp-sum-h">설정한 비용 사용 범위</p>
      <dl>
        <div><dt>플랜 외 추가 비용</dt><dd>{v.extraCost === 'auto' ? `월 ${numFmt(v.extraCap) || 0}원` : '결제 전 확인'}</dd></div>
        <div><dt>광고비 집행 한도</dt><dd>{v.adSpend === 'auto' ? `일 ${numFmt(v.spendCap) || 0}원` : '집행 전 확인'}</dd></div>
      </dl>
      <button type="button" className={`wp-copy ${primaryCopy ? 'is-primary' : ''}`} onClick={copy}>
        {copied === 'ok' ? <><Check aria-hidden="true" />복사했어요</> : copied === 'fail' ? '복사하지 못했어요 · 다시 눌러 주세요' : <><Copy aria-hidden="true" />설정 내용 복사하기</>}
      </button>
      <span className="sr-only" aria-live="polite">{copied === 'ok' ? '설정 내용을 복사했어요' : copied === 'fail' ? '복사하지 못했어요' : ''}</span>
    </section>
  );
}
const Flow = () => <div className="wp-flow" aria-hidden="true"><span><ArrowDown /></span></div>;

export function WorkPrefsForm({ value, onChange, disabled, primaryCopy, hideMode }) {
  const { state } = useStore();
  const v = normWork(value);
  const setV = (patch) => !disabled && onChange({ ...v, ...patch });
  const uid = React.useId().replace(/:/g, '');
  const errs = workErrors(v);
  const radio = (name, val, label, on) => (
    <label className={`wp-radio ${on ? 'is-on' : ''}`}>
      <input type="radio" name={`${name}-${uid}`} checked={on} disabled={disabled} onChange={() => setV({ [name]: val })} />
      <span className="wp-dot" aria-hidden="true" />
      <span className="grow">{label}</span>
    </label>
  );
  return (
    <div className="wp">
      {!hideMode && <section className="wp-sec">
        <p className="wp-q" id={`wpq-${uid}`}>업무 진행 방식을 설정해 주세요.</p>
        <div className="wp-modes" role="radiogroup" aria-labelledby={`wpq-${uid}`}>
          {MODES.map((m) => {
            const on = v.mode === m.id;
            return (
              <label key={m.id} className={`wp-mode ${on ? 'is-on' : ''}`}>
                <input type="radio" name={`mode-${uid}`} checked={on} disabled={disabled} onChange={() => setV({ mode: m.id })} />
                <span className="grow">
                  <b>{m.label}</b>
                  {m.recommended && <span className="wp-tag">추천</span>}
                  <span className="wp-d">{m.desc}</span>
                </span>
                <span className={`wp-ck ${on ? 'is-on' : ''}`} aria-hidden="true">{on ? <Check /> : null}</span>
              </label>
            );
          })}
        </div>
      </section>}
      <section className="wp-sec">
        {!hideMode && <p className="wp-q">비용이 발생하는 업무는 어떻게 할까요?</p>}
        <p className="wp-sub">이용 중인 플랜에 포함된 업무는 별도의 확인 없이 진행해요.</p>
        <fieldset className="wp-grp">
          <legend>플랜 외 추가 비용</legend>
          <p className="wp-gd">이용 중인 플랜의 사용량을 초과할 경우 적용해요.</p>
          {radio('extraCost', 'ask', '추가 결제 전 확인받기', v.extraCost === 'ask')}
          {radio('extraCost', 'auto', '설정한 한도 안에서 알아서 사용하기', v.extraCost === 'auto')}
          {v.extraCost === 'auto' && (
            <AmountPanel id={`wpx-${uid}`} label="월간 추가 결제 한도" prefix="월간 추가 결제 한도에" value={v.extraCap} steps={EXTRA_STEPS} max={LIMITS.extra.max} disabled={disabled}
              onChange={(n) => setV({ extraCap: n })} error={errs.extra} help="매월 설정한 금액까지만 크레딧을 자동으로 구매해요. 금액을 정하는 건 결제가 아니라 사용 권한을 주는 거예요." />
          )}
          {v.extraCost === 'auto' && !(state.bill?.methods || []).length && <p className="wp-warn">결제 수단을 등록하면 자동 구매가 켜져요. 그 전까지는 추가 결제 전에 확인을 받아요.</p>}
          {v.extraCost === 'auto' && (state.bill?.methods || []).length > 0 && state.bill?.plan === 'free' && <p className="wp-warn">Free 플랜은 크레딧을 추가로 살 수 없어요. 유료 플랜에서 자동 구매가 켜져요.</p>}
        </fieldset>
        <fieldset className="wp-grp">
          <legend>광고비 집행</legend>
          <p className="wp-gd">연결된 광고 계정에서 실제로 사용하는 광고비예요.</p>
          {radio('adSpend', 'ask', '광고비 집행 전 확인받기', v.adSpend === 'ask')}
          {radio('adSpend', 'auto', '설정한 예산 안에서 알아서 집행하기', v.adSpend === 'auto')}
          {v.adSpend === 'auto' && (
            <AmountPanel id={`wps-in-${uid}`} label="일간 광고비 집행 한도" prefix="일간 광고비 집행 한도에" value={v.spendCap} steps={SPEND_STEPS} max={LIMITS.spend.max} disabled={disabled}
              onChange={(n) => setV({ spendCap: n })} error={errs.spend} help="설정한 예산 안에서 광고를 집행하고 성과에 맞춰 운영해요." />
          )}
        </fieldset>
        {v.adSpend === 'auto' && <><Flow /><SpendSplit v={v} setV={setV} disabled={disabled} uid={uid} /></>}
        <Flow />
        <CostSummary v={v} primaryCopy={primaryCopy} />
      </section>
    </div>
  );
}
function SetupCardMsg({ m, convId }) {
  const { state, actions } = useStore();
  const [v, setV] = useState(() => normWork(m.values || m.initial || DEFAULT_WORK));
  const done = m.resolved || m.cancelled;
  const shown = m.values ? normWork(m.values) : v;
  return (
    <div className={`setupc ${done ? 'is-done' : 'is-act'}`}>
      <WorkPrefsForm value={shown} onChange={setV} disabled={done} />
      {!done ? (
        <>
          <button type="button" className="wp-go" disabled={Object.keys(workErrors(v)).length > 0} onClick={() => G.answerSetup(convId, m.id, v)}>이 설정으로 시작하기</button>
          <p className="wp-foot">{Object.keys(workErrors(v)).length ? '한도 금액을 입력하면 시작할 수 있어요.' : '설정은 언제든 변경할 수 있어요.'}</p>
        </>
      ) : (
        <p className="wp-foot">{m.values ? '이 설정으로 시작했어요. 설정에서 언제든 바꿀 수 있어요.' : '기본 설정으로 시작했어요. 설정에서 언제든 바꿀 수 있어요.'}</p>
      )}
    </div>
  );
}


function Quick({ items, convId }) {
  const { actions } = useStore();
  return <div className="quick" role="group" aria-label="빠른 답장">{items.map((t) => <button key={t} className="qchip" onClick={() => actions.send(t, { convId })}>{t}</button>)}</div>;
}

// 2. 파일 및 이미지 첨부 메시지
function Attachments({ list }) {
  const { actions } = useStore();
  return (
    <div className="m-atts">
      {list.map((a, i) => {
        if (a.type === 'creative') {
          const c = creativeById(a.id);
          return <button key={i} className="m-att-cr" onClick={() => actions.openPanel({ type: 'creative', creativeId: c.id, tab: 'overview' })}><span className="im"><CreativeArt c={c} ratio="4:5" /></span><span className="tx"><b className="ellipsis">{c.brand}</b><span className="ellipsis">{c.format} · 광고 소재</span></span></button>;
        }
        if (a.kind === 'image' && a.url) return <img key={i} className="m-att-img" src={a.url} alt={a.name} />;
        return <span key={i} className="m-att-file"><FileText aria-hidden="true" /><span className="ellipsis">{a.name}</span><small>{a.size}</small></span>;
      })}
    </div>
  );
}

// 3. 광고 소재 추천 메시지
function CreativesMsg({ m }) {
  const { actions } = useStore();
  return (
    <div className="mcard mcard-wide">
      <div className="mcard-h"><Sparkles aria-hidden="true" /><b>광고 소재 추천</b><span className="c3 t-cap">{m.note}</span></div>
      <div className="cr-row">
        {m.ids.map((id) => {
          const c = creativeById(id);
          return (
            <div key={id} className="cr">
              <button className="cr-im" onClick={() => actions.openPanel({ type: 'creative', creativeId: id, tab: 'overview' })} aria-label={`${c.brand} 상세 보기`}><CreativeArt c={c} ratio="4:5" /></button>
              <b className="ellipsis">{c.brand}</b>
              <span className="ellipsis c3 t-cap">{c.source === 'own' ? `ROAS ${c.perf.roas}% · 연결 계정` : `게재 ${c.activeDays}일 · 변형 ${c.variants}개`}</span>
              <button className="btn-link" onClick={() => actions.attachCreatives([id], { stay: true })}><Paperclip aria-hidden="true" />첨부</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 4. 업무 진행 상태 메시지
const PHASE = { received: 'collect', preparing: 'collect', working: 'collect', needs_input: 'review', awaiting_approval: 'review', executing: 'connect', done: 'create', partial: 'warn', failed: 'error', cancelled: 'error' };
function StepIcon({ s }) {
  if (s === 'done') return <CircleCheck aria-label="완료" className="ic-done" />;
  if (s === 'running') return <LoaderCircle aria-label="진행 중" className="ic-run spin" />;
  if (s === 'input') return <CircleAlert aria-label="확인 필요" className="ic-warn" />;
  if (s === 'error') return <CircleX aria-label="실패" className="ic-err" />;
  return <Circle aria-label="대기" className="ic-pend" />;
}
function TaskMsg({ m }) {
  const { state, actions } = useStore();
  useTick(5000);
  const t = state.tasks[m.taskId];
  if (!t) return null;
  const s = TASK_STATUS[t.status];
  const running = t.steps.findIndex((x) => x.status === 'running' || x.status === 'input');
  const phase = t.status === 'working' && running > 0 ? 'connect' : PHASE[t.status];
  const cancellable = ['received', 'preparing', 'working', 'needs_input', 'awaiting_approval'].includes(t.status) && t.kind !== 'execute';
  const d = t.draftId && state.drafts[t.draftId];
  const j = t.jobId && state.jobs?.[t.jobId];
  return (
    <div className={`mcard task tk-${t.status}`} aria-live="polite">
      <div className="task-h">
        {j ? <span className="motion tk-ag"><AgentAvatar id={j.agent} size={36} /></span> : <span className="motion"><AgentMotion phase={phase} size={36} /></span>}
        <div className="grow">
          <b>{t.title}</b>
          <span className="t-cap c3">{j && <><em className="tk-who">{AGENTS[j.agent].name}</em> · </>}{ACTIVE_TASK.includes(t.status) ? t.activity : s.label} · 마지막 업데이트 {fmtTime(t.updatedAt)}</span>
        </div>
        <StatusBadge map={TASK_STATUS} status={t.status} />
      </div>
      <ol className="tsteps">
        {t.steps.map((x, i) => (
          <li key={i} className={`ts ts-${x.status}`}>
            <StepIcon s={x.status} />
            <span className="grow">{x.label}{x.detail && <span className="c3"> · {x.detail}</span>}</span>
            {x.status === 'done' && x.at && <time className="c3">{fmtTime(x.at)}</time>}
          </li>
        ))}
      </ol>
      {(cancellable || j || d?.runId || (d && t.status === 'awaiting_approval')) && (
        <div className="task-f">
          {j && <Button size="sm" variant="ghost" icon={MonitorPlay} onClick={() => actions.openWork({ jobId: j.id, projectId: null, batchId: null })}>{AGENTS[j.agent].name} 업무 화면</Button>}
          {d && t.status === 'awaiting_approval' && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id })}>세팅 보기</Button>}
          {t.kind === 'execute' && t.runId && !ACTIVE_TASK.includes(t.status) && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'run', runId: t.runId })}>결과 상세</Button>}
          <span className="grow" />
          {cancellable && <Button size="sm" variant="ghost" icon={Ban} onClick={() => actions.setModal({ type: 'cancelTask', taskId: t.id })}>업무 취소</Button>}
        </div>
      )}
    </div>
  );
}

// 5. 질문 및 선택 요청 메시지
function QuestionMsg({ m, convId }) {
  const { actions } = useStore();
  const done = m.resolved || m.cancelled;
  return (
    <div className={`qbox ${done ? '' : 'is-act'} ${m.env ? 'is-env' : ''}`}>
      {m.env ? <EnvHead step={m.env} label={m.envLabel || '업무 환경 설정'} active={!done} /> : !done && <span className="q-need"><i aria-hidden="true" />답변이 필요해요</span>}
      <p className="q-text">{m.text}</p>
      {m.sub && <p className="q-sub">{m.sub}</p>}
      <ChoiceList options={m.options} selected={m.answer} done={done} numbered label={m.text} onPick={(o) => actions.answer(convId, m.id, o.id, o.label)} />
      {m.cancelled && <p className="q-note">다른 요청으로 넘어갔어요.</p>}
    </div>
  );
}

// 업무 진행 방식 요약 — 알아서 하는 일과 확인을 요청하는 조건
function AutonomyMsg() {
  const { state, actions } = useStore();
  const w = prefOf(state, meOf(state));
  return (
    <div className="mcard scope">
      <div className="mcard-h"><SlidersHorizontal aria-hidden="true" /><b>업무 진행 방식</b><span className="grow" /><span className="scope-lv">{modeOf(w.mode).label}</span></div>
      <div className="mcard-b">
        <PolicyView work={w} compact />
        <p className="scope-note"><Lock aria-hidden="true" />설정한 조건 밖의 광고비 집행과 추가 결제는 언제나 먼저 여쭤봐요.</p>
      </div>
      <div className="mcard-f">
        <Button size="sm" variant="secondary" icon={Settings} onClick={() => actions.setModal({ type: 'settings' })}>설정에서 바꾸기</Button>
        <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => actions.setModal({ type: 'restartOnb' })}>처음 사용자 화면으로 시작</Button>
      </div>
    </div>
  );
}

// 연결된 광고 계정 요약
function AccountsMsg() {
  const { state, actions } = useStore();
  return (
    <div className="mcard accs">
      <ul className="accs-l">
        {state.platforms.map((p) => {
          const w = p.accounts.filter((a) => a.perm === 'write').length;
          const ok = p.status === 'connected';
          return (
            <li key={p.id}>
              <PlatformMark id={p.id} />
              <span className="grow"><b>{PLATFORM_META[p.id].name}</b><span>{ok ? `계정 ${p.accounts.length}개 · ${w ? `${w}개는 광고 생성·수정 가능` : '읽기 권한만 있어요'}` : '연결 안 됨'}</span></span>
              <span className={`accs-st ${ok ? (w ? 'is-ok' : 'is-read') : 'is-off'}`}>{ok ? (w ? '사용 가능' : '읽기 전용') : '미연결'}</span>
            </li>
          );
        })}
      </ul>
      <div className="mcard-f"><Button size="sm" variant="secondary" icon={Link2} onClick={() => actions.nav('accounts')}>광고 계정 연동 열기</Button></div>
    </div>
  );
}

// 6. 광고 세팅 요약 메시지
function SetupMsg({ m }) {
  const { state, actions } = useStore();
  const d = state.drafts[m.draftId];
  if (!d) return null;
  const f = d.fields;
  const editable = ['pending', 'draft'].includes(d.status);
  const issues = validateDraft(state, d);
  const changed = Object.keys(f).filter((k) => !same(f[k], d.original[k]));
  const ch = (...k) => (k.some((x) => changed.includes(x)) ? 'v changed' : 'v');
  const run = d.runId && state.runs[d.runId];
  const g = GENDERS.find((x) => x.id === f.gender)?.label;
  const me = meOf(state);
  const handedAway = d.convId !== threadOf(me);
  const ho = d.handoffId && state.handoffs?.[d.handoffId];
  const hoPending = ho && ho.status === 'pending';
  return (
    <div className={`mcard setup ${editable && !handedAway && !hoPending ? 'is-act' : ''}`}>
      <div className="mcard-h"><Megaphone aria-hidden="true" /><b>광고 세팅 요약</b><span className="grow" />{d.status === 'cancelled' ? <StatusBadge map={TASK_STATUS} status="cancelled" /> : <StatusBadge map={CAMPAIGN_STATUS} status={draftStatusKey(d)} />}</div>
      <div className="mcard-b">
      <div className="setup-name"><PlatformMark id={d.platform} /><b>{f.name}</b></div>
      <dl className="setup-kv">
        <dt>광고 매체</dt><dd>{PLATFORM_META[d.platform].name}</dd>
        <dt>광고 목적</dt><dd className={ch('objective')}>{OBJ_SHORT[f.objective] || objLabel(f.objective)}</dd>
        <dt>{f.budgetType === 'lifetime' ? '총 예산' : '일 예산'}</dt><dd className={ch('budget', 'budgetType')}>{won(f.budget)}</dd>
        <dt>광고 소재</dt><dd className={ch('creatives')}><span className="row" style={{ gap: 6 }}>{f.creatives.length}개 <span className="thumbs">{f.creatives.slice(0, 3).map((id) => <span key={id} className="tb"><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</span></span></dd>
        <dt>타깃</dt><dd className={ch('age', 'gender', 'region')}>{g !== '전체' ? `${g} · ` : ''}{f.age[0]}~{f.age[1]}세</dd>
        <dt>일정</dt><dd className={ch('startDate', 'endDate')}>{fmtDate(f.startDate)} ~ {f.endDate ? fmtDate(f.endDate) : '종료일 없음'}</dd>
        <dt>캠페인 상태</dt><dd>{d.status === 'pending' ? '승인 대기 · 생성 후 일시중지' : CAMPAIGN_STATUS[draftStatusKey(d)]?.label}</dd>
      </dl>
      {changed.length > 0 && editable && <p className="setup-chg"><Pencil aria-hidden="true" />{d.baseLabel || 'KRILL 제안'}에서 {changed.length}개 조건을 바꿨어요</p>}
      {editable && issues.length > 0 && <Note tone="warning" icon={CircleAlert} style={{ margin: '0 14px 12px' }}>필수 정보 {issues.length}개를 확인해 주세요.</Note>}
      </div>
      <div className="mcard-f">
        {editable && handedAway ? (
          <>
            <span className="ho-state"><UserRound aria-hidden="true" />{nameOf(ownerOf(d.convId))}님에게 넘긴 업무예요</span>
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id })}>세팅 보기</Button>
          </>
        ) : editable && hoPending ? (
          <>
            <span className="ho-state is-wait"><Clock aria-hidden="true" />{nameOf(ho.to)}님 {ho.kind === 'task' ? '수락' : '결정'} 대기</span>
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id })}>세팅 보기</Button>
            {ho.from === me && <Button size="sm" variant="ghost" onClick={() => actions.cancelHandoff(ho.id)}>요청 취소</Button>}
          </>
        ) : editable ? (
          <>
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id })}>세팅 상세보기</Button>
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id, edit: true })}>조건 수정</Button>
            <Button size="sm" variant="ghost" icon={Forward} onClick={() => actions.setModal({ type: 'handoff', target: { type: 'draft', draftId: d.id } })}>넘기기</Button>
            <span className="grow" />
            <Button size="sm" variant="primary" icon={ShieldCheck} disabled={issues.length > 0} onClick={() => actions.requestExecute(d.id)}>생성 승인하기</Button>
          </>
        ) : d.status === 'cancelled' ? <span className="t-cap c3">취소한 세팅이에요.</span> : (
          <>
            <span className="t-cap c3">{run ? (run.approval.auto ? `${fmtTime(run.approval.at)} 알아서 진행 · 자동 생성` : `${fmtTime(run.approval.at)} 생성 승인`) : '승인됨'}</span>
            <span className="grow" />
            {run && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'run', runId: run.id })}>실행 결과</Button>}
          </>
        )}
      </div>
    </div>
  );
}

// 7. 사용자 승인 요청 메시지
function ApprovalMsg({ m, convId }) {
  const { state, actions } = useStore();
  const cp = state.campaigns.find((c) => c.id === m.campaignId);
  if (!cp) return null;
  const isBudget = m.kind === 'budget';
  const done = m.status === 'approved';
  const ho = m.handoffId && state.handoffs?.[m.handoffId];
  const hoPending = ho && ho.status === 'pending';
  return (
    <div className={`mcard approval ${m.status === 'pending' ? 'is-pending is-act' : ''} ${m.auto ? 'is-auto' : ''}`}>
      <div className="mcard-h"><ShieldCheck aria-hidden="true" className={m.auto ? '' : 'ic-warn'} /><b>{m.auto ? '예산 변경 · 알아서 적용' : isBudget ? '예산 변경 승인 요청' : '광고 활성화 승인 요청'}</b><span className="grow" />
        {m.status === 'pending' && <span className="badge b-warning"><CircleAlert aria-hidden="true" />확인 필요</span>}
        {done && <span className="badge b-success"><CircleCheck aria-hidden="true" />{m.auto ? '적용 완료' : '승인 완료'}</span>}
        {m.status === 'running' && <span className="badge b-info"><LoaderCircle className="spin" aria-hidden="true" />적용 중</span>}
        {m.status === 'rejected' && <span className="badge b-neutral"><Ban aria-hidden="true" />취소</span>}
        {m.status === 'later' && <span className="badge b-neutral"><Clock aria-hidden="true" />보류</span>}
      </div>
      <div className="approval-b">
        <b className="ellipsis" style={{ display: 'block' }}>{cp.name}</b>
        {isBudget ? (
          <p className="ap-diff"><span>일 예산</span><s>{won(m.prev)}</s><ArrowRight aria-hidden="true" /><b>{won(m.next)}</b><span className="c3">({m.delta})</span></p>
        ) : (
          <p className="ap-diff"><span>집행 상태</span><s>일시중지</s><ArrowRight aria-hidden="true" /><b>활성화</b><span className="c3">· 일 예산 {won(cp.dailyBudget)}</span></p>
        )}
        <p className="t-cap c2" style={{ margin: 0 }}>{m.text}</p>
      </div>
      {['pending', 'later'].includes(m.status) && hoPending && (
        <div className="mcard-f">
          <span className="ho-state is-wait"><Clock aria-hidden="true" />{nameOf(ho.to)}님 결정 대기</span>
          <span className="grow" />
          {ho.from === meOf(state) && <Button size="sm" variant="ghost" onClick={() => actions.cancelHandoff(ho.id)}>요청 취소</Button>}
        </div>
      )}
      {['pending', 'later'].includes(m.status) && !hoPending && (
        <div className="mcard-f">
          {isBudget ? <Button size="sm" variant="ghost" onClick={() => actions.rejectApproval(convId, m.id)}>취소</Button> : m.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => actions.laterActivate(convId, m.id)}>나중에 할게요</Button>}
          <Button size="sm" variant="ghost" icon={Forward} onClick={() => actions.setModal({ type: 'handoff', target: isBudget ? { type: 'budget', msgId: m.id, campaignId: m.campaignId } : { type: 'activate', msgId: m.id, campaignId: m.campaignId, runId: m.runId } })}>넘기기</Button>
          <span className="grow" />
          <Button size="sm" variant="primary" icon={isBudget ? Wallet : Rocket} onClick={() => (isBudget ? actions.setModal({ type: 'confirmBudget', convId, msgId: m.id }) : actions.requestActivate(cp.id, m.runId, m.id, convId))}>{isBudget ? '변경 승인' : m.status === 'later' ? '지금 활성화하기' : '활성화 승인하기'}</Button>
        </div>
      )}
    </div>
  );
}


// 업무 넘기기 카드 — 보낸 쪽(out)은 진행 상태, 받는 쪽(in)은 결정 카드
const HO_LABEL = { pending: '', approved: '승인함', changes: '수정 요청', declined: '반려', accepted: '업무 맡음', returned: '돌려보냄', cancelled: '요청 취소됨' };
const HO_TONE = { pending: 'b-warning', approved: 'b-success', accepted: 'b-success', changes: 'b-neutral', declined: 'b-error', returned: 'b-neutral', cancelled: 'b-neutral' };
function hoBadge(h) {
  const lb = h.status === 'pending' ? (h.kind === 'task' ? '수락 대기' : '결정 대기') : HO_LABEL[h.status];
  return <span className={`badge ${HO_TONE[h.status]}`}>{lb}</span>;
}
function MemberDot({ uid, size = 32 }) {
  const m = memberOf(uid);
  return <span className="ho-av" style={{ background: m.color, width: size, height: size }} aria-hidden="true">{m.initials}</span>;
}
// 받는 사람이 판단할 수 있게 KRILL이 정리한 요청 요약과 검토 메모
export function handoffBrief(state, h) {
  const t = h.target;
  const rows = [];
  const points = [];
  const ok = canAct(state, h.to, t);
  points.push(ok ? { tone: 'ok', text: `${nameOf(h.to)}님 권한으로 이 광고 계정에서 승인할 수 있어요` } : { tone: 'warn', text: `${nameOf(h.to)}님은 이 광고 계정에 읽기 권한만 있어요` });
  if (t.type === 'draft') {
    const d = state.drafts[t.draftId];
    if (!d) return { rows, points };
    const f = d.fields;
    const acc = accountById(state, f.accountId);
    const est = estimateCost(f);
    rows.push(['캠페인', f.name], ['매체 · 계정', `${PLATFORM_META[d.platform].short} · ${acc?.name || '—'}`], ['일 예산 · 기간', `${won(f.budget)} · ${fmtDate(f.startDate)} ~ ${f.endDate ? fmtDate(f.endDate) : '종료일 없음'}`], ['예상 비용', est.head], ['광고 소재', { creatives: f.creatives }]);
    const issues = validateDraft(state, d);
    points.push(issues.length ? { tone: 'warn', text: `필수 정보 ${issues.length}개가 비어 있어요` } : { tone: 'ok', text: '필수 정보가 모두 채워져 있어요' });
    const same = state.campaigns.filter((c) => c.accountId === f.accountId && c.status === 'active' && c.id !== d.campaignId);
    if (same.length) points.push({ tone: 'warn', text: `같은 계정에서 집행 중인 캠페인 ${same.length}개와 합치면 하루 최대 ${won(same.reduce((a, c) => a + (c.dailyBudget || 0), 0) + f.budget)}이에요` });
    if (d.changeLog?.length) points.push({ tone: 'info', text: `KRILL 제안에서 조건 ${new Set(d.changeLog.map((x) => x.key)).size}개를 바꿨어요` });
    points.push({ tone: 'info', text: '승인하면 일시중지 상태로 만들어져서 바로 광고비가 나가지 않아요' });
  } else {
    const cp = state.campaigns.find((c) => c.id === t.campaignId);
    const m = state.conversations.find((c) => c.id === h.fromConv)?.messages.find((x) => x.id === t.msgId);
    if (!cp) return { rows, points };
    rows.push(['캠페인', cp.name], ['매체 · 계정', `${PLATFORM_META[cp.platform].short} · ${accountById(state, cp.accountId)?.name || '—'}`]);
    if (t.type === 'activate') {
      rows.push(['집행 상태', '일시중지 → 활성화'], ['일 예산', won(cp.dailyBudget)]);
      const run = t.runId && state.runs[t.runId];
      if (run) points.push(run.status === 'success' ? { tone: 'ok', text: '캠페인 · 광고 세트 · 광고를 모두 만들었어요' } : { tone: 'warn', text: '일부 광고가 만들어지지 않은 상태예요' });
      points.push({ tone: 'warn', text: `활성화하면 일 예산 ${won(cp.dailyBudget)} 안에서 바로 광고비가 나가요` });
    } else if (m) {
      rows.push(['일 예산', `${won(m.prev)} → ${won(m.next)} (${m.delta})`]);
      if (m.next > m.prev) points.push({ tone: 'warn', text: `하루 최대 ${won(m.next - m.prev)}을 더 쓰게 돼요` });
      if (cp.status === 'active' && Math.abs((m.next - m.prev) / m.prev) >= 0.5) points.push({ tone: 'warn', text: '예산을 크게 바꾸면 Meta 학습 단계가 다시 시작될 수 있어요' });
    }
  }
  return { rows, points };
}
function TaskSummary({ h }) {
  const { state } = useStore();
  const d = state.drafts[h.target.draftId];
  const tk = d?.taskId && state.tasks[d.taskId];
  if (!d) return null;
  const done = (tk?.steps || []).filter((x) => x.status === 'done');
  return (
    <div className="ho-sec">
      <span className="ho-sh">지난 대화 요약</span>
      <ul className="ho-sum">
        <li><b>요청</b>{d.product ? `${d.product} · ` : ''}{PLATFORM_META[d.platform].short} · 일 예산 {won(d.fields.budget)}</li>
        {done.length > 0 && <li><b>KRILL이 한 일</b>{done.map((x) => x.label).join(' → ')}</li>}
        <li><b>남은 일</b>광고 생성 승인 → 광고 활성화 승인</li>
      </ul>
    </div>
  );
}
function HandoffMsg({ m }) {
  const { state, actions } = useStore();
  const h = state.handoffs?.[m.handoffId];
  if (!h) return null;
  const me = meOf(state);
  const pending = h.status === 'pending';
  if (m.side === 'out') {
    return (
      <div className={`mcard ho ho-out ${pending ? 'is-pending' : ''}`}>
        <div className="ho-h">
          <MemberDot uid={h.to} />
          <div className="grow"><b>{nameOf(h.to)}님에게 {h.kind === 'task' ? '업무를 넘겼어요' : `${h.action}을 요청했어요`}</b><span>{memberOf(h.to).role} · {h.title}</span></div>
          {hoBadge(h)}
        </div>
        {(h.note || (!pending && h.status !== 'cancelled')) && (
          <div className="mcard-b">
            {h.note && <p className="ho-note"><span>내 메모</span>{h.note}</p>}
            {!pending && h.status !== 'cancelled' && <p className="ho-result"><b>{nameOf(h.to)}님 · {HO_LABEL[h.status]}</b>{h.decisionNote ? ` “${h.decisionNote}”` : ''}<time> {fmtTime(h.decidedAt)}</time></p>}
          </div>
        )}
        <div className="mcard-f">
          {pending ? <span className="t-cap c3">{nameOf(h.to)}님이 결정하면 이 대화로 알려드려요</span> : <span className="t-cap c3">{fmtTime(h.createdAt)} 요청</span>}
          <span className="grow" />
          {pending && h.from === me && <Button size="sm" variant="ghost" onClick={() => actions.cancelHandoff(h.id)}>요청 취소</Button>}
          <button type="button" className="proto-link" onClick={() => actions.switchUser(h.to, h.inMsgId)}><EyeIcon aria-hidden="true" />{nameOf(h.to)}님 화면 보기</button>
        </div>
      </div>
    );
  }
  // 받는 쪽: 결정 카드
  const { rows, points } = handoffBrief(state, h);
  const canDecide = pending && h.to === me;
  const PI = { ok: CircleCheck, warn: CircleAlert, info: Info };
  return (
    <div className={`mcard ho ho-in ${pending ? 'is-pending is-act' : ''}`}>
      <div className="ho-h">
        <MemberDot uid={h.from} />
        <div className="grow"><b>{nameOf(h.from)}님이 {h.kind === 'task' ? '업무를 넘겼어요' : `${h.action}을 요청했어요`}</b><span>{fmtTime(h.createdAt)} · {h.title}</span></div>
        {hoBadge(h)}
      </div>
      <div className="mcard-b">
      {h.note && <p className="ho-note"><span>{nameOf(h.from)}님 메모</span>{h.note}</p>}
      <dl className="ho-kv">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt>{k}</dt>
            <dd>{v && v.creatives ? <span className="row" style={{ gap: 6 }}>{v.creatives.length}개 <span className="thumbs">{v.creatives.slice(0, 3).map((id) => <span key={id} className="tb"><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</span></span> : v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {h.kind === 'task' && <TaskSummary h={h} />}
      <div className="ho-sec ho-review">
        <span className="ho-sh"><Sparkles aria-hidden="true" />KRILL 검토 메모</span>
        <ul>{points.map((p, i) => { const I = PI[p.tone]; return <li key={i} className={`is-${p.tone}`}><I aria-hidden="true" />{p.text}</li>; })}</ul>
      </div>
      {!pending && h.status !== 'cancelled' && <p className="ho-result"><b>{nameOf(h.to)}님 · {HO_LABEL[h.status]}</b>{h.decisionNote ? ` “${h.decisionNote}”` : ''}<time> {fmtTime(h.decidedAt)}</time></p>}
      {h.status === 'cancelled' && <p className="ho-result"><b>{nameOf(h.from)}님이 요청을 취소했어요</b></p>}
      </div>
      <div className="mcard-f">
        {canDecide && h.kind === 'approval' && (
          <>
            {h.target.type === 'draft' && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: h.target.draftId })}>세팅 자세히</Button>}
            <Button size="sm" variant="ghost" onClick={() => actions.setModal({ type: 'hoDecline', id: h.id })}>반려</Button>
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.setModal({ type: 'hoChanges', id: h.id })}>수정 요청</Button>
            <Button size="sm" variant="primary" icon={ShieldCheck} disabled={!canAct(state, h.to, h.target)} onClick={() => actions.setModal({ type: 'hoApprove', id: h.id })}>승인하기</Button>
          </>
        )}
        {canDecide && h.kind === 'task' && (
          <>
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: h.target.draftId })}>세팅 자세히</Button>
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={Undo2} onClick={() => actions.setModal({ type: 'hoReturn', id: h.id })}>돌려보내기</Button>
            <Button size="sm" variant="primary" icon={CircleCheck} onClick={() => actions.decideHandoff(h.id, 'accept')}>업무 맡기</Button>
          </>
        )}
        {!canDecide && (
          <>
            <span className="t-cap c3">{pending ? `${nameOf(h.to)}님 결정을 기다리고 있어요` : `${fmtTime(h.decidedAt || h.createdAt)} 처리됨`}</span>
            <span className="grow" />
            {me === h.to && <button type="button" className="proto-link" onClick={() => actions.switchUser(h.from, h.outMsgId)}><EyeIcon aria-hidden="true" />{nameOf(h.from)}님 화면 보기</button>}
          </>
        )}
      </div>
    </div>
  );
}

// 8. 업무 실행 결과 메시지
function ResultMsg({ m }) {
  const { state } = useStore();
  const r = state.runs[m.runId];
  return r ? <RunResult run={r} compact hideActivate /> : null;
}

// 9. 오류 및 재시도 메시지
function ErrorMsg({ m, convId }) {
  const { state, actions } = useStore();
  const r = m.runId && state.runs[m.runId];
  const failed = r ? r.items.filter((x) => x.status === 'failed') : [];
  const resolved = m.status === 'resolved' || (r && !failed.length && r.status !== 'running');
  const pick = (it) => actions.setModal({ type: 'pickCreative', accountId: state.drafts[r.draftId]?.fields.accountId, exclude: [it.creativeId], title: '다른 소재로 바꿔 다시 시도', onPick: (cid) => { actions.closeModal(); actions.retryItem(r.id, it.id, cid); } });
  return (
    <div className={`mcard err ${resolved ? 'is-resolved' : 'is-act-err'}`} role={resolved ? undefined : 'alert'}>
      <div className="mcard-h">{resolved ? <CircleCheck aria-hidden="true" className="ic-done" /> : <TriangleAlert aria-hidden="true" className="ic-err" />}<b>{resolved ? '다시 시도해서 해결했어요' : m.title}</b></div>
      {!resolved && (
      <div className="mcard-b">
      <p className="err-d">{m.desc}</p>
      {failed.map((it) => (
        <div className="err-item" key={it.id}>
          <CircleX aria-hidden="true" className="ic-err" />
          <div className="grow">
            <b>{it.name}</b>
            <span className="t-cap c3" style={{ display: 'block' }}>{{ campaign: '캠페인', adset: '광고 세트', ad: '광고' }[it.type]}{it.creativeId ? ` · ${creativeById(it.creativeId)?.title}` : ''}</span>
            <span className="t-cap" style={{ color: '#B91C1C', display: 'block' }}>{it.error}</span>
          </div>
        </div>
      ))}
      </div>
      )}
      {!resolved && (
        <div className="mcard-f">
          {r && r.status === 'running' ? <span className="t-cap c3 row"><LoaderCircle className="spin" width="14" height="14" aria-hidden="true" />다시 시도하는 중</span> : (
            <>
              {failed.map((it) => <Button key={it.id} size="sm" variant="primary" icon={RotateCcw} onClick={() => actions.retryItem(r.id, it.id)}>{failed.length > 1 ? `${it.name} ` : ''}다시 시도</Button>)}
              {failed.filter((it) => it.type === 'ad').map((it) => <Button key={`p${it.id}`} size="sm" variant="secondary" onClick={() => pick(it)}>소재 바꿔서 시도</Button>)}
              {m.retry?.kind === 'search' && <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => actions.retrySearch(convId, m.id, m.retry.text)}>다시 시도</Button>}
              {m.actions?.map((a) => <Button key={a.label} size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => actions.nav(a.nav)}>{a.label}</Button>)}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AnalysisMsg({ m }) {
  const { actions } = useStore();
  const [open, setOpen] = useState(false);
  const c = creativeById(m.creativeId);
  const a = c.analysis;
  return (
    <div className="mcard">
      <div className="mcard-b">
      <div className="an-h">
        <span className="an-im"><CreativeArt c={c} ratio="4:5" /></span>
        <div className="grow"><b>{c.brand} · {c.title}</b><span className="t-cap c3" style={{ display: 'block' }}>{c.platform} · {c.format} · {c.source === 'own' ? '자사 소재' : '외부 광고'}</span></div>
      </div>
      <div className="an-b">
        <span className="t-label c3">AI 분석 요약 · 콘텐츠 특성 기반</span>
        <p style={{ margin: '4px 0 0' }}>{a.summary}</p>
        {open && (
          <>
            <span className="t-label c3" style={{ display: 'block', marginTop: 12 }}>주요 소구점</span>
            <ol style={{ margin: '4px 0 0', paddingLeft: 18 }}>{a.appeals.map((x) => <li key={x.t}><b style={{ fontWeight: 600 }}>{x.t}</b> <span className="c2">{x.d}</span></li>)}</ol>
            <span className="t-label c3" style={{ display: 'block', marginTop: 12 }}>후킹 요소 · CTA</span>
            <p style={{ margin: '4px 0 0' }}>{a.hooks.join(', ')} · {a.cta.text}</p>
          </>
        )}
        <p className="t-cap c3" style={{ margin: '10px 0 0' }}>{c.source === 'external' ? '외부 광고라 실제 성과는 확인할 수 없어요.' : `연결 계정 성과 · ${c.perf.period} ROAS ${c.perf.roas}% (예시)`}</p>
      </div>
      </div>
      <div className="mcard-f">
        <Button size="sm" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? '접기' : '펼쳐 보기'}</Button>
        <Button size="sm" variant="secondary" onClick={() => actions.openPanel({ type: 'creative', creativeId: c.id, tab: 'analysis' })}>상세 분석</Button>
      </div>
    </div>
  );
}

function HistoryMsg({ m }) {
  const { state, actions } = useStore();
  return (
    <div className="mcard">
      <div className="mcard-h"><ListChecks aria-hidden="true" /><b>최근 실행 내역</b></div>
      <ul className="hist">
        {m.ids.map((id) => {
          const e = state.executions.find((x) => x.id === id);
          return e ? (
            <li key={id}><button onClick={() => actions.openPanel({ type: 'exec', execId: id })}><span className="grow"><b className="ellipsis" style={{ display: 'block' }}>{e.title}</b><span className="t-cap c3">{e.type} · {fmtDateTime(e.at)}</span></span><StatusBadge map={EXEC_STATUS} status={e.status} /></button></li>
          ) : null;
        })}
      </ul>
      <div className="mcard-f"><Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => actions.nav('history')}>실행 내역 전체 보기</Button></div>
    </div>
  );
}

function ExecRefMsg({ m }) {
  const { state, actions } = useStore();
  const e = state.executions.find((x) => x.id === m.execId);
  if (!e) return null;
  return (
    <button className="mcard execref" onClick={() => actions.openPanel({ type: 'exec', execId: e.id })}>
      <span className="grow"><b className="ellipsis" style={{ display: 'block' }}>{e.title}</b><span className="t-cap c3">{e.type} · {fmtDateTime(e.at)}</span></span>
      <StatusBadge map={EXEC_STATUS} status={e.status} />
    </button>
  );
}

function DiffMsg({ m }) {
  const { actions } = useStore();
  return (
    <>
      <Bubble>{m.text}</Bubble>
      <div className="mcard">
        <div className="diff" style={{ padding: '12px 14px' }}>
          {m.changes.map((c) => <div className="diff-row" key={c.key}><span className="k">{c.label}</span><span className="b">{c.b}</span><ArrowRight aria-hidden="true" /><span className="a">{c.a}</span></div>)}
        </div>
        <div className="mcard-f"><Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => actions.openPanel({ type: 'draft', draftId: m.draftId })}>세팅 상세보기</Button></div>
      </div>
    </>
  );
}

function AbMessage({ m, convId, isLastAb }) {
  switch (m.type) {
    case 'text': return <><Bubble><RichText text={m.text} /></Bubble>{m.quick && isLastAb && <Quick items={m.quick} convId={convId} />}</>;
    case 'autonomy': return <AutonomyMsg m={m} />;
    case 'setupcard': return <SetupCardMsg m={m} convId={convId} />;
    case 'pgate': return <ProjectGateMsg m={m} />;
    case 'pextra': return <ProjectExtraMsg m={m} />;
    case 'handoff': return <HandoffMsg m={m} />;
    case 'accounts': return <AccountsMsg />;
    case 'question': return <QuestionMsg m={m} convId={convId} />;
    case 'task': return <TaskMsg m={m} />;
    case 'setup': return <SetupMsg m={m} />;
    case 'approval': return <ApprovalMsg m={m} convId={convId} />;
    case 'result': return <ResultMsg m={m} />;
    case 'error': return <ErrorMsg m={m} convId={convId} />;
    case 'creatives': return <CreativesMsg m={m} />;
    case 'analysis': return <AnalysisMsg m={m} />;
    case 'history': return <HistoryMsg m={m} />;
    case 'execRef': return <ExecRefMsg m={m} />;
    case 'diff': return <DiffMsg m={m} />;
    case 'team': return <TeamMsg />;
    case 'plan': return <PlanMsg m={m} />;
    case 'project': return <ProjectMsg m={m} />;
    case 'scout': return <ScoutMsg m={m} />;
    case 'papproval': return <ProjectApprovalMsg m={m} convId={convId} />;
    case 'pactivate': return <ProjectActivateMsg m={m} convId={convId} />;
    case 'presult': return <ProjectResultMsg m={m} />;
    case 'batch': return <BatchMsg m={m} />;
    case 'bulkprep': return <BulkPrepMsg m={m} convId={convId} />;
    case 'breport': return <BatchReportMsg m={m} convId={convId} />;
    case 'pconnect': return <ConnectMsg m={m} />;
    case 'plugin': return <PluginMsg m={m} convId={convId} />;
    case 'plugins': return <PluginListMsg />;
    case 'credit_est': return <CreditEstMsg m={m} />;
    case 'credit': return <CreditMsg m={m} convId={convId} />;
    case 'slots': return <SlotsMsg m={m} convId={convId} />;
    case 'jobdone': return <JobDoneMsg m={m} />;
    case 'brief': return <BriefMsg m={m} />;
    case 'issue': return <IssueMsg m={m} />;
    default: return /^env_/.test(m.type || '') ? <EnvMsg m={m} convId={convId} /> : null;
  }
}

function dayLabel(at) {
  const d = parseDay(at);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일`;
}

function Messages({ c, typing }) {
  const items = [];
  let lastDay = '';
  let group = null;
  const lastAbIdx = (() => { for (let i = c.messages.length - 1; i >= 0; i--) { if (c.messages[i].from === 'user') return -1; if (c.messages[i].from === 'abloo') return i; } return -1; })();
  c.messages.forEach((m, i) => {
    const day = parseDay(m.at).toDateString();
    if (day !== lastDay) { items.push({ kind: 'day', key: `d${m.id}`, at: m.at }); lastDay = day; group = null; }
    if (m.from === 'system') { items.push({ kind: 'sys', key: m.id, m }); group = null; return; }
    const close = group && group.from === m.from && parseDay(m.at) - parseDay(group.last.at) < 5 * 60000;
    if (close) { group.msgs.push({ m, i }); group.last = m; } else { group = { kind: 'group', key: m.id, from: m.from, msgs: [{ m, i }], last: m }; items.push(group); }
  });
  return (
    <>
      {items.map((it) => {
        if (it.kind === 'day') return <div className="day-sep" key={it.key} role="separator"><span>{dayLabel(it.at)}</span></div>;
        if (it.kind === 'sys') return <div className="sys-line" key={it.key} data-mid={it.m.id}><ShieldCheck aria-hidden="true" />{it.m.text}<time>{fmtTime(it.m.at)}</time></div>;
        if (it.from === 'user') {
          return (
            <div className="g g-me" key={it.key}>
              {it.msgs.map(({ m }, k) => (
                <div className="row-me" key={m.id} data-mid={m.id}>
                  {k === it.msgs.length - 1 && <time className="mt">{fmtTime(m.at)}</time>}
                  <div className="me-col">
                    {m.attachments?.length > 0 && <Attachments list={m.attachments} />}
                    {m.text && <Bubble me>{m.text}</Bubble>}
                  </div>
                </div>
              ))}
            </div>
          );
        }
        return (
          <div className="g g-ab" key={it.key}>
            <Avatar size={36} label="" />
            <div className="ab-col">
              <span className="ab-name">{AGENTS.master.name}</span>
              {it.msgs.map(({ m, i }) => <div className="ab-item" key={m.id} data-mid={m.id}><AbMessage m={m} convId={c.id} isLastAb={i === lastAbIdx} /></div>)}
              <time className="mt">{fmtTime(it.last.at)}</time>
            </div>
          </div>
        );
      })}
      {typing > 0 && (
        <div className="g g-ab">
          <Avatar size={36} label="" expr="focus" />
          <div className="ab-col"><div className="bubble ab typing" aria-label={`${AGENTS.master.name} 입력 중`}><i /><i /><i /></div></div>
        </div>
      )}
    </>
  );
}

// 대화가 비어 있을 때: KRILL 프로필과 인사
function ChatStart() {
  const { state, actions } = useStore();
  const [now] = useState(new Date());
  const h = now.getHours();
  const hi = h >= 5 && h < 11 ? '좋은 아침이에요.' : h >= 11 && h < 17 ? '좋은 오후예요.' : h >= 17 && h < 22 ? '좋은 저녁이에요.' : '늦은 시간까지 수고가 많아요.';
  return (
    <>
      <div className="start">
        <img className="home-hero" src={IMG.home} alt="빛이 드는 바닷속 조약돌 위에 KRILL이 서 있어요" />
        <Wordmark size={22} />
        <span className="start-r">아블루 · AI Marketing Agent by ATOMOS</span>
        <p className="start-d">광고 소재 탐색부터 캠페인 세팅까지, 메시지로 맡겨 주세요.</p>
        <button type="button" className="start-scope" onClick={() => actions.setModal({ type: 'settings' })}><SlidersHorizontal aria-hidden="true" />진행 방식 · {modeOf(prefOf(state, meOf(state)).mode).short}</button>
      </div>
      <div className="g g-ab">
        <Avatar size={36} label="" />
        <div className="ab-col">
          <span className="ab-name">{AGENTS.master.name}</span>
          <div className="ab-item"><Bubble>{hi} 오늘은 어떤 일을 함께할까요?</Bubble></div>
          <div className="ab-item">
            <section className="hg" aria-label="맡길 수 있는 일">
              <div className="hg-h"><Sparkles aria-hidden="true" /><b>이런 일을 맡길 수 있어요</b></div>
              <ul className="hg-l">
                {IDEAS.map((it) => (
                  <li key={it.title}>
                    <button type="button" className="hg-r" onClick={() => actions.send(it.q)}>
                      <span className="hg-ic"><it.icon aria-hidden="true" /></span>
                      <span className="hg-m"><b>{it.title}</b><span>{it.sub}</span></span>
                      <span className="hg-go">시작</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <div className="ab-item">
            <section className="hg" aria-label="연결된 광고 계정">
              <div className="hg-h"><Link2 aria-hidden="true" /><b>연결된 광고 계정</b><button type="button" className="hg-more" onClick={() => actions.nav('accounts')}>더보기<ChevronRight aria-hidden="true" /></button></div>
              <ul className="hg-l">
                {state.platforms.map((p) => {
                  const ok = p.status === 'connected';
                  const w = p.accounts.filter((x) => x.perm === 'write').length;
                  return (
                    <li key={p.id}>
                      <button type="button" className="hg-r" onClick={() => actions.nav('accounts')}>
                        <span className="hg-ic"><PlatformMark id={p.id} /></span>
                        <span className="hg-m"><b>{PLATFORM_META[p.id].name}</b><span>{ok ? (w ? `계정 ${p.accounts.length}개 · 광고 생성·수정 가능` : `계정 ${p.accounts.length}개 · 읽기 전용`) : '아직 연결하지 않았어요'}</span></span>
                        <span className={`hg-go ${ok ? 'is-done' : ''}`}>{ok ? '연결됨' : '연결하기'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
          <time className="mt">{fmtTime(now)}</time>
        </div>
      </div>
    </>
  );
}

export function ChatView() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const thread = threadOf(meOf(state));
  const c0 = state.conversations.find((x) => x.id === thread);
  const c = c0 && c0.messages.length ? c0 : null;
  const scrollRef = useRef(null);
  const stick = useRef(true);
  const typing = c ? state.typing[c.id] || 0 : 0;
  const sig = c ? `${c.id}:${c.messages.length}:${typing}` : 'new';
  useEffect(() => { stick.current = true; }, [c?.id, thread]);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
  }, [sig]);
  useEffect(() => {
    const el = scrollRef.current;
    const inner = el?.firstElementChild;
    if (!el || !inner || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { if (stick.current) el.scrollTop = el.scrollHeight; });
    ro.observe(inner);
    ro.observe(el);
    return () => ro.disconnect();
  }, [c?.id]);
  const onScroll = () => { const el = scrollRef.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140; };
  // 알림 · 업무 목록에서 누른 메시지로 이동해요
  useEffect(() => {
    const f = state.focusMsg;
    if (!f) return undefined;
    const t = setTimeout(() => {
      const el = scrollRef.current?.querySelector(`[data-mid="${f.id}"]`);
      if (!el) return;
      stick.current = false;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.add('is-flash');
      setTimeout(() => el.classList.remove('is-flash'), 1800);
    }, 60);
    return () => clearTimeout(t);
  }, [state.focusMsg?.n]);
  return (
    <div className="chat">
      <ChatHeader />
      {(bp !== 'desktop' || state.sidebarCollapsed) && <TaskBar />}
      <EnvBar />
      <div className="chat-scroll" ref={scrollRef} onScroll={onScroll}>
        <div className="chat-in" role="log" aria-label="대화 내용">
          {c ? <Messages c={c} typing={typing} /> : <ChatStart />}
        </div>
      </div>
      <Composer convId={thread} />
    </div>
  );
}

// ---------- panels ----------
const N_ICON = { action: [CircleAlert, 'warning', '확인 필요'], done: [CircleCheck, 'success', '완료'], partial: [TriangleAlert, 'warning', '부분 완료'], failed: [CircleX, 'error', '실패'] };
export function NotificationsPanel() {
  const { state, actions } = useStore();
  const [tab, setTab] = useState('all');
  useTick();
  const mine = myNotis(state);
  const list = mine.filter((n) => tab === 'all' || n.kind === 'action');
  return (
    <>
      <div className="panel-h"><div className="ttl"><Bell aria-hidden="true" /><span>알림</span></div><Button size="sm" variant="ghost" onClick={actions.markAllRead}>모두 읽음</Button><IconButton icon={X} label="패널 닫기" onClick={actions.closePanel} /></div>
      <div style={{ padding: '8px 16px 0' }}>
        <div className="seg" role="group" aria-label="알림 종류">
          <button aria-pressed={tab === 'all'} onClick={() => setTab('all')}>전체</button>
          <button aria-pressed={tab === 'action'} onClick={() => setTab('action')}>확인 필요 <span className="count">{mine.filter((n) => n.kind === 'action' && !n.read).length}</span></button>
        </div>
      </div>
      <div className="panel-b">
        {list.length ? (
          <ul className="noti">
            {list.map((n) => {
              const [I, tone, lb] = N_ICON[n.kind] || N_ICON.done;
              return (
                <li key={n.id}>
                  <button className={`noti-i ${n.read ? '' : 'is-unread'} k-${n.kind}`} onClick={() => (n.msgId ? actions.openConv(n.convId, { msgId: n.msgId }) : n.taskId ? actions.openTask(n.taskId) : actions.openConv(n.convId))}>
                    <span className={`noti-ic tone-${tone}`}><I aria-hidden="true" /></span>
                    <span className="grow"><span className="t-cap" style={{ fontWeight: 600 }}>{lb}</span><b className="ellipsis" style={{ display: 'block' }}>{n.title}</b><span className="t-cap c3 ellipsis" style={{ display: 'block' }}>{n.body}</span></span>
                    <time className="t-cap c3">{relTime(n.at)}</time>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="conv-empty" style={{ padding: 24 }}>새 알림이 없어요.</p>}
      </div>
    </>
  );
}
