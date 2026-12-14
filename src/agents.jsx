// 에이전트 팀 UI — 대화 카드(Front Stage)와 에이전트 업무 확인(Back Stage).
// ADMAX 도구 화면은 모두 Mock Data로 그린 시뮬레이션이에요. 실제 광고 계정에 접속하지 않아요.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, MonitorPlay, Pause, Play, CircleStop, MousePointer2, Undo2, LayoutGrid, List, ShieldCheck, CircleCheck, CircleAlert, Clock, Eye,
  Lightbulb, FileText, Image as ImageIcon, BarChart3, Link2, Check, X, Info, Lock, Coins, RotateCcw, ChevronRight, Activity, Camera, Radio, Sparkles,
  Pencil, Ban, ListChecks, Inbox, FolderKanban, Undo, Hand, MessageSquare, Search, Maximize2, Workflow,
} from 'lucide-react';
import { G, useStore, accountById, threadOf, nameOf, memberOf, prefOf, ownerOf } from './store.jsx';
import { JOB_LIVE, JOB_WAIT, JOB_ASK, JOB_END, planOf, busyOf, occupies } from './store.jsx';
import { Button, IconButton, StatusBadge, JOB_STATUS, jobStatusKey, TASK_STATUS, ACTIVE_TASK, WAITING_TASK, Seg, useBreakpoint, Empty, Note } from './ui.jsx';
import { AblooHead } from './brand.jsx';
import { fam } from './assets.js';
import { CreativeArt } from './thumb.jsx';
import { creativeById } from './agent.js';
import { AGENTS, AGENT_ORDER, WORK_ORDER, TOOLS, JOB_SCRIPTS, PLAN_ORDER, PLANS, RADAR_ROWS, aiCreativesOf, agentVars } from './team.js';
import { WORKSPACES, productById } from './workspaces.js';
import { won, fmtTime, fmtDate, parseDay, josa } from './utils.js';
import { PLUGIN_BY, JOB_PLUGINS, PERM_META, usableConn, canUse } from './plugins.js';
import { PluginMark } from './pluginsui.jsx';
import { ScoutIcon, oppKind, OPP_KIND } from './scouticons.jsx';
import { jobCredit, fmtCr, available as creditAvail } from './billing.js';
import { workOfJob } from './works.js';
import { FlowArea, FlowProjects } from './flowui.jsx';
import { worksOfProject, flowJobsOf, buildGraph, summarize, stageLong, waitInfo as flowWait, nodeSt as flowSt, NODE_ST } from './flow.js';
import { workOfProject } from './works.js';
// 에이전트 업무 보기 방식 (플로우 · 그리드 · 목록) — 마지막으로 고른 방식을 기억해요
const VIEW_KEY = 'krill-work-view';
const loadView = () => { try { const v = localStorage.getItem(VIEW_KEY); return ['flow', 'grid', 'list'].includes(v) ? v : null; } catch (e) { return null; } };

export const PROJECT_PROMPT = '비타C 토너 패드 신제품 광고 소재 5개 만들고 광고 세팅까지 준비해 줘';

function useTick(ms = 1000) {
  const [, setT] = useState(0);
  useEffect(() => { const t = setInterval(() => setT((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}
export function ago(at) {
  const s = Math.max(0, Math.round((Date.now() - parseDay(at)) / 1000));
  if (s < 5) return '방금';
  if (s < 60) return `${s}초 전`;
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  return fmtTime(at);
}

// ---------- 에이전트 아바타 ----------
export function AgentAvatar({ id, size = 28, label }) {
  const a = AGENTS[id] || AGENTS.master;
  if (id === 'master') return <span className="ag-av is-master" style={{ width: size, height: size, background: a.tile }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><AblooHead size={Math.round(size * 0.82)} bg={false} /></span>;
  return (
    <span className={`ag-av ag-${id}`} style={{ width: size, height: size, background: a.tile }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <img src={fam(id)} alt="" draggable="false" />
    </span>
  );
}
const agentLabel = (id) => AGENTS[id]?.name || AGENTS.master.name;

// 업무 묶음 개수: 실행 중 · 대기 · 확인 필요 · 완료
const GROUP = {
  running: ['running', 'reviewing', 'user_control'],
  waiting: ['queued', 'paused', 'planning'],
  ask: ['needs_approval', 'needs_input'],
  done: ['done', 'partial'],
  ended: ['stopped', 'failed'],
};
export const groupOf = (st) => Object.keys(GROUP).find((g) => GROUP[g].includes(st)) || 'waiting';
export function countJobs(jobs) {
  const c = { running: 0, waiting: 0, ask: 0, done: 0, ended: 0 };
  jobs.forEach((j) => { c[groupOf(j.status)] += 1; });
  return c;
}
export function CountLine({ c }) {
  const parts = [['running', '실행 중'], ['waiting', '대기'], ['ask', '확인 필요'], ['done', '완료'], ['ended', '중단']].filter(([k]) => c[k] > 0 || ['running', 'waiting', 'done'].includes(k) && k !== 'ended');
  return (
    <p className="cnt-line" aria-label="업무 현황">
      {parts.map(([k, l], i) => <span key={k} className={`cl cl-${k} ${c[k] ? '' : 'is-zero'}`}>{i > 0 && <i aria-hidden="true">·</i>}{l} <b>{c[k]}</b></span>)}
    </p>
  );
}
export const projJobs = (state, pr) => (pr ? Object.values(pr.jobs).map((id) => state.jobs[id]).filter(Boolean) : []);
const orderJobs = (pr, list) => {
  const rank = Object.fromEntries(PLAN_ORDER.map((k, i) => [pr?.jobs?.[k], i]));
  const r = (j) => (j.ord != null ? j.ord : rank[j.id] ?? 99);
  return list.slice().sort((a, b) => r(a) - r(b) || (a.createdAt < b.createdAt ? -1 : 1));
};
// 에이전트 자리(동시 실행 한도) 표시 — 채워진 칸이 지금 하는 업무 수예요
export function Slots({ agent, used, cap, size = 'sm' }) {
  const n = Math.min(cap, 8);
  return (
    <span className={`slots slots-${size}`} style={agentVars(agent)} role="img" aria-label={`동시 실행 ${used}/${cap}`}>
      {Array.from({ length: n }, (_, i) => <i key={i} className={i < used ? 'is-on' : ''} />)}
      <em>{used}/{cap}</em>
    </span>
  );
}
export const PROJECT_STATUS = {
  planning: { label: '계획 확인 대기', tone: 'neutral', icon: ListChecks },
  running: { label: '진행 중', tone: 'info', icon: Activity },
  paused: { label: '일시정지', tone: 'neutral', icon: Pause },
  needs_approval: { label: '활성화 승인 필요', tone: 'warning', icon: ShieldCheck },
  needs_input: { label: '확인 필요', tone: 'warning', icon: CircleAlert },
  done: { label: '세팅 완료 · 광고 일시중지', tone: 'success', icon: CircleCheck },
  live: { label: '광고 집행 중', tone: 'success', icon: Radio },
  partial: { label: '부분 완료', tone: 'warning', icon: CircleAlert },
  failed: { label: '실패', tone: 'error', icon: X },
  stopped: { label: '중단됨', tone: 'neutral', icon: Ban },
};
export const jobLine = (j) => (j.status === 'queued' ? j.waitReason || '시작 대기' : j.takeReq ? '직접 제어 요청됨 · 지금 단계를 마치면 넘겨드려요' : j.pauseReq ? '일시정지 요청됨 · 지금 단계를 마치면 멈춰요' : j.action);

// ---------- Front Stage: 대화 카드 ----------
export function TeamMsg() {
  return (
    <div className="mcard team">
      <div className="mcard-h"><b>KRILL 에이전트 팀</b><span className="grow" /><span className="t-cap c3">맡긴 일은 KRILL이 나눠 맡겨요</span></div>
      <ul className="mcard-b team-l">
        {['master', ...AGENT_ORDER].map((k) => {
          const a = AGENTS[k];
          return (
            <li key={k} style={agentVars(k)}>
              <AgentAvatar id={k} size={44} />
              <span className="grow tm-t">
                <b>{a.name}<em>{a.verb}</em>{a.isNew && <span className="ag-new">새 에이전트</span>}</b>
                <span className="tm-tags">{a.tags}</span>
                <span className="tm-d">{a.desc}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mcard-f"><span className="t-cap c3"><Lock aria-hidden="true" className="ic-inline" />광고비가 나가기 직전까지는 KRILL이 알아서 준비하고, 광고비가 나가는 일(활성화 · 예산 증액)만 승인받아요.</span></div>
    </div>
  );
}

// 실행 계획: 프로젝트의 실제 업무를 단계별로 묶어 보여 줘요 (플랜 한도에 따라 나뉜 업무 포함)
const STAGE_WHEN = { 1: '바로 시작', 2: 'Flow 다음 · 동시에 진행', 3: '분석과 전략 다음', 4: '소재가 나오는 대로 바로 검수', 5: '검수 통과 다음', 6: '광고 생성 다음' };
export function PlanMsg({ m }) {
  const { state } = useStore();
  const pr = state.projects?.[m.projectId];
  if (!pr) return null;
  const jobs = orderJobs(pr, projJobs(state, pr)).filter((j) => !j.opportunityId);
  const plan = PLANS[pr.plan] || planOf(state);
  const work = prefOf(state, ownerOf(pr.convId));
  const spendAuto = work.adSpend === 'auto' && pr.budget <= work.spendCap;
  const stOf = (j) => (j.key === 'block_check' ? 2 : j.stage || JOB_SCRIPTS[j.key]?.stage);
  const stages = [1, 2, 3, 4, 5, 6].map((n) => jobs.filter((j) => stOf(j) === n && j.key !== 'block_live')).filter((l) => l.length);
  const rows = (list) => {
    const by = {};
    list.forEach((j) => { (by[j.agent] = by[j.agent] || []).push(j); });
    return Object.entries(by).map(([ag, js]) => (
      <div className="pl-r" key={ag}>
        <AgentAvatar id={ag} size={22} /><b>{AGENTS[ag].name}{js.length > 1 && <span className="pl-x">×{js.length}</span>}</b>
        <span>{js[0].key === 'create' && js.length > 1 ? `소재 5개를 ${js.length}개 세션으로 나눠 동시에 만들기` : js[0].key === 'shield_review' && js.length > 1 ? `세션마다 바로 이어서 품질 검수 (브랜드 가이드 · 금칙어 · 광고 정책)` : js.map((j) => j.title).join(' · ')}</span>
      </div>
    ));
  };
  return (
    <div className="mcard plan">
      <div className="mcard-h"><ListChecks aria-hidden="true" /><b>실행 계획</b><span className="grow" /><span className="plan-tag">{plan.name} · 에이전트당 동시 {plan.slots}개{pr.boost ? ` + 추가 세션 ${pr.boost}` : ''}</span></div>
      <ol className="mcard-b plan-l">
        {(() => {
          const out = [];
          let n = 0;
          const review = pr.mode === 'review';
          const decide = () => (
            <li key="decide">
              <span className="pl-n" aria-hidden="true">{++n}</span>
              <div className="grow"><div className="pl-r"><AgentAvatar id="master" size={22} /><b>{AGENTS.master.name}</b><span>{review ? '결과물 적용을 여쭤본 뒤 일시중지 상태로 광고 만들기' : '결과를 확인하고 일시중지 상태로 광고 만들기 결정'}</span></div><span className="pl-w">{review ? '주요 단계 함께 확인하기 · 광고비는 나가지 않아요' : '광고비가 나가지 않아 확인 없이 진행해요'}</span></div>
              {review ? <span className="pl-gate"><CircleAlert aria-hidden="true" />확인</span> : <span className="pl-gate is-auto"><Check aria-hidden="true" />자동</span>}
            </li>
          );
          const planGate = () => (
            <li key="pgate">
              <span className="pl-n" aria-hidden="true">{++n}</span>
              <div className="grow"><div className="pl-r"><AgentAvatar id="master" size={22} /><b>{AGENTS.master.name}</b><span>분석과 전략으로 기획 확정 여쭤보기</span></div><span className="pl-w">주요 단계 함께 확인하기</span></div>
              <span className="pl-gate"><CircleAlert aria-hidden="true" />확인</span>
            </li>
          );
          let decided = false;
          stages.forEach((list) => {
            const st = stOf(list[0]);
            if (st === 3 && review) out.push(planGate());
            if (st === 6 && !decided) { out.push(decide()); decided = true; }
            out.push(
              <li key={`s${st}`}>
                <span className="pl-n" aria-hidden="true">{++n}</span>
                <div className="grow">{rows(list)}<span className="pl-w">{STAGE_WHEN[st]}{list.length > 1 ? ` · ${list.length}개 업무` : ''}</span></div>
              </li>,
            );
          });
          if (!decided) out.push(decide());
          out.push(
            <li key="live">
              <span className="pl-n" aria-hidden="true">{++n}</span>
              <div className="grow"><div className="pl-r"><AgentAvatar id="block" size={22} /><b>Block</b><span>광고 활성화 · 운영 시작</span></div><span className="pl-w">{spendAuto ? `광고비가 나가는 단계예요 · 일 ${won(work.spendCap)}까지는 알아서 집행해요` : '광고비가 나가는 단계예요'}</span></div>
              {spendAuto ? <span className="pl-gate is-auto"><Check aria-hidden="true" />예산 안 자동</span> : <span className="pl-gate"><ShieldCheck aria-hidden="true" />승인 필요</span>}
            </li>,
          );
          return out;
        })()}
      </ol>
      <div className="mcard-f"><span className="t-cap c3">{accountById(state, pr.accountId)?.name} · 일 예산 {won(pr.budget)}</span></div>
    </div>
  );
}

const aggStatus = (js) => {
  for (const k of ['needs_approval', 'user_control', 'running', 'reviewing', 'paused', 'queued', 'failed', 'partial', 'stopped', 'done']) if (js.some((j) => j.status === k)) return k;
  return 'done';
};
export function ProjectMsg({ m }) {
  const { state, actions } = useStore();
  useTick(2000);
  const pr = state.projects?.[m.projectId];
  if (!pr) return null;
  const jobs = orderJobs(pr, projJobs(state, pr));
  const c = countJobs(jobs);
  const cap = planOf(state).slots;
  const agents = WORK_ORDER.filter((a) => jobs.some((j) => j.agent === a));
  // 상위 업무 요약: 완료 과업 수 · 현재 단계 · 최초 대기 원인 (에이전트 업무 플로우와 같은 계산)
  const wk = workOfProject(state, pr.id);
  const fj = flowJobsOf(state, pr.id, wk?.id);
  const fs = fj.length ? summarize(buildGraph(fj), fj) : null;
  const top = fs?.blockers[0];
  return (
    <div className={`mcard proj ps-${pr.status}`} aria-live="polite">
      <div className="mcard-h"><FolderKanban aria-hidden="true" /><b className="ellipsis">{wk?.title || pr.title}</b><span className="grow" /><StatusBadge map={PROJECT_STATUS} status={pr.status} /></div>
      <div className="mcard-b">
        {fs && <p className="pj-sum"><span className="c3">{pr.brand} · {pr.product}</span> · 완료 과업 <b>{fs.done}/{fs.counted}</b> · 현재 단계 <b>{fs.stage ? stageLong(fs.stage) : '모든 과업 완료'}</b></p>}
        {top && <p className={`pj-block ${flowWait(top.job)?.mode === 'user' ? 'is-user' : ''}`}><CircleAlert aria-hidden="true" />{AGENTS[top.job.agent].name}의 {top.job.title} {NODE_ST[flowSt(top.job)].label}{top.affected.length ? ` · 후속 과업 ${top.affected.length}개 대기` : ''}</p>}
        <CountLine c={c} />
        <ul className="pj-l">
          {agents.map((a) => {
            const js = jobs.filter((j) => j.agent === a);
            const st = aggStatus(js);
            const live = js.filter((j) => JOB_LIVE.includes(j.status) || j.status === 'user_control');
            const head = live[0] || js.find((j) => j.status === 'needs_approval') || js.find((j) => j.status === 'paused') || js.find((j) => j.status === 'queued') || js[js.length - 1];
            const done = js.filter((j) => ['done', 'partial'].includes(j.status)).length;
            const used = js.filter((j) => occupies(j)).length;
            return (
              <li key={a} className={`pj-r g-${groupOf(st)}`} style={agentVars(a)}>
                <AgentAvatar id={a} size={30} />
                <span className="grow pj-m">
                  <b className="ellipsis">{AGENTS[a].name}<span className="pj-n">업무 {js.length}개{done ? ` · 완료 ${done}` : ''}</span></b>
                  <span className="ellipsis">{live.length > 1 ? `${live.length}개 동시 진행 · ${head.title}` : `${head.title} · ${jobLine(head)}`}</span>
                </span>
                {cap > 1 && <Slots agent={a} used={used} cap={cap} />}
                <StatusBadge map={JOB_STATUS} status={st} />
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mcard-f">
        <span className="t-cap c3">마지막 업데이트 {ago(pr.updatedAt)}</span>
        <span className="grow" />
        {pr.status === 'needs_approval' && pr.approvalMsgId && <Button size="sm" variant="secondary" icon={ShieldCheck} onClick={() => actions.openConv(pr.convId, { msgId: pr.approvalMsgId })}>승인 카드로 이동</Button>}
        {wk && <Button size="sm" variant="secondary" icon={ListChecks} onClick={() => actions.openWorkItem(wk.id, null)}>업무 진행 상황 보기</Button>}
        <Button size="sm" variant="primary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: pr.id, workId: wk?.id || null, view: 'flow' })}>에이전트 업무 확인</Button>
      </div>
    </div>
  );
}

const OPP_STATUS = {
  new: { label: '새 제안', tone: 'info', icon: Lightbulb },
  later: { label: '나중에', tone: 'neutral', icon: Clock },
  accepted: { label: '맡김', tone: 'info', icon: Activity },
  auto: { label: '자동으로 맡김', tone: 'info', icon: Activity },
  done: { label: '완료', tone: 'success', icon: CircleCheck },
  dismissed: { label: '관심 없음', tone: 'neutral', icon: Ban },
  stopped: { label: '중단됨', tone: 'neutral', icon: Ban },
};
export function OpportunityCard({ o, compact }) {
  const { state, actions } = useStore();
  const pr = state.projects?.[o.projectId];
  const j = o.jobId && state.jobs[o.jobId];
  const open = ['new', 'later'].includes(o.status);
  if (o.status === 'dismissed' && !compact) {
    return <p className="opp-gone"><Ban aria-hidden="true" />Scout 제안 '{o.title}'은 관심 없음으로 숨겼어요.</p>;
  }
  return (
    <div className={`mcard opp os-${o.status} ${o.status === 'new' && !compact ? 'is-act' : ''}`}>
      <div className="mcard-h"><AgentAvatar id="scout" size={24} /><b>Scout가 찾은 일</b><span className="grow" /><StatusBadge map={OPP_STATUS} status={o.auto && o.status === 'accepted' ? 'auto' : o.status} /></div>
      <div className="mcard-b">
        <div className="opp-head">
          <ScoutIcon kind={oppKind(o)} size={46} />
          <span className="grow"><em>{OPP_KIND[oppKind(o)].label}</em><p className="opp-t">{o.title}</p></span>
        </div>
        <dl className="opp-kv">
          <dt>발견 근거</dt><dd>{o.reason}</dd>
          <dt>데이터 기준</dt><dd>{o.dataAt}</dd>
          {pr && <><dt>프로젝트</dt><dd>{pr.title}</dd></>}
          <dt>기대 효과</dt><dd>{o.effect}</dd>
          <dt>맡을 에이전트</dt><dd><span className="row" style={{ gap: 6 }}><AgentAvatar id={o.agent} size={20} />{AGENTS[o.agent].name} · {AGENTS[o.agent].role}</span></dd>
          <dt>비용 · 권한</dt><dd>{o.cost}</dd>
        </dl>
      </div>
      <div className="mcard-f">
        {open ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => { G.dismissOpportunity(o.id); actions.toast('관심 없음으로 표시했어요. 비슷한 제안은 줄일게요.', 'info'); }}>관심 없음</Button>
            {o.status === 'new' && <Button size="sm" variant="secondary" onClick={() => { G.snoozeOpportunity(o.id); actions.toast('나중에 볼 수 있게 이 제안 카드를 남겨 둘게요.', 'info'); }}>나중에</Button>}
            <span className="grow" />
            <Button size="sm" variant="primary" icon={Play} onClick={() => { G.acceptOpportunity(o.id, state.userId); actions.toast(`${AGENTS[o.agent].name}에게 맡겼어요. 진행 중인 프로젝트는 그대로 이어가요.`); }}>업무 맡기기</Button>
          </>
        ) : (
          <>
            <span className="t-cap c3 ellipsis" style={{ minWidth: 0, flex: 1 }}>{o.status === 'accepted' && j ? `${AGENTS[j.agent].name} · ${jobLine(j)}` : o.status === 'done' ? '조회만 했고 캠페인 설정은 바꾸지 않았어요' : o.decidedAt ? `${fmtTime(o.decidedAt)} 결정` : ''}</span>
            {j && o.status === 'accepted' && !JOB_END.includes(j.status) && <Button size="sm" variant="ghost" icon={CircleStop} onClick={() => actions.setModal({ type: 'stopJob', jobId: j.id })}>중단</Button>}
            {j && <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: j.projectId, jobId: j.id })}>화면 보기</Button>}
          </>
        )}
      </div>
    </div>
  );
}
export function ScoutMsg({ m }) {
  const { state } = useStore();
  const o = state.opportunities?.[m.oppId];
  return o ? <OpportunityCard o={o} /> : null;
}

// 승인 카드 (PRD 5.4) — 요청 에이전트, 대상, 변경 전후, 비용, 근거, 위험, 되돌리기, 유효 시간
export function ProjectApprovalMsg({ m, convId }) {
  const { state, actions } = useStore();
  useTick(30000);
  const pr = state.projects?.[m.projectId];
  const d = state.drafts[m.draftId];
  if (!pr || !d) return null;
  const f = d.fields;
  const acc = accountById(state, f.accountId);
  const run = d.runId && state.runs[d.runId];
  const expired = m.status === 'pending' && parseDay(m.expiresAt) < new Date();
  const st = expired ? 'expired' : m.status;
  const changed = Object.keys(f).filter((k) => JSON.stringify(f[k]) !== JSON.stringify(d.original[k])).length;
  const cloud = state.jobs[pr.jobs.cloud];
  return (
    <div className={`mcard papp ${st === 'pending' ? 'is-pending is-act' : ''}`}>
      <div className="mcard-h"><ShieldCheck aria-hidden="true" className={st === 'pending' ? 'ic-warn' : ''} /><b>광고 생성 승인 요청</b><span className="grow" />
        {st === 'pending' && <span className="badge b-warning"><CircleAlert aria-hidden="true" />확인 필요</span>}
        {st === 'approved' && <span className="badge b-success"><CircleCheck aria-hidden="true" />승인함</span>}
        {st === 'rejected' && <span className="badge b-neutral"><Ban aria-hidden="true" />거절함</span>}
        {st === 'cancelled' && <span className="badge b-neutral"><Ban aria-hidden="true" />업무 중단됨</span>}
        {st === 'expired' && <span className="badge b-neutral"><Clock aria-hidden="true" />만료됨</span>}
      </div>
      <div className="mcard-b">
        <div className="papp-who"><AgentAvatar id="block" size={28} /><span className="grow"><b>Block이 요청했어요</b><span>KRILL 검수 완료 · {pr.title}</span></span></div>
        <dl className="papp-kv">
          <dt>광고 계정</dt><dd>{acc?.name} · {pr.brand}</dd>
          <dt>할 일</dt><dd>광고 생성 · <b>일시중지 상태로</b> 만들어요</dd>
          <dt>바뀌는 것</dt>
          <dd>
            <ul className="papp-diff">
              <li><span>캠페인</span><s>없음</s><ChevronRight aria-hidden="true" /><b>1개 · {f.name}</b></li>
              <li><span>광고 세트</span><s>없음</s><ChevronRight aria-hidden="true" /><b>1개 · {f.age[0]}~{f.age[1]}세</b></li>
              <li><span>광고</span><s>없음</s><ChevronRight aria-hidden="true" /><b>{f.creatives.length}개</b><span className="thumbs">{f.creatives.slice(0, 5).map((id) => <span key={id} className="tb"><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</span></li>
            </ul>
          </dd>
          <dt>비용</dt><dd><b>지금은 지출이 없어요.</b> 일시중지 상태로 만들어서, 일 예산 {won(f.budget)}은 활성화를 따로 승인한 뒤부터 집행돼요. 최대 일 {won(f.budget)}.</dd>
          <dt>목적</dt><dd>신제품 출시 · 구매 전환</dd>
          <dt>근거</dt><dd>Cloud 소구점 리포트 ({cloud?.params?.radarN || pr.params.radarN}개 광고), Bloom 브랜드 가이드 검수 통과</dd>
          <dt>위험</dt><dd>매체 광고 정책 검토에서 소재가 거절되면 교체가 필요할 수 있어요.</dd>
          <dt>되돌리기</dt><dd>일시중지 상태라 광고비 없이 수정하거나 삭제할 수 있어요.</dd>
        </dl>
        {changed > 0 && <p className="setup-chg"><Pencil aria-hidden="true" />Block 제안에서 {changed}개 조건을 바꿨어요</p>}
        <p className="papp-exp"><Clock aria-hidden="true" />{st === 'pending' ? `승인 요청 유효 · ${fmtTime(m.expiresAt)}까지 (24시간). 지나면 다시 검수해서 요청해요.` : m.decidedAt ? `${nameOf(m.by || 'u1')} · ${fmtTime(m.decidedAt)}` : '만료된 요청이에요. 다시 준비하려면 말씀해 주세요.'}</p>
      </div>
      <div className="mcard-f">
        {st === 'pending' ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => G.rejectProjectApproval(pr.id, m.id, state.userId)}>거절</Button>
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id, edit: true })}>수정 요청</Button>
            <span className="grow" />
            <Button size="sm" variant="primary" icon={ShieldCheck} onClick={() => actions.requestExecute(d.id)}>생성 승인하기</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id })}>세팅 보기</Button>
            <span className="grow" />
            {run && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'run', runId: run.id })}>실행 결과</Button>}
          </>
        )}
      </div>
    </div>
  );
}

// 광고 활성화 승인 (PRD 5.4) — 광고비가 나가는 유일한 관문이에요
export function ProjectActivateMsg({ m, convId }) {
  const { state, actions } = useStore();
  useTick(30000);
  const pr = state.projects?.[m.projectId];
  const cp = state.campaigns.find((c) => c.id === m.campaignId);
  if (!pr || !cp) return null;
  const expired = m.status === 'pending' && parseDay(m.expiresAt) < new Date();
  const st = expired ? 'expired' : m.status;
  const acc = accountById(state, cp.accountId);
  const ads = cp.ads?.length || 0;
  const daily = cp.dailyBudget || pr.budget;
  const jobs = projJobs(state, pr).filter((j) => !j.opportunityId);
  const nCloud = jobs.filter((j) => j.agent === 'cloud').length;
  const hasCheck = jobs.some((j) => ['shield_check', 'block_check'].includes(j.key) && j.status === 'done');
  const hasRisk = jobs.some((j) => j.key === 'shield_risk' && j.status === 'done');
  const nReview = jobs.filter((j) => j.key === 'shield_review' && j.status === 'done').length;
  return (
    <div className={`mcard papp pact ${['pending', 'later'].includes(st) ? 'is-pending' : ''} ${st === 'pending' ? 'is-act' : ''}`}>
      <div className="mcard-h"><ShieldCheck aria-hidden="true" className={st === 'pending' ? 'ic-warn' : ''} /><b>{m.autoSpend ? '광고 집행 시작 · 설정한 예산 안' : '광고 활성화 승인 요청'}</b><span className="grow" />
        {st === 'pending' && <span className="badge b-warning"><Coins aria-hidden="true" />광고비 발생</span>}
        {st === 'later' && <span className="badge b-neutral"><Clock aria-hidden="true" />보류</span>}
        {st === 'approved' && <span className="badge b-success"><CircleCheck aria-hidden="true" />{m.autoSpend ? '설정한 예산 안 자동 집행' : '승인함 · 집행 중'}</span>}
        {st === 'rejected' && <span className="badge b-neutral"><Ban aria-hidden="true" />일시중지 유지</span>}
        {st === 'expired' && <span className="badge b-neutral"><Clock aria-hidden="true" />만료됨</span>}
      </div>
      <div className="mcard-b">
        <div className="papp-who"><AgentAvatar id="block" size={28} /><span className="grow"><b>{m.autoSpend ? 'Block이 집행했어요' : 'Block이 요청했어요'}</b><span>{hasRisk ? 'Shield 위험 점검 통과 · ' : ''}KRILL 결정 · {pr.title}</span></span></div>
        <dl className="papp-kv">
          <dt>광고 계정</dt><dd>{acc?.name} · {pr.brand}</dd>
          <dt>할 일</dt><dd>광고 활성화 · <b>광고비 집행 시작</b></dd>
          <dt>바뀌는 것</dt>
          <dd>
            <ul className="papp-diff">
              <li><span>캠페인</span><s>일시중지</s><ChevronRight aria-hidden="true" /><b>활성화 · {cp.name}</b></li>
              <li><span>광고</span><s>게재 안 함</s><ChevronRight aria-hidden="true" /><b>{ads}개 게재 시작</b></li>
            </ul>
          </dd>
          <dt>비용</dt><dd><b>{m.autoSpend ? '설정한 예산 안이라 집행을 시작했어요.' : '승인하면 실제 지출이 시작돼요.'}</b> 일 예산 {won(daily)} · 최대 일 {won(daily)} · 30일 기준 최대 {won(daily * 30)}.</dd>
          <dt>목적</dt><dd>신제품 출시 · 구매 전환</dd>
          <dt>근거</dt><dd>Cloud 분석 {nCloud}건 · Shield 소재 검수{nReview > 1 ? ` ${nReview}건` : ''}{hasCheck ? ' · 집행 전 점검' : ''} 통과</dd>
          <dt>위험</dt><dd>{hasRisk ? 'Shield 점검 결과 위험 수준 낮음. ' : ''}처음 3~5일은 매체 학습 기간이라 성과가 흔들릴 수 있어요.{hasRisk ? ' 일 예산 80% 소진, CPA 급등 때 바로 알려 드려요.' : ''}</dd>
          <dt>되돌리기</dt><dd>언제든 일시중지할 수 있지만, 이미 집행된 광고비는 되돌릴 수 없어요.</dd>
        </dl>
        <p className="papp-exp"><Clock aria-hidden="true" />{['pending', 'later'].includes(st) ? `승인 요청 유효 · ${fmtTime(m.expiresAt)}까지 (24시간). 그전까지 광고는 일시중지 상태로 기다려요.` : m.autoSpend ? `설정한 예산 안이라 KRILL이 집행했어요 · ${fmtTime(m.doneAt)} · 언제든 일시중지할 수 있어요` : m.decidedAt || m.doneAt ? `${nameOf(m.by || 'u1')} · ${fmtTime(m.decidedAt || m.doneAt)}` : '만료된 요청이에요. 다시 요청하려면 말씀해 주세요.'}</p>
      </div>
      <div className="mcard-f">
        {['pending', 'later'].includes(st) ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => G.declineActivation(pr.id, m.id, state.userId)}>거절</Button>
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.openPanel({ type: 'campaign', campaignId: cp.id })}>수정 요청</Button>
            <span className="grow" />
            <Button size="sm" variant="primary" icon={Radio} onClick={() => actions.requestActivate(cp.id, m.runId, m.id, convId)}>활성화 승인하기</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'campaign', campaignId: cp.id })}>캠페인 보기</Button>
            {cp.status === 'active' && <Button size="sm" variant="ghost" icon={Pause} onClick={() => actions.setModal({ type: 'confirmPause', campaignId: cp.id })}>광고 일시중지</Button>}
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: pr.id })}>에이전트 작업 기록</Button>
          </>
        )}
      </div>
    </div>
  );
}

// 주요 단계 확인 카드 — '주요 단계 함께 확인하기'일 때만 나와요
export function ProjectGateMsg({ m }) {
  const { state, actions } = useStore();
  const pr = state.projects?.[m.projectId];
  if (!pr) return null;
  const P = pr.params;
  const plan = m.gate === 'plan';
  const d = pr.draftId && state.drafts[pr.draftId];
  const done = m.status !== 'pending';
  return (
    <div className={`mcard papp gate ${done ? '' : 'is-pending is-act'}`}>
      <div className="mcard-h"><CircleAlert aria-hidden="true" className={done ? '' : 'ic-warn'} /><b>{plan ? '기획 확정' : '결과물 적용'}</b><span className="grow" />{done ? <span className="badge b-success"><CircleCheck aria-hidden="true" />확인함</span> : <span className="badge b-warning"><CircleAlert aria-hidden="true" />확인 필요</span>}</div>
      <div className="mcard-b">
        {plan ? (
          <dl className="papp-kv">
            <dt>근거</dt><dd><span className="row" style={{ gap: 6 }}><AgentAvatar id="cloud" size={18} />소구점 {P.appeals.join(' · ')}</span></dd>
            <dt>타깃</dt><dd>{P.target}</dd>
            <dt>전략</dt><dd><span className="row" style={{ gap: 6 }}><AgentAvatar id="bloom" size={18} />첫 구매 전환 중심</span></dd>
            <dt>카피 방향</dt><dd><ol className="gate-ol">{P.hooks.slice(0, 3).map((h) => <li key={h}>{h}</li>)}</ol></dd>
            <dt>다음 단계</dt><dd>확인하면 Bloom이 소재 5개를 만들고, Shield가 바로 검수해요.</dd>
          </dl>
        ) : (
          <dl className="papp-kv">
            <dt>광고 계정</dt><dd>{accountById(state, pr.accountId)?.name}</dd>
            <dt>적용할 것</dt><dd>캠페인 1 · 광고 세트 1 · 광고 {d?.fields.creatives.length || 5}개 <span className="thumbs" style={{ display: 'inline-flex', marginLeft: 6, verticalAlign: 'middle' }}>{(d?.fields.creatives || []).slice(0, 5).map((id) => <span key={id} className="tb" style={{ width: 22, height: 28 }}><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</span></dd>
            <dt>검수</dt><dd>Shield 소재 검수 · 집행 전 점검 통과</dd>
            <dt>비용</dt><dd>일시중지 상태로 만들어서 광고비는 나가지 않아요.</dd>
          </dl>
        )}
        {done && m.decidedAt && <p className="papp-exp"><Check aria-hidden="true" />{nameOf(m.by || 'u1')} · {fmtTime(m.decidedAt)}</p>}
      </div>
      {!done && (
        <div className="mcard-f">
          {plan ? <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.presetComposer('소재 방향을 이렇게 바꿔 줘: ')}>수정 요청</Button> : d && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'draft', draftId: d.id, edit: true })}>세팅 보기 · 수정</Button>}
          <span className="grow" />
          <Button size="sm" variant="primary" icon={Check} onClick={() => G.decideGate(pr.id, m.gate, state.userId)}>{plan ? '이 방향으로 진행' : '광고 만들기'}</Button>
        </div>
      )}
    </div>
  );
}

// 플랜 외 추가 비용 카드 — '추가 결제 전 확인받기'이거나 한도를 넘을 때 나와요
export function ProjectExtraMsg({ m }) {
  const { state } = useStore();
  const pr = state.projects?.[m.projectId];
  if (!pr) return null;
  const st = m.status;
  const plan = planOf(state);
  return (
    <div className={`mcard papp xcost ${st === 'pending' ? 'is-pending is-act' : ''}`}>
      <div className="mcard-h"><Coins aria-hidden="true" className={st === 'pending' ? 'ic-warn' : ''} /><b>플랜 외 추가 비용</b><span className="grow" />
        {st === 'pending' && <span className="badge b-warning"><CircleAlert aria-hidden="true" />결제 전 확인</span>}
        {st === 'paid' && <span className="badge b-success"><CircleCheck aria-hidden="true" />추가 세션 사용</span>}
        {st === 'declined' && <span className="badge b-neutral">플랜 안에서 진행</span>}
        {st === 'late' && <span className="badge b-neutral">적용하지 않음</span>}
      </div>
      <div className="mcard-b">
        <p className="xc-t">추가 세션 {m.sessions}개를 쓰면 소재 5개를 모두 동시에 만들고 바로 검수해서 더 빨리 끝나요.</p>
        <dl className="papp-kv">
          <dt>지금 플랜</dt><dd>{plan.name} · 에이전트당 동시 {plan.slots}개</dd>
          <dt>추가 세션</dt><dd>Bloom · Shield 각 {m.sessions}개 · 이번 프로젝트에만</dd>
          <dt>비용</dt><dd><b>{won(m.cost)}</b> (세션당 {won(2000)}){m.over ? ' · 설정한 월 한도를 넘어서 여쭤봐요' : ''}</dd>
          <dt>안 하면</dt><dd>플랜 안에서 차례로 진행해요. 결과는 같고 시간이 조금 더 걸려요.</dd>
        </dl>
      </div>
      {st === 'pending' && (
        <div className="mcard-f">
          <Button size="sm" variant="ghost" onClick={() => G.decideExtra(pr.id, false, state.userId)}>플랜 안에서 진행</Button>
          <span className="grow" />
          <Button size="sm" variant="primary" icon={Coins} onClick={() => G.decideExtra(pr.id, true, state.userId)}>추가 결제하고 진행</Button>
        </div>
      )}
    </div>
  );
}

const ART_ICON = { doc: FileText, image: ImageIcon, chart: BarChart3, link: Link2, idea: Lightbulb };
export function ProjectResultMsg({ m }) {
  const { state, actions } = useStore();
  const pr = state.projects?.[m.projectId];
  const r = state.runs[m.runId];
  if (!pr || !r) return null;
  const jobs = orderJobs(pr, projJobs(state, pr)).filter((j) => !j.opportunityId);
  const ok = (t) => r.items.filter((x) => x.type === t && x.status === 'success').length;
  const all = (t) => r.items.filter((x) => x.type === t).length;
  const partial = r.status === 'partial';
  const ev = [...new Set(jobs.flatMap((j) => j.evidence || []))];
  return (
    <div className="mcard presult">
      <div className="mcard-h"><CircleCheck aria-hidden="true" className={partial ? 'ic-warn' : 'ic-done'} /><b>프로젝트 결과</b><span className="grow" /><span className={`badge ${partial ? 'b-warning' : 'b-success'}`}>{partial ? '부분 완료 · 광고 일시중지' : pr.status === 'live' ? '광고 집행 중' : '세팅 완료 · 광고 일시중지'}</span></div>
      <div className="mcard-b">
        <p className="pr-scope"><b>{pr.title}</b>광고 계정에 캠페인 {ok('campaign')} · 광고 세트 {ok('adset')} · 광고 {ok('ad')}/{all('ad')}개를 일시중지 상태로 만들었어요. 에이전트 {new Set(jobs.map((j) => j.agent)).size}명이 업무 {jobs.length}개를 나눠서 했고, 지금까지 쓴 광고비는 0원이에요.{pr.retried ? ' 처음에 실패한 항목은 Block이 한 번 더 시도해서 만들었어요.' : ''}</p>
        <ul className="pr-arts">
          {WORK_ORDER.filter((a) => jobs.some((j) => j.agent === a && j.artifacts?.length)).map((a) => {
            const arts = jobs.filter((j) => j.agent === a).flatMap((j) => j.artifacts || []);
            const labels = [...new Set(arts.map((x) => x.label))];
            const nJobs = jobs.filter((j) => j.agent === a).length;
            return <li key={a} style={agentVars(a)}><AgentAvatar id={a} size={22} /><span className="grow"><b className="agn">{AGENTS[a].name}</b><span>{nJobs > 1 ? `업무 ${nJobs}개 · ` : ''}{labels.join(' · ')}</span></span></li>;
          })}
        </ul>
        <div className="pr-thumbs">{aiCreativesOf(pr.productId).map((id) => <span key={id} className="tb"><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</div>
        {ev.length > 0 && <p className="pr-ev"><Info aria-hidden="true" />근거 · {ev.slice(0, 4).join(' · ')}{ev.length > 4 ? ` 외 ${ev.length - 4}개` : ''}</p>}
        <div className="pr-next"><b>다음 할 일</b><span>{partial ? `만들지 못한 광고 ${all('ad') - ok('ad')}개는 아래 카드에서 그 항목만 다시 시도할 수 있어요. 광고 활성화는 그다음에 따로 승인해 주세요.` : pr.status === 'live' ? '광고가 집행되고 있어요. 3일 뒤에 소재 5개의 성과를 비교해 드릴 수 있어요.' : '광고비가 나가는 활성화만 남았어요. 아래 승인 카드에서 승인하면 바로 집행을 시작해요.'}</span></div>
      </div>
      <div className="mcard-f">
        <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openPanel({ type: 'run', runId: r.id })}>실행 결과</Button>
        <span className="grow" />
        <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: pr.id })}>에이전트 작업 기록</Button>
      </div>
    </div>
  );
}

export function JobDoneMsg({ m }) {
  const { state, actions } = useStore();
  const j = state.jobs?.[m.jobId];
  return (
    <>
      {m.text && <div className="bubble ab">{m.text}</div>}
      {j && (
        <div className="mcard jdone">
          <div className="mcard-b jd-b">
            <AgentAvatar id={j.agent} size={30} />
            <span className="grow"><b>{j.title}</b><span>{JOB_END.includes(j.status) ? (j.artifacts || []).map((a) => a.label).join(' · ') || '결과물 없음' : `${AGENTS[j.agent].name} · ${jobLine(j)}`}</span></span>
            {!JOB_END.includes(j.status) && <StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} />}
            {j.campaignId && state.campaigns.some((c) => c.id === j.campaignId) && <Button size="sm" variant="secondary" icon={Eye} onClick={() => actions.openCampaign(j.campaignId)}>캠페인 보기</Button>}
            <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: j.projectId, jobId: j.id })}>{JOB_END.includes(j.status) ? '작업 기록' : '업무 화면'}</Button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------- ADMAX 도구 화면 (Mock) ----------
const TABS = {
  workspace: ['프로젝트', '자산', '리포트'],
  radar: ['경쟁사', '소재', '성과', '타깃'],
  studio: ['브리프', 'AI 이미지', '검수'],
  adset: ['캠페인', '광고 세트', '광고', '점검'],
  scout: ['신호 탐색', '제안'],
  guard: ['소재 검수', '집행 점검', '위험'],
};
// 에이전트가 지금 다루는 영역 표시 — 실제 커서는 AgentCursor가 이 영역 안을 돌아다녀요
function Cursor() {
  return <span className="adm-anchor" aria-hidden="true" />;
}
// 실행 중인 에이전트의 마우스 커서: 작업 영역 안을 옮겨 다니며 가끔 클릭해요
function AgentCursor({ j, bodyRef }) {
  const [pos, setPos] = useState(null);
  const move = useRef(null);
  move.current = () => {
    const body = bodyRef.current;
    if (!body) return;
    const a = body.querySelector('.adm-anchor');
    const br = body.getBoundingClientRect();
    const k = br.width / (body.offsetWidth || 1) || 1;
    let x; let y;
    if (a) {
      const r = a.getBoundingClientRect();
      const x0 = (r.left - br.left) / k; const y0 = (r.top - br.top) / k; const w = r.width / k; const h = r.height / k;
      x = x0 + w * (0.12 + Math.random() * 0.62);
      y = y0 + h * (0.28 + Math.random() * 0.44);
    } else {
      x = body.offsetWidth * (0.25 + Math.random() * 0.5);
      y = body.offsetHeight * (0.3 + Math.random() * 0.4);
    }
    x = Math.max(8, Math.min(x, body.offsetWidth - 16));
    y = Math.max(8, Math.min(y, body.offsetHeight - 30));
    setPos((p) => ({ x, y, n: (p?.n || 0) + 1, click: Math.random() < 0.5, left: x > body.offsetWidth - 250 }));
  };
  useEffect(() => {
    let t;
    const loop = () => { move.current?.(); t = setTimeout(loop, 1150 + Math.random() * 900); };
    t = setTimeout(loop, 60);
    return () => clearTimeout(t);
  }, [j.id]);
  useEffect(() => { const t = setTimeout(() => move.current?.(), 80); return () => clearTimeout(t); }, [j.step, j.status]);
  if (!pos) return null;
  return (
    <div className={`agent-cursor ${pos.left ? 'is-left' : ''}`} style={{ transform: `translate(${pos.x - 3}px, ${pos.y - 2}px)`, '--ag': AGENTS[j.agent].color }} aria-hidden="true">
      <svg className="ac-arrow" viewBox="0 0 22 22"><path d="M3 2v16.2l4.6-4.3 3.1 6.7 2.9-1.3-3-6.6 6.3-.3z" fill="#17191e" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
      {pos.click && <span key={pos.n} className="ac-click" />}
      <span className="ac-label"><AgentAvatar id={j.agent} size={18} /><span className="ellipsis">{j.action}</span></span>
    </div>
  );
}
// 실행 중인 화면을 감싸는 빛 — 에이전트가 화면을 다루고 있다는 표시예요
function Glow({ on, children, className = '' }) {
  return <div className={`glow ${on ? 'is-live' : ''} ${className}`}>{children}</div>;
}
const rowState = (j, i, live) => (i < j.step ? 'done' : i === j.step && live ? 'now' : 'todo');

function WorkspaceBody({ j, P, live, ctl, edit }) {
  if (j.key === 'flow_report') {
    const rep = [
      { t: '일일 성과 리포트', d: '매일 오전 9시 · 지출 · 구매 · ROAS' },
      { t: '알림 규칙', d: 'CPA 30% 이상 급등 · 일 예산 80% 소진' },
      { t: '주간 요약', d: '매주 월요일 · 소재별 성과 비교' },
    ];
    return (
      <div className="tsb ws">
        <aside className="ws-proj"><span className="ws-k">리포트</span><b>{P.title}</b><span>광고를 켜면 바로 쌓여요</span><span className="ws-k">받는 사람</span><span>이서연 · 퍼포먼스 마케팅팀</span></aside>
        <ol className="ws-l">
          {rep.map((it, i) => {
            const s0 = rowState(j, i, live);
            return <li key={i} className={`ws-i is-${s0}`}><span className="ws-ck">{s0 === 'done' ? <Check aria-hidden="true" /> : null}</span><span className="grow"><b>{it.t}</b><span>{s0 === 'todo' ? '연결 전' : it.d}</span></span>{s0 === 'now' && <Cursor />}</li>;
          })}
        </ol>
      </div>
    );
  }
  const items = [
    { t: '프로젝트 공간', d: P.title },
    { t: '광고 계정', d: `${P.accountName} · 생성·수정 권한` },
    { t: '브랜드 자산', d: '로고 · 제품컷 6장 · 랜딩 URL', assets: true },
    { t: '성과 데이터', d: '최근 90일 · 캠페인 · 광고 · 소재' },
  ];
  const off = (k) => j.edits?.some((e) => e.key === k);
  return (
    <div className="tsb ws">
      <aside className="ws-proj"><span className="ws-k">프로젝트</span><b>{P.title}</b><span>{P.brand} · Meta</span><span className="ws-k">담당</span><span className="ws-team">{['flow', 'cloud', 'bloom', 'block', 'scout'].map((k) => <AgentAvatar key={k} id={k} size={18} />)}</span></aside>
      <ol className="ws-l">
        {items.map((it, i) => {
          const s = rowState(j, i, live);
          return (
            <li key={i} className={`ws-i is-${s}`}>
              <span className="ws-ck">{s === 'done' ? <Check aria-hidden="true" /> : null}</span>
              <span className="grow"><b>{it.t}</b><span>{s === 'todo' ? '연결 전' : it.d}</span>
                {it.assets && s !== 'todo' && (
                  <span className="ws-assets">
                    {[0, 1, 2, 3, 4, 5].map((k) => {
                      const key = `asset${k}`;
                      const Tag = ctl ? 'button' : 'span';
                      return <Tag key={k} type={ctl ? 'button' : undefined} className={`ws-a ${off(key) ? 'is-off' : ''}`} style={{ '--h': `${(k * 37) % 360}` }} onClick={ctl ? () => edit({ key, label: `제품컷 ${k + 1} ${off(key) ? '다시 사용' : '제외'}` }) : undefined} aria-label={ctl ? `제품컷 ${k + 1} ${off(key) ? '다시 사용' : '제외'}` : undefined} aria-pressed={ctl ? off(key) : undefined}>{off(key) && <X aria-hidden="true" />}</Tag>;
                    })}
                  </span>
                )}
              </span>
              {s === 'now' && <Cursor agent={j.agent} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const OWN_TOP = {
  뷰티: [['비타C 세럼 9:16', 412, 2.4], ['딥 모이스처 1:1', 356, 1.7], ['세럼 3종 카루셀', 288, 1.9]],
  식품: [['그래놀라 9:16', 318, 2.1], ['연말 세일 1:1', 240, 1.5], ['그래놀라 카루셀', 205, 1.3]],
};
function RadarPerf({ j, P, live }) {
  const top = OWN_TOP[P.cat] || OWN_TOP['뷰티'];
  return (
    <div className="tsb rd">
      <div className={`rd-kpi ${j.step >= 1 ? '' : 'is-skel'}`}>
        {[['평균 ROAS', `${Math.round(top.reduce((a, x) => a + x[1], 0) / 3)}%`], ['평균 CTR', `${(top.reduce((a, x) => a + x[2], 0) / 3).toFixed(1)}%`], ['분석 소재', '18개']].map(([k, v]) => <div key={k}><span>{k}</span><b>{j.step >= 1 ? v : ''}</b></div>)}
        {live && j.step === 0 && <Cursor />}
      </div>
      <div className={`rd-own is-wide ${j.step >= 2 ? '' : 'is-skel'}`}>
        <b>ROAS 상위 소재 · 최근 90일</b>
        {top.map(([t, v], i) => <div key={i} className="rd-own-r"><span>{j.step >= 2 ? t : ''}</span><span className="rd-bar"><i style={{ width: `${j.step >= 2 ? v / 4.5 : 20}%` }} /></span><em>{j.step >= 2 ? `ROAS ${v}% · CTR ${top[i][2]}%` : ''}</em></div>)}
        {live && j.step === 1 && <Cursor />}
      </div>
      <ul className={`rd-notes ${j.step >= 3 ? '' : 'is-skel'}`}>
        {(j.step >= 3 ? ['첫 1초에 결과를 먼저 보여 준 소재가 상위 3개 중 2개예요', '성분 · 수치를 자막으로 강조하면 CTR이 높았어요', '9:16 영상이 1:1 이미지보다 ROAS가 높았어요'] : ['', '', '']).map((t, i) => <li key={i}>{t}</li>)}
        {live && j.step === 2 && <Cursor />}
      </ul>
    </div>
  );
}
function RadarAud({ j, P, live }) {
  const beauty = P.cat !== '식품';
  const ages = beauty ? [['18~24', 1.6], ['25~34', 2.7], ['35~44', 2.5], ['45~54', 1.4], ['55+', 0.8]] : [['18~24', 1.2], ['25~34', 2.2], ['35~44', 2.4], ['45~54', 2.0], ['55+', 1.1]];
  const hours = [0.6, 0.5, 0.9, 1.8, 2.3, 1.4, 1.1, 1.2, 1.3, 1.5, 2.1, 2.6, 1.7];
  return (
    <div className="tsb rd rd-aud">
      <div className={`rd-own is-wide ${j.step >= 1 ? '' : 'is-skel'}`}>
        <b>연령별 CTR</b>
        <div className="aud-bars">{ages.map(([a, v]) => <span key={a} className={j.step >= 1 && v >= 2.4 ? 'is-hit' : ''}><i style={{ height: `${j.step >= 1 ? v * 30 : 18}%` }} /><em>{a}</em></span>)}</div>
        <p className="aud-g">{j.step >= 1 ? (P.gender === 'female' ? '여성 CTR 2.6% · 남성 0.9%' : P.gender === 'male' ? '남성 CTR 2.4% · 여성 1.1%' : '여성 2.0% · 남성 1.9%') : ''}</p>
        {live && j.step === 0 && <Cursor />}
      </div>
      <div className={`rd-own is-wide ${j.step >= 2 ? '' : 'is-skel'}`}>
        <b>시간대별 반응</b>
        <div className="aud-hours">{hours.map((v, i) => <i key={i} className={j.step >= 2 && v >= 2 ? 'is-hit' : ''} style={{ height: `${j.step >= 2 ? v * 34 : 16}%` }} />)}</div>
        {live && j.step === 1 && <Cursor />}
      </div>
      <p className={`rd-sum ${j.step >= 3 ? '' : 'is-skel'}`}>{j.step >= 3 ? `추천 타깃 · ${P.target} · 오전 7~9시, 밤 9~11시` : ''}{live && j.step === 2 && <Cursor />}</p>
    </div>
  );
}
function RadarBody({ j, P, live, ctl, edit }) {
  const state = useStore().state;
  if (j.key === 'cloud_perf') return <RadarPerf j={j} P={P} live={live} />;
  if (j.key === 'cloud_aud') return <RadarAud j={j} P={P} live={live} />;
  if (j.key === 'recheck') {
    const cp = state.campaigns.find((c) => c.name === P.cpName);
    const cr = cp?.ads?.map((a) => creativeById(a.creativeId)).find((c) => c?.perf);
    const bars = [62, 70, 58, 77, 81, 74, 88, 84, 90, 86];
    return (
      <div className="tsb rd">
        <div className="rd-h"><b>{P.cpName}</b><span>일시중지 · {cp ? `일 예산 ${won(cp.dailyBudget)}` : '—'}</span></div>
        <div className={`rd-kpi ${j.step >= 1 ? '' : 'is-skel'}`}>
          {[['CTR', cr ? `${cr.perf.ctr}%` : '—'], ['ROAS', cr ? `${cr.perf.roas}%` : '—'], ['구매', cr ? `${cr.perf.purchases}건` : '—']].map(([k, v]) => <div key={k}><span>{k}</span><b>{j.step >= 1 ? v : ''}</b></div>)}
          {rowState(j, 0, live) === 'now' && <Cursor agent={j.agent} />}
        </div>
        <div className={`rd-chart ${j.step >= 2 ? '' : 'is-skel'}`} aria-hidden="true">{bars.map((b, i) => <i key={i} style={{ height: `${j.step >= 2 ? b : 20}%` }} />)}{rowState(j, 1, live) === 'now' && <Cursor agent={j.agent} />}</div>
        <ul className={`rd-notes ${j.step >= 3 ? '' : 'is-skel'}`}>
          {(j.step >= 3 ? ['같은 소재가 리타겟팅에서 성과를 유지해요', '일시중지 사유: 예산 재배분 (실행 내역 기준)', '재개 전 타깃 중복 확인이 필요해요'] : ['', '', '']).map((t, i) => <li key={i}>{t}</li>)}
          {rowState(j, 2, live) === 'now' && <Cursor agent={j.agent} />}
        </ul>
      </div>
    );
  }
  const comp = j.key === 'cloud_comp';
  const hitAt = comp ? 3 : 4;
  const rows0 = RADAR_ROWS[P.cat] || RADAR_ROWS['뷰티'];
  const rows = j.step >= 2 ? rows0.slice().sort((a, b) => b.days - a.days) : rows0;
  const shown = j.step >= 1 ? rows : [];
  const ex = (b) => j.edits?.some((e) => e.key === `rd_${b}`);
  return (
    <div className="tsb rd">
      <div className="rd-tool"><span className="rd-q"><Search aria-hidden="true" />{P.cat} · {P.product.split(' ').slice(-2).join(' ')} · 최근 60일{live && j.step === 0 && <Cursor agent={j.agent} />}</span><span className={`rd-sort ${j.step >= 2 ? 'is-on' : ''}`}>게재 기간 순{live && j.step === 1 && <Cursor agent={j.agent} />}</span></div>
      <div className={`rd-main ${comp ? 'is-full' : ''}`}>
        <table className="rd-t">
          <thead><tr><th>브랜드</th><th>광고</th><th>게재 기간</th><th>변형</th><th>소구점</th></tr></thead>
          <tbody>
            {shown.length ? shown.map((r) => {
              const Tag = ctl ? 'button' : 'span';
              return (
                <tr key={r.brand} className={ex(r.brand) ? 'is-ex' : ''}>
                  <td><Tag type={ctl ? 'button' : undefined} className="rd-b" onClick={ctl ? () => edit({ key: `rd_${r.brand}`, label: `경쟁사 '${r.brand}' ${ex(r.brand) ? '다시 포함' : '분석에서 제외'}` }) : undefined} aria-pressed={ctl ? ex(r.brand) : undefined}>{r.brand}</Tag></td>
                  <td>{r.title}</td>
                  <td><span className="rd-bar"><i style={{ width: `${Math.min(100, r.days * 2.2)}%` }} /></span>{r.days}일</td>
                  <td>{r.variants}</td>
                  <td><span className={`rd-ap ${j.step >= hitAt && P.appeals.includes(r.appeal) ? 'is-hit' : ''}`}>{r.appeal}</span></td>
                </tr>
              );
            }) : [0, 1, 2, 3, 4].map((i) => <tr key={i} className="is-skel"><td colSpan={5}><span /></td></tr>)}
          </tbody>
        </table>
        {comp && live && j.step === 2 && <span className="rd-tcur"><Cursor /></span>}
        {!comp && <aside className={`rd-own ${j.step >= 3 ? '' : 'is-skel'}`}>
          <b>자사 성과 비교</b>
          {(j.step >= 3 ? [['비타C 세럼 9:16', 412], ['세럼 3종 카루셀', 288], ['딥 모이스처 1:1', 356]] : [['', 40], ['', 30], ['', 35]]).map(([t, v], i) => <div key={i} className="rd-own-r"><span>{t}</span><span className="rd-bar"><i style={{ width: `${v / 4.5}%` }} /></span><em>{j.step >= 3 ? `ROAS ${v}%` : ''}</em></div>)}
          {j.step >= 4 && <p className="rd-sum">소구점 · {P.appeals.join(' · ')}</p>}
          {live && j.step >= 2 && <Cursor agent={j.agent} />}
        </aside>}
      </div>
    </div>
  );
}

function StudioBody({ j, P, live, ctl, edit }) {
  if (j.key === 'draft') {
    return (
      <div className="tsb st-brief">
        <section className={rowState(j, 0, live) === 'todo' ? 'is-skel' : ''}><span className="st-k">제품</span><b>{P.product}</b><p>{P.spec || productById(P.productId)?.spec || ''}</p>{rowState(j, 0, live) === 'now' && <Cursor agent={j.agent} />}</section>
        <section className={rowState(j, 1, live) === 'todo' ? 'is-skel' : ''}><span className="st-k">카피 방향</span>
          <ol>{(j.step >= 2 ? P.hooks.slice(0, 3) : ['', '', '']).map((h, i) => <li key={i}>{h}</li>)}</ol>{rowState(j, 1, live) === 'now' && <Cursor agent={j.agent} />}
        </section>
        <section className={rowState(j, 2, live) === 'todo' ? 'is-skel' : ''}><span className="st-k">레이아웃</span>
          <div className="st-lay">{['9:16', '1:1', '4:5'].map((r) => <span key={r} className={`st-r r${r.replace(':', '')}`}>{j.step >= 3 ? r : ''}</span>)}</div>{rowState(j, 2, live) === 'now' && <Cursor agent={j.agent} />}
        </section>
      </div>
    );
  }
  // 소재 제작은 여러 세션으로 나뉠 수 있어요: 내 칸은 진하게, 다른 세션의 칸은 흐리게 보여 줘요
  const { state } = useStore();
  const ids = aiCreativesOf(P.productId);
  const mineIdx = j.params?.idx || [0, 1, 2, 3, 4];
  const pr = j.projectId && state.projects?.[j.projectId];
  const sibs = pr ? Object.values(pr.jobs).map((x) => state.jobs[x]).filter((x) => x && x.key === 'create') : [j];
  const ownerOf = (i) => sibs.find((x) => (x.params?.idx || [0, 1, 2, 3, 4]).includes(i)) || j;
  const slotState = (i) => {
    const o = ownerOf(i);
    const pos = (o.params?.idx || [0, 1, 2, 3, 4]).indexOf(i);
    if (o.step > pos) return 'done';
    if (o.step === pos && JOB_LIVE.includes(o.status)) return 'now';
    return 'todo';
  };
  const reviews = pr ? Object.values(pr.jobs).map((x) => state.jobs[x]).filter((x) => x && x.key === 'shield_review') : [];
  const reviewOf = (o) => reviews.find((r) => (r.params?.session || 1) === (o.params?.session || 1));
  const reviewedSlot = (i) => { const r = reviews.find((x) => (x.params?.idx || [0, 1, 2, 3, 4]).includes(i)); return r ? r.step > (r.params?.idx || [0, 1, 2, 3, 4]).indexOf(i) : false; };
  const madeAll = ids.filter((_, i) => slotState(i) === 'done').length;
  const madeMine = mineIdx.filter((i) => slotState(i) === 'done').length;
  const redo = (i) => j.edits?.some((e) => e.key === `cr${i}`);
  const sess = j.params?.sessions > 1 ? `세션 ${j.params.session}/${j.params.sessions} · ` : '';
  return (
    <div className="tsb st">
      <div className="st-prompt"><Sparkles aria-hidden="true" /><span className="grow ellipsis">{sess}소구점 {P.appeals.join(', ')} · {P.brand} 브랜드 톤 · 제품컷 사용</span><span className="st-n">{sibs.length > 1 ? `내 소재 ${madeMine}/${mineIdx.length} · 전체 ${madeAll}/5` : `${madeAll}/5`}</span></div>
      <div className="st-grid">
        {ids.map((id, i) => {
          const c = creativeById(id);
          const mine = mineIdx.includes(i);
          const st = slotState(i);
          const s0 = mine && st === 'now' && !live ? 'todo' : st;
          const Tag = ctl && mine && s0 === 'done' ? 'button' : 'div';
          const o = ownerOf(i);
          return (
            <Tag key={id} type={Tag === 'button' ? 'button' : undefined} className={`st-c is-${s0} ${mine ? 'is-mine' : 'is-other'} ${redo(i) ? 'is-redo' : ''}`} onClick={Tag === 'button' ? () => edit({ key: `cr${i}`, label: `소재 0${i + 1} ${redo(i) ? '다시 만들기 취소' : '다시 만들기 표시'}` }) : undefined} aria-pressed={Tag === 'button' ? redo(i) : undefined} aria-label={Tag === 'button' ? `소재 0${i + 1} 다시 만들기 표시` : undefined}>
              {s0 === 'done' ? <CreativeArt c={c} ratio="4:5" /> : <span className="st-ph">{s0 === 'now' ? '만드는 중' : `0${i + 1}`}</span>}
              {s0 === 'done' && reviewedSlot(i) && !redo(i) && <span className="st-ok" title="Shield 검수 통과"><Check aria-hidden="true" /></span>}
              {!mine && sibs.length > 1 && <span className="st-sess">세션 {o.params?.session}</span>}
              {redo(i) && <span className="st-redo"><RotateCcw aria-hidden="true" />다시 만들기</span>}
              {mine && s0 === 'now' && <Cursor agent={j.agent} />}
            </Tag>
          );
        })}
      </div>
      <div className="st-check"><AgentAvatar id="shield" size={20} /><b>Shield 품질 검수</b><span>{(() => { const r = reviewOf(j); if (!r) return '소재를 다 만들면 바로 검수해요'; if (r.status === 'done') return '브랜드 가이드 · 금칙어 · 광고 정책 통과'; if (JOB_LIVE.includes(r.status)) return `검수하는 중 · ${Math.min(r.step, mineIdx.length)}/${mineIdx.length}`; return '소재를 다 만들면 바로 검수해요'; })()}</span></div>
    </div>
  );
}

function AdSetBody({ j, P, live, ctl, edit }) {
  const { state } = useStore();
  if (j.key === 'block_check') {
    const items = [
      { t: '픽셀 · 전환 이벤트', d: '구매 전환 이벤트 정상 수신' },
      { t: '랜딩 URL 응답', d: '0.8초 · 모바일 최적화' },
      { t: '광고 정책 사전 점검', d: '금칙어 없음 · 이미지 텍스트 비율 적정' },
      { t: '예산 · 일정 겹침', d: '같은 계정 캠페인과 겹침 없음' },
    ];
    return (
      <div className="tsb as">
        <ol className="as-chk">
          {items.map((it, i) => {
            const s0 = rowState(j, i, live);
            return <li key={i} className={`is-${s0}`}><span className="ws-ck">{s0 === 'done' ? <Check aria-hidden="true" /> : null}</span><span className="grow"><b>{it.t}</b><span>{s0 === 'done' ? it.d : s0 === 'now' ? '확인하는 중' : '확인 전'}</span></span>{s0 === 'done' && <em className="as-pass">통과</em>}{s0 === 'now' && <Cursor agent={j.agent} />}</li>;
          })}
        </ol>
      </div>
    );
  }
  const more = j.key === 'block_more';
  const d = j.draftId && state.drafts[j.draftId];
  const f = d?.fields;
  const made = more && j.campaignId && state.campaigns.find((c) => c.id === j.campaignId);
  const ids = made ? made.ads.map((a) => a.creativeId).filter(Boolean) : f?.creatives || aiCreativesOf(P.productId).slice(0, more ? P.nAds || 5 : undefined);
  const flag = (k) => j.edits?.some((e) => e.key === `as_${k}`);
  const prod = (P.product || '').replace(/\s+/g, '');
  const rows = [
    { k: '캠페인 이름', v: made?.name || f?.name || (more ? `${prod}_${P.kindLabel}` : `${P.brand}_${prod.slice(0, 8)}_구매전환`), s: 0 },
    { k: '광고 목적', v: more ? P.kindLabel : '구매 전환', s: 0 },
    { k: '광고 세트', v: more ? P.kindAdset : f ? f.adsetName : P.target, s: 1 },
    { k: '타깃', v: P.target || '대한민국 전체', s: 1 },
    { k: '광고', v: `${ids.length}개`, thumbs: true, s: more ? 0 : 2 },
    { k: '예산', v: `일 ${won((more ? P.kindBudget : f?.budget || P.budget) || 0)}`, s: 3 },
    { k: '일정', v: more ? '내일 시작 · 종료일 없음' : P.dateLabel, s: 3 },
  ];
  const run = d?.runId && state.runs[d.runId];
  const cp = d?.campaignId && state.campaigns.find((c) => c.id === d.campaignId);
  const stLabel = cp?.status === 'active' ? '활성화 · 광고 집행 중' : run && run.status === 'running' ? '광고 만드는 중 · 일시중지 상태' : run ? (run.status === 'failed' ? '생성 실패' : j.status === 'needs_approval' ? '일시중지 상태로 생성 완료 · 활성화 승인 대기' : '일시중지 상태로 생성 완료') : j.status === 'reviewing' ? 'KRILL 검수 중' : j.status === 'needs_approval' ? '승인 대기 · 생성하면 일시중지 상태예요' : '작성 중';
  return (
    <div className="tsb as">
      <div className="as-form">
        {rows.map((r) => {
          const s = r.s < j.step || j.status !== 'running' && j.step >= 4 ? 'done' : r.s === j.step && live ? 'now' : 'todo';
          const Tag = ctl && s === 'done' ? 'button' : 'div';
          return (
            <Tag key={r.k} type={Tag === 'button' ? 'button' : undefined} className={`as-r is-${s} ${flag(r.k) ? 'is-flag' : ''}`} onClick={Tag === 'button' ? () => edit({ key: `as_${r.k}`, label: `'${r.k}' ${flag(r.k) ? '확인 표시 해제' : '다시 확인 요청'}` }) : undefined} aria-pressed={Tag === 'button' ? flag(r.k) : undefined}>
              <span className="as-k">{r.k}</span>
              <span className="as-v">{s === 'todo' ? '' : r.v}{r.thumbs && s !== 'todo' && <span className="as-th">{ids.map((id) => <span key={id} className="tb"><CreativeArt c={creativeById(id)} ratio="4:5" /></span>)}</span>}</span>
              {flag(r.k) && <span className="as-flag">확인 요청</span>}
              {s === 'now' && rows.findIndex((x) => x.s === r.s) === rows.indexOf(r) && <Cursor agent={j.agent} />}
            </Tag>
          );
        })}
      </div>
      <div className="as-st"><span className="as-k">상태</span><b>{stLabel}</b>{j.draftId && run?.status === 'running' && <Cursor agent={j.agent} />}</div>
    </div>
  );
}

function ScoutBody({ j }) {
  const { state } = useStore();
  const o = Object.values(state.opportunities || {}).find((x) => x.foundBy === j.id);
  const lines = [
    { t: '캠페인 성과 신호', d: '연결된 캠페인 6개 · 최근 30일' },
    { t: '멈춘 캠페인 점검', d: '일시중지 · 초안 상태 캠페인' },
    { t: '제안 근거 확인', d: o ? o.title : j.step >= 3 ? '근거가 충분한 제안 없음' : '확인 전' },
  ];
  return (
    <div className="tsb sc">
      <p className="sc-note"><Activity aria-hidden="true" />이 업무는 도구 화면 없이 데이터를 살펴봐요. 활동 기록으로 보여 드려요.</p>
      <ol className="sc-l">
        {lines.map((l, i) => {
          const s = rowState(j, i, JOB_LIVE.includes(j.status));
          return <li key={i} className={`is-${s}`}><span className="sc-dot" /><span className="grow"><b>{l.t}</b><span>{s === 'todo' ? '대기' : l.d}</span></span>{s === 'now' && <span className="sc-scan" aria-hidden="true" />}</li>;
        })}
      </ol>
      {o && <p className="sc-found"><ScoutIcon kind={oppKind(o)} size={28} /><span>찾은 일 · {o.title}</span></p>}
    </div>
  );
}

// GUARD — Shield의 검수 · 위험 관리 도구 (Mock)
function GuardBody({ j, P, live, ctl, edit }) {
  if (j.key === 'shield_review') {
    const idx = j.params?.idx || [0, 1, 2, 3, 4];
    const ids = aiCreativesOf(P.productId);
    const checks = ['브랜드 가이드', '금칙어', '광고 정책'];
    const flag = (i) => j.edits?.some((e) => e.key === `gd${i}`);
    return (
      <div className="tsb gd">
        <div className="gd-h"><ShieldCheck aria-hidden="true" /><span className="grow">{j.params?.sessions > 1 ? `세션 ${j.params.session} 소재 검수 · ` : ''}{P.brand} 브랜드 가이드 · 매체 광고 정책 기준</span><b>{Math.min(j.step, idx.length)}/{idx.length}</b></div>
        <div className={`gd-grid n${idx.length}`}>
          {idx.map((i, k) => {
            const s0 = k < j.step ? 'done' : k === j.step && live ? 'now' : 'todo';
            const Tag = ctl && s0 === 'done' ? 'button' : 'div';
            return (
              <Tag key={i} type={Tag === 'button' ? 'button' : undefined} className={`gd-c is-${s0} ${flag(i) ? 'is-flag' : ''}`} onClick={Tag === 'button' ? () => edit({ key: `gd${i}`, label: `소재 0${i + 1} ${flag(i) ? '보류 해제' : '보류 표시'}` }) : undefined} aria-pressed={Tag === 'button' ? flag(i) : undefined}>
                <span className="gd-img"><CreativeArt c={creativeById(ids[i])} ratio="4:5" />{s0 === 'now' && <i className="gd-scan" aria-hidden="true" />}</span>
                <span className="gd-meta">
                  <b>소재 0{i + 1}</b>
                  {checks.map((c) => <span key={c} className={`gd-k ${s0 === 'done' ? 'is-ok' : ''}`}>{s0 === 'done' ? <Check aria-hidden="true" /> : <i />}{c}</span>)}
                  {flag(i) && <em className="as-flag">보류</em>}
                </span>
                {s0 === 'now' && <Cursor />}
              </Tag>
            );
          })}
        </div>
      </div>
    );
  }
  if (j.key === 'shield_risk') {
    const items = [
      { t: '예산 상한', d: `일 ${P.budgetLabel} · 30일 최대 ${P.monthLabel || won((P.budget || 100000) * 30)}`, lv: '낮음' },
      { t: '타깃 중복', d: '같은 계정 활성 캠페인과 12% 겹침', lv: '낮음' },
      { t: '학습 기간', d: '처음 3~5일은 성과가 흔들릴 수 있어요', lv: '보통' },
      { t: '지출 알림', d: '일 예산 80% 소진 · CPA 30% 급등 시', lv: '설정' },
    ];
    return (
      <div className="tsb gd">
        <div className="gd-risk">
          <div className={`gd-gauge ${j.step >= 4 ? '' : 'is-skel'}`}><span className="gd-g"><i style={{ width: j.step >= 4 ? '24%' : '0%' }} /></span><b>{j.step >= 4 ? '위험 수준 낮음' : '위험 수준 확인 중'}</b><span>{j.step >= 4 ? '활성화해도 괜찮아요 · 대비책 2개 준비' : ''}</span></div>
          <ol className="as-chk">
            {items.map((it, k) => {
              const s0 = rowState(j, k, live);
              return <li key={k} className={`is-${s0}`}><span className="ws-ck">{s0 === 'done' ? <Check aria-hidden="true" /> : null}</span><span className="grow"><b>{it.t}</b><span>{s0 === 'done' ? it.d : s0 === 'now' ? '확인하는 중' : '확인 전'}</span></span>{s0 === 'done' && <em className={`gd-lv lv-${it.lv}`}>{it.lv}</em>}{s0 === 'now' && <Cursor />}</li>;
            })}
          </ol>
        </div>
      </div>
    );
  }
  // 집행 전 점검
  const items = [
    { t: '픽셀 · 전환 이벤트', d: '구매 전환 이벤트 정상 수신' },
    { t: '랜딩 URL 응답', d: '0.8초 · 모바일 최적화' },
    { t: '광고 정책 사전 점검', d: '금칙어 없음 · 이미지 텍스트 비율 적정' },
    { t: '예산 · 일정 겹침', d: '같은 계정 캠페인과 겹침 없음' },
  ];
  return (
    <div className="tsb as">
      <ol className="as-chk">
        {items.map((it, i) => {
          const s0 = rowState(j, i, live);
          return <li key={i} className={`is-${s0}`}><span className="ws-ck">{s0 === 'done' ? <Check aria-hidden="true" /> : null}</span><span className="grow"><b>{it.t}</b><span>{s0 === 'done' ? it.d : s0 === 'now' ? '확인하는 중' : '확인 전'}</span></span>{s0 === 'done' && <em className="as-pass">통과</em>}{s0 === 'now' && <Cursor />}</li>;
        })}
      </ol>
    </div>
  );
}

// 대화로 맡긴 업무 — 업무 카드의 단계를 담당 에이전트의 도구 화면에서 그대로 보여 줘요
function DrivenBody({ j, live }) {
  const { state } = useStore();
  const t = j.taskId && state.tasks?.[j.taskId];
  const steps = t ? t.steps.map((x) => ({ label: x.label, detail: x.detail })) : (j.steps || []).map((x) => ({ label: x.log }));
  const ended = j.status === 'done' || j.status === 'partial';
  const waiting = j.status === 'needs_input' || j.status === 'needs_approval';
  return (
    <div className="tsb dv">
      <div className="dv-h"><b>{j.title}</b><span>{t ? `대화 요청 · ${fmtTime(t.createdAt)}` : `바로 실행 · ${fmtTime(j.createdAt)}`}</span></div>
      <ol className="as-chk dv-l">
        {steps.map((x, i) => {
          const tst = t?.steps[i]?.status;
          const s0 = tst ? (tst === 'done' ? 'done' : tst === 'running' ? (live ? 'now' : 'todo') : tst === 'input' ? 'wait' : tst === 'failed' ? 'err' : 'todo') : ended || i < j.step ? 'done' : i === j.step && live ? 'now' : 'todo';
          return (
            <li key={i} className={`is-${s0}`}>
              <span className="ws-ck">{s0 === 'done' ? <Check aria-hidden="true" /> : null}</span>
              <span className="grow"><b>{x.label}</b>{x.detail && <span>{x.detail}</span>}{s0 === 'wait' && <span>대화에서 답을 기다려요</span>}</span>
              {s0 === 'now' && <Cursor agent={j.agent} />}
            </li>
          );
        })}
      </ol>
      {waiting && <p className="dv-wait">{j.status === 'needs_approval' ? '승인을 기다려요 · 대화의 카드에서 승인하면 바로 이어서 해요' : '추가 정보를 기다려요 · 대화에서 답하면 바로 이어서 해요'}</p>}
    </div>
  );
}
const findTaskMsg = (state, t) => state.conversations.find((c) => c.id === t.convId)?.messages.find((m) => m.taskId === t.id)?.id || null;
const BODY = { workspace: WorkspaceBody, radar: RadarBody, studio: StudioBody, adset: AdSetBody, scout: ScoutBody, guard: GuardBody };
// 플러그인 단계: 실제 서비스 화면이 아니라 API로 주고받은 작업 내역을 보여 줘요 (가짜 브라우저 화면을 만들지 않아요)
const API_VERB = { read: 'GET', write: 'PUT', exec: 'POST' };
// 화면 없이 플러그인으로만 하는 업무(공유 · 보완)에서 플러그인 단계 전후에 보여 줄 플러그인
export const apiPluginOf = (j) => j.pluginNow || j.pluginLive?.pluginId || (j.steps || []).find((x) => x.plugin)?.plugin || (JOB_PLUGINS[j.key] || [])[0]?.p || null;
function PluginApiScreen({ j, live }) {
  useTick(live ? 300 : 60000);
  const L = j.pluginLive;
  const pl = L && PLUGIN_BY[L.pluginId];
  if (!pl) {
    const pid = apiPluginOf(j);
    const p2 = pid && PLUGIN_BY[pid];
    const st = (j.steps || []).find((x) => x.plugin === pid);
    return (
      <div className="adm adm-api" style={agentVars(j.agent)}>
        <div className="adm-top">
          {p2 && <span className="api-brand"><PluginMark id={p2.id} size={20} />{p2.name}</span>}
          <span className="adm-tool">API 작업 창</span>
          <span className="grow" />
        </div>
        <div className="adm-body api-body">
          <div className="api-req is-idle"><span className="api-verb">대기</span><b>{st?.pact || (JOB_PLUGINS[j.key] || [])[0]?.act || j.title}</b></div>
          <p className="api-idle">{j.status === 'queued' ? `아직 시작 전이에요 · ${j.waitReason || '선행 업무를 기다려요'}` : JOB_END.includes(j.status) ? `${p2?.name || '플러그인'}을 쓰지 않고 끝난 업무예요` : `${j.action} · 끝나면 ${p2?.name || '플러그인'}에 반영해요`}</p>
          <p className="api-note">API로 주고받을 작업 내역을 보여 줘요</p>
        </div>
      </div>
    );
  }
  const ms = j.steps?.[j.step]?.ms || 1500;
  const n = L.items.length;
  const shown = live ? Math.min(n, Math.floor((Date.now() - (j.plugStepAt || 0)) / (ms / (n + 1)))) : n;
  const doneLabel = L.perm === 'read' ? '조회함' : L.sent ? '보냄' : '반영함';
  return (
    <div className="adm adm-api" style={agentVars(j.agent)}>
      <div className="adm-top">
        <span className="api-brand"><PluginMark id={pl.id} size={20} />{pl.name}</span>
        <span className="adm-tool">API 작업 창</span>
        <span className="grow" />
      </div>
      <div className="adm-body api-body">
        <div className="api-req">
          <span className={`api-verb v-${L.perm}`}>{API_VERB[L.perm]}</span>
          <b>{L.op}</b>
          <span className="grow" />
          <span className="api-acc">{L.account} · {PERM_META[L.perm].label}</span>
        </div>
        <ul className="api-items">
          {L.items.map((t, i) => {
            const st = i < shown ? 'done' : i === shown && live ? 'now' : 'todo';
            return (
              <li key={t} className={`is-${st}`}>
                <span className="api-ck">{st === 'done' ? <Check aria-hidden="true" /> : st === 'now' ? <Cursor agent={j.agent} /> : null}</span>
                <span className="grow">{t}</span>
                <em>{st === 'done' ? doneLabel : st === 'now' ? '처리 중' : '대기'}</em>
              </li>
            );
          })}
        </ul>
        <p className="api-note">{AGENTS[j.agent].name} · {L.act} · API로 주고받은 작업 내역이에요</p>
      </div>
    </div>
  );
}
export function ToolScreen({ j, mode = 'live', interactive = false }) {
  const { state } = useStore();
  const bodyRef = useRef(null);
  if ((j.pluginNow && j.pluginLive?.pluginId === j.pluginNow) || JOB_SCRIPTS[j.key]?.apiOnly) return <PluginApiScreen j={j} live={!!j.pluginNow && mode !== 'snapshot' && JOB_LIVE.includes(j.status)} />;
  const P = { ...((j.projectId && state.projects?.[j.projectId]?.params) || {}), ...(j.params || {}) };
  const live = mode === 'live' && JOB_LIVE.includes(j.status);
  const ctl = interactive && j.status === 'user_control';
  const Body = j.driven ? DrivenBody : BODY[j.tool] || ScoutBody;
  const tabs = TABS[j.tool] || [];
  const edit = (e) => G.userEdit(j.id, e);
  return (
    <div className={`adm adm-${j.tool} ${ctl ? 'is-ctl' : ''} ${mode === 'snapshot' ? 'is-snap' : ''}`}>
      <div className="adm-top">
        <span className="adm-brand">ADMAX</span>
        <span className="adm-tool">{TOOLS[j.tool].name}</span>
        <span className="adm-tabs">{tabs.map((t) => <span key={t} className={t === j.tab ? 'is-on' : ''}>{t}</span>)}</span>
        <span className="grow" />
      </div>
      {ctl && <div className="adm-ctl-bar"><Hand aria-hidden="true" />직접 제어 중 · 항목을 눌러 바꿀 수 있어요.</div>}
      <div className="adm-body" ref={bodyRef}>
        <Body j={j} P={P} live={live} ctl={ctl} edit={edit} />
        {live && TOOLS[j.tool]?.live && <AgentCursor j={j} bodyRef={bodyRef} />}
      </div>
    </div>
  );
}
// 고정 크기로 그리고 컨테이너 폭에 맞춰 축소 · 확대해요
export function Scaled({ w = 640, h = 400, children, className = '' }) {
  const ref = useRef(null);
  const [k, setK] = useState(0.5);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setK(el.clientWidth / w));
    ro.observe(el);
    setK(el.clientWidth / w);
    return () => ro.disconnect();
  }, [w]);
  return (
    <div ref={ref} className={`scaled ${className}`} style={{ height: h * k }}>
      <div style={{ width: w, height: h, transform: `scale(${k})`, transformOrigin: '0 0' }}>{children}</div>
    </div>
  );
}

// ---------- Back Stage: 에이전트 업무 확인 ----------
export const modeOf = (j) => (!TOOLS[j.tool]?.live ? 'activity' : JOB_LIVE.includes(j.status) || j.status === 'user_control' ? 'live' : 'snapshot');
export const MODE_LABEL = { live: 'Live', snapshot: '스냅샷', activity: '활동 기록' };
function ControlState({ j }) {
  if (j.status === 'user_control') return <span className="cs cs-user"><i />사용자 제어 중</span>;
  if (j.takeReq) return <span className="cs cs-req"><i />직접 제어 요청됨</span>;
  if (j.pauseReq) return <span className="cs cs-req"><i />일시정지 요청됨</span>;
  if (JOB_LIVE.includes(j.status)) return <span className="cs cs-agent"><i />에이전트 제어 중</span>;
  if (j.status === 'paused') return <span className="cs cs-pause"><i />일시정지됨</span>;
  return null;
}
function dependents(state, j) {
  const pr = j.projectId && state.projects[j.projectId];
  if (!pr) return [];
  const out = new Set();
  const walk = (id) => Object.values(pr.jobs).forEach((x) => { const y = state.jobs[x]; if (y && y.deps.includes(id) && !out.has(y.id)) { out.add(y.id); walk(y.id); } });
  walk(j.id);
  return [...out].map((x) => state.jobs[x]).filter((x) => !JOB_END.includes(x.status));
}
export function Controls({ j, size = 'sm', full }) {
  const { state, actions } = useStore();
  const me = state.userId;
  const tool = TOOLS[j.tool];
  const d = j.draftId && state.drafts[j.draftId];
  const lockedRun = d && d.status === 'running';
  const stop = () => actions.setModal({ type: 'stopJob', jobId: j.id });
  if (JOB_END.includes(j.status)) return full ? <span className="t-cap c3">{j.finishedAt ? `${fmtTime(j.finishedAt)} 종료` : ''}</span> : null;
  // 대화로 맡긴 업무는 대화의 업무 카드와 함께 움직여요 (일시정지 · 직접 제어 없음)
  if (j.driven) {
    const t = j.taskId && state.tasks?.[j.taskId];
    const canCancel = t && ['received', 'preparing', 'working', 'needs_input', 'awaiting_approval'].includes(t.status) && t.kind !== 'execute';
    return (
      <>
        {t && <Button size={size} variant={['needs_input', 'needs_approval'].includes(j.status) ? 'primary' : 'secondary'} icon={MessageSquare} onClick={() => actions.openConv(t.convId, { msgId: findTaskMsg(state, t) })}>대화에서 보기</Button>}
        {canCancel && <Button size={size} variant="ghost" icon={CircleStop} onClick={stop}>취소</Button>}
        {full && !canCancel && <span className="t-cap c3">광고 계정에 반영 중이라 멈출 수 없어요</span>}
      </>
    );
  }
  return (
    <>
      {j.status === 'needs_approval' && (() => { const pr = state.projects[j.projectId]; return pr?.approvalMsgId ? <Button size={size} variant="primary" icon={ShieldCheck} onClick={() => actions.openConv(pr.convId, { msgId: pr.approvalMsgId })}>승인 카드 보기</Button> : null; })()}
      {JOB_LIVE.includes(j.status) && !lockedRun && (j.pauseReq ? (full ? <Button size={size} variant="secondary" icon={Undo} onClick={() => G.cancelPause(j.id)}>요청 취소</Button> : null) : <Button size={size} variant="secondary" icon={Pause} onClick={() => G.pauseJob(j.id, me)}>일시정지</Button>)}
      {j.status === 'queued' && full && <Button size={size} variant="secondary" icon={Pause} onClick={() => G.pauseJob(j.id, me)}>일시정지</Button>}
      {j.status === 'paused' && <Button size={size} variant="primary" icon={Play} onClick={() => G.resumeJob(j.id, me)}>재개</Button>}
      {full && j.status === 'paused' && tool?.live && <Button size={size} variant="secondary" icon={MousePointer2} onClick={() => G.takeOver(j.id, me)}>직접 제어</Button>}
      {full && JOB_LIVE.includes(j.status) && tool?.live && !lockedRun && !j.pauseReq && <Button size={size} variant="secondary" icon={MousePointer2} onClick={() => G.requestTakeOver(j.id, me)}>직접 제어</Button>}
      {j.status === 'user_control' && <Button size={size} variant="primary" icon={Undo2} onClick={() => G.returnControl(j.id)}>에이전트에게 돌려주기</Button>}
      {!lockedRun && <Button size={size} variant="ghost" icon={CircleStop} onClick={stop}>중단</Button>}
      {lockedRun && full && <span className="t-cap c3">광고를 만드는 중에는 멈출 수 없어요</span>}
    </>
  );
}

// 지금 움직이지 않는 업무는 이유를 화면 위에 보여 줘요 (기다리는 중 · 일시정지)
const iga = (id) => { const a = AGENTS[id]; return `${a.name}${josa(a.ko || a.name, '이', '가').slice((a.ko || a.name).length)}`; };
const eul = (id) => { const a = AGENTS[id]; return `${a.name}${josa(a.ko || a.name, '을', '를').slice((a.ko || a.name).length)}`; };
export function StatusVeil({ j, compact }) {
  const { state } = useStore();
  let icon; let title; let sub;
  if (j.status === 'queued' && j.waitKind === 'slot') {
    icon = <AgentAvatar id={j.agent} size={compact ? 26 : 32} />;
    title = j.step > 0 ? '자리가 나면 이어서 해요' : '자리가 나면 바로 시작해요';
    sub = j.waitReason;
  } else if (j.status === 'queued') {
    const dep = j.deps.map((x) => state.jobs[x]).find((d) => d && !['done', 'partial'].includes(d.status));
    icon = dep ? <AgentAvatar id={dep.agent} size={compact ? 26 : 32} /> : <Clock aria-hidden="true" />;
    title = dep ? `${eul(dep.agent)} 기다리는 중` : '곧 시작해요';
    // 직접 기다리는 과업 너머의 최초 원인 (일시정지 · 확인 필요 · 실패)을 찾아 함께 보여 줘요
    let root = dep;
    for (let n = 0; root && root.status === 'queued' && n < 8; n += 1) root = root.deps.map((x) => state.jobs[x]).find((d) => d && !['done', 'partial'].includes(d.status)) || null;
    const hard = root && root.id !== dep?.id && ['paused', 'failed', 'needs_input', 'needs_approval', 'user_control'].includes(root.status);
    sub = hard ? `최초 원인 · ${AGENTS[root.agent].name}의 ${root.title} ${JOB_STATUS[root.status]?.label || ''}` : j.waitReason || '선행 업무가 끝나면 바로 시작해요';
  } else if (j.status === 'paused') {
    icon = <span className="veil-ic"><Pause aria-hidden="true" /></span>;
    title = '일시정지됨';
    sub = '재개하면 멈춘 지점부터 이어서 해요';
  } else if (j.status === 'user_control' && compact) {
    icon = <span className="veil-ic"><Hand aria-hidden="true" /></span>;
    title = '직접 제어 중';
    sub = '에이전트에게 돌려주면 이어서 해요';
  } else return null;
  return (
    <div className={`veil v-${j.status} ${compact ? 'is-compact' : ''}`}>
      <span className="veil-c">{icon}<span className="veil-t"><b>{title}</b><span>{sub}</span></span></span>
    </div>
  );
}

// 화면 위에 떠 있는 제어 바 — 지금 누가 화면을 다루는지와 바로 할 수 있는 일
function ControlPill({ j }) {
  const { state, actions } = useStore();
  const me = state.userId;
  const tool = TOOLS[j.tool];
  const d = j.draftId && state.drafts[j.draftId];
  const lockedRun = d && d.status === 'running';
  let icon; let sub; let btns;
  const stop = <button type="button" className="pl-b" onClick={() => actions.setModal({ type: 'stopJob', jobId: j.id })}>중단</button>;
  if (JOB_LIVE.includes(j.status)) {
    icon = <span className="pl-spin" aria-hidden="true" />;
    if (j.pauseReq) {
      sub = j.takeReq ? '직접 제어 요청됨 · 지금 단계를 마치면 넘겨드려요' : '일시정지 요청됨 · 지금 단계를 마치면 멈춰요';
      btns = <button type="button" className="pl-b" onClick={() => G.cancelPause(j.id)}>요청 취소</button>;
    } else {
      sub = `${iga(j.agent)} 화면을 다루는 중`;
      btns = <>{tool?.live && !lockedRun && <button type="button" className="pl-b" onClick={() => G.requestTakeOver(j.id, me)}>직접 제어</button>}{!lockedRun && <button type="button" className="pl-b" onClick={() => G.pauseJob(j.id, me)}>일시정지</button>}{!lockedRun && stop}</>;
    }
  } else if (j.status === 'paused') {
    icon = <Pause aria-hidden="true" />;
    sub = '일시정지됨';
    btns = <><button type="button" className="pl-b" onClick={() => G.resumeJob(j.id, me)}>재개</button>{tool?.live && <button type="button" className="pl-b" onClick={() => G.takeOver(j.id, me)}>직접 제어</button>}{stop}</>;
  } else if (j.status === 'user_control') {
    icon = <Hand aria-hidden="true" />;
    sub = `${nameOf(j.controlBy || me)}님이 직접 제어 중`;
    btns = <button type="button" className="pl-b is-main" onClick={() => G.returnControl(j.id)}>에이전트에게 돌려주기</button>;
  } else return null;
  return (
    <div className={`ctl-pill st-${j.status}`} role="group" aria-label="화면 제어">
      <span className="pl-ic">{icon}</span>
      <span className="pl-t"><b className="ellipsis">{j.title}</b><span className="ellipsis">{sub}</span></span>
      <span className="pl-btns">{btns}</span>
    </div>
  );
}

// 이 업무의 플러그인: 사용 중 · 사용함 · 사용 예정 · 연결 대기 · 건너뜀
function pluginRows(state, j, pr) {
  const rows = [];
  const add = (r) => { if (!rows.some((x) => x.pluginId === r.pluginId && x.act === r.act)) rows.push(r); };
  if (j.pluginNow && j.pluginLive?.pluginId === j.pluginNow) add({ ...j.pluginLive, st: 'now' });
  (j.plugins || []).slice().reverse().forEach((u) => add({ ...u, st: 'done' }));
  const ctx = { wsId: pr?.wsId || null, userId: ownerOf(j.convId) };
  const planned = j.plugReady ? (j.steps || []).slice(j.step).filter((x) => x.plugin).map((x) => ({ p: x.plugin, perm: x.perm, act: x.pact, required: x.required })) : (JOB_PLUGINS[j.key] || []).map((e) => ({ ...e }));
  if (!JOB_END.includes(j.status)) {
    planned.forEach((e) => {
      const c = usableConn(state.plug, e.p, ctx);
      if (canUse(c, e.perm)) add({ pluginId: e.p, perm: e.perm, act: e.act, account: c.account, st: 'todo' });
      else if (e.required) add({ pluginId: e.p, perm: e.perm, act: e.act, st: pr?.plugSkip?.[e.p] ? 'skip' : 'wait', why: c ? `${PERM_META[e.perm].label} 권한 필요` : '연결 필요' });
      else if (e.ask && !j.plugReady) add({ pluginId: e.p, perm: e.perm, act: e.act, st: 'skip', why: c ? `${PERM_META[e.perm].label} 권한 꺼짐` : '연결 안 됨 · 없이 진행' });
    });
  }
  (j.plugMissed || []).forEach((p) => { const e = (JOB_PLUGINS[j.key] || []).find((x) => x.p === p); if (e) add({ pluginId: p, perm: e.perm, act: e.act, st: 'skip', why: '연결 안 됨 · 없이 진행' }); });
  return rows;
}
const PLUG_ST = { now: '사용 중', done: '사용함', todo: '사용 예정', wait: '연결 대기', skip: '건너뜀' };
function JobPlugins({ j }) {
  const { state } = useStore();
  const pr = j.projectId && state.projects[j.projectId];
  const rows = pluginRows(state, j, pr).filter((r) => r.st !== 'skip');
  if (!rows.length) return null;
  return (
    <p className="jc-plugs" aria-label={`플러그인 ${rows.map((r) => `${PLUGIN_BY[r.pluginId].name} ${PLUG_ST[r.st]}`).join(', ')}`}>
      {rows.slice(0, 4).map((r) => <span key={`${r.pluginId}-${r.act}`} className={`jc-plug is-${r.st}`} title={`${PLUGIN_BY[r.pluginId].name} · ${PLUG_ST[r.st]}`}><PluginMark id={r.pluginId} size={16} />{PLUGIN_BY[r.pluginId].name}</span>)}
    </p>
  );
}
function PluginSection({ j, pr }) {
  const { state, actions } = useStore();
  const rows = pluginRows(state, j, pr);
  const logs = j.log.filter((l) => l.p);
  const cur = rows.find((r) => r.st === 'now') || rows.find((r) => r.st === 'done');
  return (
    <section>
      <h3>플러그인</h3>
      {rows.length ? (
        <ul className="wd-plug">
          {rows.map((r) => {
            const pl = PLUGIN_BY[r.pluginId];
            return (
              <li key={`${r.pluginId}-${r.act}`} className={`is-${r.st}`}>
                <PluginMark id={r.pluginId} size={26} />
                <span className="grow">
                  <b>{pl.name}<em>{PLUG_ST[r.st]}</em></b>
                  <span>{r.act} · {PERM_META[r.perm]?.label}{r.scopeText ? ` · ${r.scopeText}` : ''}{r.account ? ` · ${r.account}` : ''}{r.why ? ` · ${r.why}` : ''}</span>
                </span>
                {r.st === 'wait' && <Button size="sm" variant="secondary" onClick={() => actions.openPlugin(r.pluginId)}>연결</Button>}
              </li>
            );
          })}
        </ul>
      ) : <p className="t-cap c3" style={{ margin: 0 }}>이 업무는 플러그인을 쓰지 않아요.</p>}
      {cur?.items?.length > 0 && (
        <div className="wd-data">
          <span className="wd-data-h">{cur.st === 'now' ? '지금 접근 중인 자료' : '접근한 자료'} · {PLUGIN_BY[cur.pluginId].name}</span>
          <ul>{cur.items.map((t) => <li key={t}><FileText aria-hidden="true" />{t}</li>)}</ul>
        </div>
      )}
      {logs.length > 0 && (
        <ol className="wd-log wd-plog" aria-label="플러그인 사용 기록">
          {logs.slice().reverse().slice(0, 6).map((l, i) => { const I = LOG_ICON[l.s] || CircleCheck; return <li key={i} className={`lg-${l.s}`}><I aria-hidden="true" /><span className="grow">{l.t}</span><time>{fmtTime(l.at)}</time></li>; })}
        </ol>
      )}
    </section>
  );
}

function JobCard({ j, list }) {
  const { state, actions } = useStore();
  const pr = j.projectId && state.projects[j.projectId];
  const mode = modeOf(j);
  const open = () => actions.openWork({ projectId: j.projectId, jobId: j.id });
  return (
    <article className={`jc ${list ? 'is-row' : ''} g-${groupOf(j.status)} ag-${j.agent}`} style={agentVars(j.agent)} aria-label={`${AGENTS[j.agent].name} · ${j.title}`}>
      <Glow on={JOB_LIVE.includes(j.status)}>
        <button type="button" className="jc-prev" onClick={open} aria-label={`${j.title} 화면 보기`}>
          <Scaled><ToolScreen j={j} mode={mode} /></Scaled>
          <StatusVeil j={j} compact />
          <span className={`jc-mode m-${mode}`}>{mode === 'live' && <i aria-hidden="true" />}{MODE_LABEL[mode]}</span>
        </button>
      </Glow>
      <div className="jc-b">
        <div className="jc-h">
          <AgentAvatar id={j.agent} size={30} />
          <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis">{j.opportunityId && state.opportunities?.[j.opportunityId] && <ScoutIcon kind={oppKind(state.opportunities[j.opportunityId])} size={18} title={`Scout가 찾은 일 · ${OPP_KIND[oppKind(state.opportunities[j.opportunityId])].label}`} />}{j.title}</b><span className="ellipsis"><em className="agn">{AGENTS[j.agent].name}</em> · {pr ? `${pr.brand} / ${pr.product}` : '단독 업무'}</span></span>
          <StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} />
        </div>
        <p className="jc-tool">{j.pluginNow && PLUGIN_BY[j.pluginNow] ? <><PluginMark id={j.pluginNow} size={14} />{PLUGIN_BY[j.pluginNow].name} · API 연동 · 사용 중</> : JOB_SCRIPTS[j.key]?.apiOnly && apiPluginOf(j) ? <><PluginMark id={apiPluginOf(j)} size={14} />{PLUGIN_BY[apiPluginOf(j)].name} · API 연동</> : <>{TOOLS[j.tool].name} · {j.tab} 탭</>}</p>
        <p className="jc-act ellipsis">{jobLine(j)}</p>
        <JobPlugins j={j} />
        <div className="jc-f">
          <span className="t-cap c3">{ago(j.updatedAt)}</span>
          <span className="grow" />
          <Button size="sm" variant="secondary" icon={Eye} onClick={open}>화면 보기</Button>
          <Controls j={j} />
        </div>
      </div>
    </article>
  );
}

// 이 업무의 크레딧: 기본 제공 · 확보됨 · 정산됨 · 부족
const creditLine = (j) => {
  const cost = jobCredit(j);
  if (j.credit?.state === 'settled') return j.credit.settle === 'full' ? `${fmtCr(j.credit.charged)} 크레딧 정산` : j.credit.settle === 'partial' ? `${fmtCr(j.credit.charged)} 크레딧 정산 · 나머지 반환` : '차감 없음 · 확보한 크레딧 반환';
  if (!cost) return j.driven ? '대화 업무 · 기본 제공' : '기본 제공';
  if (j.credit?.state === 'reserved') return `${fmtCr(cost)} 크레딧 확보 · 끝나면 실제 사용량만 정산`;
  if (j.status === 'queued' && j.waitKind === 'credit') return `${fmtCr(cost)} 크레딧 필요 · 크레딧이 부족해 기다려요`;
  return `${fmtCr(cost)} 크레딧 예상 · 시작할 때 확보`;
};
const LOG_ICON = { done: CircleCheck, run: Play, wait: Clock, user: Hand, warn: CircleAlert, err: X, skip: Ban };
function JobDetail({ j }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const pr = j.projectId && state.projects[j.projectId];
  const auto = modeOf(j);
  const [mode, setMode] = useState(auto);
  useEffect(() => { setMode(modeOf(j)); }, [j.status === 'user_control', JOB_LIVE.includes(j.status), j.id]);
  const deps = j.deps.map((x) => state.jobs[x]).filter(Boolean);
  const canLive = TOOLS[j.tool]?.live;
  const st = JOB_STATUS[j.status];
  const wk = workOfJob(state, j.id);
  return (
    <div className={`wd ag-${j.agent}`} style={agentVars(j.agent)}>
      {wk && (
        <button type="button" className="wd-parent" onClick={() => actions.openWorkItem(wk.id, wk.startMsgId)}>
          <ListChecks aria-hidden="true" /><span className="c3">상위 업무</span><b className="ellipsis">{wk.title}</b><ChevronRight aria-hidden="true" />
        </button>
      )}
      <div className="wd-top">
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => actions.openWork({ projectId: j.projectId, jobId: null })}>전체 업무</Button>
        <AgentAvatar id={j.agent} size={36} />
        <div className="wd-t"><b>{j.title}</b><span><em className="agn">{AGENTS[j.agent].name}</em> · {AGENTS[j.agent].role}{pr ? ` · ${pr.title}` : ''}</span></div>
        <ControlState j={j} />
        <span className="grow" />
        <div className="wd-ctl"><Controls j={j} size={bp === 'mobile' ? 'sm' : undefined} full /></div>
      </div>
      <div className="wd-grid">
        <div className="wd-main">
          {mode === 'activity' && (canLive || !(j.pluginNow && j.pluginLive)) ? (
            <ol className="wd-act">
              {j.log.slice().reverse().map((l, i) => { const I = LOG_ICON[l.s] || CircleCheck; return <li key={i} className={`lg-${l.s}`}><I aria-hidden="true" /><span className="grow">{l.t}</span><time>{fmtTime(l.at)}</time></li>; })}
            </ol>
          ) : (
            <section aria-label={`${TOOLS[j.tool].name} 화면`} className={`wd-screen ${JOB_LIVE.includes(j.status) && mode === 'live' ? 'is-live' : ''}`}>
              <Glow on={JOB_LIVE.includes(j.status) && mode === 'live'}><Scaled w={880} h={550}><ToolScreen j={j} mode={mode} interactive /></Scaled><StatusVeil j={j} /></Glow>
              {mode === 'live' && !j.pluginNow && !JOB_SCRIPTS[j.key]?.apiOnly && <ControlPill j={j} />}
            </section>
          )}
          <div className="wd-bar">
            <Seg label="보기 방식" value={mode} onChange={setMode} options={[...(canLive ? [{ id: 'live', label: 'Live 화면', icon: Radio }, { id: 'snapshot', label: '스냅샷', icon: Camera }] : []), { id: 'activity', label: '활동 기록', icon: Activity }]} />
            <span className="grow" />
            <span className="t-cap c3">{mode === 'snapshot' ? `${fmtTime(j.updatedAt)} 기준 스냅샷` : mode === 'live' && !JOB_LIVE.includes(j.status) && j.status !== 'user_control' ? '지금은 움직이지 않아요 · 마지막 화면' : `최근 갱신 ${ago(j.updatedAt)}`}</span>
          </div>
          {j.status === 'user_control' && <Note tone="info" icon={Hand}>직접 바꾼 항목은 작업 기록에 남아요. [에이전트에게 돌려주기]를 누르면 {AGENTS[j.agent].name}가 바뀐 화면을 다시 확인한 뒤 이어서 진행해요.</Note>}
          {j.pauseReq && <Note tone="info" icon={j.takeReq ? Hand : Pause}>{j.takeReq ? '직접 제어를 요청했어요. 지금 하는 단계를 마치면 안전한 지점에서 화면을 넘겨드려요.' : '일시정지를 요청했어요. 지금 하는 단계를 마치면 안전한 지점에서 멈춰요.'} (요청: {fmtTime(j.log.filter((l) => l.s === 'user').slice(-1)[0]?.at)} · 적용 전)</Note>}
        </div>
        <aside className="wd-side">
          <section>
            <h3>업무 정보</h3>
            <dl className="wd-kv">
              <dt>업체 · 제품</dt><dd>{pr ? `${pr.brand} · ${pr.product}` : '단독 업무'}</dd>
              <dt>크레딧</dt><dd>{creditLine(j)}</dd>
              <dt>목표</dt><dd>{j.goal}</dd>
              <dt>상태</dt><dd><StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} /> <span className="c2">{jobLine(j)}</span></dd>
              <dt>완료 조건</dt><dd>{j.doneWhen}</dd>
              <dt>진행</dt><dd><span className="wd-prog"><i style={{ width: `${Math.round((j.step / j.stepsN) * 100)}%` }} /></span>{j.step}/{j.stepsN}단계</dd>
              {deps.length > 0 && <><dt>선행 업무</dt><dd>{deps.map((x) => <span key={x.id} className="wd-dep"><AgentAvatar id={x.agent} size={18} />{x.title} · {st && JOB_STATUS[x.status].label}</span>)}</dd></>}
              <dt>도구</dt><dd>{JOB_SCRIPTS[j.key]?.apiOnly && apiPluginOf(j) ? `${PLUGIN_BY[apiPluginOf(j)].name} API 연동 · ADMAX 화면 없는 업무` : `ADMAX ${TOOLS[j.tool].name} · ${j.tab} 탭${!canLive ? ' · 화면 없는 업무' : ''}`}</dd>
            </dl>
          </section>
          <PluginSection j={j} pr={pr} />
          <section>
            <h3>작업 기록</h3>
            <ol className="wd-log">
              {j.log.slice().reverse().slice(0, 14).map((l, i) => { const I = LOG_ICON[l.s] || CircleCheck; return <li key={i} className={`lg-${l.s}`}><I aria-hidden="true" /><span className="grow">{l.t}</span><time>{fmtTime(l.at)}</time></li>; })}
            </ol>
          </section>
          <section>
            <h3>사용 자료 · 근거 · 결과물</h3>
            {(j.evidence?.length || j.artifacts?.length || j.edits?.length) ? (
              <ul className="wd-arts">
                {(j.evidence || []).map((e, i) => <li key={`e${i}`}><Info aria-hidden="true" /><span>{e}</span></li>)}
                {(j.artifacts || []).map((a, i) => { const I = ART_ICON[a.k] || FileText; return <li key={`a${i}`} className="is-art"><I aria-hidden="true" /><span><b>{a.label}</b>{a.sub && ` · ${a.sub}`}</span></li>; })}
                {(j.edits || []).map((e, i) => <li key={`u${i}`} className="is-user"><Hand aria-hidden="true" /><span>직접 변경 · {e.label}</span></li>)}
              </ul>
            ) : <p className="t-cap c3" style={{ margin: 0 }}>업무를 마치면 결과물이 여기에 정리돼요.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}

// 채팅 옆 패널로 보는 에이전트 업무 — 실행 중 · 확인 필요는 실제 화면 카드로, 대기 · 완료는 짧은 목록으로 보여 줘요
const PANEL_TABS = [['running', '실행 중'], ['ask', '확인 필요'], ['waiting', '대기'], ['done', '완료']];
export function AgentWorkPanel() {
  const { state, actions } = useStore();
  useTick(1000);
  const all = Object.values(state.jobs || {}).filter((j) => j.status !== 'planning');
  const g = (j) => (groupOf(j.status) === 'ended' ? 'done' : groupOf(j.status));
  const cnt = (k) => all.filter((j) => g(j) === k).length;
  const first = PANEL_TABS.find(([k]) => cnt(k) > 0)?.[0] || 'running';
  const [tab, setTab] = useState(first);
  const list = all.filter((j) => g(j) === tab).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const cards = tab === 'running' || tab === 'ask';
  const shown = cards ? list : list.slice(0, 40);
  const plan = planOf(state);
  const open = (j) => actions.openWork({ projectId: j.projectId, jobId: j.id });
  return (
    <>
      <div className="panel-h">
        <div className="ttl"><MonitorPlay aria-hidden="true" /><span>에이전트 업무</span></div>
        <Button size="sm" variant="ghost" icon={Maximize2} onClick={() => actions.openWork({})}>전체 화면</Button>
        <IconButton icon={X} label="패널 닫기" onClick={actions.closePanel} />
      </div>
      <div className="awp-tabs">
        <Seg label="업무 상태" value={tab} onChange={setTab} options={PANEL_TABS.map(([k, l]) => ({ id: k, label: l, count: cnt(k) }))} />
        <p className="t-cap c3">{plan.name} 플랜 · 에이전트마다 동시에 {plan.slots}개까지</p>
      </div>
      <div className="panel-b awp-b">
        {all.length === 0 ? (
          <div className="awp-empty">
            <b>아직 에이전트에게 맡긴 업무가 없어요</b>
            <p>채팅에서 업무를 맡기면 에이전트들이 일하는 화면이 여기에 바로 보여요.</p>
            <Button size="sm" variant="secondary" icon={MessageSquare} onClick={() => { actions.closePanel(); actions.goChat(); }}>채팅에서 맡기기</Button>
          </div>
        ) : shown.length === 0 ? (
          <p className="conv-empty" style={{ padding: 24 }}>{{ running: '지금 실행 중인 업무가 없어요.', ask: '확인이 필요한 업무가 없어요.', waiting: '기다리는 업무가 없어요.', done: '끝난 업무가 없어요.' }[tab]}</p>
        ) : cards ? (
          <div className="awp-cards">{shown.map((j) => <JobCard key={j.id} j={j} />)}</div>
        ) : (
          <ul className="awp-list">
            {shown.map((j) => {
              const pr = j.projectId && state.projects[j.projectId];
              return (
                <li key={j.id} style={agentVars(j.agent)}>
                  <button type="button" onClick={() => open(j)}>
                    <AgentAvatar id={j.agent} size={30} />
                    <span className="grow"><b className="ellipsis">{j.title}</b><span className="ellipsis"><em className="agn">{AGENTS[j.agent].name}</em> · {pr ? pr.title : j.driven ? '대화 요청' : '단독 업무'}</span><span className="ellipsis awp-act">{jobLine(j)}</span></span>
                    <span className="awp-r"><StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} /><time className="t-cap c3">{ago(j.updatedAt)}</time></span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!cards && list.length > shown.length && <p className="t-cap c3" style={{ padding: '0 16px 16px' }}>최근 {shown.length}개만 보여 줘요 · 전체 화면에서 모두 볼 수 있어요</p>}
      </div>
    </>
  );
}

export function WorkMonitor() {
  const { state, actions } = useStore();
  const waitOf = (a) => Object.values(state.jobs || {}).filter((j) => j.agent === a && j.status === 'queued').length;
  const bp = useBreakpoint();
  useTick(1000);
  const batch = state.workBatch && state.batches?.[state.workBatch];
  const batchPids = batch ? batch.items.map((it) => it.projectId).filter(Boolean) : null;
  const [wsF, setWsF] = useState('all');
  const projects = Object.values(state.projects || {}).filter((p) => Object.keys(p.jobs || {}).length && (!batchPids || batchPids.includes(p.id)) && (wsF === 'all' || p.wsId === wsF)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const pid = state.workProject && state.projects[state.workProject] ? state.workProject : 'all';
  const [filter, setFilter] = useState('all');
  const [agent, setAgent] = useState('all');
  const [view, setViewS] = useState(() => loadView() || 'flow');
  const setView = (v) => { setViewS(v); try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* noop */ } };
  // 프로젝트 · 채팅 · 최근 업무에서 '에이전트 업무 확인'으로 오면 그 프로젝트의 플로우를 보여 줘요
  useEffect(() => { if (state.workViewReq?.v) setViewS(state.workViewReq.v); }, [state.workViewReq?.n]);
  const pworks = pid !== 'all' ? worksOfProject(state, pid) : [];
  const wid = pworks.some((w) => w.id === state.workWork) ? state.workWork : (pworks.find((w) => w.id === `w_p_${pid}` || (state.projects[pid]?.batchId && w.id === `w_b_${state.projects[pid].batchId}`)) || pworks.slice().sort((a, b) => ['ask', 'failed', 'running', 'waiting', 'paused', 'done', 'stopped'].indexOf(a.st) - ['ask', 'failed', 'running', 'waiting', 'paused', 'done', 'stopped'].indexOf(b.st))[0])?.id || null;
  const inScope = (j) => (pid === 'all' ? (!batchPids || batchPids.includes(j.projectId)) && (wsF === 'all' || state.projects[j.projectId]?.wsId === wsF) : j.projectId === pid);
  const allJobs = Object.values(state.jobs || {}).filter((j) => j.status !== 'planning' && inScope(j));
  const wsList = WORKSPACES.filter((w) => Object.values(state.projects || {}).some((p) => p.wsId === w.id));
  const job = state.workJob && state.jobs[state.workJob];
  const pageRef = useRef(null);
  useLayoutEffect(() => { pageRef.current?.scrollTo(0, 0); }, [state.workJob]);
  if (job) return <div className="page work" ref={pageRef}><div className="page-in"><JobDetail j={job} /></div></div>;
  const c = countJobs(allJobs);
  const FIL = { all: () => true, running: (j) => groupOf(j.status) === 'running', ask: (j) => groupOf(j.status) === 'ask', waiting: (j) => groupOf(j.status) === 'waiting', done: (j) => ['done', 'ended'].includes(groupOf(j.status)) };
  const pr = pid !== 'all' && state.projects[pid];
  const list = allJobs.filter(FIL[filter]).filter((j) => agent === 'all' || j.agent === agent)
    .sort((a, b) => { const r = (x) => ['running', 'ask', 'waiting', 'done', 'ended'].indexOf(groupOf(x.status)); return r(a) - r(b) || (a.updatedAt < b.updatedAt ? 1 : -1); });
  const agents = WORK_ORDER.filter((a) => allJobs.some((j) => j.agent === a));
  const back = () => (batch?.msgId ? actions.openConv(batch.convId, { msgId: batch.msgId }) : pr?.progressMsgId ? actions.openConv(pr.convId, { msgId: pr.progressMsgId }) : pr?.batchId && state.batches?.[pr.batchId]?.msgId ? actions.openConv(pr.convId, { msgId: state.batches[pr.batchId].msgId }) : actions.goChat());
  return (
    <div className="page work" ref={pageRef}>
      <div className="page-in">
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={back} className="wk-back">대화로 돌아가기</Button>
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">에이전트 업무</h1>
            <p>에이전트들이 어떻게 협업하고 있는지 확인해 보세요. 필요한 경우 업무를 멈추거나 직접 제어할 수 있어요.</p>
          </div>
          {Object.keys(state.projects || {}).length > 0 && (
            <div className="wk-filters">
              {wsList.length > 1 && (
                <label className="wk-proj">
                  <span className="t-cap c3">업체</span>
                  <select className="select" value={wsF} onChange={(e) => { setWsF(e.target.value); if (pid !== 'all') actions.openWork({ projectId: null }); }}>
                    <option value="all">전체 업체</option>
                    {wsList.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </label>
              )}
              <label className="wk-proj">
                <span className="t-cap c3">프로젝트</span>
                <select className="select" value={pid} onChange={(e) => actions.openWork({ projectId: e.target.value === 'all' ? null : e.target.value })}>
                  <option value="all">{batch ? '이 요청의 전체 프로젝트' : '전체 프로젝트'}</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.brand} · {p.product}</option>)}
                </select>
              </label>
              {pid !== 'all' && pworks.length > 0 && (
                <label className="wk-proj">
                  <span className="t-cap c3">상위 업무</span>
                  <select className="select" value={wid || ''} onChange={(e) => actions.openWork({ projectId: pid, workId: e.target.value })}>
                    {pworks.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
        {batch && (
          <div className="wk-scope">
            <span className="wk-scope-t"><FolderKanban aria-hidden="true" />요청 묶음 · {new Set(batch.items.map((it) => it.wsId).filter(Boolean)).size}개 업체 · 프로젝트 {batchPids.length}개<span className="c3"> · “{batch.request.length > 28 ? `${batch.request.slice(0, 28)}…` : batch.request}”</span></span>
            <Button size="sm" variant="ghost" icon={X} onClick={() => actions.openWork({ batchId: null, projectId: null })}>전체 업무 보기</Button>
          </div>
        )}
        {allJobs.length === 0 ? (
          <Empty title="아직 에이전트에게 맡긴 업무가 없어요" desc="소재 제작부터 광고 세팅까지 맡기면, 에이전트가 나눠서 진행하는 모습을 여기서 볼 수 있어요." actions={<Button variant="primary" icon={MessageSquare} onClick={() => actions.send(PROJECT_PROMPT)}>신제품 광고 준비 맡기기</Button>} />
        ) : (
          <>
            <div className="wk-plan">
              <CountLine c={c} />
              <span className="grow" />
              <span className="wk-plan-t"><b>{planOf(state).name} 플랜</b> · {fmtCr(creditAvail(state.bill))} 크레딧 · 전체 실행 {Object.values(state.jobs || {}).filter((x) => occupies(x) && !x.driven).length}/{planOf(state).total}</span>
              <Button size="sm" variant="ghost" onClick={() => actions.openBilling({ tab: 'plan' })}>플랜 및 사용량 관리</Button>
            </div>
            <div className="wk-bar">
              <Seg label="업무 상태" value={filter} onChange={setFilter} options={[{ id: 'all', label: '전체', count: allJobs.length }, { id: 'running', label: '실행 중', count: c.running }, { id: 'ask', label: '확인 필요', count: c.ask }, { id: 'waiting', label: '대기', count: c.waiting }, { id: 'done', label: '완료', count: c.done + c.ended }]} />
              <span className="grow" />
              <div className="wk-ag" role="group" aria-label="에이전트">
                <button type="button" aria-pressed={agent === 'all'} onClick={() => setAgent('all')}>전체</button>
                {agents.map((a) => <button key={a} type="button" style={agentVars(a)} aria-pressed={agent === a} onClick={() => setAgent(a)} aria-label={`${AGENTS[a].name} · 동시 실행 ${busyOf(state, a)}/${planOf(state).slots}${waitOf(a) ? ` · 대기 ${waitOf(a)}` : ''}`}><AgentAvatar id={a} size={18} />{AGENTS[a].name}<Slots agent={a} used={busyOf(state, a)} cap={planOf(state).slots} size="xs" />{waitOf(a) > 0 && <span className="wk-wait">+{waitOf(a)}</span>}</button>)}
              </div>
              <Seg label="보기 방식" value={view} onChange={setView} options={[{ id: 'flow', label: '플로우', icon: Workflow }, { id: 'grid', label: '그리드', icon: LayoutGrid }, { id: 'list', label: '목록', icon: List }]} />
            </div>
            {view === 'flow' ? (
              pid === 'all' ? (
                <>
                  <p className="t-cap c3 fp-note">프로젝트별 진행 현황이에요 · 카드를 누르면 그 프로젝트의 과업 플로우를 볼 수 있어요</p>
                  <FlowProjects projects={projects} onOpen={(id, w) => actions.openWork({ projectId: id, workId: w || null })} />
                </>
              ) : <FlowArea pid={pid} workId={wid} agentF={agent} statusKey={filter} />
            ) : list.length === 0 ? <Empty small title="조건에 맞는 업무가 없어요" desc="상태나 에이전트 필터를 바꿔 보세요." /> : (
              <div className={view === 'list' && bp !== 'mobile' ? 'jc-list' : 'jc-grid'}>
                {list.map((j) => <JobCard key={j.id} j={j} list={view === 'list' && bp !== 'mobile'} />)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function stopJobText(state, id) {
  const j = state.jobs[id];
  if (!j) return '';
  if (j.driven) return `대화로 맡긴 '${j.title}' 업무를 취소해요. 대화의 업무 카드도 함께 취소되고, 이미 끝난 단계는 되돌리지 않아요.`;
  const deps = dependents(state, j);
  return `${iga(j.agent)} 하던 '${j.title}' 업무를 멈춰요. 이미 끝난 작업과 결과물은 되돌리지 않고 그대로 남아요.${deps.length ? ` 이 업무를 기다리는 ${deps.map((x) => `'${x.title}'`).join(', ')}도 시작하지 않아요.` : ''} 광고 계정에는 아무것도 바뀌지 않아요.`;
}
