// 최근 업무 — 사이드바 목록 · 업무 상세 패널 · 전체 업무 보기
// 사용자가 Master AI에게 맡긴 요청 단위(상위 업무)로 보여 줘요. 데이터는 화면 안의 예시 데이터예요.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CircleAlert, LoaderCircle, Clock, CirclePause, CircleCheck, CircleX, Ban, Ellipsis, Pin, PinOff, Archive, ArchiveRestore, PenLine, X, ArrowLeft,
  MonitorPlay, MessageSquare, ChevronRight, ListTodo, Quote, Target, Building2, Coins, Layers, CornerDownRight, Sparkles, Check,
} from 'lucide-react';
import { G, useStore, memberOf } from './store.jsx';
import { allWorks, sidebarWorks, workById, brandLine, WORK_ST, sortWorks, jobWorkSt } from './works.js';
const CNT = [['ask', '확인 필요'], ['failed', '실패'], ['running', '실행 중'], ['waiting', '대기'], ['paused', '일시정지'], ['done', '완료'], ['stopped', '중단']];
import { AgentAvatar, jobLine } from './agents.jsx';
import { AGENTS, agentVars } from './team.js';
import { Button, IconButton, StatusBadge, JOB_STATUS, jobStatusKey, Seg, useBreakpoint } from './ui.jsx';
import { fmtTime, fmtDate, parseDay } from './utils.js';
import { fmtCr } from './billing.js';

const ST_ICON = { ask: CircleAlert, failed: CircleX, running: LoaderCircle, waiting: Clock, paused: CirclePause, done: CircleCheck, stopped: Ban };
export function WorkStIcon({ st, size }) {
  const I = ST_ICON[st] || Clock;
  return <I className={`wst-i wst-${st} ${st === 'running' ? 'spin' : ''}`} aria-hidden="true" style={size ? { width: size, height: size } : undefined} />;
}
function StPill({ st, detail }) {
  return (
    <span className={`wst-pill wst-${st}`}>
      <WorkStIcon st={st} />{WORK_ST[st]?.label}{detail && detail !== WORK_ST[st]?.label ? <><i aria-hidden="true">·</i><em>{detail}</em></> : null}
    </span>
  );
}
const whenOf = (at) => {
  if (!at) return '';
  const d = parseDay(at);
  const now = new Date();
  return d.toDateString() === now.toDateString() ? `오늘 ${fmtTime(at)}` : `${fmtDate(at.slice(0, 10))} ${fmtTime(at)}`;
};
// 업무를 열면 시작된 대화 위치로 가고, 오른쪽에 업무 상세를 보여 줘요 (확인이 필요하면 확인할 메시지로)
const openWork = (actions, w) => actions.openWorkItem(w.id, (w.st === 'ask' && w.askMsgId) || w.startMsgId);

// ---------- 더보기 메뉴 (이름 변경 · 상단 고정 · 보관) ----------
function MoreMenu({ w, onRename, label }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom > 170;
    setPos(below ? { top: r.bottom + 4, left: Math.max(8, r.right - 200) } : { bottom: window.innerHeight - r.top + 4, left: Math.max(8, r.right - 200) });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const off = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape' && !menu.current?.contains(e.target)) setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', close, true);
    setTimeout(() => menu.current?.querySelector('button')?.focus(), 0);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); window.removeEventListener('resize', close); document.removeEventListener('scroll', close, true); };
  }, [open]);
  const pick = (fn) => () => { setOpen(false); fn(); };
  const items = [
    { id: 'rename', label: '업무 이름 변경', icon: PenLine, run: onRename },
    w.pinned ? { id: 'unpin', label: '상단 고정 해제', icon: PinOff, run: () => G.workMeta(w.id, { pinned: false }) } : { id: 'pin', label: '사이드바 상단 고정', icon: Pin, run: () => G.workMeta(w.id, { pinned: true, archived: false }) },
    w.archived ? { id: 'unarchive', label: '보관 해제', icon: ArchiveRestore, sub: '사이드바에 다시 보여요', run: () => G.workMeta(w.id, { archived: false }) } : { id: 'archive', label: '업무 보관', icon: Archive, sub: '사이드바에서만 숨겨요 · 업무는 계속돼요', run: () => G.workMeta(w.id, { archived: true }) },
  ];
  return (
    <>
      <button ref={btn} type="button" className="wk-more" aria-haspopup="menu" aria-expanded={open} aria-label={label || `${w.title} 더보기`} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
        <Ellipsis aria-hidden="true" />
      </button>
      {open && pos && createPortal(
        <div ref={menu} className="menu wk-menu" role="menu" style={{ position: 'fixed', ...pos, minWidth: 200 }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus(); } }} onClick={(e) => e.stopPropagation()}>
          {items.map((it) => (
            <button key={it.id} type="button" role="menuitem" className="menu-item" onClick={pick(it.run)}>
              <it.icon aria-hidden="true" />
              <span className="grow">{it.label}{it.sub && <span className="sub">{it.sub}</span>}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

// ---------- 한 줄 ----------
function WorkRow({ w, active, onPick, compact }) {
  const { actions } = useStore();
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(w.title);
  const inp = useRef(null);
  useEffect(() => { if (edit) { setVal(w.title); setTimeout(() => { inp.current?.focus(); inp.current?.select(); }, 0); } }, [edit]);
  const save = () => { const v = val.trim(); G.workMeta(w.id, { name: v && v !== w.autoTitle ? v : '' }); setEdit(false); };
  const sub = `${brandLine(w)} · ${WORK_ST[w.st].label}`;
  return (
    <li className={`wk-li ${active ? 'is-on' : ''} ${edit ? 'is-edit' : ''}`}>
      {edit ? (
        <div className="wk-row is-edit">
          <WorkStIcon st={w.st} />
          <span className="wk-m">
            <input ref={inp} className="wk-inp" value={val} maxLength={40} aria-label="업무 이름" onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEdit(false); }} onBlur={save} />
            <span className="wk-s">Enter로 저장 · 비우면 자동 이름으로 돌아가요</span>
          </span>
        </div>
      ) : (
        <button type="button" className="wk-row" aria-current={active ? 'true' : undefined} title={`${w.title}\n${brandLine(w)} · ${WORK_ST[w.st].label}${w.detail && w.detail !== WORK_ST[w.st].label ? ` · ${w.detail}` : ''}`} onClick={() => { openWork(actions, w); onPick?.(); }}>
          <WorkStIcon st={w.st} />
          <span className="wk-m">
            <b className="wk-t">{w.title}</b>
            <span className="wk-s"><span className="ellipsis">{brandLine(w)}</span><i aria-hidden="true">·</i><em className={`wst-t wst-${w.st}`}>{WORK_ST[w.st].label}</em></span>
          </span>
          {w.pinned && <Pin className="wk-pin" aria-label="상단 고정" />}
        </button>
      )}
      {!edit && !compact && <MoreMenu w={w} onRename={() => setEdit(true)} />}
      <span className="sr-only">{sub}</span>
    </li>
  );
}

// ---------- 사이드바 · 모바일 메뉴의 최근 업무 ----------
export function RecentWorks({ onPick }) {
  const { state, actions } = useStore();
  const { shown, total } = sidebarWorks(state);
  const cur = state.panel?.type === 'workItem' ? state.panel.workId : null;
  if (!total) {
    return (
      <div className="wk-empty">
        <b>아직 맡긴 업무가 없어요.</b>
        <span>업무를 맡기면 여기에 표시돼요.</span>
      </div>
    );
  }
  return (
    <>
      {shown.length > 0 ? (
        <ul className="wk-list" aria-label="최근 업무">
          {shown.map((w) => <WorkRow key={w.id} w={w} active={cur === w.id} onPick={onPick} />)}
        </ul>
      ) : <p className="conv-empty">사이드바에 보이는 업무가 없어요.</p>}
      <button type="button" className="wk-all" onClick={() => { actions.openWorks(); onPick?.(); }}>
        <span className="grow">전체 업무 보기</span><span className="wk-all-n">{total}</span><ChevronRight aria-hidden="true" />
      </button>
    </>
  );
}

// ---------- 전체 업무 보기 ----------
const ALL_TABS = [
  { id: 'all', label: '전체', f: (w) => !w.archived },
  { id: 'ask', label: '확인 필요', f: (w) => !w.archived && ['ask', 'failed'].includes(w.st) },
  { id: 'open', label: '진행 중', f: (w) => !w.archived && ['running', 'waiting', 'paused'].includes(w.st) },
  { id: 'done', label: '완료', f: (w) => !w.archived && ['done', 'stopped'].includes(w.st) },
  { id: 'arch', label: '보관됨', f: (w) => w.archived },
];
export function WorksPanel() {
  const { state, actions } = useStore();
  const [tab, setTab] = useState('all');
  const all = allWorks(state);
  const T = ALL_TABS.find((t) => t.id === tab) || ALL_TABS[0];
  const pinned = all.filter((w) => w.pinned && T.f(w));
  const list = [...pinned, ...sortWorks(all.filter((w) => !w.pinned && T.f(w)))];
  return (
    <>
      <div className="panel-h">
        <div className="ttl"><ListTodo aria-hidden="true" /><span>전체 업무</span></div>
        <IconButton icon={X} label="패널 닫기" onClick={actions.closePanel} />
      </div>
      <div className="wkp-tabs">
        <Seg label="업무 상태" value={tab} onChange={setTab} options={ALL_TABS.map((t) => ({ id: t.id, label: t.label, count: all.filter(t.f).length }))} />
      </div>
      <div className="panel-b">
        {list.length ? (
          <ul className="wk-list wkp-list" aria-label="전체 업무">
            {list.map((w) => <WorkRow key={w.id} w={w} />)}
          </ul>
        ) : <p className="conv-empty" style={{ padding: 20 }}>{tab === 'arch' ? '보관한 업무가 없어요.' : '해당하는 업무가 없어요.'}</p>}
        <p className="t-cap c3 wkp-note">보관한 업무는 사이드바에서만 숨겨요. 업무는 계속 진행되고 기록도 그대로 남아요.</p>
      </div>
    </>
  );
}

// ---------- 업무 상세 ----------
function Sec({ icon: I, title, children, n }) {
  return (
    <section className="wkd-sec">
      <h3><I aria-hidden="true" />{title}{n != null && <span className="c3"> {n}</span>}</h3>
      {children}
    </section>
  );
}
const WAIT_NAV = { credit: ['크레딧 확인', (a) => a.openBilling({ tab: 'plan' })], account: ['광고 계정 연결', (a) => a.nav('accounts')], plugin: ['플러그인 연결', (a) => a.nav('plugins')] };
export function WorkDetailPanel({ workId }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const w = workById(state, workId);
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState('');
  const close = actions.closePanel;
  if (!w) {
    return (
      <>
        <div className="panel-h"><div className="ttl"><ListTodo aria-hidden="true" /><span>업무 상세</span></div><IconButton icon={X} label="패널 닫기" onClick={close} /></div>
        <div className="panel-b"><p className="conv-empty" style={{ padding: 20 }}>업무를 찾을 수 없어요.</p></div>
      </>
    );
  }
  const jobs = w.jobs.slice().sort((a, b) => (a.ord ?? 50) - (b.ord ?? 50) || (a.createdAt < b.createdAt ? -1 : 1));
  const doneN = jobs.filter((j) => ['done', 'partial'].includes(j.status)).length;
  const steps = !jobs.length && w.steps ? w.steps : null;
  const arts = jobs.flatMap((j) => (j.artifacts || []).map((a) => ({ ...a, agent: j.agent, jobId: j.id, projectId: j.projectId })));
  const follow = [
    ...(w.follow || []).map((j) => ({ j, wk: allWorks(state).find((x) => x.jobs.some((y) => y.id === j.id) && x.id !== w.id) })),
    ...Object.values(state.opportunities || {}).filter((o) => o.foundBy && w.jobs.some((j) => j.id === o.foundBy || j.taskId === o.foundBy) && o.jobId).map((o) => ({ j: state.jobs?.[o.jobId], wk: workById(state, `w_o_${o.id}`) })).filter((x) => x.j && !(w.follow || []).some((f) => f.id === x.j.id)),
  ];
  const cnt = jobs.reduce((a, j) => { const k = jobWorkSt(j) || 'waiting'; a[k] = (a[k] || 0) + 1; return a; }, {});
  const live = jobs.filter((j) => ['running', 'reviewing', 'user_control'].includes(j.status));
  const uniq = (xs) => xs.filter((j, i) => xs.findIndex((y) => y.agent === j.agent && y.title === j.title) === i);
  const nowLine = w.type === 'batch' ? (w.detail || WORK_ST[w.st].label) : w.st === 'running' && live.length ? `${uniq(live).slice(0, 2).map((j) => `${AGENTS[j.agent]?.name} ${j.title}`).join(' · ')}${uniq(live).length > 2 ? ` 외 ${uniq(live).length - 2}개` : ''} 진행 중` : w.st === 'done' ? `${w.detail && w.detail !== '완료' ? `${w.detail} · ` : ''}모든 업무를 마쳤어요` : w.detail || WORK_ST[w.st].label;
  const firstJob = jobs.find((j) => ['ask', 'running'].includes(j.status)) || jobs[0];
  const toBack = () => actions.openWork({ projectId: w.projectId || firstJob?.projectId || null, jobId: jobs.length === 1 ? jobs[0].id : null, batchId: w.batchId || null });
  const toChat = (msgId) => actions.openConvKeep(msgId);
  const requester = w.requestBy === 'ai' ? 'Scout' : w.requestBy === 'team' ? `${memberOf(w.fromId)?.name || '팀원'}님` : memberOf(state.userId)?.name || '나';
  const save = () => { const v = val.trim(); G.workMeta(w.id, { name: v && v !== w.autoTitle ? v : '' }); setEdit(false); };
  return (
    <>
      <div className="panel-h">
        {state.panel?.from === 'works' && <IconButton icon={ArrowLeft} label="전체 업무로" onClick={() => actions.openWorks()} />}
        <div className="ttl"><ListTodo aria-hidden="true" /><span>업무 상세</span></div>
        <MoreMenu w={w} onRename={() => { setVal(w.title); setEdit(true); }} label="업무 더보기" />
        <IconButton icon={X} label="패널 닫기" onClick={close} />
      </div>
      <div className="panel-b wkd">
        <div className="wkd-top">
          <StPill st={w.st} detail={w.detail} />
          {edit ? (
            <input className="wk-inp wkd-inp" autoFocus value={val} maxLength={40} aria-label="업무 이름" onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEdit(false); }} onBlur={save} />
          ) : <h2 className="wkd-t">{w.title}</h2>}
          <p className="t-cap c3">{brandLine(w)} · {whenOf(w.createdAt)} 시작{w.pinned ? ' · 상단 고정' : ''}{w.archived ? ' · 보관됨' : ''}</p>
          <div className="wkd-act">
            {jobs.length > 0 && <Button size="sm" variant="primary" icon={MonitorPlay} onClick={toBack}>에이전트 업무 확인</Button>}
            {(w.startMsgId || w.askMsgId) && <Button size="sm" variant="secondary" icon={MessageSquare} onClick={() => toChat(w.startMsgId || w.askMsgId)}>대화에서 보기</Button>}
          </div>
        </div>

        {w.asks.length > 0 && (
          <Sec icon={CircleAlert} title="확인이 필요한 사항" n={w.asks.length}>
            <ul className="wkd-asks">
              {w.asks.map((a, i) => {
                const nav = a.nav && WAIT_NAV[a.nav];
                return (
                  <li key={i}>
                    <span className="grow">{a.label}</span>
                    {nav ? <Button size="sm" variant="secondary" onClick={() => nav[1](actions)}>{nav[0]}</Button>
                      : a.msgId ? <Button size="sm" variant="secondary" onClick={() => toChat(a.msgId)}>확인하기</Button>
                        : a.jobId ? <Button size="sm" variant="secondary" onClick={() => actions.openWork({ projectId: a.projectId || null, jobId: a.jobId })}>확인하기</Button> : null}
                  </li>
                );
              })}
            </ul>
          </Sec>
        )}

        <Sec icon={Quote} title="최초 업무 요청">
          <div className="wkd-req">
            <p>{w.request ? (w.requestBy === 'user' ? `“${w.request}”` : w.request) : '대화에서 맡긴 업무예요.'}</p>
            <span className="t-cap c3">{requester} · {whenOf(w.requestAt)}</span>
          </div>
        </Sec>
        <Sec icon={Target} title="업무 목표"><p className="wkd-p">{w.goal}</p></Sec>
        <Sec icon={Building2} title="관련 업체 및 제품">
          <div className="wkd-chips">
            {w.brands.map((b) => <span key={`b${b}`} className="wkd-chip is-ws"><Building2 aria-hidden="true" />{b}</span>)}
            {w.products.filter((p) => !w.brands.includes(p)).map((p) => <span key={`p${p}`} className="wkd-chip">{p}</span>)}
            {!w.brands.length && !w.products.length && <span className="c3 t-cap">정해진 업체 · 제품이 없어요</span>}
          </div>
        </Sec>
        <Sec icon={LoaderCircle} title="현재 진행 상황">
          <p className="wkd-p">{nowLine}</p>
          {jobs.length > 0 && <p className="wkd-cnt">{CNT.map(([k, l]) => cnt[k] ? <span key={k} className={`wst-t wst-${k}`}>{l} {cnt[k]}</span> : null)}</p>}
          {jobs.length > 0 && (
            <div className="wkd-prog">
              <span className="wkd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={jobs.length} aria-valuenow={doneN} aria-label="에이전트 업무 진행"><i style={{ width: `${Math.round((doneN / jobs.length) * 100)}%` }} /></span>
              <span className="t-cap c3">에이전트 업무 {doneN}/{jobs.length} 완료</span>
            </div>
          )}
          {w.parts && w.parts.some((p) => !p.projectId) && (
            <ul className="wkd-parts" aria-label="확인이 필요한 항목">
              {w.parts.filter((p) => !p.projectId).map((p) => (
                <li key={p.id}>
                  <button type="button" disabled={!p.projectId} onClick={() => p.projectId && actions.openProject(p.projectId)}>
                    <WorkStIcon st={p.st} />
                    <span className="grow"><b className="ellipsis">{p.ws}{p.product ? ` · ${p.product}` : ''}</b><span className="ellipsis c3">{WORK_ST[p.st]?.label}{p.detail ? ` · ${p.detail}` : ''}</span></span>
                    {p.projectId && <ChevronRight aria-hidden="true" className="c3" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Sec>
        {w.agents.length > 0 && (
          <Sec icon={Sparkles} title="담당 에이전트">
            <div className="wkd-ags">{w.agents.map((a) => <span key={a} className="wkd-ag" style={agentVars(a)} title={AGENTS[a]?.role}><AgentAvatar id={a} size={22} />{AGENTS[a]?.name}{w.agents.length <= 2 && <span className="c3">{AGENTS[a]?.role}</span>}</span>)}</div>
          </Sec>
        )}
        <Sec icon={Layers} title="에이전트별 실행 과정" n={jobs.length || (steps ? steps.length : null)}>
          {w.parts ? (
            <div className="wkd-grps">
              {w.parts.filter((p) => p.projectId).map((p) => {
                const pj = jobs.filter((j) => j.projectId === p.projectId);
                const pri = (j) => ['ask', 'running', 'paused', 'waiting', 'failed', 'done', 'stopped'].indexOf(jobWorkSt(j) || 'waiting');
                const top = pj.slice().sort((a, b) => pri(a) - pri(b)).slice(0, 3);
                return (
                  <div key={p.id} className="wkd-grp">
                    <button type="button" className="wkd-grp-h" onClick={() => actions.openWork({ projectId: p.projectId, jobId: null, batchId: null })}>
                      <WorkStIcon st={p.st} /><b className="ellipsis grow">{p.ws} · {p.product}</b><span className="c3 t-cap">{pj.filter((j) => j.status === 'done').length}/{pj.length}</span><ChevronRight aria-hidden="true" className="c3" />
                    </button>
                    <ul className="wkd-jobs">
                      {top.map((j) => (
                        <li key={j.id} style={agentVars(j.agent)}>
                          <button type="button" onClick={() => actions.openWork({ projectId: j.projectId || null, jobId: j.id })}>
                            <AgentAvatar id={j.agent} size={22} />
                            <span className="grow"><b className="ellipsis">{j.title}</b><span className="ellipsis c3"><em className="agn">{AGENTS[j.agent]?.name}</em> · {jobLine(j)}</span></span>
                            <StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} />
                          </button>
                        </li>
                      ))}
                    </ul>
                    {pj.length > top.length && <p className="t-cap c3 wkd-more">외 {pj.length - top.length}개 · 에이전트 업무에서 모두 볼 수 있어요</p>}
                  </div>
                );
              })}
            </div>
          ) : jobs.length > 0 ? (
            <ul className="wkd-jobs">
              {jobs.map((j) => (
                <li key={j.id} style={agentVars(j.agent)}>
                  <button type="button" onClick={() => actions.openWork({ projectId: j.projectId || null, jobId: j.id })}>
                    <AgentAvatar id={j.agent} size={26} />
                    <span className="grow"><b className="ellipsis">{j.title}</b><span className="ellipsis c3"><em className="agn">{AGENTS[j.agent]?.name}</em> · {jobLine(j)}</span></span>
                    <StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} />
                  </button>
                </li>
              ))}
            </ul>
          ) : steps ? (
            <ol className="wkd-steps">{steps.map((s, i) => <li key={i} className={`s-${s.status}`}>{s.status === 'done' ? <Check aria-hidden="true" /> : <i aria-hidden="true" />}<span>{s.label}{s.detail ? <span className="c3"> · {s.detail}</span> : null}</span></li>)}</ol>
          ) : <p className="c3 t-cap">{w.type === 'handoff' ? '팀원이 넘긴 요청이에요. 수락하면 담당 에이전트가 이어서 진행해요.' : '아직 배정된 에이전트 업무가 없어요.'}</p>}
        </Sec>
        <Sec icon={CornerDownRight} title="결과물" n={arts.length}>
          {arts.length ? (
            <ul className="wkd-arts">{arts.slice(0, 8).map((a, i) => <li key={i}><AgentAvatar id={a.agent} size={20} /><span className="grow"><b className="ellipsis">{a.label}</b>{a.sub && <span className="ellipsis c3">{a.sub}</span>}</span></li>)}</ul>
          ) : <p className="c3 t-cap">{w.st === 'done' ? '결과는 대화 카드에서 확인할 수 있어요.' : '업무가 끝나면 결과물이 여기 모여요.'}</p>}
        </Sec>
        <Sec icon={Coins} title="크레딧 사용량">
          <p className="wkd-p"><b>{fmtCr(w.credit)}</b> 크레딧{w.credit === 0 ? <span className="c3"> · {w.type === 'task' ? '대화로 처리한 업무라 크레딧이 들지 않아요' : '크레딧이 드는 업무가 없어요'}</span> : <span className="c3"> · {['done', 'stopped', 'failed'].includes(w.st) ? '사용' : '예상'}</span>}</p>
        </Sec>
        <Sec icon={CornerDownRight} title="후속 업무" n={follow.length}>
          {follow.length ? (
            <ul className="wkd-jobs">
              {follow.map(({ j, wk }) => (
                <li key={j.id} style={agentVars(j.agent)}>
                  <button type="button" onClick={() => (wk ? actions.openWorkItem(wk.id, null, { keepFocus: true }) : actions.openWork({ projectId: j.projectId || null, jobId: j.id }))}>
                    <AgentAvatar id={j.agent} size={24} />
                    <span className="grow"><b className="ellipsis">{j.title}</b><span className="ellipsis c3">{j.opportunityId ? 'Scout가 찾은 일' : '이어서 맡긴 일'} · {jobLine(j)}</span></span>
                    <StatusBadge map={JOB_STATUS} status={jobStatusKey(j)} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="c3 t-cap">이어서 진행하는 업무가 없어요.</p>}
        </Sec>
        {bp !== 'desktop' && <div style={{ height: 16 }} />}
      </div>
    </>
  );
}
