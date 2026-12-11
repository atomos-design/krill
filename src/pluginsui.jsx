// 플러그인 화면 — 에이전트가 쓰는 업무 도구를 연결 · 관리해요 (모두 Mock 시뮬레이션)
import React, { useEffect, useMemo, useState } from 'react';
import { Puzzle, Search, X, Link2, Link2Off, Info, Eye, PenSquare, Zap, CircleCheck, CircleAlert, TriangleAlert, RotateCcw, Plus, Lock, Building2, Users, UserRound, Clock, ArrowRight, FolderKanban, LoaderCircle, FileText, Send, Database, BarChart3 as BarChart } from 'lucide-react';
import { G, useStore, ownerOf } from './store.jsx';
import { Button, IconButton, Tabs, Modal, Note, Empty, useBreakpoint } from './ui.jsx';
import { PanelHeader } from './draft.jsx';
import { AgentAvatar, ago as agoShort } from './agents.jsx';
import { AGENTS } from './team.js';
import { WORKSPACES, wsById } from './workspaces.js';
import { PLUGINS, PLUGIN_BY, PLUGIN_CATS, PERM_META, PERM_ORDER, SCOPE_META, connsOf, usableConn, canUse, pluginStatus, scopeLabel, pj } from './plugins.js';
import { fmtDateTime, fmtTime, fmtShort, josa, parseDay } from './utils.js';

// 사용 시각: 한 시간 안은 'n분 전', 오늘은 시각, 일주일 안은 'n일 전', 그 전은 날짜
function ago(at) {
  if (!at) return '';
  const d = parseDay(at);
  const s = (Date.now() - d) / 1000;
  if (s < 3600) return agoShort(at);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return `오늘 ${fmtTime(at)}`;
  const days = Math.max(1, Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 86400000));
  return days < 7 ? `${days}일 전` : fmtShort(at);
}

const PERM_ICON = { read: Eye, write: PenSquare, exec: Zap };
const SCOPE_ICON = { personal: UserRound, team: Users, ws: Building2 };
const agName = (id) => AGENTS[id]?.name || id;
const agIga = (id) => { const a = AGENTS[id]; const k = a?.ko || a?.name || ''; return `${a?.name || id}${josa(k, '이', '가').slice(k.length)}`; };

export function PluginMark({ id, size = 40 }) {
  const p = PLUGIN_BY[id];
  if (!p) return null;
  if (p.logo) return <span className={`pl-mark has-img ${p.logoFit === 'cover' ? 'is-cover' : ''}`} style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), background: p.logoBg || '#fff' }} aria-hidden="true"><img src={p.logo} alt="" draggable="false" /></span>;
  return <span className="pl-mark" aria-hidden="true" style={{ width: size, height: size, background: p.bg, color: p.ink, fontSize: Math.round(size * (p.mono.length > 2 ? 0.28 : 0.36)), borderRadius: Math.round(size * 0.28) }}>{p.mono}</span>;
}

// 연결 상태 요약 — '팀 공용' · '업체 2곳' · '연결 오류'
function connSummary(plug, id) {
  const list = connsOf(plug, id);
  if (!list.length) return null;
  const parts = [];
  if (list.some((c) => c.scope === 'team')) parts.push('팀 공용');
  const ws = list.filter((c) => c.scope === 'ws');
  if (ws.length) parts.push(ws.length === 1 ? `${wsById(ws[0].wsId)?.name || '업체'} 전용` : `업체 ${ws.length}곳`);
  if (list.some((c) => c.scope === 'personal')) parts.push('개인용');
  return parts.join(' · ');
}
export function PlugBadge({ plug, id }) {
  const st = pluginStatus(plug, id);
  if (st === 'none') return <span className="badge b-neutral"><Link2Off aria-hidden="true" />연결 안 됨</span>;
  if (st === 'error') return <span className="badge b-warning"><CircleAlert aria-hidden="true" />연결 오류</span>;
  return <span className="badge b-success"><CircleCheck aria-hidden="true" />연결됨</span>;
}

const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, '');
const matchQ = (p, q) => {
  const n = norm(q);
  if (!n) return true;
  return [p.name, p.cat, p.purpose, p.desc, ...p.tasks, ...Object.keys(p.agents).map(agName)].some((x) => norm(x).includes(n)) || p.re.test(q);
};

export function PluginsPage() {
  const { state, actions } = useStore();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const plug = state.plug;
  const isOn = (id) => connsOf(plug, id).length > 0;
  const nOn = PLUGINS.filter((p) => isOn(p.id)).length;
  const base = PLUGINS.filter((p) => tab === 'all' || isOn(p.id));
  const list = base.filter((p) => (cat === 'all' || p.cat === cat) && matchQ(p, q));
  const catCount = (c) => base.filter((p) => (c === 'all' || p.cat === c) && matchQ(p, q)).length;
  const reset = () => { setQ(''); setCat('all'); };
  return (
    <div className="page">
      <div className="page-in pl-page">
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">플러그인</h1>
            <p>자주 사용하는 서비스를 연결해 에이전트의 업무 범위를 넓혀 보세요. 연결된 서비스는 필요한 업무에 맞춰 에이전트가 알아서 활용해요.</p>
          </div>
        </div>
        <AtmsBanner />
        <Tabs label="플러그인 보기" value={tab} onChange={setTab} tabs={[{ id: 'all', label: '전체 플러그인', count: PLUGINS.length }, { id: 'on', label: '연결된 플러그인', count: nOn }]} />
        <div className="toolbar pl-tools">
          <div className="input-icon search">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="서비스 이름, 하는 일로 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="플러그인 검색" />
            {q && <span className="clear"><IconButton icon={X} label="검색어 지우기" size="sm" tip={false} onClick={() => setQ('')} /></span>}
          </div>
        </div>
        <div className="pl-cats" role="group" aria-label="카테고리">
          {['all', ...PLUGIN_CATS].map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c === 'all' ? '전체' : c}<span className="pl-cn">{catCount(c)}</span></button>
          ))}
        </div>
        {list.length ? (
          <div className="pl-grid">
            {list.map((p) => <PluginCard key={p.id} p={p} />)}
          </div>
        ) : tab === 'on' && !nOn ? (
          <div className="pl-empty"><Empty small title="아직 연결된 플러그인이 없어요" desc="서비스를 연결하면 필요한 업무에서 에이전트가 알아서 활용해요." actions={<Button variant="primary" onClick={() => setTab('all')}>전체 플러그인 보기</Button>} /></div>
        ) : (
          <div className="pl-empty"><Empty small title={q ? `'${q}'에 맞는 플러그인이 없어요` : '이 카테고리에 맞는 플러그인이 없어요'} desc="검색어나 카테고리를 바꿔 보세요." actions={<Button variant="secondary" icon={RotateCcw} onClick={reset}>검색 초기화</Button>} /></div>
        )}
        <p className="pl-foot">새 플러그인은 계속 추가돼요.</p>
      </div>
    </div>
  );
}

// ATMS 배너 — ATOMOS의 광고 성과 플랫폼을 소개하고 바로 연결 · 관리로 이어져요
function AtmsBanner() {
  const { state, actions } = useStore();
  const on = connsOf(state.plug, 'atms').length > 0;
  const sum = connSummary(state.plug, 'atms');
  const ags = ['cloud', 'block', 'shield', 'scout'];
  return (
    <section className="atms-bn" aria-labelledby="atms-bn-t">
      <div className="atms-bn-main">
        <span className="atms-bn-tag">ATOMOS 추천 플러그인</span>
        <h2 id="atms-bn-t">ATMS 데이터로 에이전트가 더 정확하게 일해요</h2>
        <p>ATOMOS의 광고 성과와 위닝 소재 데이터를 연결하면 Cloud는 전략 근거를, Block은 잘 된 세팅값을, Shield는 정책 반려 이력을 바로 참고해요.</p>
        <div className="atms-bn-f">
          {on
            ? <Button variant="secondary" onClick={() => actions.openPlugin('atms')}>연결 관리</Button>
            : <Button variant="secondary" icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: 'atms' })}>ATMS 연결하기</Button>}
          <span className="atms-bn-st">{on ? <><CircleCheck aria-hidden="true" />{sum}으로 연결됨</> : '연결하면 다음 업무부터 바로 활용해요'}</span>
        </div>
      </div>
      <div className="atms-bn-side" aria-hidden="true">
        <span className="atms-bn-mark"><PluginMark id="atms" size={44} /><b>ATMS</b></span>
        <ul>
          <li><BarChart aria-hidden="true" />위닝 소재 TOP 5</li>
          <li><Database aria-hidden="true" />카테고리 평균 ROAS</li>
          <li><FileText aria-hidden="true" />세팅 · 반려 이력</li>
        </ul>
        <span className="atms-bn-ags">{ags.map((a) => <AgentAvatar key={a} id={a} size={26} />)}<em>{ags.map(agName).join(' · ')}</em></span>
      </div>
    </section>
  );
}

function PluginCard({ p }) {
  const { state, actions } = useStore();
  const st = pluginStatus(state.plug, p.id);
  const sum = connSummary(state.plug, p.id);
  const ags = Object.keys(p.agents);
  return (
    <article className={`pl-card ${st !== 'none' ? 'is-on' : ''}`} aria-labelledby={`pl-${p.id}`}>
      <div className="pl-card-h">
        <PluginMark id={p.id} size={44} />
        <span className="grow">
          <button type="button" className="pl-card-t" id={`pl-${p.id}`} onClick={() => actions.openPlugin(p.id)}>{p.name}</button>
          <span className="pl-card-c">{p.cat}{sum ? <em> · {sum}</em> : null}</span>
        </span>
        {st !== 'none' && <PlugBadge plug={state.plug} id={p.id} />}
      </div>
      <p className="pl-card-d">{p.purpose}</p>
      <div className="pl-card-f">
        <span className="pl-ags" role="img" aria-label={`활용 에이전트 ${ags.map(agName).join(', ')}`}>
          {ags.map((a) => <AgentAvatar key={a} id={a} size={26} />)}
        </span>
        <span className="pl-ags-n">{ags.map(agName).join(' · ')}</span>
        <span className="grow" />
        {st === 'none'
          ? <Button size="sm" variant="primary" icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: p.id })}>연결하기</Button>
          : <Button size="sm" variant="secondary" onClick={() => actions.openPlugin(p.id)}>연결 관리</Button>}
      </div>
    </article>
  );
}

// ---------- 상세 · 연결 관리 (오른쪽 패널) ----------
export function PluginPanel({ pluginId }) {
  const { state, actions } = useStore();
  const p = PLUGIN_BY[pluginId];
  if (!p) return null;
  const plug = state.plug;
  const conns = connsOf(plug, p.id);
  const uses = (plug.uses || []).filter((u) => u.pluginId === p.id);
  // 활용 중인 프로젝트: 이 플러그인을 쓴 프로젝트 + 지금 진행 중인 업무
  const projMap = new Map();
  uses.forEach((u) => {
    const pr = u.projectId && state.projects?.[u.projectId];
    const key = pr ? pr.id : u.projectTitle;
    if (!key || projMap.has(key)) return;
    projMap.set(key, { id: pr?.id || null, title: pr?.title || u.projectTitle, ws: wsById(pr?.wsId || u.wsId)?.name, at: u.at, live: pr ? !['stopped', 'failed'].includes(pr.status) : false });
  });
  const projects = [...projMap.values()].slice(0, 6);
  return (
    <>
      <PanelHeader title={p.name} icon={Puzzle} onClose={actions.closePanel} />
      <div className="panel-b pl-pnl">
        <div className="psec">
          <div className="pl-pnl-h">
            <PluginMark id={p.id} size={52} />
            <span className="grow"><b>{p.name}</b><span>{p.cat}</span></span>
            <PlugBadge plug={plug} id={p.id} />
          </div>
          <p className="pl-pnl-d">{p.desc}</p>
        </div>
        <div className="psec">
          <h3 className="pl-h3">KRILL에서 할 수 있는 업무</h3>
          <ul className="pl-tasks">{p.tasks.map((t) => <li key={t}><CircleCheck aria-hidden="true" />{t}</li>)}</ul>
        </div>
        <div className="psec">
          <h3 className="pl-h3">활용하는 에이전트</h3>
          <ul className="pl-agl">
            {Object.entries(p.agents).map(([a, t]) => <li key={a}><AgentAvatar id={a} size={30} /><span className="grow"><b>{agName(a)}</b><span>{t}</span></span></li>)}
          </ul>
          <p className="t-cap c3" style={{ margin: '8px 0 0' }}>어떤 에이전트가 언제 쓸지는 KRILL이 업무 목적에 맞춰 정해요.</p>
        </div>
        <div className="psec">
          <h3 className="pl-h3">필요한 접근 권한</h3>
          <ul className="pl-perms">
            {PERM_ORDER.map((k) => {
              const I = PERM_ICON[k];
              const ok = p.perms.includes(k);
              return <li key={k} className={ok ? '' : 'is-off'}><I aria-hidden="true" /><span className="grow"><b>{PERM_META[k].label}</b><span>{ok ? PERM_META[k].desc : '이 서비스에서는 쓰지 않아요'}</span></span>{ok && k === 'read' && <span className="t-cap c3">필수</span>}</li>;
            })}
          </ul>
          <p className="t-cap c3" style={{ margin: '8px 0 0' }}>승인하지 않은 권한은 에이전트가 쓰지 않아요. 새 권한이 필요하면 채팅에서 먼저 여쭤봐요.</p>
        </div>
        <div className="psec">
          <div className="psec-h"><h3>연결된 계정 <span className="t-cap c3">{conns.length}개</span></h3></div>
          {!conns.length ? (
            <div className="pl-none">
              <p className="c2" style={{ margin: '0 0 12px' }}>아직 연결하지 않았어요. 연결하면 {Object.keys(p.agents).map(agName).join(' · ')}의 업무에 바로 쓸 수 있어요.</p>
              <Button variant="primary" block icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: p.id })}>연결하기</Button>
            </div>
          ) : (
            <>
              <div className="pl-conns">{conns.map((c) => <ConnCard key={c.id} c={c} p={p} />)}</div>
              <Button size="sm" variant="secondary" icon={Plus} style={{ marginTop: 10 }} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: p.id, more: true })}>다른 계정 연결</Button>
              <p className="t-cap c3" style={{ margin: '8px 0 0' }}>업체마다 다른 계정을 연결할 수 있어요. 업체 전용 계정은 그 업체의 프로젝트에서만 써요.</p>
            </>
          )}
        </div>
        <div className="psec">
          <h3 className="pl-h3">활용 중인 프로젝트</h3>
          {projects.length ? (
            <ul className="pl-projs">
              {projects.map((x) => (
                <li key={x.id || x.title}>
                  <FolderKanban aria-hidden="true" />
                  <span className="grow">{x.id ? <button type="button" className="mp-link" onClick={() => actions.openProject(x.id)}>{x.title}</button> : <b>{x.title}</b>}<span>{x.ws ? `${x.ws} · ` : ''}마지막 사용 {ago(x.at)}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="t-cap c3" style={{ margin: 0 }}>아직 이 플러그인을 쓴 프로젝트가 없어요.</p>}
        </div>
        <div className="psec">
          <h3 className="pl-h3">사용 이력</h3>
          {uses.length ? (
            <ol className="pl-uses">
              {uses.slice(0, 10).map((u) => {
                const c = plug.conns[u.connId];
                return (
                  <li key={u.id}>
                    <AgentAvatar id={u.agent} size={24} />
                    <span className="grow"><b>{agName(u.agent)} · {u.act}</b><span>{u.projectTitle || '단독 업무'} · {PERM_META[u.perm]?.label}{c ? ` · ${scopeLabel(c, wsById(c.wsId)?.name)}` : ' · 해제된 계정'}{u.sent ? ' · 발송' : ''}</span></span>
                    <time>{ago(u.at)}</time>
                  </li>
                );
              })}
            </ol>
          ) : <p className="t-cap c3" style={{ margin: 0 }}>아직 사용 기록이 없어요. 에이전트가 쓰면 여기에 남아요.</p>}
        </div>
      </div>
    </>
  );
}

const scopeValue = (c) => (c.scope === 'ws' ? `ws:${c.wsId}` : c.scope);
function ConnCard({ c, p }) {
  const { state, actions } = useStore();
  const ws = c.wsId && wsById(c.wsId);
  const SI = SCOPE_ICON[c.scope] || Users;
  const taken = (v) => connsOf(state.plug, p.id).some((x) => x.id !== c.id && scopeValue(x) === v);
  const changeScope = (v) => {
    const [scope, wsId] = v.startsWith('ws:') ? ['ws', v.slice(3)] : [v, null];
    const ok = G.setPluginScope(c.id, scope, wsId);
    actions.toast(ok ? `사용 범위를 ${scope === 'ws' ? `${wsById(wsId)?.name} 전용` : SCOPE_META[scope].label}으로 바꿨어요.` : '같은 범위에 연결된 계정이 이미 있어요.', ok ? 'info' : 'warning');
  };
  return (
    <section className={`pl-conn ${c.status === 'error' ? 'is-err' : ''}`} aria-label={`${c.account} 연결`}>
      <div className="pl-conn-h">
        <SI aria-hidden="true" />
        <span className="grow"><b className="ellipsis">{c.account}</b><span>{scopeLabel(c, ws?.name)}</span></span>
        {c.status === 'error' ? <span className="badge b-warning"><CircleAlert aria-hidden="true" />연결 오류</span> : <span className="badge b-success"><CircleCheck aria-hidden="true" />연결됨</span>}
      </div>
      {c.status === 'error' && <Note tone="warning" icon={TriangleAlert}>연결 오류가 생겼어요. 에이전트가 다음에 쓸 때 자동으로 다시 연결해요. 바로 고치려면 [다시 연결]을 눌러 주세요.</Note>}
      <dl className="pl-kv">
        <dt>연결 상태</dt><dd>{c.status === 'error' ? `오류 · ${fmtDateTime(c.errorAt)}` : c.recoveredAt ? `연결됨 · ${fmtDateTime(c.recoveredAt)} 자동 복구` : '연결됨'}</dd>
        <dt>연결</dt><dd>{fmtDateTime(c.reconnectedAt || c.connectedAt)} · {state.members.find((m) => m.id === c.connectedBy)?.name || '이서연'}</dd>
        <dt>마지막 사용</dt><dd>{c.lastUsedAt ? ago(c.lastUsedAt) : '아직 사용하지 않았어요'}</dd>
        <dt><label htmlFor={`sc-${c.id}`}>사용 범위</label></dt>
        <dd>
          <select id={`sc-${c.id}`} className="select pl-sel" value={scopeValue(c)} onChange={(e) => changeScope(e.target.value)}>
            <option value="personal" disabled={taken('personal')}>개인용 · 내 업무에만</option>
            <option value="team" disabled={taken('team')}>팀 공용 · 팀원과 에이전트 모두</option>
            {WORKSPACES.map((w) => <option key={w.id} value={`ws:${w.id}`} disabled={taken(`ws:${w.id}`)}>{w.name} 전용</option>)}
          </select>
        </dd>
      </dl>
      <div className="pl-permset" role="group" aria-label="접근 권한">
        <span className="pl-permset-l">접근 권한</span>
        {p.perms.map((k) => {
          const I = PERM_ICON[k];
          const on = !!c.perms?.[k];
          return (
            <label key={k} className={`pl-tg ${on ? 'is-on' : ''} ${k === 'read' ? 'is-lock' : ''}`}>
              <input type="checkbox" checked={on} disabled={k === 'read'} onChange={(e) => { G.setPluginPerm(c.id, k, e.target.checked); actions.toast(`${PERM_META[k].label} 권한을 ${e.target.checked ? '켰어요' : '껐어요'}. ${e.target.checked ? '' : '에이전트가 이 권한이 필요한 단계는 건너뛰어요.'}`, 'info'); }} />
              <I aria-hidden="true" />{PERM_META[k].label}{k === 'read' && <Lock className="pl-lock" aria-hidden="true" />}
            </label>
          );
        })}
      </div>
      <div className="pl-conn-f">
        <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => { G.reconnectPlugin(c.id); actions.toast(`${c.account} 계정을 다시 연결했어요.`); }}>다시 연결</Button>
        <Button size="sm" variant="ghost" icon={Link2Off} onClick={() => actions.setModal({ type: 'pluginDisconnect', connId: c.id })}>연결 해제</Button>
        <span className="grow" />
        {c.status !== 'error' && <button type="button" className="btn-link pl-sim" onClick={() => { G.breakPlugin(c.id); actions.toast('연결 오류 상태로 바꿨어요. 다음에 쓸 때 자동 복구를 시도해요.', 'info'); }}>오류 상태로 보기</button>}
      </div>
    </section>
  );
}

// ---------- 연결하기 (시뮬레이션) ----------
export function PluginConnectModal({ pluginId, wsId: ws0, convId, msgId, more }) {
  const { state, actions } = useStore();
  const p = PLUGIN_BY[pluginId];
  const conns = connsOf(state.plug, pluginId);
  const freeWs = WORKSPACES.find((w) => !conns.some((c) => c.scope === 'ws' && c.wsId === w.id));
  const hasTeam = conns.some((c) => c.scope === 'team');
  const scope0 = ws0 ? 'ws' : p.scope === 'team' && !hasTeam ? 'team' : more || hasTeam ? 'ws' : p.scope === 'team' ? 'team' : 'ws';
  const [scope, setScope] = useState(scope0);
  const [wsId, setWsId] = useState(ws0 || freeWs?.id || WORKSPACES[0].id);
  const [perms, setPerms] = useState(() => Object.fromEntries(p.perms.map((k) => [k, k === 'read' || p.defaults.includes(k)])));
  const [step, setStep] = useState(1);
  const dup = conns.find((c) => c.scope === scope && (scope !== 'ws' || c.wsId === wsId) && (scope !== 'personal' || c.connectedBy === state.userId));
  const go = () => {
    setStep(2);
    setTimeout(() => {
      G.connectPlugin(pluginId, { scope, wsId: scope === 'ws' ? wsId : null, perms, by: state.userId, convId, msgId });
      actions.closeModal();
      actions.toast(`${pj(p, '을', '를')} 연결했어요.`);
    }, 1300);
  };
  const scopes = [
    { id: 'ws', label: '업체별', desc: '지정한 업체와 그 업체의 프로젝트에서만 써요' },
    { id: 'team', label: '팀 공용', desc: '권한이 있는 팀원과 에이전트가 함께 써요' },
    { id: 'personal', label: '개인용', desc: '내가 맡긴 업무에만 써요' },
  ];
  return (
    <Modal
      open
      onClose={step === 2 ? undefined : actions.closeModal}
      title={`${p.name} 연결`}
      icon={<PluginMark id={p.id} size={36} />}
      footer={step === 1 ? <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" icon={Link2} onClick={go}>{dup ? '권한 다시 적용' : '연결하기'}</Button></> : <Button variant="primary" loading>연결하는 중</Button>}
    >
      {step === 1 ? (
        <div className="stack-16 pl-cm">
          <p className="c2" style={{ margin: 0 }}>{p.desc}</p>
          <fieldset className="pl-fs">
            <legend className="field-label">사용 범위</legend>
            <div className="stack-8" role="radiogroup" aria-label="사용 범위">
              {scopes.map((o) => {
                const I = SCOPE_ICON[o.id];
                return (
                  <label key={o.id} className="opt" aria-pressed={scope === o.id}>
                    <input type="radio" name="pl-scope" checked={scope === o.id} onChange={() => setScope(o.id)} style={{ accentColor: '#17191e' }} />
                    <I className="pl-opt-i" aria-hidden="true" />
                    <span className="o-t"><b>{o.label}</b><span>{o.desc}</span></span>
                  </label>
                );
              })}
            </div>
            {scope === 'ws' && (
              <div style={{ marginTop: 10 }}>
                <label className="field-label" htmlFor="pl-ws">업체</label>
                <select id="pl-ws" className="select" value={wsId} onChange={(e) => setWsId(e.target.value)}>
                  {WORKSPACES.map((w) => <option key={w.id} value={w.id}>{w.name}{conns.some((c) => c.scope === 'ws' && c.wsId === w.id) ? ' · 이미 연결됨' : ''}</option>)}
                </select>
                <p className="t-cap c3" style={{ margin: '6px 0 0' }}>다른 업체의 프로젝트에서는 이 계정을 쓰지 않아요.</p>
              </div>
            )}
          </fieldset>
          <fieldset className="pl-fs">
            <legend className="field-label">허용할 권한</legend>
            <div className="stack-8">
              {p.perms.map((k) => {
                const I = PERM_ICON[k];
                return (
                  <label key={k} className="opt" style={k === 'read' ? { cursor: 'default' } : undefined}>
                    <input type="checkbox" checked={!!perms[k]} disabled={k === 'read'} onChange={(e) => setPerms((x) => ({ ...x, [k]: e.target.checked }))} style={{ accentColor: '#17191e' }} />
                    <I className="pl-opt-i" aria-hidden="true" />
                    <span className="o-t"><b>{PERM_META[k].label}{k === 'read' ? ' (필수)' : ''}</b><span>{PERM_META[k].desc}</span></span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {dup && <Note tone="info" icon={Info}>이 범위에는 {dup.account} 계정이 이미 연결돼 있어요. 연결하면 고른 권한으로 다시 적용해요.</Note>}
        </div>
      ) : (
        <div className="pl-connecting" role="status">
          <LoaderCircle className="spin" aria-hidden="true" />
          <b>{p.name} 연결하는 중</b>
          <span>{scope === 'ws' ? `${wsById(wsId)?.name} 전용` : SCOPE_META[scope].label} · {p.perms.filter((k) => perms[k]).map((k) => PERM_META[k].label).join(' · ')} 권한</span>
        </div>
      )}
    </Modal>
  );
}

export function PluginDisconnectModal({ connId }) {
  const { state, actions } = useStore();
  const c = state.plug?.conns?.[connId];
  if (!c) return null;
  const p = PLUGIN_BY[c.pluginId];
  const using = Object.values(state.jobs || {}).filter((j) => ['running', 'reviewing', 'queued'].includes(j.status) && ((j.steps || []).slice(j.step).some((s) => s.plugin === c.pluginId) || j.pluginNow === c.pluginId)).length;
  return (
    <Modal open onClose={actions.closeModal} title={`${p.name} 연결을 해제할까요?`} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="danger-solid" onClick={() => { G.disconnectPlugin(connId); actions.closeModal(); actions.toast(`${c.account} 연결을 해제했어요.`, 'info'); }}>연결 해제</Button></>}>
      <div className="stack-12">
        <p className="c2" style={{ margin: 0 }}><b>{c.account}</b> ({scopeLabel(c, wsById(c.wsId)?.name)}) 연결을 해제하면 에이전트가 이 계정을 바로 쓰지 않아요.</p>
        {using > 0 && <Note tone="warning" icon={TriangleAlert}>지금 이 플러그인을 쓰거나 쓸 예정인 업무가 {using}개 있어요. 꼭 필요한 업무만 다시 연결할 때까지 기다리고, 나머지는 연결 없이 계속 진행해요.</Note>}
        <p className="t-cap c3" style={{ margin: 0 }}>사용 이력은 남아요.</p>
      </div>
    </Modal>
  );
}

// ---------- 채팅 카드 ----------
export function PluginMsg({ m, convId }) {
  const { state, actions } = useStore();
  const p = PLUGIN_BY[m.pluginId];
  if (!p) return null;
  const pr = m.projectId && state.projects?.[m.projectId];
  const conn = m.connId && state.plug?.conns?.[m.connId];
  const pending = m.status === 'pending';
  const ws = (m.wsId && wsById(m.wsId)) || (pr?.wsId && wsById(pr.wsId));
  const reason = m.missingPerm ? `${p.name}은 연결돼 있지만 ${PERM_META[m.perm]?.label} 권한이 꺼져 있어요. ${PERM_META[m.perm]?.desc.replace(/해요$/, '하려면 필요해요')}.` : p.ask?.reason || `${p.purpose}에 필요해요.`;
  const after = p.ask?.after || Object.entries(p.agents).map(([a, t]) => `${agIga(a)} ${t}`);
  const ags = Object.keys(p.agents);
  const connect = () => {
    if (m.missingPerm) { G.grantPluginPerm(convId, m.id); actions.toast(`${p.name} ${PERM_META[m.perm].label} 권한을 켰어요.`); return; }
    actions.setModal({ type: 'pluginConnect', pluginId: p.id, wsId: m.wsId || (p.scope === 'team' ? null : pr?.wsId) || null, convId, msgId: m.id });
  };
  return (
    <div className={`mcard plc ${pending ? 'is-act' : ''}`}>
      <div className="mcard-h plc-h">
        <PluginMark id={p.id} size={34} />
        <span className="grow"><b>{m.missingPerm ? `${p.name} 권한이 필요해요` : pending ? `${p.name} 연결${m.required ? '이 필요해요' : '하기'}` : p.name}</b><span>{p.cat}{ws ? ` · ${ws.name}` : ''}{pr ? ` · ${pr.title}` : ''}</span></span>
        {m.status === 'connected' ? <span className="badge b-success"><CircleCheck aria-hidden="true" />연결됨</span> : m.status === 'skipped' ? <span className="badge b-neutral">연결하지 않음</span> : m.required ? <span className="badge b-warning"><Clock aria-hidden="true" />이 업무만 대기</span> : null}
      </div>
      <div className="mcard-b">
        <dl className="papp-kv">
          <dt>필요한 이유</dt><dd>{reason}</dd>
          <dt>연결하면</dt><dd><ul className="plc-after">{after.map((t) => <li key={t}>{t}</li>)}</ul></dd>
          <dt>활용 에이전트</dt><dd><span className="plc-ags">{ags.map((a) => <span key={a}><AgentAvatar id={a} size={20} />{agName(a)}</span>)}</span></dd>
          {pr && m.required && pending && <><dt>진행 상황</dt><dd>이 업무만 {m.missingPerm ? '권한을' : '연결을'} 기다리고, 분석 · 소재 제작 · 세팅은 계속 진행해요.</dd></>}
          {conn && <><dt>연결 계정</dt><dd>{conn.account} · {scopeLabel(conn, wsById(conn.wsId)?.name)}</dd></>}
        </dl>
      </div>
      <div className="mcard-f">
        {pending ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => G.skipPlugin(convId, m.id)}>{m.projectId ? '연결하지 않고 계속 진행하기' : '나중에 하기'}</Button>
            <span className="grow" />
            <Button size="sm" variant="primary" icon={Link2} onClick={connect}>{m.missingPerm ? '권한 켜기' : '연결하기'}</Button>
          </>
        ) : m.status === 'skipped' ? (
          <>
            <span className="t-cap c3 plc-note">{m.projectId ? '연결하지 않고 진행했어요' : '나중에 연결하기로 했어요'}</span>
            <span className="grow" />
            <Button size="sm" variant="secondary" icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: p.id, wsId: m.wsId || (p.scope === 'team' ? null : pr?.wsId) || null, convId, msgId: m.id })}>지금 연결하기</Button>
          </>
        ) : (
          <>
            <span className="t-cap c3 plc-note">{m.manual ? '필요한 업무에서 에이전트가 알아서 활용해요' : '연결 뒤 업무를 이어서 진행해요'}</span>
            <span className="grow" />
            <Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => actions.openPlugin(p.id)}>연결 관리</Button>
          </>
        )}
      </div>
    </div>
  );
}

// 채팅: 연결된 플러그인 요약
export function PluginListMsg() {
  const { state, actions } = useStore();
  const on = PLUGINS.filter((p) => connsOf(state.plug, p.id).length);
  return (
    <div className="mcard plc">
      <div className="mcard-h"><Puzzle aria-hidden="true" /><b>연결된 플러그인</b><span className="t-cap c3">{on.length}개</span></div>
      <ul className="plc-list">
        {on.map((p) => (
          <li key={p.id}><PluginMark id={p.id} size={30} /><span className="grow"><b>{p.name}</b><span>{connSummary(state.plug, p.id)}</span></span><PlugBadge plug={state.plug} id={p.id} /></li>
        ))}
        {!on.length && <li><span className="c3">아직 연결된 플러그인이 없어요.</span></li>}
      </ul>
      <div className="mcard-f"><span className="grow" /><Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => actions.nav('plugins')}>플러그인 열기</Button></div>
    </div>
  );
}

// 업체 및 제품: 이 업체 업무에서 쓰는 플러그인
export function WsPlugins({ wsId }) {
  const { state, actions } = useStore();
  const rows = PLUGINS.map((p) => ({ p, c: usableConn(state.plug, p.id, { wsId, userId: state.userId }) })).filter((x) => x.c);
  const other = Object.values(state.plug?.conns || {}).filter((c) => c.scope === 'ws' && c.wsId !== wsId && !rows.some((r) => r.p.id === c.pluginId)).length;
  return (
    <div className="mp-box">
      <div className="mp-box-h"><h3><Puzzle aria-hidden="true" />플러그인 <span className="t-cap c3">{rows.length}개</span></h3><span className="grow" /><Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => actions.nav('plugins')}>플러그인 관리</Button></div>
      {rows.length ? (
        <ul className="pl-wsl">
          {rows.map(({ p, c }) => (
            <li key={p.id}>
              <PluginMark id={p.id} size={28} />
              <span className="grow"><b>{p.name}</b><span>{c.account}</span></span>
              <span className={`pl-scope s-${c.scope}`}>{c.scope === 'ws' ? '업체 전용' : SCOPE_META[c.scope].label}</span>
            </li>
          ))}
        </ul>
      ) : <p className="c3 t-cap" style={{ margin: 0 }}>이 업체 업무에서 쓸 수 있는 플러그인이 없어요.</p>}
      <p className="t-cap c3" style={{ margin: '8px 0 0' }}>이 업체 업무에는 업체 전용 계정을 먼저 쓰고, 없으면 팀 공용 계정을 써요.{other ? ' 다른 업체 전용 계정은 쓰지 않아요.' : ''}</p>
    </div>
  );
}
