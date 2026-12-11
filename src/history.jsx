import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, Info, ArrowRight, CircleCheck, CircleX, Clock, MinusCircle, ShieldCheck, ListChecks, MessageSquare, Megaphone, SlidersHorizontal, List, Kanban, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore, accountById, MAIN, threadOf } from './store.jsx';
import { Button, IconButton, Dropdown, Seg, StatusBadge, EXEC_STATUS, Empty, Note, Skeleton, useBreakpoint } from './ui.jsx';
import { fmtDateTime, fmtTime, parseDay } from './utils.js';
import { PanelHeader } from './draft.jsx';
import { findMsgFor } from './chat.jsx';

const ORDER = ['waiting', 'running', 'done', 'partial', 'failed', 'cancelled'];

const VIEWS = [{ id: 'list', label: '리스트', icon: List }, { id: 'board', label: '보드', icon: Kanban }, { id: 'calendar', label: '캘린더', icon: CalendarDays }];
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const TONE_DOT = { neutral: '#737373', info: '#0038FF', success: '#16803D', warning: '#B7791F', error: '#DC2626' };

function approvalText(e) {
  return e.approval ? `${e.approval.by} · ${fmtDateTime(e.approval.at)}` : e.approvalNote || '—';
}
function changesText(e) {
  if (!e.changes.length) return '—';
  const c = e.changes[0];
  return `${c.k} ${c.b !== '—' ? `${c.b} → ` : ''}${c.a}${e.changes.length > 1 ? ` 외 ${e.changes.length - 1}건` : ''}`;
}
const dayKey = (s) => { const d = parseDay(s); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

export const VIEW_FORMATS = VIEWS;

// ---------- 보드: 상태별 칸 (실행 내역 · 프로젝트 · 캠페인 공용) ----------
export function StatusBoard({ list, order, map, statusOf = (e) => e.status, selId, open, card, label, emptyText = '해당하는 항목이 없어요' }) {
  return (
    <div className="board" role="region" aria-label={label}>
      {order.map((s) => {
        const items = list.filter((e) => statusOf(e) === s);
        return (
          <section className="bcol" key={s} aria-label={`${map[s].label} ${items.length}건`}>
            <div className="bcol-h"><StatusBadge map={map} status={s} /><span className="n">{items.length}</span></div>
            {items.length ? items.map((e) => (
              <button key={e.id} className="bcard" aria-current={selId === e.id || undefined} onClick={() => open(e)}>{card(e)}</button>
            )) : <p className="bcol-empty">{emptyText}</p>}
          </section>
        );
      })}
    </div>
  );
}
const execCard = (state) => (e) => (
  <>
    <b>{e.title}</b>
    <span className="meta">{e.type} · {accountById(state, e.accountId)?.name || '계정 없음'}</span>
    {e.changes.length > 0 && <span className="chg">{changesText(e)}</span>}
    <span className="foot">
      <span>{fmtDateTime(e.at)}</span>
      <span className="ellipsis" title={approvalText(e)}>{e.approval ? `승인 ${e.approval.by}` : e.approvalNote}</span>
    </span>
  </>
);

// ---------- 캘린더: 날짜별 월간 보기 (실행 내역 · 프로젝트 · 캠페인 공용) ----------
export function MonthCalendar({ list, selId, open, map, statusOf = (e) => e.status, dateOf = (e) => e.at, subOf, unit = '업무', label = '실행 내역', emptyText = '이 날 실행한 업무가 없어요.' }) {
  const today = new Date();
  const sorted = useMemo(() => list.slice().sort((a, b) => (dateOf(a) < dateOf(b) ? 1 : -1)), [list]);
  const latest = sorted[0] ? parseDay(dateOf(sorted[0])) : today;
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [sel, setSel] = useState(() => (latest.getMonth() === today.getMonth() && latest.getFullYear() === today.getFullYear() ? latest : today));
  const byDay = useMemo(() => {
    const m = new Map();
    for (const e of sorted) { const k = dayKey(dateOf(e)); if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    return m;
  }, [sorted]);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const weeks = Math.ceil((first.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const move = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const selItems = byDay.get(dayKey(sel)) || [];
  const monthCount = sorted.filter((e) => { const d = parseDay(dateOf(e)); return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth(); }).length;
  const pick = (d) => { setSel(d); if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); };
  const stOf = (e) => map[statusOf(e)] || { label: statusOf(e), tone: 'neutral', icon: Clock };
  return (
    <div className="cal">
      <div className="cal-h">
        <h2 className="m">{month.getFullYear()}년 {month.getMonth() + 1}월 <span className="t-cap c3" style={{ fontWeight: 400 }}>· {unit} {monthCount}건</span></h2>
        <IconButton icon={ChevronLeft} label="이전 달" size="sm" onClick={() => move(-1)} />
        <Button size="sm" variant="secondary" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSel(today); }}>오늘</Button>
        <IconButton icon={ChevronRight} label="다음 달" size="sm" onClick={() => move(1)} />
      </div>
      <div className="cal-dow" aria-hidden="true">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="cal-grid" role="grid" aria-label={`${month.getFullYear()}년 ${month.getMonth() + 1}월 ${label}`}>
        {days.map((d) => {
          const items = byDay.get(dayKey(d)) || [];
          const out = d.getMonth() !== month.getMonth();
          const isSel = same(d, sel);
          return (
            <div key={d.toISOString()} role="gridcell" aria-selected={isSel} className={`cal-day ${out ? 'out' : ''} ${same(d, today) ? 'today' : ''}`} onClick={() => pick(d)}>
              <button className="dn" onClick={(ev) => { ev.stopPropagation(); pick(d); }} aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일${items.length ? `, ${unit} ${items.length}건` : ''}`}>{d.getDate()}</button>
              {items.slice(0, 3).map((e) => {
                const s = stOf(e);
                const I = s.icon;
                return (
                  <button key={e.id} className={`cev tone-${s.tone}`} aria-current={selId === e.id || undefined} onClick={(ev) => { ev.stopPropagation(); setSel(d); open(e); }} title={`${e.title} · ${s.label}`}>
                    <I className={s.spin ? 'spin' : ''} aria-hidden="true" /><span>{e.title}</span><span className="sr-only"> · {s.label}</span>
                  </button>
                );
              })}
              {items.length > 3 && <span className="cmore">+{items.length - 3}건 더</span>}
              {items.length > 0 && (
                <span className="cdots" aria-hidden="true">
                  {items.slice(0, 3).map((e) => <i key={e.id} style={{ background: TONE_DOT[stOf(e).tone] }} />)}
                  {items.length > 3 && <em>+{items.length - 3}</em>}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="cal-agenda">
        <div className="t-label" style={{ marginBottom: 8 }}>{sel.getMonth() + 1}월 {sel.getDate()}일 ({DOW[sel.getDay()]}) · {selItems.length}건</div>
        {selItems.length ? (
          <ul className="items">
            {selItems.map((e) => (
              <li key={e.id} className="item" style={{ gridTemplateColumns: '44px minmax(0,1fr) auto', alignItems: 'center' }}>
                <span className="t-cap c3 num">{fmtTime(dateOf(e))}</span>
                <button className="row-btn" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0, minWidth: 0 }} onClick={() => open(e)}>
                  <span className="nm ellipsis" style={{ maxWidth: '100%' }}>{e.title}</span>
                  {subOf && <span className="sub" style={{ fontWeight: 400 }}>{subOf(e)}</span>}
                </button>
                <StatusBadge map={map} status={statusOf(e)} />
              </li>
            ))}
          </ul>
        ) : <p className="c3 t-cap" style={{ margin: 0 }}>{emptyText}</p>}
      </div>
    </div>
  );
}

// 실행 내역 — 프로젝트 화면의 '실행 내역' 보기 (리스트 · 보드 · 캘린더)
export function HistoryView({ fmt = 'list' }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const [type, setType] = useState('all');
  const view = fmt;
  const all = state.executions;
  const types = [...new Set(all.map((e) => e.type))];
  const stFilter = view === 'board' ? 'all' : st;
  const list = useMemo(() => all
    .filter((e) => (stFilter === 'all' || e.status === stFilter) && (type === 'all' || e.type === type) && (!q.trim() || e.title.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => (a.at < b.at ? 1 : -1)), [all, stFilter, type, q]);
  const sel = state.panel?.type === 'exec' ? state.panel.execId : null;
  const open = (e) => actions.openPanel({ type: 'exec', execId: e.id });
  const reset = () => { setSt('all'); setType('all'); setQ(''); };
  return (
    <>
      <div className="toolbar">
        <div className="input-icon search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="업무명 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="실행 내역 검색" />
          {q && <span className="clear"><IconButton icon={X} label="검색어 지우기" size="sm" tip={false} onClick={() => setQ('')} /></span>}
        </div>
        <Dropdown
          trigger={{ label: type === 'all' ? '업무 유형' : type, set: type !== 'all', aria: '업무 유형 필터' }}
          items={[{ id: 'all', label: '전체 유형', checked: type === 'all' }, ...types.map((t) => ({ id: t, label: t, checked: type === t }))]}
          onSelect={setType}
        />
      </div>
      {view !== 'board' && (
        <div style={{ marginBottom: 16, overflowX: 'auto' }}>
          <Seg label="실행 상태" value={st} onChange={setSt} options={[{ id: 'all', label: '전체', count: all.length }, ...ORDER.map((s) => ({ id: s, label: EXEC_STATUS[s].label, count: all.filter((e) => e.status === s).length }))]} />
        </div>
      )}
      {view === 'board' ? (
        list.length === 0 ? (
          <Empty title="조건에 맞는 실행 내역이 없어요" desc="검색어나 업무 유형을 바꿔 보세요." actions={<Button variant="secondary" onClick={reset}>필터 초기화</Button>} />
        ) : <StatusBoard list={list} order={ORDER} map={EXEC_STATUS} selId={sel} open={open} card={execCard(state)} label="실행 상태별 보드" emptyText="해당하는 업무가 없어요" />
      ) : view === 'calendar' ? (
        <MonthCalendar list={list} selId={sel} open={open} map={EXEC_STATUS} subOf={(e) => `${e.type} · ${e.requester} · ${e.approval ? `승인 ${e.approval.by}` : e.approvalNote}`} />
      ) : list.length === 0 ? (
        <Empty title={st === 'running' ? '진행 중인 업무가 없어요' : '조건에 맞는 실행 내역이 없어요'} desc="채팅에서 업무를 요청하면 실행 기록이 여기에 남아요." actions={<><Button variant="secondary" onClick={reset}>필터 초기화</Button><Button variant="primary" icon={MessageSquare} onClick={() => actions.goChat()}>채팅으로 가기</Button></>} />
      ) : bp === 'mobile' ? (
        <div className="mlist">
          {list.map((e) => (
            <div key={e.id} className="mitem" role="button" tabIndex={0} onClick={() => open(e)} onKeyDown={(k) => k.key === 'Enter' && open(e)}>
              <div className="row"><b className="grow ellipsis" style={{ fontWeight: 600 }}>{e.title}</b><StatusBadge map={EXEC_STATUS} status={e.status} /></div>
              <div className="t-cap c3">{e.type} · {e.requester} · {fmtDateTime(e.at)}</div>
              <div className="t-cap c3">승인 · {approvalText(e)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`tbl-wrap ${state.panel ? 'with-panel' : ''}`}>
          <table className="tbl" style={{ minWidth: state.panel ? 720 : 1060 }}>
            <thead>
              <tr><th>업무명</th><th>업무 유형</th><th className="opt-col">요청자</th><th className="opt-col">광고 계정</th><th>실행 일시</th><th>실행 상태</th><th className="opt-col">변경된 항목</th><th className="opt-col">사용자 승인</th></tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} onClick={() => open(e)} aria-selected={sel === e.id}>
                  <td style={{ maxWidth: 260 }}><button className="row-btn" onClick={(x) => { x.stopPropagation(); open(e); }}><span className="ellipsis">{e.title}</span></button></td>
                  <td className="nowrap">{e.type}</td>
                  <td className="nowrap opt-col">{e.requester}</td>
                  <td className="nowrap opt-col">{accountById(state, e.accountId)?.name || '—'}</td>
                  <td className="nowrap c2">{fmtDateTime(e.at)}</td>
                  <td><StatusBadge map={EXEC_STATUS} status={e.status} /></td>
                  <td className="c2 opt-col" style={{ maxWidth: 220 }}><span className="ellipsis" style={{ display: 'block' }}>{changesText(e)}</span></td>
                  <td className="c2 nowrap opt-col">{approvalText(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function LogIcon({ s }) {
  if (s === 'done') return <CircleCheck aria-label="완료" style={{ color: '#16803D' }} />;
  if (s === 'err') return <CircleX aria-label="실패" style={{ color: '#DC2626' }} />;
  if (s === 'wait') return <Clock aria-label="대기" style={{ color: '#0038FF' }} />;
  return <MinusCircle aria-label="건너뜀" style={{ color: '#A3A3A3' }} />;
}

export function ExecPanel({ execId }) {
  const { state, actions } = useStore();
  const e = state.executions.find((x) => x.id === execId);
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); const t = setTimeout(() => setLoading(false), 400); return () => clearTimeout(t); }, [execId]);
  if (!e) return null;
  const conv = e.convId && state.conversations.find((c) => c.id === e.convId);
  const cp = e.campaignId && state.campaigns.find((c) => c.id === e.campaignId);
  const draft = cp?.draftId && state.drafts[cp.draftId];
  const run = draft?.runId && state.runs[draft.runId];
  return (
    <>
      <PanelHeader title={e.title} icon={ListChecks} onClose={actions.closePanel} />
      <div className="panel-b" aria-busy={loading}>
        {loading ? (
          <div className="psec stack-12">
            <Skeleton w="40%" h={20} />
            <Skeleton h={14} /><Skeleton w="85%" h={14} /><Skeleton w="70%" h={14} />
            <Skeleton h={72} r={10} />
            <Skeleton w="60%" h={14} /><Skeleton w="75%" h={14} />
          </div>
        ) : (
          <>
            <div className="psec">
              <div className="row" style={{ marginBottom: 12 }}><StatusBadge map={EXEC_STATUS} status={e.status} /><span className="t-cap c3">{e.type}</span></div>
              <dl className="kv">
                <dt>업무 유형</dt><dd>{e.type}</dd>
                <dt>요청자</dt><dd>{e.requester}</dd>
                <dt>광고 계정</dt><dd>{accountById(state, e.accountId)?.name || '—'}</dd>
                <dt>실행 일시</dt><dd>{fmtDateTime(e.at)}</dd>
              </dl>
            </div>
            <div className="psec">
              <div className="psec-h"><h3>사용자 승인 정보</h3></div>
              {e.approval ? (
                <div className="note note-neutral" style={{ alignItems: 'flex-start' }}>
                  <ShieldCheck aria-hidden="true" style={{ color: '#163591' }} />
                  <div>
                    <b style={{ fontWeight: 600, color: '#171717' }}>{e.approval.by}</b>님이 승인했어요
                    <div className="t-cap">{fmtDateTime(e.approval.at)} · {e.approval.method}</div>
                  </div>
                </div>
              ) : (
                <Note tone={e.status === 'waiting' ? 'warning' : 'neutral'} icon={e.status === 'waiting' ? Clock : Info}>{e.approvalNote}</Note>
              )}
            </div>
            <div className="psec">
              <div className="psec-h"><h3>변경된 항목</h3></div>
              {e.changes.length ? (
                <div className="diff">
                  {e.changes.map((c, i) => (
                    <div className="diff-row" key={i}>
                      <span className="k">{c.k}</span>
                      {c.b !== '—' && <><span className="b">{c.b}</span><ArrowRight aria-hidden="true" /></>}
                      <span className="a">{c.a}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="c3" style={{ margin: 0 }}>변경한 항목이 없는 조회 업무예요.</p>}
            </div>
            <div className="psec">
              <div className="psec-h"><h3>실행 상세 기록</h3></div>
              <ul className="tl">
                {e.log.map((l, i) => (
                  <li key={i}>
                    <span className="ic"><LogIcon s={l.s} /></span>
                    <div><div>{l.t}</div><div className="tm">{fmtDateTime(l.at)}</div></div>
                  </li>
                ))}
                {e.status === 'running' && <li><span className="ic"><Clock aria-hidden="true" style={{ color: '#0038FF' }} /></span><div>진행 중이에요</div></li>}
              </ul>
            </div>
          </>
        )}
      </div>
      <div className="panel-f" style={{ flexWrap: 'wrap' }}>
        {conv ? <Button variant="secondary" icon={MessageSquare} onClick={() => actions.openConv(MAIN, { msgId: findMsgFor(state, { campaignId: e.campaignId, execId: e.id }) })}>대화에서 보기</Button> : <Button variant="secondary" icon={MessageSquare} disabled>연결된 채팅 없음</Button>}
        {e.status === 'waiting' && cp ? (
          <Button variant="primary" icon={SlidersHorizontal} onClick={() => actions.openPanel({ type: 'draft', draftId: actions.ensureDraftForCampaign(cp.id) })}>세팅 확인하기</Button>
        ) : run && ['partial', 'failed'].includes(e.status) ? (
          <Button variant="primary" onClick={() => actions.openPanel({ type: 'run', runId: run.id })}>실패 항목 확인</Button>
        ) : cp ? (
          <Button variant="secondary" icon={Megaphone} onClick={() => actions.openCampaign(cp.id)}>캠페인 보기</Button>
        ) : null}
      </div>
    </>
  );
}
