// 업무 루틴 · 아침 브리핑(Morning Brief) · 퇴근 브리핑(Daily Impact) 화면
import React, { useEffect, useMemo, useState } from 'react';
import {
  Sunrise, Sunset, ChevronDown, ArrowUpRight, ArrowDownRight, Minus, Download, ShieldAlert, ShieldCheck, Clock3, Check, ArrowRight, TriangleAlert, CircleCheck,
  Plug, Lock, Lightbulb, ListChecks, CalendarClock, BarChart3, Wallet, Building2, Megaphone, FolderKanban, MonitorPlay, Sparkles, LoaderCircle,
} from 'lucide-react';
import { G, useStore, briefById, briefUnread } from './store.jsx';
import { Button, Tabs, Seg, Note, Empty, useBreakpoint } from './ui.jsx';
import { AgentAvatar } from './agents.jsx';
import { AGENTS } from './team.js';
import { WORKSPACES, wsById } from './workspaces.js';
import { PLUGIN_BY, usableConn, canUse } from './plugins.js';
import { planDef } from './billing.js';
import { DOW_KO, DOW_ORDER, TZ_LIST, tzLabel, CHANNELS, hmLabel, daysLabel, nextBrief, routineErrors, briefPlan } from './routine.js';
import { briefMarkdown } from './brief.js';
import { won, fmtDateTime, fmtTime, josa } from './utils.js';

export const KIND = {
  morning: { ko: '아침 브리핑', en: 'Morning Brief', icon: Sunrise, line: '오늘의 새로운 가능성' },
  evening: { ko: '퇴근 브리핑', en: 'Daily Impact', icon: Sunset, line: '오늘 만들어 낸 변화' },
};
const agName = (id) => AGENTS[id]?.name || id;
const manwon = (n) => (Math.abs(n) >= 10000 ? `${(n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: Math.abs(n) >= 1000000 ? 0 : 1 })}만원` : won(n));
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}` : `${min}분`);
const dayTitle = (b) => { const [, m, d] = b.dateKey.split('-').map(Number); return `${m}월 ${d}일`; };

// 변화량: 좋은 방향이면 초록, 나쁜 방향이면 빨강 (화살표와 부호를 함께 보여 줘요)
function Delta({ v, good = 'up', label }) {
  if (v == null || isNaN(v)) return null;
  const flat = Math.abs(v) < 0.5;
  const up = v > 0;
  const ok = flat || good === 'flat' ? 'flat' : (up === (good === 'up')) ? 'good' : 'bad';
  const I = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return <span className="bf-dg">{label && <span className="bf-dl">{label}</span>}<span className={`bf-d is-${ok}`}><I aria-hidden="true" />{flat ? '변화 없음' : `${up ? '+' : ''}${v}%`}</span></span>;
}
function Kpi({ label, value, d1, d7, good = 'up', big, d1Label = '전일' }) {
  return (
    <div className={`bf-kpi ${big ? 'is-big' : ''}`}>
      <span className="bf-kl">{label}</span>
      <b className="bf-kv">{value}</b>
      <span className="bf-kd">{d1 != null && <Delta v={d1} good={good} label={d1Label} />}{d7 != null && <Delta v={d7} good={good} label="7일 평균" />}</span>
    </div>
  );
}
function Section({ icon: I, title, sub, open: open0 = true, children, id, count }) {
  const [open, setOpen] = useState(open0);
  useEffect(() => { setOpen(open0); }, [open0]);
  return (
    <section className={`bf-sec ${open ? 'is-open' : ''}`} id={id}>
      <button type="button" className="bf-sh" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
        {I && <I aria-hidden="true" />}<b>{title}</b>{count != null && <span className="bf-cnt">{count}</span>}{sub && <span className="bf-sub">{sub}</span>}<span className="grow" /><ChevronDown className="bf-chev" aria-hidden="true" />
      </button>
      {open && <div className="bf-sb">{children}</div>}
    </section>
  );
}

// ---------- 7일 추이 (전환 매출 · 오늘은 집계 중) ----------
function TrendChart({ trend }) {
  const [hi, setHi] = useState(null);
  const W = 560; const H = 150; const PL = 44; const PB = 22; const PT = 10;
  const max = Math.max(...trend.map((t) => t.revenue), 1);
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const bw = (W - PL) / trend.length;
  const y = (v) => PT + (H - PT - PB) * (1 - v / top);
  const ticks = [0, top / 2, top];
  const cur = hi != null ? trend[hi] : null;
  return (
    <figure className="bf-chart">
      <figcaption className="bf-chart-t">최근 7일 전환 매출<span>막대에 올리면 광고비 · ROAS를 함께 보여 줘요</span></figcaption>
      <div className="bf-chart-w">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="최근 7일 전환 매출 추이" onMouseLeave={() => setHi(null)}>
          <defs><pattern id="bf-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#dbe3f7" /><line x1="0" y1="0" x2="0" y2="6" stroke="#163591" strokeWidth="2" opacity=".35" /></pattern></defs>
          {ticks.map((t) => <g key={t}><line x1={PL} x2={W} y1={y(t)} y2={y(t)} className="bf-grid" /><text x={PL - 6} y={y(t) + 4} className="bf-ax" textAnchor="end">{t ? `${Math.round(t / 10000).toLocaleString('ko-KR')}만` : '0'}</text></g>)}
          {trend.map((t, i) => {
            const x = PL + i * bw + bw * 0.22;
            const w = bw * 0.56;
            const yy = y(t.revenue);
            const h = Math.max(2, H - PB - yy);
            return (
              <g key={t.day} onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onBlur={() => setHi(null)} tabIndex={0} aria-label={`${t.day} 전환 매출 ${won(t.revenue)}${t.partial ? ' (집계 중)' : ''}`}>
                <rect x={PL + i * bw} y={PT} width={bw} height={H - PT - PB} fill="transparent" />
                <path d={`M${x},${H - PB} V${yy + 4} Q${x},${yy} ${x + 4},${yy} H${x + w - 4} Q${x + w},${yy} ${x + w},${yy + 4} V${H - PB} Z`} className={`bf-bar ${t.partial ? 'is-partial' : ''} ${hi === i ? 'is-hi' : ''}`} fill={t.partial ? 'url(#bf-hatch)' : undefined} />
                <text x={x + w / 2} y={H - 6} className="bf-ax" textAnchor="middle">{t.partial ? '오늘' : t.day}</text>
              </g>
            );
          })}
        </svg>
        {cur && (
          <div className="bf-tip" style={{ left: `${((PL + hi * bw + bw / 2) / W) * 100}%` }} role="status">
            <b>{cur.partial ? `오늘 (${cur.day}) · 집계 중` : cur.day}</b>
            <span>전환 매출 {won(cur.revenue)}</span><span>광고비 {won(cur.spend)}</span><span>ROAS {cur.roas}%</span>
          </div>
        )}
      </div>
      <table className="sr-only"><caption>최근 7일 성과</caption><thead><tr><th>날짜</th><th>전환 매출</th><th>광고비</th><th>ROAS</th></tr></thead><tbody>{trend.map((t) => <tr key={t.day}><td>{t.day}{t.partial ? ' (집계 중)' : ''}</td><td>{won(t.revenue)}</td><td>{won(t.spend)}</td><td>{t.roas}%</td></tr>)}</tbody></table>
    </figure>
  );
}

// ---------- 공통: 데이터 준비 · 빠진 데이터 ----------
function Prep({ b }) {
  const { actions } = useStore();
  const p = b.prep || {};
  return (
    <div className="bf-prep">
      <div className="bf-prep-r">
        <span className="bf-avs" aria-label="브리핑을 준비한 에이전트">{(p.agents || []).map((a) => <span key={a.agent} title={`${agName(a.agent)} · ${a.task}`}><AgentAvatar id={a.agent} size={20} /></span>)}</span>
        <span className="t-cap c3">{(p.agents || []).length}개 에이전트가 준비 · {(p.sources || []).join(' · ')}</span>
      </div>
      {(p.missing || []).length > 0 && (
        <ul className="bf-miss">
          {p.missing.map((m) => (
            <li key={m.label}><Info14 /><span><b>{m.label}</b> {m.why}</span>{m.plugin && <button type="button" className="bf-link" onClick={() => actions.openPlugin(m.plugin)}>{PLUGIN_BY[m.plugin]?.name} 연결</button>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
const Info14 = () => <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>;

// ---------- 아침 브리핑 ----------
const NoPerf = () => <p className="c2 bf-empty">아직 확인할 수 있는 광고 성과가 없어요. 광고 계정을 연결하거나 첫 광고를 준비해 보세요.</p>;
function MorningPerf({ b, full }) {
  const t = b.perf.total;
  if (b.noData) return <NoPerf />;
  return (
    <>
      <div className="bf-kpis">
        <Kpi label="광고비" value={manwon(t.spend)} d1={full ? t.d1.spend : null} good="flat" />
        <Kpi label="광고 전환 매출" value={manwon(t.revenue)} d1={t.d1.revenue} d7={full ? t.d7.revenue : null} />
        <Kpi label="구매 전환" value={`${t.purchases.toLocaleString('ko-KR')}건`} d1={full ? t.d1.purchases : null} />
        <Kpi label="ROAS" value={`${t.roas}%`} d1={t.d1.roas} d7={t.d7.roas} />
        <Kpi label="CPA" value={won(t.cpa)} d1={t.d1.cpa} d7={full ? t.d7.cpa : null} good="down" />
      </div>
      {full && (
        <>
          <WsPerfTable rows={b.perf.byWs} />
          {b.perf.movers.length > 0 && (
            <div className="bf-movers">
              <span className="bf-mini">성과가 크게 움직인 캠페인 · ROAS 전일 대비</span>
              <ul>{b.perf.movers.map((m) => <li key={m.campaignId}><span className="grow ellipsis">{m.name}<span className="c3"> · {m.ws}</span></span><Delta v={m.change} /></li>)}</ul>
            </div>
          )}
        </>
      )}
    </>
  );
}
function WsPerfTable({ rows, evening }) {
  return (
    <div className="bf-tbl-w">
      <table className="bf-tbl">
        <thead><tr><th>업체</th><th>광고비</th><th>전환 매출</th><th>ROAS</th><th>CPA</th><th>{evening ? '전일 같은 시간 대비' : '전일 대비'}</th></tr></thead>
        <tbody>{rows.map((w) => <tr key={w.wsId}><th scope="row">{w.name}</th><td>{manwon(w.spend)}</td><td>{manwon(w.revenue)}</td><td>{w.roas}%</td><td>{won(w.cpa)}</td><td><Delta v={w.d1.roas} label="ROAS" /></td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Insights({ b, full }) {
  const { actions } = useStore();
  const [open, setOpen] = useState(full ? b.insights[0]?.id : null);
  const taskOf = (id) => b.tasks.find((t) => t.id === id);
  const src = (s) => {
    if (s.kind === 'creative') return () => actions.openPanel({ type: 'creative', creativeId: s.id });
    if (s.kind === 'library') return () => actions.nav('library');
    if (s.kind === 'ws') return () => actions.nav('workspaces');
    return null;
  };
  return (
    <ul className="bf-ins">
      {b.insights.map((x, i) => {
        const on = open === x.id;
        const t = x.follow && taskOf(x.follow);
        const go = src(x.source);
        return (
          <li key={x.id} className={on ? 'is-open' : ''}>
            <button type="button" className="bf-in-h" aria-expanded={on} onClick={() => setOpen(on ? null : x.id)}>
              <span className="bf-n">{i + 1}</span>
              <span className="grow"><b>{x.title}</b>{!on && <span className="bf-in-s">{x.body}</span>}</span>
              {x.fresh ? <span className="bf-tag is-new">새로 확인</span> : <span className="bf-tag">이전에 확인</span>}
              <ChevronDown className="bf-chev" aria-hidden="true" />
            </button>
            {on && (
              <div className="bf-in-b">
                <p>{x.body}</p>
                <dl>
                  <div><dt>발견 근거</dt><dd>{x.evidence}</dd></div>
                  <div><dt>출처</dt><dd>{go ? <button type="button" className="bf-link" onClick={go}>{x.source.label} · 원문 보기</button> : x.source.label}</dd></div>
                  <div><dt>정보 수집</dt><dd>{fmtDateTime(x.collectedAt)}</dd></div>
                  <div><dt>관련 업체</dt><dd>{wsById(x.wsId)?.name || '전체 업체'}</dd></div>
                  <div><dt>실무 적용</dt><dd>{x.howTo}</dd></div>
                </dl>
                {t && (
                  <div className="bf-in-f">
                    <span className="t-cap c2">후속 업무 · {t.title}</span>
                    {t.status === 'delegated' ? <span className="bf-tag is-ok"><Check aria-hidden="true" />맡김</span> : <Button size="sm" variant="secondary" onClick={() => G.delegateBriefTasks(b.id, [t.id])}>후속 업무 맡기기</Button>}
                  </div>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Tasks({ b }) {
  const { state, actions } = useStore();
  const open = b.tasks.filter((t) => t.status !== 'delegated');
  const [sel, setSel] = useState([]);
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selN = sel.filter((id) => open.some((t) => t.id === id));
  const cr = (ids) => b.tasks.filter((t) => ids.includes(t.id)).reduce((a, t) => a + t.credits, 0);
  const jobOf = (t) => t.jobId && state.jobs?.[t.jobId];
  if (!b.tasks.length) return <p className="c2 bf-empty">지금 새로 추천할 업무가 없어요. 진행 중인 업무와 승인된 범위의 후속 업무는 제가 이어서 배정할게요.</p>;
  return (
    <>
      <ul className="bf-tasks">
        {b.tasks.map((t) => {
          const j = jobOf(t);
          const done = t.status === 'delegated';
          return (
            <li key={t.id} className={`${done ? 'is-done' : ''} ${t.status === 'later' ? 'is-later' : ''}`}>
              {done ? <span className="bf-ck is-on" aria-hidden="true"><Check /></span> : <input type="checkbox" className="bf-cb" checked={sel.includes(t.id)} onChange={() => toggle(t.id)} aria-label={`${t.title} 선택`} />}
              <span className="grow bf-t-main">
                <b>{t.title}</b>
                <span className="bf-t-why">{t.reason}</span>
                <span className="bf-t-meta">
                  <span className="bf-ag"><AgentAvatar id={t.agent} size={16} />{agName(t.agent)}</span>
                  <span>{wsById(t.wsId)?.name}</span>
                  <span>{t.credits ? `예상 ${t.credits} 크레딧` : '크레딧 없음'}</span>
                  {t.status === 'later' && <span>나중에 확인</span>}
                </span>
                {t.effect && <span className="bf-t-eff">예상 효과 · {t.effect}</span>}
              </span>
              {done ? (
                <button type="button" className="bf-link bf-t-go" onClick={() => actions.openWork({ projectId: j?.projectId, jobId: t.jobId })}>{j ? (['done', 'partial'].includes(j.status) ? '완료 · 결과 보기' : '진행 보기') : '맡김'}</button>
              ) : (
                <Button size="sm" variant="secondary" className="bf-t-go" onClick={() => G.delegateBriefTasks(b.id, [t.id])}>업무 맡기기</Button>
              )}
            </li>
          );
        })}
      </ul>
      {open.length > 0 && (
        <div className="bf-acts">
          <Button size="sm" variant="primary" disabled={!selN.length} onClick={() => { G.delegateBriefTasks(b.id, selN); setSel([]); }}>선택한 업무 맡기기{selN.length ? ` (${selN.length})` : ''}</Button>
          <Button size="sm" variant="secondary" onClick={() => G.delegateBriefTasks(b.id, open.map((t) => t.id))}>전체 업무 맡기기</Button>
          <Button size="sm" variant="ghost" onClick={() => G.laterBriefTasks(b.id, open.map((t) => t.id))}>나중에 확인하기</Button>
          <span className="grow" />
          {selN.length > 0 && <span className="t-cap c3">선택한 업무 예상 {cr(selN)} 크레딧</span>}
        </div>
      )}
    </>
  );
}

function Schedule({ b }) {
  const { actions } = useStore();
  const s = b.schedule;
  const groups = [
    ['진행 중인 업무', s.running], ['이전 업무일에서 이어지는 작업', s.carry], ['예약된 광고 캠페인', s.campaigns], ['자동 실행 예정 업무', s.auto], ['확인이 필요한 업무', s.ask],
  ];
  return (
    <div className="bf-sched">
      {groups.map(([label, list]) => (
        <div key={label} className="bf-sg">
          <span className="bf-mini">{label} <span className="c3">{list.length}</span></span>
          {list.length ? (
            <ul>{list.slice(0, 5).map((x, i) => <li key={`${x.title}${i}`}>{x.agent ? <AgentAvatar id={x.agent} size={16} /> : <Megaphone className="bf-ic" aria-hidden="true" />}<span className="grow ellipsis">{x.title}</span><span className="c3 t-cap">{x.state || x.ws}</span>{x.jobId && <button type="button" className="bf-link" onClick={() => actions.openWork({ projectId: x.projectId, jobId: x.jobId })}>보기</button>}</li>)}</ul>
          ) : <p className="t-cap c3">없어요</p>}
        </div>
      ))}
      {s.opps > 0 && <p className="t-cap c2">Scout가 찾은 새 업무 제안 {s.opps}개도 기다리고 있어요.</p>}
      <p className="t-cap c3">이미 승인돼 실행 중인 업무는 다시 추천하지 않고, 기존 목표 안의 후속 업무는 제가 바로 배정해요. 새 목표나 추가 비용이 필요한 업무만 여쭤봐요.</p>
    </div>
  );
}

// ---------- 퇴근 브리핑 ----------
function Impact({ b, full }) {
  const im = b.impact;
  return (
    <>
      <div className="bf-hero">
        <div><span>완료한 업무</span><b>{im.done}<small>개</small></b><em>전체 {im.total}개</em></div>
        <div><span>예상 업무 절감 시간</span><b>{im.savedMin >= 60 ? <>{Math.floor(im.savedMin / 60)}<small>시간</small> {im.savedMin % 60}<small>분</small></> : <>{im.savedMin}<small>분</small></>}</b><em>예상치 · 수동 작업 소요 시간 기준</em></div>
        <div><span>신규 광고 세팅</span><b>{im.campaigns}<small>개</small></b><em>실제 업무 실행 결과</em></div>
        <div><span>신규 광고 소재 제작</span><b>{im.creatives}<small>종</small></b><em>실제 업무 실행 결과</em></div>
      </div>
      {full && (
        <dl className="bf-sub-stats">
          <div><dt>진행 중</dt><dd>{im.running}개</dd></div>
          <div><dt>확인이 필요한 업무</dt><dd>{im.ask}개</dd></div>
          <div><dt>광고 운영 최적화</dt><dd>{im.optimizations}회</dd></div>
          <div><dt>자동화로 처리한 반복 업무</dt><dd>{im.automated}건</dd></div>
          <div><dt>Shield가 처리한 이슈</dt><dd>{im.issues}건</dd></div>
        </dl>
      )}
      {im.total === 0 && <p className="t-cap c2">오늘은 아직 맡긴 업무가 없어요. 아래 광고 성과는 연결된 광고 계정에서 관측한 값이에요.</p>}
    </>
  );
}
function EveningPerf({ b, full }) {
  const t = b.perfToday.total;
  if (b.noData) return <NoPerf />;
  return (
    <>
      <div className="bf-kpis">
        <Kpi label="광고비" value={manwon(t.spend)} d1={full ? t.d1.spend : null} good="flat" d1Label="전일" />
        <Kpi label="광고 전환 매출" value={manwon(t.revenue)} d1={t.d1.revenue} d1Label="전일" />
        <Kpi label="구매 전환" value={`${t.purchases.toLocaleString('ko-KR')}건`} d1={full ? t.d1.purchases : null} d1Label="전일" />
        <Kpi label="ROAS" value={`${t.roas}%`} d1={t.d1.roas} d1Label="전일" />
        <Kpi label="CPA" value={won(t.cpa)} d1={t.d1.cpa} good="down" d1Label="전일" />
      </div>
      <TrendChart trend={b.perfToday.trend} />
      {b.perfToday.delay.length > 0 && <Note tone="warning" icon={Clock3}>{b.perfToday.delay.map((d) => `${d.ws}: ${d.note}`).join(' ')}</Note>}
      {full && <WsPerfTable rows={b.perfToday.byWs} evening />}
    </>
  );
}
function AgentAds({ b }) {
  const a = b.agentAds;
  const m = a.metrics;
  return (
    <>
      <div className="bf-aa">
        <div><span>신규 세팅한 캠페인</span><b>{a.newCampaigns}개</b></div>
        <div><span>실제 집행 시작</span><b>{a.started}개</b></div>
        <div><span>집행 예정</span><b>{a.scheduled}개</b></div>
      </div>
      {a.newCampaigns > 0 && (a.collecting ? (
        <Note tone="info" icon={LoaderCircle}><b>성과 수집 중</b> · 오늘 새롭게 집행한 광고는 아직 성과 데이터를 수집하고 있어요. 충분한 데이터가 쌓이면 다시 분석해서 알려드릴게요.</Note>
      ) : m && (
        <dl className="bf-sub-stats">
          <div><dt>노출</dt><dd>{m.impressions.toLocaleString('ko-KR')}</dd></div>
          <div><dt>클릭</dt><dd>{m.clicks.toLocaleString('ko-KR')}</dd></div>
          <div><dt>구매 전환</dt><dd>{m.purchases}건</dd></div>
          <div><dt>귀속 매출</dt><dd>{won(m.revenue)}</dd></div>
          <div><dt>ROAS · CPA</dt><dd>{m.roas}% · {won(m.cpa)}</dd></div>
        </dl>
      ))}
      {[['기존 광고 최적화', a.optim], ['광고 소재 교체 · 추가', a.swaps], ['예산 조정', a.budget]].map(([l, list]) => list.length > 0 && <p key={l} className="t-cap c2"><b className="c1">{l}</b> · {list.join(', ')}</p>)}
      <div className="bf-three" aria-label="성과 구분">
        <div><b>업무 실행 결과</b><span>에이전트가 실제로 수행한 업무 · 위 업무 임팩트</span></div>
        <div><b>관측된 광고 성과</b><span>광고 집행 뒤 수집된 성과 데이터 · KRILL만의 효과로 보지 않아요</span></div>
        <div><b>증분 임팩트</b><span>비교 실험 같은 검증 근거가 아직 없어 제공하지 않아요</span></div>
      </div>
    </>
  );
}
function WsResults({ b, full }) {
  const { actions } = useStore();
  const [open, setOpen] = useState(full && b.wsResults.length === 1 ? b.wsResults[0].wsId : null);
  return (
    <ul className="bf-ws">
      {b.wsResults.map((w) => {
        const on = open === w.wsId;
        return (
          <li key={w.wsId} className={on ? 'is-open' : ''}>
            <button type="button" className="bf-ws-h" aria-expanded={on} onClick={() => setOpen(on ? null : w.wsId)}>
              <Building2 aria-hidden="true" /><b>{w.name}</b><span className="c3 t-cap">완료 {w.done.length} · 진행 중 {w.running.length}</span><span className="grow" /><span className="t-cap">ROAS {w.perf.roas}%</span><Delta v={w.perf.d1.roas} /><ChevronDown className="bf-chev" aria-hidden="true" />
            </button>
            {on && (
              <dl className="bf-ws-b">
                <div><dt>제품</dt><dd>{w.products.join(', ') || '—'}</dd></div>
                <div><dt>프로젝트</dt><dd>{w.projects.length ? w.projects.map((p) => <button key={p.id} type="button" className="bf-link" onClick={() => actions.openProject(p.id)}>{p.title}</button>) : '—'}</dd></div>
                <div><dt>완료한 업무</dt><dd>{w.done.join(', ') || '오늘 완료한 업무가 없어요'}</dd></div>
                <div><dt>제작한 결과물</dt><dd>{w.outputs.join(', ') || '—'}</dd></div>
                <div><dt>캠페인 상태</dt><dd>집행 중 {w.campaigns.active}개 · 일시중지 · 준비 {w.campaigns.paused}개</dd></div>
                <div><dt>주요 성과 변화</dt><dd>전환 매출 {manwon(w.perf.revenue)} · ROAS {w.perf.roas}% (전일 같은 시간 대비 {w.perf.d1.roas > 0 ? '+' : ''}{w.perf.d1.roas}%)</dd></div>
                <div><dt>진행 중인 업무</dt><dd>{w.running.join(', ') || '—'}</dd></div>
                <div><dt>다음 개선 방향</dt><dd>{w.next}</dd></div>
              </dl>
            )}
          </li>
        );
      })}
    </ul>
  );
}
function Resources({ b }) {
  const r = b.resources;
  return (
    <>
      <div className="bf-res">
        <div><span>사용한 크레딧</span><b>{r.creditsUsed.toLocaleString('ko-KR')}</b><em>KRILL 업무 자원</em></div>
        <div><span>남은 크레딧</span><b>{r.creditsLeft.toLocaleString('ko-KR')}</b><em>{r.plan} 플랜 기준</em></div>
        <div><span>플랜 외 추가 결제</span><b>{won(r.extraPaid)}</b><em>추가 크레딧 결제</em></div>
        <div><span>실제 광고비 집행</span><b>{manwon(r.adSpend)}</b><em>광고 계정에서 집행 · KRILL 결제와 별도</em></div>
      </div>
      <p className="t-cap c2">{r.plan} 플랜 구독료 {r.planPrice ? `월 ${won(r.planPrice)}` : '무료'} · {r.subToday ? `오늘 ${won(r.subToday)} 결제됨` : '오늘 청구 없음'}{r.byWs.length ? ` · 업체별 크레딧 ${r.byWs.map((x) => `${x.ws} ${x.n}`).join(' · ')}` : ''}</p>
    </>
  );
}
function Next({ b }) {
  const { actions } = useStore();
  const n = b.next;
  const groups = [['아직 완료되지 않은 업무', n.unfinished.map((x) => x.title)], ['승인된 광고 자동 운영', n.auto], ['성과 모니터링 · 이상 집행 감시', n.monitor], ['추가 분석이 필요한 캠페인', n.analysis], ['다음 업무일 준비', n.tomorrow], ['다음 업무일 추천 업무', n.recommend.map((x) => `${x.title} · ${agName(x.agent)}${x.credits ? ` · 예상 ${x.credits} 크레딧` : ''}`)]];
  return (
    <div className="bf-sched">
      {groups.filter(([, l]) => l.length).map(([label, list]) => (
        <div key={label} className="bf-sg"><span className="bf-mini">{label}</span><ul>{list.slice(0, 5).map((x, i) => <li key={i}><span className="grow">{x}</span></li>)}</ul></div>
      ))}
      {n.unfinished.length > 0 && <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => actions.openWork({})}>에이전트 업무 확인</Button>}
    </div>
  );
}

// ---------- 브리핑 본문 (채팅 카드 · 기록 상세 공용) ----------
export function BriefBody({ b, full = false }) {
  const { state } = useStore();
  const offAuto = state.routine?.offHours !== false;
  if (b.kind === 'morning') {
    return (
      <>
        <Section icon={BarChart3} title="어제의 광고 성과" sub={b.basis} id={`${b.id}-perf`}><MorningPerf b={b} full={full} /></Section>
        <Section icon={Lightbulb} title="오늘의 마케팅 인사이트" count={b.insights.length} id={`${b.id}-ins`}>
          <Insights b={b} full={full} />
          {b.locked?.insights && <p className="bf-lock"><Lock aria-hidden="true" />{planDef(b.plan).name} 플랜은 인사이트 {b.insights.length}개까지 받아요. Pro 플랜부터 복수 업체 맞춤 인사이트를 5개까지 받을 수 있어요.</p>}
        </Section>
        <Section icon={ListChecks} title="오늘의 추천 업무" count={b.tasks.length} id={`${b.id}-tasks`}>
          <Tasks b={b} />
          {b.locked?.tasks && <p className="bf-lock"><Lock aria-hidden="true" />심층 성과 분석 · 상세페이지 개선 같은 후속 업무 추천은 Pro 플랜부터 받을 수 있어요.</p>}
        </Section>
        <Section icon={CalendarClock} title="오늘의 업무 일정" open={full} sub={`진행 중 ${b.schedule.running.length} · 확인 필요 ${b.schedule.ask.length}`} id={`${b.id}-sched`}><Schedule b={b} /></Section>
        <Prep b={b} />
      </>
    );
  }
  return (
    <>
      <Section icon={Sparkles} title="오늘의 업무 임팩트" id={`${b.id}-impact`}><Impact b={b} full={full} /></Section>
      <Section icon={BarChart3} title="오늘의 광고 성과" sub={b.basis} id={`${b.id}-perf`}><EveningPerf b={b} full={full} /></Section>
      <Section icon={Megaphone} title="오늘 에이전트가 실행한 광고" open={full} sub={`신규 ${b.agentAds.newCampaigns} · 집행 시작 ${b.agentAds.started}`} id={`${b.id}-ads`}><AgentAds b={b} /></Section>
      <Section icon={Building2} title="업체 및 프로젝트별 결과" count={b.wsResults.length} open={full} id={`${b.id}-ws`}><WsResults b={b} full={full} /></Section>
      <Section icon={Wallet} title="오늘 사용한 업무 자원" open={full} sub={`크레딧 ${b.resources.creditsUsed} 사용`} id={`${b.id}-res`}><Resources b={b} /></Section>
      <Section icon={CalendarClock} title="퇴근 이후 · 다음 업무일" open={full} id={`${b.id}-next`}><Next b={b} /></Section>
      <p className="bf-close">{offAuto ? '남은 업무는 저희가 이어서 진행할게요. 다음 업무일 아침에 새로운 소식을 가져올게요.' : '업무 시간 외 자율 실행이 꺼져 있어서, 진행 중인 업무는 안전한 지점에서 멈추고 다음 업무 시작 시간에 이어서 할게요. 집행 중인 광고는 승인된 운영 규칙대로 유지하고 안전 모니터링은 계속해요.'}</p>
      <Prep b={b} />
    </>
  );
}

// 리포트 내보내기: Claude 아티팩트 안에서는 downloads 기능으로, 단독 페이지(Vercel · 공유 파일)에서는 브라우저 다운로드로 저장해요
let dlNs;
const downloadsNs = () => {
  if (dlNs === undefined) {
    try { dlNs = typeof window !== 'undefined' && window.claude?.use ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null); } catch (e) { dlNs = Promise.resolve(null); }
  }
  return dlNs;
};
export async function exportBrief(b, aiName) {
  const md = briefMarkdown(b, aiName);
  const filename = `KRILL-${b.kind === 'morning' ? 'morning-brief' : 'daily-impact'}-${b.dateKey}.md`;
  const ns = await downloadsNs();
  if (ns) {
    try { await ns.save({ filename, data: md }); } catch (e) { /* 저장을 취소했거나 이 화면에서 저장할 수 없어요 */ }
    return;
  }
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function BriefHead({ b }) {
  const K = KIND[b.kind];
  return (
    <div className={`bf-head is-${b.kind}`}>
      <span className="bf-ico"><K.icon aria-hidden="true" /></span>
      <span className="grow">
        <b>{K.ko}<span className="bf-en"> · {K.en}</span></b>
        <span className="t-cap c3">{dayTitle(b)} {fmtTime(b.at)} · {b.wsIds.length > 1 ? `업체 ${b.wsIds.length}곳` : wsById(b.wsIds[0])?.name}{b.manual ? ' · 바로 실행' : ''}</span>
      </span>
      {(b.delivery?.channels || []).filter((c) => c.id !== 'chat').map((c) => <span key={c.id} className={`bf-tag ${c.ok ? 'is-ok' : ''}`} title={c.why || c.note || ''}>{c.ok ? <Check aria-hidden="true" /> : <Plug aria-hidden="true" />}{CHANNELS.find((x) => x.id === c.id)?.label}</span>)}
    </div>
  );
}

// 채팅 카드
export function BriefMsg({ m }) {
  const { state, actions } = useStore();
  const b = briefById(state, m.briefId);
  useEffect(() => {
    if (!b || b.read || state.route !== 'chat') return undefined;
    const t = setTimeout(() => G.markBriefRead(b.id), 1500);
    return () => clearTimeout(t);
  }, [b?.id, b?.read, state.route]);
  if (!b) return <div className="bubble"><p className="c2">이 브리핑은 브리핑 기록에서 지워졌어요.</p></div>;
  const open = (tab = 'history') => actions.openRoutine({ tab, briefId: b.id });
  return (
    <div className="bf-card" data-brief={b.kind}>
      <BriefHead b={b} />
      <p className="bf-greet">{b.greet}</p>
      <BriefBody b={b} />
      <div className="mcard-f bf-foot">
        {b.kind === 'morning' ? (
          <>
            <Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => open()}>상세 내용 확인하기</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.openPerf({ tab: 'creatives' })}>상세 성과 보기</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.nav('library')}>광고 라이브러리에서 확인</Button>
            <Button size="sm" variant="ghost" icon={Download} onClick={() => exportBrief(b, AGENTS.master.name)}>리포트 내보내기</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="primary" onClick={() => open()}>오늘의 전체 리포트 보기</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.openPerf({ tab: 'overview' })}>업체별 성과 확인하기</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.openPerf({ tab: 'impact' })}>AI 임팩트 자세히 보기</Button>
            <Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({})}>에이전트 업무 확인</Button>
            <Button size="sm" variant="secondary" onClick={() => actions.openRoutine({ tab: 'history', briefId: b.id, focus: 'next' })}>다음 업무 확인하기</Button>
            <Button size="sm" variant="ghost" icon={Download} onClick={() => exportBrief(b, AGENTS.master.name)}>리포트 내보내기</Button>
          </>
        )}
      </div>
    </div>
  );
}

// 중요 이슈 알림
export function IssueMsg({ m }) {
  const { state, actions } = useStore();
  const is = (state.brief?.issues || []).find((x) => x.id === m.issueId);
  if (!is) return null;
  const pick = (id) => {
    G.issueDecision(is.id, id);
    if (id === 'reconnect') actions.nav('accounts');
    if (id === 'billing') actions.openBilling({ tab: 'credits' });
  };
  return (
    <div className={`mcard bf-issue ${is.need && !is.resolved ? 'is-need' : ''}`}>
      <div className="mcard-h">{is.need && !is.resolved ? <ShieldAlert className="ic-warn" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}<b>중요 이슈 · {is.title}</b><span className="grow" /><span className="t-cap c3">{is.ws} · {fmtTime(is.at)}</span></div>
      <div className="bf-issue-b">
        <p>{is.body}</p>
        <p className="bf-issue-auto"><AgentAvatar id="shield" size={18} /><span><b>Shield</b> {is.auto}</span></p>
      </div>
      {is.need && (
        <div className="mcard-f">
          {is.resolved || is.choice === 'later' ? <span className="t-cap c2"><CircleCheck aria-hidden="true" className="bf-ok" /> {is.actions.find((a) => a.id === is.choice)?.label || '확인함'}{is.choice === 'later' ? ' · 퇴근 브리핑에서 다시 알려 드릴게요' : ''}</span>
            : is.actions.map((a, i) => <Button key={a.id} size="sm" variant={i === 0 ? 'primary' : 'secondary'} onClick={() => pick(a.id)}>{a.label}</Button>)}
        </div>
      )}
    </div>
  );
}

// ---------- 업무 루틴 설정 ----------
function Sw({ on, onChange, label, sub, disabled }) {
  return (
    <div className={`rt-row ${disabled ? 'is-dis' : ''}`}>
      <span className="grow"><b>{label}</b>{sub && <span>{sub}</span>}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="rt-sw" disabled={disabled} onClick={() => onChange(!on)}><i /></button>
    </div>
  );
}
export function DaysPicker({ value, onChange }) {
  const toggle = (d) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  return (
    <div className="rt-days" role="group" aria-label="근무 요일">
      {DOW_ORDER.map((d) => <button key={d} type="button" className={`rt-day ${d === 0 || d === 6 ? 'is-we' : ''}`} aria-pressed={value.includes(d)} onClick={() => toggle(d)}>{DOW_KO[d]}</button>)}
    </div>
  );
}
export function TimePair({ value, onChange }) {
  return (
    <div className="rt-times">
      <label><span className="field-label">업무 시작 시간</span><input type="time" className="input" value={value.start} step="900" onChange={(e) => onChange({ ...value, start: e.target.value || value.start })} /></label>
      <label><span className="field-label">퇴근 시간</span><input type="time" className="input" value={value.end} step="900" onChange={(e) => onChange({ ...value, end: e.target.value || value.end })} /></label>
    </div>
  );
}

export function RoutineForm() {
  const { state, actions } = useStore();
  const saved = state.routine;
  const initOf = (r) => (r.skipped || !r.setAt ? { ...r, morning: true, evening: true } : { ...r });
  const [v, setV] = useState(() => initOf(saved));
  const [msg, setMsg] = useState('');
  useEffect(() => { setV(initOf(state.routine)); }, [state.routine?.setAt]);
  const errs = routineErrors(v);
  const planId = state.bill?.plan || 'free';
  const bp = briefPlan(planId);
  const lim = planDef(planId).ws || 1;
  const all = v.targets === 'all' || !Array.isArray(v.targets);
  const set = (patch) => { setV((x) => ({ ...x, ...patch })); setMsg(''); };
  const dirty = JSON.stringify((({ setAt, since, skipped, ...x }) => x)(v)) !== JSON.stringify((({ setAt, since, skipped, ...x }) => x)(saved));
  const nb = nextBrief(saved, state.brief?.done);
  const chanState = (c) => {
    if (!c.plugin) return { ok: true };
    const conn = usableConn(state.plug, c.plugin, {});
    if (!bp.external) return { ok: false, why: 'Team 플랜에서 쓸 수 있어요', lock: true };
    if (!conn) return { ok: false, why: '플러그인 연결이 필요해요', connect: true };
    if (!canUse(conn, 'exec')) return { ok: false, why: '발송 권한을 켜야 보낼 수 있어요', connect: true };
    return { ok: true, why: conn.account };
  };
  const save = () => { if (G.saveRoutine(v)) setMsg('저장했어요. 다음 예정 브리핑부터 적용돼요.'); };
  return (
    <div className="rt-form">
      <div className="rt-status">
        {saved.setAt ? (
          <><Clock3 aria-hidden="true" /><span className="grow"><b>{daysLabel(saved.days)} · {hmLabel(saved.start)} ~ {hmLabel(saved.end)}</b><span>{nb ? `다음 브리핑 · ${nb.label} ${KIND[nb.kind].ko}` : '정기 브리핑이 모두 꺼져 있어요'} · {tzLabel(saved.tz)}</span></span></>
        ) : (
          <><Clock3 aria-hidden="true" /><span className="grow"><b>정기 브리핑이 꺼져 있어요</b><span>업무 시간을 저장하면 다음 예정 시간부터 브리핑을 보내 드려요.</span></span></>
        )}
      </div>
      <section className="rt-sec">
        <h3 className="h-card">업무 시간</h3>
        <span className="field-label">근무 요일</span>
        <DaysPicker value={v.days} onChange={(days) => set({ days })} />
        {errs.days && <p className="field-err" role="alert">{errs.days}</p>}
        <label className="rt-tz"><span className="field-label">시간대</span>
          <select className="select input" value={v.tz} onChange={(e) => set({ tz: e.target.value })}>{(TZ_LIST.some(([k]) => k === v.tz) ? TZ_LIST : [[v.tz, v.tz], ...TZ_LIST]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <TimePair value={v} onChange={(x) => set({ start: x.start, end: x.end })} />
        {errs.time && <p className="field-err" role="alert">{errs.time}</p>}
        <p className="field-hint">업무 시작 · 퇴근 시간은 에이전트가 일을 멈추는 시간이 아니라, 업무 정보를 정기적으로 전해 드리는 기준 시간이에요.</p>
      </section>
      <section className="rt-sec">
        <h3 className="h-card">브리핑</h3>
        <Sw on={v.morning} onChange={(x) => set({ morning: x })} label="아침 브리핑 · Morning Brief" sub={`${hmLabel(v.start)}에 어제의 성과 · 오늘의 인사이트 · 추천 업무를 보내요`} />
        <Sw on={v.evening} onChange={(x) => set({ evening: x })} label="퇴근 브리핑 · Daily Impact" sub={`${hmLabel(v.end)}에 오늘의 업무 결과 · 광고 성과 · 다음 업무를 정리해요`} />
        <Sw on={v.offHours} onChange={(x) => set({ offHours: x })} label="업무 시간 외 자율 실행" sub={v.offHours ? '승인된 업무 · 예약 캠페인 · 예산 범위 안 광고 운영 · 모니터링을 이어가요' : '새 업무는 다음 업무 시작 시간까지 기다리고, 진행 중인 업무는 안전한 지점에서 멈춰요. 집행 중인 광고와 안전 모니터링은 그대로예요'} />
        <Sw on={v.alerts} onChange={(x) => set({ alerts: x })} label="중요 이슈 실시간 알림" sub="광고비 과다 지출 · 계정 오류 · 정책 위반 위험 등은 브리핑 시간과 관계없이 알려 드려요" />
      </section>
      <section className="rt-sec">
        <h3 className="h-card">브리핑 대상</h3>
        <div className="rt-radio" role="radiogroup" aria-label="브리핑 대상">
          <label className="check"><input type="radio" name="rt-target" checked={all} onChange={() => set({ targets: 'all' })} />접근 권한이 있는 전체 업체 및 프로젝트</label>
          <label className="check"><input type="radio" name="rt-target" checked={!all} onChange={() => set({ targets: WORKSPACES.slice(0, lim).map((w) => w.id) })} />업체 골라서 받기</label>
        </div>
        {!all && (
          <div className="rt-ws">
            {WORKSPACES.map((w, i) => {
              const on = v.targets.includes(w.id);
              const over = !on && v.targets.length >= lim;
              return <button key={w.id} type="button" className="chip" aria-pressed={on} disabled={over} onClick={() => set({ targets: on ? v.targets.filter((x) => x !== w.id) : [...v.targets, w.id] })}>{on && <Check aria-hidden="true" />}{w.name}</button>;
            })}
          </div>
        )}
        {errs.targets && <p className="field-err" role="alert">{errs.targets}</p>}
        {lim < WORKSPACES.length && <p className="field-hint">{planDef(planId).name} 플랜은 업체 {lim}곳까지 브리핑에 담아요. {all ? `전체를 고르면 앞의 ${lim}곳을 담아요.` : ''}</p>}
      </section>
      <section className="rt-sec">
        <h3 className="h-card">전달 채널</h3>
        <div className="rt-ch">
          {CHANNELS.map((c) => {
            const st = chanState(c);
            const on = (v.channels || []).includes(c.id);
            return (
              <div key={c.id} className="rt-chr">
                <label className="check"><input type="checkbox" checked={c.id === 'chat' || on} disabled={c.id === 'chat' || (!st.ok && !on)} onChange={(e) => set({ channels: e.target.checked ? [...(v.channels || []), c.id] : (v.channels || []).filter((x) => x !== c.id) })} />{c.label}{c.id === 'chat' && <span className="c3"> · 기본</span>}</label>
                <span className="grow" />
                {c.plugin && <span className="t-cap c3">{st.ok ? st.why : st.why}</span>}
                {st.connect && <Button size="sm" variant="ghost" onClick={() => actions.openPlugin(c.plugin)}>{PLUGIN_BY[c.plugin]?.name} 설정</Button>}
                {st.lock && <Button size="sm" variant="ghost" onClick={() => actions.openBilling({ view: 'compare' })}>플랜 비교</Button>}
              </div>
            );
          })}
        </div>
        <p className="field-hint">외부 채널에는 업체별 데이터 권한을 지켜서 보내요. 여러 업체를 함께 보내는 채널에는 업체별 비용 정보를 빼고 요약만 보내요.</p>
      </section>
      <div className="rt-save">
        {msg && <span className="rt-ok" role="status"><CircleCheck aria-hidden="true" />{msg}</span>}
        <span className="grow" />
        {dirty && saved.setAt && <Button variant="ghost" onClick={() => { setV(initOf(saved)); setMsg(''); }}>되돌리기</Button>}
        <Button variant="primary" disabled={Object.keys(errs).length > 0 || (!dirty && !!saved.setAt)} onClick={save}>{saved.setAt ? '저장' : '이 설정으로 브리핑 받기'}</Button>
      </div>
    </div>
  );
}

// ---------- 브리핑 기록 ----------
function compareRows(b, p) {
  if (!p) return [];
  if (b.kind === 'morning') {
    const a = b.perf.total; const c = p.perf.total;
    return [['광고비', manwon(a.spend), manwon(c.spend), null], ['광고 전환 매출', manwon(a.revenue), manwon(c.revenue), [a.revenue, c.revenue]], ['ROAS', `${a.roas}%`, `${c.roas}%`, [a.roas, c.roas]], ['CPA', won(a.cpa), won(c.cpa), [a.cpa, c.cpa, 'down']], ['추천 업무', `${b.tasks.length}개`, `${p.tasks.length}개`, null]];
  }
  const a = b.perfToday.total; const c = p.perfToday.total;
  return [['완료한 업무', `${b.impact.done}개`, `${p.impact.done}개`, null], ['예상 절감 시간', hm(b.impact.savedMin), hm(p.impact.savedMin), null], ['광고 전환 매출', manwon(a.revenue), manwon(c.revenue), [a.revenue, c.revenue]], ['ROAS', `${a.roas}%`, `${c.roas}%`, [a.roas, c.roas]], ['CPA', won(a.cpa), won(c.cpa), [a.cpa, c.cpa, 'down']], ['사용한 크레딧', `${b.resources.creditsUsed}`, `${p.resources.creditsUsed}`, null]];
}
function BriefDetail({ b, onBack }) {
  const { state, actions } = useStore();
  const items = state.brief?.items || [];
  const prev = items.slice(items.findIndex((x) => x.id === b.id) + 1).find((x) => x.kind === b.kind);
  const rows = compareRows(b, prev);
  const projects = useMemo(() => Object.values(state.projects || {}).filter((p) => b.wsIds.includes(p.wsId) && p.kind !== 'ops').slice(0, 4), [b.id]);
  useEffect(() => { G.markBriefRead(b.id); }, [b.id]);
  useEffect(() => {
    if (!state.briefFocus) return;
    const el = document.getElementById(`${b.id}-${state.briefFocus}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }, [b.id, state.briefFocus]);
  return (
    <div className="bf-detail">
      <div className="bf-dt-top">
        <Button size="sm" variant="ghost" onClick={onBack}>← 브리핑 기록</Button>
        <span className="grow" />
        <Button size="sm" variant="secondary" icon={Download} onClick={() => exportBrief(b, AGENTS.master.name)}>리포트 내보내기</Button>
      </div>
      <div className="bf-card is-full">
        <BriefHead b={b} />
        <p className="bf-greet">{b.greet}</p>
        <BriefBody b={b} full />
      </div>
      <aside className="bf-side">
        <section className="bf-box">
          <h3 className="h-card">이전 {KIND[b.kind].ko}와 비교</h3>
          {prev ? (
            <><p className="t-cap c3 bf-cmp-when">이번 {dayTitle(b)} {fmtTime(b.at)} · 이전 {dayTitle(prev)} {fmtTime(prev.at)}</p><table className="bf-tbl is-cmp"><thead><tr><th /><th>이번</th><th>이전</th></tr></thead>
              <tbody>{rows.map(([l, a, c, d]) => <tr key={l}><th scope="row">{l}</th><td>{a}{d && <Delta v={d[1] ? Math.round((d[0] - d[1]) / d[1] * 1000) / 10 : 0} good={d[2] || 'up'} />}</td><td className="c2">{c}</td></tr>)}</tbody>
            </table></>
          ) : <p className="t-cap c2">비교할 이전 {KIND[b.kind].ko}가 아직 없어요.</p>}
        </section>
        {projects.length > 0 && (
          <section className="bf-box">
            <h3 className="h-card">관련 프로젝트</h3>
            <ul className="bf-pj">{projects.map((p) => <li key={p.id}><button type="button" onClick={() => actions.openProject(p.id)}><FolderKanban aria-hidden="true" /><span className="grow ellipsis">{p.title}</span><ArrowRight aria-hidden="true" /></button></li>)}</ul>
          </section>
        )}
      </aside>
    </div>
  );
}
function BriefHistory() {
  const { state, actions } = useStore();
  const items = (state.brief?.items || []).slice().sort((a, b) => (a.at < b.at ? 1 : -1));
  const [kind, setKind] = useState('all');
  const [ws, setWs] = useState('all');
  const cur = state.briefId && items.find((x) => x.id === state.briefId);
  if (cur) return <BriefDetail b={cur} onBack={() => actions.openRoutine({ tab: 'history', briefId: null })} />;
  const list = items.filter((b) => (kind === 'all' || b.kind === kind) && (ws === 'all' || b.wsIds.includes(ws)));
  const byDay = [];
  list.forEach((b) => { const g = byDay.find((x) => x.key === b.dateKey); if (g) g.items.push(b); else byDay.push({ key: b.dateKey, items: [b] }); });
  const headline = (b) => (b.kind === 'morning'
    ? `어제 ROAS ${b.perf.total.roas}% · 인사이트 ${b.insights.length}개 · 추천 업무 ${b.tasks.length}개${b.tasks.some((t) => t.status === 'delegated') ? ` (맡김 ${b.tasks.filter((t) => t.status === 'delegated').length})` : ''}`
    : `완료 ${b.impact.done}개 · 예상 절감 ${hm(b.impact.savedMin)} · 오늘 ROAS ${b.perfToday.total.roas}%`);
  return (
    <div className="bf-hist">
      <div className="bf-filters">
        <Seg label="브리핑 종류" value={kind} onChange={setKind} options={[{ id: 'all', label: '전체', count: items.length }, { id: 'morning', label: '아침', icon: Sunrise }, { id: 'evening', label: '퇴근', icon: Sunset }]} />
        <select className="select input bf-wsel" aria-label="업체" value={ws} onChange={(e) => setWs(e.target.value)}>
          <option value="all">전체 업체</option>{WORKSPACES.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <span className="grow" />
        {briefUnread(state) > 0 && <Button size="sm" variant="ghost" onClick={G.markAllBriefsRead}>모두 읽음으로 표시</Button>}
      </div>
      {!items.length ? (
        <Empty title="아직 받은 브리핑이 없어요" desc={state.routine?.setAt ? `${nextBrief(state.routine, state.brief?.done)?.label || '다음 업무일'}에 첫 브리핑을 보내 드릴게요.` : '업무 시간을 설정하면 아침 · 퇴근 브리핑을 보내 드려요.'} />
      ) : !list.length ? <p className="c2">조건에 맞는 브리핑이 없어요.</p> : byDay.map((g) => (
        <section key={g.key} className="bf-day">
          <h3 className="bf-dayt">{Number(g.key.slice(5, 7))}월 {Number(g.key.slice(8))}일</h3>
          <ul>{g.items.map((b) => { const K = KIND[b.kind]; return (
            <li key={b.id}><button type="button" className={`bf-hrow ${b.read ? '' : 'is-unread'}`} onClick={() => actions.openRoutine({ tab: 'history', briefId: b.id })}>
              <span className={`bf-ico is-${b.kind}`}><K.icon aria-hidden="true" /></span>
              <span className="grow"><b>{K.ko}<span className="c3"> · {fmtTime(b.at)}{b.manual ? ' · 바로 실행' : ''}</span></b><span className="t-cap c2">{headline(b)}</span></span>
              {!b.read && <span className="bf-dot" aria-label="읽지 않음" />}
              <ArrowRight aria-hidden="true" className="c3" />
            </button></li>
          ); })}</ul>
        </section>
      ))}
    </div>
  );
}

export function RoutinePage() {
  const { state, actions } = useStore();
  const tab = state.routineTab || 'settings';
  const n = briefUnread(state);
  return (
    <div className="page">
      <div className="page-in rt-page">
        <div className="page-head"><div className="txt"><h1 className="h-page">업무 루틴</h1><p>나의 업무 시간에 맞춰 필요한 마케팅 인사이트와 업무 결과를 전달해 드려요.</p></div></div>
        <Tabs label="업무 루틴" value={tab} onChange={(t) => actions.openRoutine({ tab: t, briefId: null })} tabs={[{ id: 'settings', label: '루틴 설정' }, { id: 'history', label: '브리핑 기록', count: n || null }]} />
        <div className="rt-body">{tab === 'history' ? <BriefHistory /> : <RoutineForm />}</div>
      </div>
    </div>
  );
}

// 설정 > 실행 결과 테스트: 실제 시간을 기다리지 않고 바로 확인해요
export function RoutineTests() {
  const { state, actions } = useStore();
  const off = !!state.brief?.offSim;
  const run = (fn) => { fn(); actions.closeModal(); actions.goChat(); };
  return (
    <div className="rt-tests">
      <span className="field-label">업무 루틴 · 브리핑</span>
      <div className="row-wrap">
        <Button size="sm" variant="secondary" icon={Sunrise} onClick={() => run(() => G.runBrief('morning'))}>아침 브리핑 실행</Button>
        <Button size="sm" variant="secondary" icon={Sunset} onClick={() => run(() => G.runBrief('evening'))}>퇴근 브리핑 실행</Button>
        <Button size="sm" variant="secondary" icon={TriangleAlert} onClick={() => run(() => G.raiseIssue())}>중요 이슈 발생</Button>
        <Button size="sm" variant={off ? 'primary' : 'secondary'} icon={Clock3} aria-pressed={off} onClick={() => run(() => G.setOffSim(!off))}>{off ? '업무 시간으로 돌아가기' : '업무 시간 외 실행 테스트'}</Button>
      </div>
      <p className="t-cap c3">{off ? `지금 업무 시간 외 상태예요 · 업무 시간 외 자율 실행 ${state.routine?.offHours !== false ? '켜짐' : '꺼짐'}` : `업무 시간 외 자율 실행 ${state.routine?.offHours !== false ? '켜짐' : '꺼짐'} · 업무 루틴에서 바꿀 수 있어요`}{state.brief?.perfTick ? ` · 성과 데이터 ${state.brief.perfTick}번 갱신` : ''}</p>
    </div>
  );
}
