// 멀티 프로젝트 UI — 업체 · 제품별 진행 카드, 광고 일괄 준비, 결과 보고, 프로젝트 목록 · 상세, 업체 및 제품.
// 업체 · 제품 · 예산은 설명을 위한 가상 데이터예요. 실제 광고 계정에 접속하거나 광고비를 집행하지 않아요.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderKanban, MonitorPlay, Link2, Radio, Ban, ChevronRight, ArrowLeft, Store, ListChecks, CircleCheck, CircleAlert, Clock, Pause, Info, Coins,
  Megaphone, Sparkles, CircleStop, Eye, Building2, Package, Wallet, ScrollText, Activity, Layers, MessageSquare, Check, ShieldCheck, Plus, LoaderCircle, Pencil, Globe, ExternalLink,
} from 'lucide-react';
import { G, MAIN, useStore, accountById, batchItemState, accountIssue, planOf, occupies, JOB_LIVE, threadOf, prefOf, campaignsOfProject } from './store.jsx';
import { CampaignList } from './campaigns.jsx';
import { HistoryView, StatusBoard, MonthCalendar, VIEW_FORMATS } from './history.jsx';
import { PlatformMark } from './brand.jsx';
import { capsOf } from './autonomy.js';
import { WORKSPACES, PRODUCTS, wsById, productById, productsOf, wsMatchesBrand, WS_CATS, normUrl } from './workspaces.js';
import { WsPlugins } from './pluginsui.jsx';
import { AGENTS, WORK_ORDER, agentVars, aiCreativesOf, CAMPAIGN_KINDS } from './team.js';
import { AgentAvatar, ago, groupOf, countJobs, CountLine, PROJECT_STATUS, jobLine, projJobs } from './agents.jsx';
import { Button, IconButton, StatusBadge, JOB_STATUS, CAMPAIGN_STATUS, Seg, Empty, Note, useBreakpoint, Dropdown, Modal } from './ui.jsx';
import { isUrl } from './utils.js';
import { workOfProject } from './works.js';
import { CreativeArt } from './thumb.jsx';
import { creativeById, OBJ_SHORT, objLabel } from './agent.js';
import { won, fmtDate, fmtTime, josa } from './utils.js';

function useTick(ms = 2000) {
  const [, setT] = useState(0);
  useEffect(() => { const t = setInterval(() => setT((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}
const coreJobs = (state, pr) => projJobs(state, pr).filter((j) => !j.opportunityId);
const campaignOf = (state, pr) => {
  const cid = pr?.draftId && state.drafts[pr.draftId]?.campaignId;
  return cid ? state.campaigns.find((c) => c.id === cid) : null;
};
const wonShort = (n) => (n >= 10000 && n % 10000 === 0 ? `${n / 10000}만 원` : won(n));
const TONE_DOT = { success: 'd-ok', warning: 'd-warn', info: 'd-run', error: 'd-err', neutral: 'd-off' };
export function Dot({ tone, label }) {
  return <span className={`mp-dot ${TONE_DOT[tone] || 'd-off'}`}><i aria-hidden="true" />{label}</span>;
}
// 프로젝트가 지금 하고 있는 일을 한 줄로
export function projectNow(state, pr) {
  if (!pr) return '';
  const js = coreJobs(state, pr);
  const live = js.filter((j) => occupies(j));
  if (pr.kind === 'ops') {
    if (live.length) return `${live.slice(0, 2).map((j) => `${AGENTS[j.agent].name} ${j.title}`).join(' · ')}${live.length > 2 ? ` 외 ${live.length - 2}개` : ''}`;
    return cpSummary(state, pr) || '캠페인이 없어요';
  }
  if (pr.status === 'live') return '광고 집행 중 · 운영 모니터링';
  if (pr.status === 'needs_approval') return pr.execMode === 'run' ? '광고 준비 완료 · 활성화 승인 대기' : '광고 준비 완료 · 일시중지 상태';
  if (live.length) return `${live.slice(0, 2).map((j) => `${AGENTS[j.agent].name} ${j.title}`).join(' · ')}${live.length > 2 ? ` 외 ${live.length - 2}개` : ''}`;
  const acct = js.find((j) => j.status === 'queued' && j.waitKind === 'account');
  if (acct) return acct.waitReason;
  const paused = js.find((j) => j.status === 'paused');
  if (paused) return `${AGENTS[paused.agent].name} '${paused.title}' 일시정지`;
  const q = js.find((j) => j.status === 'queued');
  if (q) return jobLine(q);
  return PROJECT_STATUS[pr.status]?.label || '';
}
// 프로젝트에 묶인 캠페인 요약 — '캠페인 3개 · 활성화 1 · 일시중지 2'
const CP_ORDER = ['active', 'running', 'pending', 'paused', 'draft', 'failed'];
export function cpSummary(state, pr) {
  const cps = campaignsOfProject(state, pr);
  if (!cps.length) return '';
  const by = CP_ORDER.map((k) => [k, cps.filter((c) => c.status === k).length]).filter(([, n]) => n);
  return `캠페인 ${cps.length}개 · ${by.map(([k, n]) => `${CAMPAIGN_STATUS[k].label} ${n}`).join(' · ')}`;
}
const progressOf = (state, pr) => {
  const js = coreJobs(state, pr).filter((j) => j.key !== 'block_live' && !j.driven && j.key !== 'block_more');
  return [js.filter((j) => ['done', 'partial'].includes(j.status)).length, js.length];
};
const REL_LABEL = { keep: '기존 캠페인 유지', continue: '기존 업무 이어서' };
const workLabel = (it, pr) => (it.kind === 'existing' ? REL_LABEL[it.rel] || '기존 업무 이어서' : it.kind === 'choose' ? '신규 캠페인 준비' : it.kind === 'missing' ? '제품 등록 필요' : pr?.execMode === 'run' ? '신규 캠페인 준비 · 집행' : '신규 캠페인 준비');

function groupByWs(items) {
  const order = [];
  const map = {};
  items.forEach((it) => {
    const k = it.wsId || 'none';
    if (!map[k]) { map[k] = []; order.push(k); }
    map[k].push(it);
  });
  return order.map((k) => [k, map[k]]);
}

function Progress({ n, of }) {
  const pct = of ? Math.round((n / of) * 100) : 0;
  return <span className="mp-prog" role="img" aria-label={`업무 ${of}개 중 ${n}개 완료`}><i style={{ width: `${pct}%` }} /></span>;
}

// 행 단위 행동 — 제품 고르기 · 계정 연결 · 활성화
function RowActions({ it, st, state, actions, convId, compact }) {
  if (it.kind === 'choose') {
    return (
      <div className="mp-chips" role="group" aria-label={`${it.label} 제품 고르기`}>
        {it.candidates.map((id) => <button key={id} type="button" className="mp-chip" onClick={() => G.chooseBatch(it.batchId, it.id, [id])}>{productById(id).name}</button>)}
        {it.candidates.length > 1 && <button type="button" className="mp-chip" onClick={() => G.chooseBatch(it.batchId, it.id, it.candidates)}>등록된 {it.label} 전체</button>}
      </div>
    );
  }
  const pr = state.projects[it.projectId];
  if (!pr) return null;
  if (st.key === 'connect') return <Button size="sm" variant="primary" icon={Link2} onClick={() => G.reconnectAccount(pr.accountId)}>다시 연결</Button>;
  if (st.key === 'ready') {
    const cp = campaignOf(state, pr);
    if (!cp) return null;
    return (
      <span className="mp-acts">
        {!compact && <Button size="sm" variant="ghost" onClick={() => G.declineActivation(pr.id, null, state.userId)}>켜지 않기</Button>}
        <Button size="sm" variant={pr.execMode === 'run' ? 'primary' : 'secondary'} icon={Radio} onClick={() => actions.requestActivate(cp.id, pr.runId, null, convId)}>활성화</Button>
      </span>
    );
  }
  return null;
}

// ---------- MP-02 멀티 프로젝트 진행 카드 ----------
export function BatchMsg({ m }) {
  const { state, actions } = useStore();
  useTick(1500);
  const b = state.batches?.[m.batchId];
  if (!b) return null;
  const items = b.items.map((it) => ({ ...it, batchId: b.id }));
  const sts = items.map((it) => batchItemState(state, it));
  const nWs = new Set(items.map((it) => it.wsId).filter(Boolean)).size;
  const nAsk = sts.filter((x) => ['choose', 'connect'].includes(x.key) || (x.key === 'ready' && b.execMode === 'run')).length;
  const cnt = { running: sts.filter((x) => x.key === 'running').length, ask: nAsk, ready: sts.filter((x) => ['ready', 'done', 'live'].includes(x.key)).length };
  const chooseLeft = items.filter((it) => it.kind === 'choose');
  const pids = items.map((it) => it.projectId).filter(Boolean);
  return (
    <div className={`mcard mp-batch ${nAsk ? 'is-act' : ''}`} aria-live="polite">
      <div className="mcard-h"><FolderKanban aria-hidden="true" /><b>광고 운영 프로젝트</b><span className="grow" /><span className="mp-meta">{nWs}개 업체 · {items.length}개 제품</span></div>
      <div className="mcard-b">
        <p className="cnt-line mp-cnt"><span className="cl cl-running">진행 중 <b>{cnt.running}</b></span><span className="cl cl-ask"><i aria-hidden="true">·</i>확인 필요 <b>{cnt.ask}</b></span><span className="cl"><i aria-hidden="true">·</i>준비 완료 · 운영 <b>{cnt.ready}</b></span></p>
        {groupByWs(items).map(([ws, list]) => (
          <section key={ws} className="mp-ws" aria-label={wsById(ws)?.name || '업체 미정'}>
            <h4 className="mp-ws-h"><Building2 aria-hidden="true" />{wsById(ws)?.name || '업체 미정'}</h4>
            <ul className="mp-rows">
              {list.map((it) => {
                const st = sts[items.indexOf(it)];
                const pr = it.projectId && state.projects[it.projectId];
                const [d, of] = pr ? progressOf(state, pr) : [0, 0];
                return (
                  <li key={it.id} className={`mp-row k-${st.key}`}>
                    <div className="mp-row-m">
                      <span className="mp-name">
                        {pr ? <button type="button" className="mp-link" onClick={() => actions.openProject(pr.id)}>{pr.product}</button> : <b>{it.kind === 'choose' ? `${it.label} 제품` : it.label}</b>}
                        <em>{workLabel(it, pr)}</em>
                      </span>
                      <span className="mp-now ellipsis">{pr ? projectNow(state, pr) : it.kind === 'choose' ? `등록된 ${it.label} ${it.candidates.length}개 · 어떤 제품인지 골라 주세요` : '업체 및 제품에서 등록하면 바로 준비해요'}</span>
                      {pr && !['live'].includes(pr.status) && of > 0 && <span className="mp-pg"><Progress n={d} of={of} /><span className="t-cap c3">업무 {d}/{of}</span></span>}
                    </div>
                    <Dot tone={st.tone} label={st.label} />
                    {(it.kind === 'choose' || st.key === 'connect' || (st.key === 'ready' && b.execMode === 'run')) && <div className="mp-row-a"><RowActions it={it} st={st} state={state} actions={actions} convId={b.convId} compact /></div>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="mcard-f">
        <span className="t-cap c3 grow mp-fcap">{chooseLeft.length ? `${chooseLeft.map((x) => `${x.label} 제품`).join(', ')}을 확인해 주시는 동안 다른 업무는 계속 진행할게요.` : `마지막 업데이트 ${ago([b.updatedAt, ...pids.flatMap((id) => coreJobs(state, state.projects[id]).map((j) => j.updatedAt))].sort().pop())}`}</span>
        <Button size="sm" variant="secondary" icon={Layers} onClick={() => actions.openProjects({ batchId: b.id })}>전체 프로젝트 보기</Button>
        <Button size="sm" variant="primary" icon={MonitorPlay} disabled={!pids.length} onClick={() => actions.openWork({ batchId: b.id, projectId: null })}>에이전트 업무 확인</Button>
      </div>
    </div>
  );
}

// ---------- MP-03 광고 일괄 준비 카드 ----------
export function BulkPrepMsg({ m, convId }) {
  const { state, actions } = useStore();
  const done = m.status === 'done';
  const rows = m.productIds.map((id) => {
    const p = productById(id);
    const acc = accountById(state, p.accountId);
    const issue = accountIssue(acc);
    const dup = Object.values(state.projects || {}).find((x) => x.productId === id && ['running', 'paused', 'needs_input', 'needs_approval', 'live', 'planning', 'done'].includes(x.status));
    return { p, acc, issue, dup, state: dup ? 'dup' : issue ? 'connect' : 'ok' };
  });
  const [sel, setSel] = useState(() => (m.chosen || rows.filter((r) => r.state !== 'dup').map((r) => r.p.id)));
  const [mode, setMode] = useState(m.execMode || 'prepare');
  const on = (id) => sel.includes(id);
  const toggle = (id) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const groups = groupByWs(rows.map((r) => ({ ...r, wsId: r.p.ws })));
  const chosen = rows.filter((r) => on(r.p.id));
  const sum = chosen.reduce((a, r) => a + r.p.rule.daily, 0);
  const okN = chosen.filter((r) => r.state === 'ok').length;
  const waitN = chosen.filter((r) => r.state === 'connect').length;
  const dupN = chosen.filter((r) => r.state === 'dup').length;
  const okSum = chosen.filter((r) => r.state === 'ok').reduce((a, r) => a + r.p.rule.daily, 0);
  const allOn = rows.every((r) => on(r.p.id));
  const submit = () => G.submitBulk(convId, m.id, { productIds: sel, execMode: mode });
  return (
    <div className={`mcard mcard-wide mp-bulk ${done ? '' : 'is-act'}`}>
      <div className="mcard-h"><ListChecks aria-hidden="true" /><b>광고 일괄 준비</b><span className="grow" /><span className="mp-meta">{groups.length}개 업체 · {rows.length}개 제품</span>
        {done && <span className="badge b-success"><CircleCheck aria-hidden="true" />{(m.chosen || []).length}개 맡김</span>}
      </div>
      <div className="mcard-b">
        <div className="mp-opts">
          <label className="mp-opt"><span>매체</span>
            <select className="select" value="meta" disabled={done} onChange={() => {}}>
              <option value="meta">기존 운영 매체 · Meta</option>
            </select>
          </label>
          <label className="mp-opt"><span>실행</span>
            <select className="select" value={mode} disabled={done} onChange={(e) => setMode(e.target.value)}>
              <option value="prepare">광고 준비만</option>
              <option value="run">승인 범위 안에서 준비 · 집행</option>
            </select>
          </label>
        </div>
        <div className="mp-all">
          <label className="check"><input type="checkbox" checked={allOn} disabled={done} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.p.id) : [])} />전체 선택</label>
          <span className="grow" />
          <span className="t-cap c3">{sel.length}개 선택</span>
        </div>
        {groups.map(([ws, list]) => {
          const ids = list.map((r) => r.p.id);
          const gOn = ids.every(on);
          return (
            <section key={ws} className="mp-ws" aria-label={wsById(ws).name}>
              <h4 className="mp-ws-h">
                <label className="check"><input type="checkbox" checked={gOn} disabled={done} onChange={(e) => setSel((x) => (e.target.checked ? [...new Set([...x, ...ids])] : x.filter((y) => !ids.includes(y))))} /><span><Building2 aria-hidden="true" />{wsById(ws).name}</span></label>
              </h4>
              <ul className="mp-rows">
                {list.map((r) => (
                  <li key={r.p.id} className={`mp-row mp-brow s-${r.state} ${on(r.p.id) ? 'is-on' : ''}`}>
                    <label className="check mp-bcheck">
                      <input type="checkbox" checked={on(r.p.id)} disabled={done} onChange={() => toggle(r.p.id)} />
                      <span className="mp-row-m">
                        <span className="mp-name"><b>{r.p.name}</b><em>{r.p.status === 'new' ? '신제품' : '판매 중'}</em></span>
                        <span className="mp-now">{OBJ_SHORT[r.p.rule.objective]} · 일 {won(r.p.rule.daily)} · {r.acc?.name || '연결된 계정 없음'}</span>
                      </span>
                    </label>
                    <Dot tone={r.state === 'ok' ? 'success' : r.state === 'connect' ? 'warning' : 'neutral'} label={r.state === 'ok' ? '준비 가능' : r.state === 'connect' ? `계정 ${r.issue}` : '이미 진행 중'} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <dl className="mp-sum">
          <div><dt>선택 제품</dt><dd>{sel.length}개</dd></div>
          <div><dt>선택 제품 일 예산 합계</dt><dd>{won(sum)}<small>설정값 합계 · 실제 지출 아님</small></dd></div>
          <div><dt>바로 준비</dt><dd>{okN}개<small>일 예산 {won(okSum)}</small></dd></div>
          <div><dt>연결 대기 · 진행 중</dt><dd>{waitN}개 · {dupN}개<small>{waitN ? '광고 생성만 연결 뒤에 해요' : dupN ? '기존 업무를 이어서 해요' : '—'}</small></dd></div>
        </dl>
        <p className="mp-note"><Info aria-hidden="true" />{mode === 'prepare' ? '광고 준비만 해요. 일시중지 상태로 만들어서 광고비 집행액은 0원이에요.' : '설정한 예산과 업체별 자동 집행 한도 안일 때만 켜고, 넘으면 업체별로 따로 여쭤봐요.'}</p>
      </div>
      <div className="mcard-f">
        {done ? (
          <>
            <span className="t-cap c3 grow mp-fcap">{fmtTime(m.decidedAt)}에 맡겼어요</span>
            {m.batchId && state.batches?.[m.batchId]?.msgId && <Button size="sm" variant="secondary" icon={FolderKanban} onClick={() => actions.openConv(convId, { msgId: state.batches[m.batchId].msgId })}>진행 카드로 이동</Button>}
          </>
        ) : (
          <>
            <span className="grow" />
            <Button size="sm" variant="primary" disabled={!sel.length} onClick={submit}>{mode === 'run' ? `승인 범위 안에서 ${sel.length}개 제품 준비 · 집행` : `${sel.length}개 제품 광고 준비하기`}</Button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- MP-07 · MP-08 통합 결과 보고 (업체별 · 행마다 따로 승인) ----------
const ROW_DESC = (state, it, st) => {
  const pr = state.projects[it.projectId];
  if (it.kind === 'choose') return `등록된 ${it.label} ${it.candidates.length}개 · 어떤 제품인지 골라 주세요`;
  if (it.kind === 'missing') return '등록된 제품이 없어요';
  if (!pr) return '';
  const acc = accountById(state, pr.accountId);
  switch (st.key) {
    case 'ready': return `${acc?.name || '광고 계정'} · 캠페인 초안 생성 · 일시중지 · 일 ${won(pr.budget)} 설정 · 광고비 0원${pr.spendNote && pr.execMode === 'run' ? ` · ${pr.spendNote}` : ''}`;
    case 'live': return `집행 중 · 일 ${won(pr.budget)}${pr.autoSpent ? ' · 설정한 예산 안 자동 집행' : ''}`;
    case 'connect': return `${acc?.name || '광고 계정'} ${accountIssue(acc) || ''} · 분석 · 소재 · 검수는 마쳤어요`;
    case 'done': return '세팅 완료 · 광고 일시중지 · 광고비 0원';
    case 'failed': case 'partial': return '실패한 작업만 다시 시도할 수 있어요';
    case 'stopped': return '프로젝트를 중단했어요';
    default: return projectNow(state, pr);
  }
};
export function BatchReportMsg({ m, convId }) {
  const { state, actions } = useStore();
  useTick(3000);
  const b = state.batches?.[m.batchId];
  if (!b) return null;
  if (m.superseded) {
    return (
      <div className="mcard mp-report is-old">
        <div className="mcard-h"><ScrollText aria-hidden="true" /><b>광고 준비 결과</b><span className="grow" /><span className="t-cap c3">이전 보고</span></div>
        <div className="mcard-f"><span className="t-cap c3 grow mp-fcap">업데이트된 결과가 아래에 있어요.</span><Button size="sm" variant="ghost" onClick={() => actions.openConv(convId, { msgId: m.superseded })}>최신 결과로 이동</Button></div>
      </div>
    );
  }
  const items = b.items.map((it) => ({ ...it, batchId: b.id }));
  const sts = items.map((it) => batchItemState(state, it));
  const need = sts.some((x, i) => ['choose', 'connect'].includes(x.key) || (x.key === 'ready' && state.projects[items[i].projectId]?.execMode === 'run'));
  const nWs = new Set(items.map((it) => it.wsId).filter(Boolean)).size;
  return (
    <div className={`mcard mcard-wide mp-report ${need ? 'is-act' : ''}`}>
      <div className="mcard-h"><ScrollText aria-hidden="true" /><b>광고 준비 결과</b><span className="grow" /><span className="mp-meta">{nWs}개 업체 · {items.length}개 제품</span></div>
      <div className="mcard-b">
        {groupByWs(items).map(([ws, list]) => (
          <section key={ws} className="mp-ws" aria-label={wsById(ws)?.name || '업체 미정'}>
            <h4 className="mp-ws-h"><Building2 aria-hidden="true" />{wsById(ws)?.name || '업체 미정'}</h4>
            <ul className="mp-rows">
              {list.map((it) => {
                const st = sts[items.indexOf(it)];
                const pr = it.projectId && state.projects[it.projectId];
                return (
                  <li key={it.id} className={`mp-row k-${st.key}`}>
                    <div className="mp-row-m">
                      <span className="mp-name">{pr ? <button type="button" className="mp-link" onClick={() => actions.openProject(pr.id)}>{pr.product}</button> : <b>{it.kind === 'choose' ? `${it.label} 제품` : it.label}</b>}</span>
                      <span className="mp-now">{ROW_DESC(state, it, st)}</span>
                    </div>
                    <Dot tone={st.tone} label={st.label} />
                    <div className="mp-row-a"><RowActions it={it} st={st} state={state} actions={actions} convId={convId} /></div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="mp-note"><ShieldCheck aria-hidden="true" />광고 활성화는 업체 · 제품마다 따로 승인해요. 여러 업체의 승인을 한 번에 합치지 않아요. 캠페인 초안을 만든 것과 실제 집행 시작은 따로 표시해요.</p>
      </div>
      <div className="mcard-f">
        <span className="grow" />
        <Button size="sm" variant="secondary" icon={Layers} onClick={() => actions.openProjects({ batchId: b.id })}>전체 프로젝트 보기</Button>
        <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ batchId: b.id, projectId: null })}>에이전트 작업 기록</Button>
      </div>
    </div>
  );
}

// ---------- 광고 계정 연결 필요 (단독 프로젝트) ----------
export function ConnectMsg({ m }) {
  const { state, actions } = useStore();
  const pr = state.projects?.[m.projectId];
  const acc = accountById(state, m.accountId);
  if (!pr) return null;
  const done = m.status === 'done' || !accountIssue(acc);
  return (
    <div className={`mcard papp ${done ? '' : 'is-act'}`}>
      <div className="mcard-h"><Link2 aria-hidden="true" className={done ? '' : 'ic-warn'} /><b>광고 계정 연결이 필요해요</b><span className="grow" />{done ? <span className="badge b-success"><CircleCheck aria-hidden="true" />다시 연결함</span> : <span className="badge b-warning"><CircleAlert aria-hidden="true" />{accountIssue(acc)}</span>}</div>
      <div className="mcard-b">
        <dl className="papp-kv">
          <dt>광고 계정</dt><dd>{acc?.name || '연결된 계정 없음'} · {pr.brand}</dd>
          <dt>기다리는 일</dt><dd>Block의 광고 생성 · 활성화</dd>
          <dt>계속한 일</dt><dd>Flow 연결 · Cloud 분석 · Bloom 소재 제작 · Shield 검수</dd>
        </dl>
      </div>
      <div className="mcard-f">
        <Button size="sm" variant="secondary" icon={Link2} onClick={() => actions.nav('accounts')}>광고 계정 연동 열기</Button>
        <span className="grow" />
        {!done && acc && <Button size="sm" variant="primary" icon={Link2} onClick={() => G.reconnectAccount(m.accountId)}>다시 연결</Button>}
      </div>
    </div>
  );
}

// ---------- MP-04 · MP-05 프로젝트 ----------
const P_GROUP = {
  running: ['running', 'planning', 'paused'],
  ask: ['needs_input'],
  ready: ['needs_approval', 'done', 'live'],
  ended: ['stopped', 'failed', 'partial'],
};
// 묶음으로 '준비만' 맡긴 프로젝트는 준비를 마치면 완료로 봐요 (켜는 건 사용자가 원할 때)
// 프로젝트 보기 방식 (리스트 · 보드 · 캘린더) — 실행 내역과 같은 형식이에요
const projFmtOf = (state) => {
  if (['list', 'board', 'calendar'].includes(state.projFmt)) return state.projFmt;
  try { const v = localStorage.getItem('krill-proj-fmt'); if (['list', 'board', 'calendar'].includes(v)) return v; } catch (e) { /* noop */ }
  return 'list';
};
const PG_ORDER = ['running', 'ask', 'ready', 'ended'];
const PG_MAP = {
  running: { label: '진행 중', tone: 'info', icon: Activity },
  ask: { label: '확인 필요', tone: 'warning', icon: CircleAlert },
  ready: { label: '준비 완료 · 운영', tone: 'success', icon: CircleCheck },
  ended: { label: '종료', tone: 'neutral', icon: CircleStop },
};
export const P_STATUS = {
  ...PROJECT_STATUS,
  ready_prepare: { label: '준비 완료 · 일시중지', tone: 'success', icon: CircleCheck },
  ops_live: { label: '광고 운영 중', tone: 'success', icon: Radio },
  ops_wait: { label: '실행 승인 대기', tone: 'warning', icon: Clock },
  ops_paused: { label: '광고 꺼짐', tone: 'neutral', icon: Pause },
};
// 기존 캠페인을 묶은 운영 프로젝트는 캠페인 상태와 에이전트 업무로 상태를 정해요
const opsStatus = (state, pr) => {
  const cps = campaignsOfProject(state, pr);
  if (coreJobs(state, pr).some((j) => occupies(j) || j.status === 'queued')) return 'running';
  if (coreJobs(state, pr).some((j) => ['needs_input', 'needs_approval'].includes(j.status))) return 'needs_input';
  if (cps.some((c) => c.status === 'active')) return 'ops_live';
  if (cps.some((c) => c.status === 'pending')) return 'ops_wait';
  if (cps.length && cps.every((c) => c.status === 'failed')) return 'failed';
  return 'ops_paused';
};
export const pStatus = (pr, state) => (pr.kind === 'ops' ? (state ? opsStatus(state, pr) : 'ops_paused') : pr.status === 'needs_approval' && pr.quiet && pr.execMode !== 'run' ? 'ready_prepare' : pr.status);
const OPS_GROUP = { running: 'running', needs_input: 'ask', ops_wait: 'ask', failed: 'ended', ops_live: 'ready', ops_paused: 'ready' };
const pgroupOf = (state, pr) => {
  if (pr.kind === 'ops') return OPS_GROUP[opsStatus(state, pr)] || 'ready';
  if (pr.status === 'needs_approval' && (pr.execMode === 'run' || !pr.quiet)) return 'ask';
  if (pr.status === 'running' && coreJobs(state, pr).some((j) => j.status === 'queued' && j.waitKind === 'account')) return 'ask';
  return Object.keys(P_GROUP).find((k) => P_GROUP[k].includes(pr.status)) || 'running';
};
function ProductThumb({ pid, size = 44 }) {
  const id = pid && aiCreativesOf(pid)[0];
  const c = id && creativeById(id);
  return <span className={`mp-thumb ${c ? '' : 'is-brand'}`} style={{ width: size, height: size }} aria-hidden="true">{c ? <CreativeArt c={c} ratio="1:1" lines={['']} /> : <Building2 />}</span>;
}
function LiveAgents({ state, pr }) {
  const live = coreJobs(state, pr).filter((j) => occupies(j));
  const ags = WORK_ORDER.filter((a) => live.some((j) => j.agent === a));
  if (!ags.length) return null;
  return <span className="mp-ags" aria-label={`작업 중: ${ags.map((a) => AGENTS[a].name).join(', ')}`}>{ags.map((a) => <AgentAvatar key={a} id={a} size={22} />)}</span>;
}

export function ProjectsPage() {
  const { state, actions } = useStore();
  useTick(1500);
  const bp = useBreakpoint();
  const [tab, setTab] = useState('all');
  const [ws, setWs] = useState('all');
  const pid = state.projectId && state.projects[state.projectId] ? state.projectId : null;
  if (pid) return <ProjectDetail pr={state.projects[pid]} />;
  const view = ['campaigns', 'history'].includes(state.projView) ? state.projView : 'projects';
  const fmt = projFmtOf(state);
  const all = Object.values(state.projects || {}).sort((a, b) => ((a.updatedAt || a.createdAt) < (b.updatedAt || b.createdAt) ? 1 : -1));
  const batchId = state.projBatch && state.batches?.[state.projBatch] ? state.projBatch : 'all';
  const inBatch = (p) => batchId === 'all' || state.batches[batchId].items.some((it) => it.projectId === p.id);
  const base = all.filter((p) => (ws === 'all' || p.wsId === ws) && inBatch(p));
  const cnt = (g) => base.filter((p) => pgroupOf(state, p) === g).length;
  const list = base.filter((p) => tab === 'all' || pgroupOf(state, p) === tab);
  const batches = Object.values(state.batches || {}).filter((b) => b.items.some((it) => it.projectId)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const wsList = WORKSPACES.filter((w) => all.some((p) => p.wsId === w.id));
  return (
    <div className="page projects">
      <div className="page-in">
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">프로젝트</h1>
            <p>업체 · 제품별 프로젝트에 캠페인과 에이전트 업무를 묶어서 봐요. 프로젝트 하나에 목적이 다른 캠페인을 여러 개 둘 수 있어요.</p>
          </div>
          <div className="mp-hact">
            <Button variant="secondary" icon={Store} onClick={() => actions.nav('workspaces')}>업체 및 제품</Button>
            <Button variant="primary" icon={Plus} onClick={() => actions.newChat(NEW_CP_PROMPT)}>새 캠페인 요청</Button>
          </div>
        </div>
        <div className="mp-view">
          <Seg label="보기 대상" value={view} onChange={(v) => actions.setProjView(v)} options={[{ id: 'projects', label: '프로젝트', count: all.length }, { id: 'campaigns', label: '캠페인', count: state.campaigns.length }, { id: 'history', label: '실행 내역', count: state.executions.length }]} />
          <span className="grow" />
          <Seg label="보기 방식" value={fmt} onChange={(v) => actions.setProjFmt(v)} options={VIEW_FORMATS} />
        </div>
        {view === 'campaigns' ? <CampaignList fmt={fmt} /> : view === 'history' ? <HistoryView fmt={fmt} /> : all.length === 0 ? (
          <Empty title="아직 맡긴 프로젝트가 없어요" desc="여러 업체 · 제품의 광고를 한 번에 맡기면 제품별 프로젝트로 나눠서 진행해요." actions={<Button variant="primary" icon={MessageSquare} onClick={() => actions.send('이번 주 광고할 제품들을 찾아서 준비해 줘')}>이번 주 광고 일괄 준비 맡기기</Button>} />
        ) : (
          <>
            <div className="wk-bar">
              {fmt !== 'board' && <Seg label="프로젝트 상태" value={tab} onChange={setTab} options={[
                { id: 'all', label: '전체', count: base.length }, { id: 'running', label: '진행 중', count: cnt('running') }, { id: 'ask', label: '확인 필요', count: cnt('ask') },
                { id: 'ready', label: '준비 완료 · 운영', count: cnt('ready') }, { id: 'ended', label: '종료', count: cnt('ended') },
              ]} />}
              <span className="grow" />
              <label className="mp-filter"><span className="sr-only">업체</span>
                <select className="select" value={ws} onChange={(e) => setWs(e.target.value)}>
                  <option value="all">전체 업체</option>
                  {wsList.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </label>
              {batches.length > 0 && (
                <label className="mp-filter"><span className="sr-only">요청 묶음</span>
                  <select className="select" value={batchId} onChange={(e) => actions.openProjects({ batchId: e.target.value === 'all' ? null : e.target.value })}>
                    <option value="all">모든 요청</option>
                    {batches.map((b) => <option key={b.id} value={b.id}>{fmtTime(b.createdAt)} · {b.request.length > 18 ? `${b.request.slice(0, 18)}…` : b.request}</option>)}
                  </select>
                </label>
              )}
            </div>
            {fmt === 'board' ? (
              <StatusBoard list={base} order={PG_ORDER} map={PG_MAP} statusOf={(p) => pgroupOf(state, p)} open={(p) => actions.openProject(p.id)} label="프로젝트 상태별 보드" emptyText="해당하는 프로젝트가 없어요" card={(p) => (
                <>
                  <span className="mp-bc"><ProductThumb pid={p.productId} size={28} /><b>{p.title}</b></span>
                  <span className="meta">{p.brand} · {accountById(state, p.accountId)?.name || '광고 계정'}</span>
                  <span className="chg">{projectNow(state, p)}</span>
                  <span className="foot"><span>{fmtDate(p.updatedAt || p.createdAt)} 업데이트</span><StatusBadge map={P_STATUS} status={pStatus(p, state)} /></span>
                </>
              )} />
            ) : fmt === 'calendar' ? (
              <MonthCalendar list={list} map={PG_MAP} statusOf={(p) => pgroupOf(state, p)} dateOf={(p) => p.createdAt} open={(p) => actions.openProject(p.id)} unit="프로젝트" label="프로젝트 시작일" emptyText="이 날 시작한 프로젝트가 없어요." subOf={(p) => `${p.brand} · ${P_STATUS[pStatus(p, state)]?.label || ''} · ${cpSummary(state, p) || '캠페인 없음'}`} />
            ) : list.length === 0 ? <Empty small title="조건에 맞는 프로젝트가 없어요" desc="상태나 업체 필터를 바꿔 보세요." /> : groupByWs(list).map(([w, ps]) => (
              <section key={w} className="mp-psec" aria-label={wsById(w)?.name || '업체 미정'}>
                <h2 className="mp-psec-h"><Building2 aria-hidden="true" />{wsById(w)?.name || '업체 미정'}<span className="t-cap c3">{wsById(w)?.cat} · 프로젝트 {ps.length}개</span></h2>
                <ul className="mw-l mp-plist">
                  {ps.map((p) => {
                    const [d, of] = progressOf(state, p);
                    const cps = campaignsOfProject(state, p);
                    const making = coreJobs(state, p).filter((j) => j.key === 'block_more' && !['done', 'stopped', 'failed'].includes(j.status));
                    const shown = cps.slice(0, bp === 'mobile' ? 2 : 3);
                    return (
                      <li key={p.id} className="mp-pli">
                        <button type="button" className={`mw-r mp-pr g-${pgroupOf(state, p)}`} onClick={() => actions.openProject(p.id)}>
                          <ProductThumb pid={p.productId} />
                          <span className="grow mw-m">
                            <b className="ellipsis">{p.title}</b>
                            <span className="ellipsis">{projectNow(state, p)}</span>
                            {bp !== 'mobile' && <span className="mp-pg">{of > 0 && <><Progress n={d} of={of} /><span className="t-cap c3">업무 {d}/{of} ·</span></>}<span className="t-cap c3">{p.kind === 'ops' ? `기존 캠페인 묶음 · ${accountById(state, p.accountId)?.name || '광고 계정'}` : `일 ${won(p.budget)} · 캠페인 ${cps.length}개`}</span></span>}
                          </span>
                          {bp !== 'mobile' && <LiveAgents state={state} pr={p} />}
                          <StatusBadge map={P_STATUS} status={pStatus(p, state)} />
                          <ChevronRight aria-hidden="true" className="c3" />
                        </button>
                        {(shown.length > 0 || making.length > 0) && (
                          <ul className="mp-cps" aria-label={`${p.title} 캠페인`}>
                            {shown.map((c) => (
                              <li key={c.id}>
                                <button type="button" className="mp-cp" onClick={() => actions.openCampaign(c.id, { stay: true })}>
                                  <PlatformMark id={c.platform} />
                                  <span className="grow ellipsis">{c.name}</span>
                                  {bp !== 'mobile' && <span className="t-cap c3 nowrap">{objLabel(c.objective)} · 일 {won(c.dailyBudget || 0)}</span>}
                                  <StatusBadge map={CAMPAIGN_STATUS} status={c.status} />
                                </button>
                              </li>
                            ))}
                            {making.map((j) => <li key={j.id}><span className="mp-cp is-making"><LoaderCircle aria-hidden="true" className="spin" /><span className="grow ellipsis">{AGENTS[j.agent].name}{josa(AGENTS[j.agent].ko || AGENTS[j.agent].name, '이', '가').slice((AGENTS[j.agent].ko || AGENTS[j.agent].name).length)} {j.params?.kindLabel} 캠페인을 만드는 중</span><span className="t-cap c3">{j.status === 'queued' ? '대기' : j.action}</span></span></li>)}
                            {cps.length > shown.length && <li><button type="button" className="mp-cp is-more" onClick={() => actions.openProject(p.id)}>캠페인 {cps.length - shown.length}개 더 보기<ChevronRight aria-hidden="true" /></button></li>}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

const ART_LABEL = { doc: '문서', image: '소재', chart: '리포트', link: '연결', idea: '제안' };
export const NEW_CP_PROMPT = '비타C 세럼 신규 고객 확보 캠페인 세팅해 줘. 일 예산 5만 원, 25~44세 여성';
// 프로젝트의 캠페인 — 목적이 다른 캠페인을 여러 개 묶어요
function ProjectCampaigns({ pr, state, actions, bp }) {
  const cps = campaignsOfProject(state, pr);
  const making = coreJobs(state, pr).filter((j) => j.key === 'block_more' && !['done', 'stopped', 'failed'].includes(j.status));
  const ended = ['stopped', 'failed'].includes(pr.status);
  const acc = accountById(state, pr.accountId);
  const canAdd = !ended && acc && acc.perm === 'write' && pr.platform !== 'google';
  const active = cps.filter((c) => c.status === 'active');
  return (
    <section className="mp-box mp-cbox" aria-labelledby="pd-cps">
      <div className="mp-box-h">
        <h2 id="pd-cps"><Megaphone aria-hidden="true" />캠페인 <span className="t-cap c3">{cps.length}개{active.length ? ` · 활성화 ${active.length}` : ''}</span></h2>
        <span className="grow" />
        {canAdd ? (
          <Dropdown
            align="right"
            head="어떤 캠페인을 더할까요?"
            width={300}
            items={Object.values(CAMPAIGN_KINDS).map((k) => ({ id: k.id, label: k.label, sub: k.desc }))}
            onSelect={(id) => { const jid = G.addCampaign(pr.id, id); if (jid) actions.toast(`Block이 ${CAMPAIGN_KINDS[id].label} 캠페인을 만들기 시작했어요. 일시중지 상태로 만들어요.`, 'info'); }}
            renderTrigger={(t) => <Button size="sm" variant="secondary" icon={Plus} onClick={t.toggle} aria-expanded={t.open} aria-haspopup="menu">캠페인 추가</Button>}
          />
        ) : !ended && <span className="t-cap c3">{acc ? '읽기 권한 계정이라 추가할 수 없어요' : ''}</span>}
      </div>
      {cps.length === 0 && making.length === 0 ? (
        <p className="c3 t-cap">{pr.kind === 'ops' ? '아직 캠페인이 없어요.' : 'Block이 광고 세팅을 마치면 첫 캠페인이 일시중지 상태로 여기 생겨요.'}</p>
      ) : (
        <ul className="mp-clist">
          {cps.map((c) => {
            const g = c.adsets?.[0];
            return (
              <li key={c.id}>
                <PlatformMark id={c.platform} />
                <span className="grow mp-row-m">
                  <button type="button" className="mp-link ellipsis" onClick={() => actions.openCampaign(c.id, { stay: true })}>{c.name}</button>
                  <span className="ellipsis">{objLabel(c.objective)} · {c.dailyBudget ? `일 ${won(c.dailyBudget)}` : c.lifetimeBudget ? `총 ${won(c.lifetimeBudget)}` : '예산 없음'} · 광고 {c.ads.length}개{bp !== 'mobile' && g ? ` · ${g.name}` : ''}</span>
                </span>
                <StatusBadge map={CAMPAIGN_STATUS} status={c.status} />
                <Button size="sm" variant="ghost" icon={Eye} onClick={() => actions.openCampaign(c.id, { stay: true })}>열기</Button>
              </li>
            );
          })}
          {making.map((j) => (
            <li key={j.id} className="is-making" style={agentVars(j.agent)}>
              <AgentAvatar id={j.agent} size={24} />
              <span className="grow mp-row-m"><b className="ellipsis">{j.params?.kindLabel} 캠페인</b><span className="ellipsis">{AGENTS[j.agent].name} · {jobLine(j)}</span></span>
              <StatusBadge map={JOB_STATUS} status={j.status} />
              <Button size="sm" variant="ghost" icon={Eye} onClick={() => actions.openWork({ projectId: pr.id, jobId: j.id, batchId: null })}>화면</Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mp-note"><Info aria-hidden="true" />캠페인을 추가하면 Block이 같은 소재로 목적과 타깃만 바꿔 일시중지 상태로 만들어요. 광고를 켜는 건 캠페인을 열어 따로 요청해요.</p>
    </section>
  );
}
function ProjectDetail({ pr }) {
  const { state, actions } = useStore();
  useTick(1500);
  const bp = useBreakpoint();
  const ref = useRef(null);
  useEffect(() => { ref.current?.closest('.page')?.scrollTo(0, 0); }, [pr.id]);
  const jobs = coreJobs(state, pr).slice().sort((a, b) => (a.ord || 0) - (b.ord || 0) || (a.createdAt < b.createdAt ? -1 : 1));
  const opps = projJobs(state, pr).filter((j) => j.opportunityId);
  const c = countJobs(jobs);
  const cps = campaignsOfProject(state, pr);
  const acc = accountById(state, pr.accountId);
  const ws = wsById(pr.wsId);
  const p = productById(pr.productId);
  const ops = pr.kind === 'ops';
  const batch = pr.batchId && state.batches?.[pr.batchId];
  const arts = jobs.flatMap((j) => (j.artifacts || []).map((a) => ({ ...a, agent: j.agent, jobId: j.id })));
  const logs = jobs.flatMap((j) => (j.log || []).map((l) => ({ ...l, agent: j.agent }))).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 14);
  const ended = ['stopped', 'failed'].includes(pr.status);
  const [d, of] = progressOf(state, pr);
  const liveBudget = cps.filter((x) => x.status === 'active').reduce((a, x) => a + (x.dailyBudget || 0), 0);
  const spent = liveBudget ? `집행 중 · 일 ${won(liveBudget)}` : '0원 · 켜진 캠페인이 없어요';
  const pwk = workOfProject(state, pr.id);
  return (
    <div className="page projects" ref={ref}>
      <div className="page-in">
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => actions.openProject(null)} className="wk-back">프로젝트 목록</Button>
        <div className="mp-dh">
          <ProductThumb pid={pr.productId} size={64} />
          <div className="grow">
            <p className="t-cap c3">{pr.brand} · {acc?.name || '광고 계정'}</p>
            <h1 className="h-page">{pr.title}</h1>
            <p className="mp-dh-now">{projectNow(state, pr)}</p>
          </div>
          <StatusBadge map={P_STATUS} status={pStatus(pr, state)} />
        </div>
        <div className="mp-dact">
          {jobs.length > 0 && <Button variant="primary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: pr.id, batchId: null, workId: pwk?.id || null, view: 'flow' })}>에이전트 업무 확인</Button>}
          {batch?.msgId && <Button variant="secondary" icon={MessageSquare} onClick={() => actions.openConv(pr.convId, { msgId: batch.msgId })}>대화에서 보기</Button>}
          {!batch && pr.progressMsgId && <Button variant="secondary" icon={MessageSquare} onClick={() => actions.openConv(pr.convId, { msgId: pr.progressMsgId })}>대화에서 보기</Button>}
          {ops && <Button variant="secondary" icon={MessageSquare} onClick={() => actions.newChat(`${pr.product} 캠페인 `)}>KRILL에게 요청</Button>}
          {pwk && <Button variant="secondary" icon={ListChecks} onClick={() => actions.openWorkItem(pwk.id, pwk.startMsgId)}>업무 상세</Button>}
          <span className="grow" />
          {!ended && !ops && <Button variant="ghost" icon={CircleStop} onClick={() => actions.setModal({ type: 'stopProject', projectId: pr.id })}>프로젝트 중단</Button>}
        </div>
        <ProjectCampaigns pr={pr} state={state} actions={actions} bp={bp} />
        <div className="mp-dgrid">
          <section className="mp-box" aria-labelledby="pd-goal">
            <h2 id="pd-goal"><Package aria-hidden="true" />목표와 범위</h2>
            <dl className="mp-kv">
              <dt>업체</dt><dd>{ws?.name || pr.brand} {ws?.manager ? `· 담당 ${ws.manager}` : ''}</dd>
              <dt>제품</dt><dd>{p ? `${pr.product} · ${p.status === 'new' ? '신제품' : '판매 중'} · ${p.price}` : '브랜드 전체 · 제품을 정하지 않은 캠페인'}</dd>
              {!ops && <><dt>목표</dt><dd>{OBJ_SHORT[pr.objective || 'sales']} · {pr.params?.target}</dd></>}
              <dt>광고 계정</dt><dd>{acc?.name || '없음'} {accountIssue(acc) ? <span className="badge b-warning"><CircleAlert aria-hidden="true" />{accountIssue(acc)}</span> : <span className="t-cap c3">{acc?.perm === 'write' ? '생성 · 수정 권한' : '읽기 권한'}</span>}</dd>
              {!ops && <><dt>일 예산</dt><dd>{won(pr.budget)}<span className="t-cap c3"> · 운영 규칙 ({p?.rule?.by} · {p?.rule?.at} 승인)</span></dd></>}
              <dt>실행 방식</dt><dd>{ops ? '기존 캠페인 운영 · 변경은 대화로 요청하면 담당 에이전트가 바로 실행해요' : pr.execMode === 'run' ? '승인 범위 안에서 준비 · 집행' : '광고 준비만 · 켜지 않아요'}</dd>
              {batch && <><dt>요청</dt><dd>“{batch.request}” · {fmtTime(batch.createdAt)}</dd></>}
            </dl>
          </section>
          <section className="mp-box" aria-labelledby="pd-cost">
            <h2 id="pd-cost"><Wallet aria-hidden="true" />비용과 진행</h2>
            <dl className="mp-kv">
              <dt>캠페인</dt><dd>{cpSummary(state, pr) || '아직 없어요'}</dd>
              <dt>광고비</dt><dd>{spent}</dd>
              <dt>추가 비용</dt><dd>{pr.extraCost ? `${won(pr.extraCost)} · 플랜 외 추가 세션` : '없음 · 플랜 안에서 진행'}</dd>
              {of > 0 && <><dt>업무 진행</dt><dd><span className="mp-pg"><Progress n={d} of={of} /><span>{d}/{of} 완료</span></span></dd></>}
            </dl>
            <p className="mp-note"><Info aria-hidden="true" />업무 상태와 캠페인 상태는 따로예요. 광고 세팅 업무가 끝나도 활성화하기 전까지 광고는 켜지지 않아요.</p>
          </section>
        </div>
        <section className="mp-box" aria-labelledby="pd-jobs">
          <h2 id="pd-jobs"><Activity aria-hidden="true" />에이전트 업무 <span className="t-cap c3">{jobs.length}개</span></h2>
          {jobs.length > 0 ? (
            <>
              <CountLine c={c} />
              <ul className="mp-jobs">
                {jobs.map((j) => (
                  <li key={j.id} className={`g-${groupOf(j.status)}`} style={agentVars(j.agent)}>
                    <AgentAvatar id={j.agent} size={28} />
                    <span className="grow mp-row-m"><b className="ellipsis">{j.title}</b><span className="ellipsis">{AGENTS[j.agent].name}{j.driven ? ' · 대화 요청' : ''} · {jobLine(j)}</span></span>
                    <StatusBadge map={JOB_STATUS} status={j.status} />
                    <Button size="sm" variant="ghost" icon={Eye} onClick={() => actions.openWork({ projectId: pr.id, jobId: j.id, batchId: null })}>화면</Button>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="c3 t-cap">아직 맡긴 업무가 없어요. 캠페인을 추가하거나 대화로 예산 변경 · 복제를 요청하면 담당 에이전트가 바로 시작해요.</p>}
          {opps.length > 0 && <p className="t-cap c3 mp-opp-n"><Sparkles aria-hidden="true" />Scout가 찾아서 맡긴 일 {opps.length}개 · {opps.map((j) => j.title).join(', ')}</p>}
        </section>
        {jobs.length > 0 && (
          <div className="mp-dgrid">
            <section className="mp-box" aria-labelledby="pd-arts">
              <h2 id="pd-arts"><Layers aria-hidden="true" />결과물 <span className="t-cap c3">{arts.length}개</span></h2>
              {arts.length ? <ul className="mp-arts">{arts.map((a, i) => <li key={i}><AgentAvatar id={a.agent} size={22} /><span className="grow"><b>{a.label}</b><span>{ART_LABEL[a.k] || '결과'} · {a.sub}</span></span></li>)}</ul> : <p className="c3 t-cap">업무가 끝나면 결과물이 여기 모여요.</p>}
            </section>
            <section className="mp-box" aria-labelledby="pd-log">
              <h2 id="pd-log"><ScrollText aria-hidden="true" />실행 기록 <span className="t-cap c3">최근 {logs.length}개</span></h2>
              <ul className="mp-log">{logs.map((l, i) => <li key={i} className={`s-${l.s}`}><time>{fmtTime(l.at)}</time><span><em>{AGENTS[l.agent].name}</em> {l.t}</span></li>)}</ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- MP-06 업체 및 제품 ----------
export function WorkspacesPage() {
  const { state, actions } = useStore();
  useTick(4000);
  const open = state.wsOpen === undefined ? WORKSPACES[0]?.id : state.wsOpen;
  const setOpen = (id) => actions.openWs(id);
  const work = prefOf(state, state.userId);
  const caps = capsOf(work);
  return (
    <div className="page workspaces">
      <div className="page-in">
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">업체 및 제품</h1>
            <p>업체마다 광고 계정 · 운영 규칙 · 예산 정책을 따로 관리해요. KRILL은 승인된 운영 기본값만 쓰고, 다른 업체 자료를 섞지 않아요.</p>
          </div>
          <div className="mp-hact">
            <Button variant="secondary" icon={Plus} onClick={() => actions.setModal({ type: 'wsForm' })}>업체 추가</Button>
            <Button variant="primary" icon={ListChecks} disabled={!PRODUCTS.length} onClick={() => actions.send('이번 주 광고할 제품들을 찾아서 준비해 줘')}>이번 주 광고 일괄 준비</Button>
          </div>
        </div>
        {!WORKSPACES.length && (
          <div className="card mp-wsempty">
            <Empty title="아직 등록된 업체가 없어요" desc="판매 사이트 주소만 알려 주시면 에이전트가 업체와 제품 정보를 찾아서 등록해요. 직접 추가해도 돼요."
              actions={<><Button variant="primary" onClick={() => { actions.goChat(); const r = G.envResume(MAIN, 'biz'); if (r?.msgId) actions.openConv(MAIN, { msgId: r.msgId }); }}>채팅으로 등록하기</Button><Button variant="secondary" icon={Plus} onClick={() => actions.setModal({ type: 'wsForm' })}>직접 추가</Button></>} />
          </div>
        )}
        <div className="mp-wsl">
          {WORKSPACES.map((w) => {
            const accs = state.platforms.flatMap((pl) => pl.accounts.map((a) => ({ ...a, platform: pl.id }))).filter((a) => (a.wsId ? a.wsId === w.id : wsMatchesBrand(w, a.brand)));
            const live = Object.values(state.projects || {}).filter((p) => p.wsId === w.id && p.status === 'live' && p.autoSpent).reduce((a, p) => a + p.budget, 0);
            const isOpen = open === w.id;
            const nProj = Object.values(state.projects || {}).filter((p) => p.wsId === w.id && !['stopped', 'failed'].includes(p.status)).length;
            return (
              <section key={w.id} className={`mp-wsc ${isOpen ? 'is-open' : ''}`} aria-labelledby={`ws-${w.id}`}>
                <button type="button" className="mp-wsc-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : w.id)}>
                  <span className="mp-wsc-ic"><Building2 aria-hidden="true" /></span>
                  <span className="grow"><b id={`ws-${w.id}`}>{w.name}</b><span>{w.cat} · 담당 {w.manager} · 제품 {productsOf(w.id).length}개 · 진행 프로젝트 {nProj}개</span></span>
                  {accs.some((a) => accountIssue(a)) && <span className="badge b-warning"><CircleAlert aria-hidden="true" />계정 확인 필요</span>}
                  <ChevronRight aria-hidden="true" className="mp-chev" />
                </button>
                {isOpen && (
                  <div className="mp-wsc-b">
                    <div className="mp-wsinfo">
                      <span className="mp-wsinfo-m">
                        <Globe aria-hidden="true" />
                        {w.siteUrl ? <a href={w.siteUrl} target="_blank" rel="noreferrer noopener" className="ellipsis">{w.siteUrl.replace(/^https?:\/\//, '')}</a> : <span className="c3">사이트 링크 없음</span>}
                      </span>
                      <span className="grow" />
                      <Button size="sm" variant="secondary" icon={Pencil} onClick={() => actions.setModal({ type: 'wsForm', wsId: w.id })}>업체 정보 수정</Button>
                      <Button size="sm" variant="secondary" icon={Plus} onClick={() => actions.setModal({ type: 'productForm', wsId: w.id })}>제품 추가</Button>
                    </div>
                    <div className="mp-dgrid">
                      <div className="mp-box">
                        <h3><Link2 aria-hidden="true" />광고 계정</h3>
                        {accs.length === 0 && <p className="c3 t-cap" style={{ margin: 0 }}>연결된 광고 계정이 없어요. 광고 계정을 연결해야 Block이 광고를 세팅할 수 있어요. <button type="button" className="mp-link" onClick={() => actions.nav('accounts')}>광고 계정 연동</button></p>}
                        <ul className="mp-accs">
                          {accs.map((a) => (
                            <li key={a.id}>
                              <span className="grow"><b>{a.name}</b><span className="t-cap c3">{a.extId} · {{ meta: 'Meta', google: 'Google', tiktok: 'TikTok', naver: 'Naver' }[a.platform] || a.platform} · {a.perm === 'write' ? '생성 · 수정' : '읽기만'}</span></span>
                              {accountIssue(a) ? <><span className="badge b-warning"><CircleAlert aria-hidden="true" />{accountIssue(a)}</span>{a.conn === 'expired' && <Button size="sm" variant="primary" icon={Link2} onClick={() => G.reconnectAccount(a.id)}>다시 연결</Button>}</> : <span className="badge b-success"><Check aria-hidden="true" />연결됨</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mp-box">
                        <h3><Wallet aria-hidden="true" />예산 정책</h3>
                        <dl className="mp-kv">
                          <dt>월 예산</dt><dd>{won(w.budget.monthly)}</dd>
                          <dt>자동 집행 한도</dt><dd>{work.adSpend === 'auto' ? <>일 {won(caps[w.id] || 0)}<span className="t-cap c3"> · 지금 자동 집행 중 일 {won(live)}</span></> : <>집행 전 확인<span className="t-cap c3"> · 자동 집행 꺼짐</span></>}<button type="button" className="mp-link mp-kv-link" onClick={() => actions.setModal({ type: 'settings' })}>업무 진행 방식에서 바꾸기</button></dd>
                          <dt>정책 버전</dt><dd>{w.policy}</dd>
                        </dl>
                      </div>
                    </div>
                    <div className="mp-box">
                      <h3><ScrollText aria-hidden="true" />운영 규칙</h3>
                      <dl className="mp-kv">
                        <dt>기본 매체</dt><dd>{w.channel}</dd>
                        <dt>운영 가이드</dt><dd>{w.guide}</dd>
                        <dt>금지 조건</dt><dd>{w.banned}</dd>
                        <dt>네이밍</dt><dd>{w.naming}</dd>
                      </dl>
                    </div>
                    <WsPlugins wsId={w.id} />
                    <div className="mp-box">
                      <div className="mp-box-h"><h3><Package aria-hidden="true" />제품 <span className="t-cap c3">{productsOf(w.id).length}개</span></h3><span className="grow" /><Button size="sm" variant="ghost" icon={Plus} onClick={() => actions.setModal({ type: 'productForm', wsId: w.id })}>제품 추가</Button></div>
                      {productsOf(w.id).length === 0 && <p className="c3 t-cap" style={{ margin: '4px 0 0' }}>아직 등록된 제품이 없어요. 상품명만 넣으면 바로 추가돼요.</p>}
                      <ul className="mp-prods">
                        {productsOf(w.id).map((p) => {
                          const pj = Object.values(state.projects || {}).filter((x) => x.productId === p.id).sort((a, b) => (a.kind === 'ops') - (b.kind === 'ops') || (a.createdAt < b.createdAt ? 1 : -1))[0];
                          const acc = accountById(state, p.accountId);
                          return (
                            <li key={p.id}>
                              <ProductThumb pid={p.id} size={40} />
                              <span className="grow mp-row-m">
                                <span className="mp-name"><b>{p.name}</b><em>{p.status === 'new' ? '신제품' : '판매 중'}</em>{p.weekly && <em className="is-week">이번 주 일정</em>}</span>
                                <span className="mp-now">{p.price ? `${p.price} · ` : ''}{OBJ_SHORT[p.rule.objective]} · 일 {won(p.rule.daily)} · {acc?.name || '광고 계정 없음'}{acc && accountIssue(acc) ? ` (${accountIssue(acc)})` : ''}</span>
                              </span>
                              <IconButton icon={Pencil} size="sm" label={`${p.name} 수정`} onClick={() => actions.setModal({ type: 'productForm', wsId: w.id, productId: p.id })} />
                              {pj ? <button type="button" className="mp-plink" onClick={() => actions.openProject(pj.id)} aria-label={`${p.name} 프로젝트 보기`}><StatusBadge map={P_STATUS} status={pStatus(pj, state)} /></button> : <Button size="sm" variant="secondary" onClick={() => actions.send(`${p.name} 광고 준비해 줘`)}>광고 준비 맡기기</Button>}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const STOP_PROJECT_TEXT = (state, pid) => {
  const pr = state.projects[pid];
  if (!pr) return '';
  const cp = campaignOf(state, pr);
  return `${pr.title}의 남은 에이전트 업무를 멈춰요. 이미 끝난 작업과 결과물은 그대로 남고, 다른 프로젝트는 계속 진행해요.${cp?.status === 'active' ? ' 이미 켜 둔 광고는 계속 게재돼요. 광고를 끄려면 캠페인에서 일시중지해 주세요.' : ' 광고 계정에는 아무것도 바뀌지 않아요.'}`;
};
export function projectsNeedingCheck(state) {
  return Object.values(state.projects || {}).filter((p) => p.convId === threadOf(state.userId) && pgroupOf(state, p) === 'ask').length;
}

// ---------- 업체 · 제품 추가 · 수정 ----------
const Req = () => <em className="f-req">필수</em>;
const Opt = () => <em className="f-opt">선택</em>;
function FieldErr({ msg }) {
  return msg ? <p className="field-err" role="alert"><CircleAlert aria-hidden="true" />{msg}</p> : null;
}
export function WsFormModal({ wsId }) {
  const { state, actions } = useStore();
  const cur = wsId ? wsById(wsId) : null;
  const members = state.members.filter((m) => m.status !== 'invited');
  const [f, setF] = useState(() => ({ name: cur?.name || '', siteUrl: cur?.siteUrl || '', cat: cur?.cat || '뷰티', manager: cur?.manager || members.find((m) => m.id === state.userId)?.name || '', guide: cur && cur.guide !== '아직 정하지 않았어요' ? cur.guide : '', banned: cur && cur.banned !== '아직 정하지 않았어요' ? cur.banned : '' }));
  const [tried, setTried] = useState(false);
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const name = f.name.trim();
  const dup = WORKSPACES.some((w) => w.id !== wsId && w.name.replace(/\s/g, '') === name.replace(/\s/g, ''));
  const errs = {
    name: !name ? '업체명을 입력해 주세요.' : dup ? '이미 등록된 업체명이에요.' : null,
    siteUrl: !f.siteUrl.trim() ? '사이트 링크를 입력해 주세요.' : !isUrl(normUrl(f.siteUrl)) ? '사이트 주소를 확인해 주세요. 예: https://brand.co.kr' : null,
  };
  const plan = planOf(state);
  const limited = !wsId && plan.ws != null && WORKSPACES.length >= plan.ws;
  const ok = !errs.name && !errs.siteUrl && !limited;
  const submit = () => {
    setTried(true);
    if (!ok) return;
    const id = G.saveWorkspace(wsId || null, f);
    actions.closeModal();
    actions.openWs(id);
    actions.toast(wsId ? `${name} 업체 정보를 저장했어요.` : `${name} 업체를 추가했어요. 이어서 제품을 추가해 주세요.`, 'success');
  };
  return (
    <Modal open onClose={actions.closeModal} title={wsId ? '업체 정보 수정' : '업체 추가'} icon={<Building2 aria-hidden="true" className="modal-ic" />} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={submit}>{wsId ? '저장' : '업체 추가'}</Button></>}>
      {limited && <Note tone="warning" icon={CircleAlert} style={{ marginBottom: 14 }}>{plan.name} 플랜은 업체를 {plan.ws}개까지 등록할 수 있어요 (지금 {WORKSPACES.length}개). 등록된 업체는 그대로 쓰고, 새 업체를 추가하려면 플랜을 바꿔 주세요. <button type="button" className="btn-link" onClick={() => actions.openBilling({ view: 'compare' })}>플랜 비교하기</button></Note>}
      <form className="mform pf" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <label className="pf-f"><span className="field-label">업체명 <Req /></span><input className="input" value={f.name} onChange={up('name')} placeholder="예: 루미에르랩" maxLength={30} aria-invalid={tried && !!errs.name} aria-required="true" data-autofocus /><FieldErr msg={tried && errs.name} /></label>
        <label className="pf-f"><span className="field-label">사이트 링크 <Req /></span><input className="input" type="url" inputMode="url" value={f.siteUrl} onChange={up('siteUrl')} placeholder="https://brand.co.kr" aria-invalid={tried && !!errs.siteUrl} aria-required="true" /><FieldErr msg={tried && errs.siteUrl} /><span className="pf-help">상품 링크를 따로 넣지 않으면 이 주소를 광고 랜딩으로 써요.</span></label>
        <div className="mform-row">
          <label className="pf-f"><span className="field-label">업종 <Opt /></span><select className="select" value={f.cat} onChange={up('cat')}>{WS_CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label className="pf-f"><span className="field-label">담당자 <Opt /></span><select className="select" value={f.manager} onChange={up('manager')}>{members.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}</select></label>
        </div>
        <label className="pf-f"><span className="field-label">운영 가이드 <Opt /></span><input className="input" value={f.guide} onChange={up('guide')} placeholder="예: 성분 수치는 공식 표기만 써요" maxLength={80} /></label>
        <label className="pf-f"><span className="field-label">금지 표현 <Opt /></span><input className="input" value={f.banned} onChange={up('banned')} placeholder="예: 의학적 효능 표현 · 경쟁사 비교" maxLength={80} /></label>
        {!wsId && <p className="t-cap c3" style={{ margin: 0 }}>새 업체의 광고비 자동 집행 한도는 0원이라, 광고비가 나가기 전에 매번 여쭤봐요. 진행 방식 설정에서 업체별 한도를 바꿀 수 있어요.</p>}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
export function ProductFormModal({ wsId, productId }) {
  const { actions } = useStore();
  const cur = productId ? productById(productId) : null;
  const [f, setF] = useState(() => ({ ws: cur?.ws || wsId || WORKSPACES[0]?.id, name: cur?.name || '', landingUrl: cur?.landingUrl || '', status: cur?.status || 'new', price: cur?.price || '', spec: cur?.spec || '', daily: cur?.rule?.daily || 50000 }));
  const [tried, setTried] = useState(false);
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const w = wsById(f.ws);
  const name = f.name.trim();
  const dup = PRODUCTS.some((p) => p.id !== productId && p.ws === f.ws && p.name.replace(/\s/g, '') === name.replace(/\s/g, ''));
  const errs = {
    name: !name ? '상품명을 입력해 주세요.' : dup ? `${w?.name}에 이미 있는 상품명이에요.` : null,
    landingUrl: f.landingUrl.trim() && !isUrl(normUrl(f.landingUrl)) ? '상품 링크를 확인해 주세요. 예: https://brand.co.kr/product/1' : null,
  };
  const ok = !errs.name && !errs.landingUrl;
  const submit = () => {
    setTried(true);
    if (!ok) return;
    G.saveProduct(productId || null, f);
    actions.closeModal();
    actions.openWs(f.ws);
    actions.toast(productId ? `${name} 제품 정보를 저장했어요.` : `${w?.name}에 ${name} 제품을 추가했어요.`, 'success');
  };
  return (
    <Modal open onClose={actions.closeModal} title={productId ? '제품 정보 수정' : '제품 추가'} icon={<Package aria-hidden="true" className="modal-ic" />} footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={submit}>{productId ? '저장' : '제품 추가'}</Button></>}>
      <form className="mform pf" onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <label className="pf-f"><span className="field-label">업체</span><select className="select" value={f.ws} onChange={up('ws')} disabled={!!productId}>{WORKSPACES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>{productId && <span className="pf-help">등록한 제품의 업체는 바꿀 수 없어요. 다른 업체 자료와 섞이지 않게 해요.</span>}</label>
        <label className="pf-f"><span className="field-label">상품명 <Req /></span><input className="input" value={f.name} onChange={up('name')} placeholder="예: 비타C 토너 패드" maxLength={40} aria-invalid={tried && !!errs.name} aria-required="true" data-autofocus /><FieldErr msg={tried && errs.name} /></label>
        <label className="pf-f"><span className="field-label">상품 링크 <Opt /></span><input className="input" type="url" inputMode="url" value={f.landingUrl} onChange={up('landingUrl')} placeholder={w?.siteUrl || 'https://'} aria-invalid={tried && !!errs.landingUrl} /><FieldErr msg={tried && errs.landingUrl} /><span className="pf-help">비워 두면 업체 사이트 링크를 랜딩으로 써요.</span></label>
        <div><span className="field-label">판매 상태</span><Seg label="판매 상태" value={f.status} onChange={(v) => setF({ ...f, status: v })} options={[{ id: 'new', label: '신제품' }, { id: 'selling', label: '판매 중' }]} /></div>
        <div className="mform-row">
          <label className="pf-f"><span className="field-label">가격 <Opt /></span><input className="input" value={f.price} onChange={up('price')} placeholder="예: 28,000원" maxLength={20} /></label>
          <label className="pf-f"><span className="field-label">기본 일 예산 <Opt /></span><span className="input-suffix"><input className="input" inputMode="numeric" value={f.daily ? Number(f.daily).toLocaleString('ko-KR') : ''} onChange={(e) => setF({ ...f, daily: Math.min(10000000, Number(e.target.value.replace(/\D/g, '')) || 0) })} placeholder="50,000" /><span>원</span></span></label>
        </div>
        <label className="pf-f"><span className="field-label">상품 설명 <Opt /></span><input className="input" value={f.spec} onChange={up('spec')} placeholder="예: 비타C 12% · 각질 정돈 · 70매" maxLength={60} /><span className="pf-help">소재 문구와 상세 분석에 써요.</span></label>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
