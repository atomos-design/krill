// 성과 관리 (Performance) — 실제 광고 성과 확인 · 에이전트가 만든 결과 · 다음 개선 업무
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, Plug, MonitorPlay, Paperclip, Library as LibraryIcon, Settings2, Columns3, Trophy, TrendingUp, TrendingDown, Minus, TriangleAlert, LoaderCircle, CircleDashed, CircleAlert, RefreshCw, Megaphone, Check } from 'lucide-react';
import { G, useStore } from './store.jsx';
import { Button, Tabs, Seg, Note, Modal } from './ui.jsx';
import { AgentAvatar } from './agents.jsx';
import { AGENTS } from './team.js';
import { CreativeArt } from './thumb.jsx';
import { creativeById } from './agent.js';
import { WORKSPACES, PRODUCTS, wsById, productById } from './workspaces.js';
import { CREDIT_COST } from './billing.js';
import {
  perfCampaigns, rowsIn, sum, rangeOf, prevRange, daysIn, PERIODS, change, changeP, METRIC, fmtMetric, OBJECTIVES, STATUS, judge, goalOf, GOAL_FIELDS,
  creativePerf, campaignPerf, ownCreativeIds, dataSource, hasHistory, keyOf, tagsOf,
} from './perf.js';
import { fmtDateTime, won } from './utils.js';

const END = ['done', 'partial', 'failed', 'stopped'];
const ST_ICON = { trophy: Trophy, up: TrendingUp, down: TrendingDown, flat: Minus, warn: TriangleAlert, load: LoaderCircle, hold: CircleDashed };
export function PStatus({ id }) { const m = STATUS[id] || STATUS.hold; const I = ST_ICON[m.icon]; return <span className={`pst is-${m.tone}`}><I aria-hidden="true" />{m.label}</span>; }
const OPS = { active: '집행 중', paused: '일시정지', draft: '집행 예정', pending: '집행 예정', failed: '세팅 실패', ended: '종료' };
const agName = (id) => AGENTS[id]?.name || id;
const platName = (p) => ({ meta: 'Meta', google: 'Google', naver: 'Naver', kakao: 'Kakao', tiktok: 'TikTok' }[String(p).toLowerCase()] || p);
function useWidth() { const ref = useRef(null); const [w, setW] = useState(640); useEffect(() => { const el = ref.current; if (!el) return undefined; const on = () => setW(Math.max(260, Math.round(el.clientWidth))); on(); const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(on) : null; ro?.observe(el); return () => ro?.disconnect(); }, []); return [ref, w]; }
const manwon = (n) => (n == null ? '미확인' : Math.abs(n) >= 10000 ? `${(n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: Math.abs(n) >= 1000000 ? 0 : 1 })}만원` : won(n));
const fv = (k, v) => (['revenue', 'spend'].includes(k) ? manwon(v) : fmtMetric(k, v));
function Delta({ v, good = 'up', p }) {
  if (v == null) return <span className="bf-d is-flat">비교 불가</span>;
  const flat = Math.abs(v) < 0.5;
  const ok = flat || good === 'flat' ? 'flat' : (v > 0) === (good === 'up') ? 'good' : 'bad';
  const I = flat ? Minus : v > 0 ? TrendingUp : TrendingDown;
  return <span className={`bf-d is-${ok}`}><I aria-hidden="true" />{flat ? '변화 없음' : `${v > 0 ? '+' : ''}${v}${p ? '%p' : '%'}`}</span>;
}

// ---------- 개선 제안 (Master AI) ----------
export function suggestionsOf(S, r, f) {
  const out = [];
  const jobs = Object.values(S.jobs || {});
  const statusOf = (title) => { const j = jobs.find((x) => x.title === title && !['failed', 'stopped'].includes(x.status)); return j ? { jobId: j.id, projectId: j.projectId, done: END.includes(j.status), status: j.status } : null; };
  for (const id of ownCreativeIds(S)) {
    const c = creativeById(id);
    const p = creativePerf(S, id, r);
    if (!c || !p || (f.wsId !== 'all' && p.wsId !== f.wsId) || (f.productId !== 'all' && p.productId !== f.productId)) continue;
    const ws = wsById(p.wsId);
    const cur = `ROAS ${fmtMetric('roas', p.cur.roas)} · CPA ${fmtMetric('cpa', p.cur.cpa)} · 노출 빈도 ${fmtMetric('freq', p.cur.freq)}`;
    const add = (x) => { const st = x.key ? statusOf(x.title) : null; out.push({ ...x, sig: `${x.type}|${id}`, crId: id, wsId: p.wsId, productId: p.productId, ws: ws?.name, current: cur, credits: CREDIT_COST[x.key] || 0, job: st }); };
    if (p.status === 'win') add({ type: 'expand', label: '성과가 좋은 소재 확장', problem: `위닝 소재 '${c.title}'를 더 넓게 써 볼 수 있어요.`, evidence: p.why, direction: '같은 훅과 설득 구조로 베리에이션을 만들어 신규 고객 캠페인에 비교 테스트해요.', agents: ['bloom', 'block'], key: 'bloom_video', agent: 'bloom', title: `위닝 소재 '${c.title}' 베리에이션 제작`, cta: '베리에이션 제작하기' });
    if (p.status === 'fatigue') add({ type: 'fatigue', label: '소재 피로도 개선', problem: `'${c.title}' 소재의 효율이 떨어지고 있어요.`, evidence: p.why, direction: '새로운 소재를 만들어 기존 소재와 비교 테스트하는 것을 제안해요.', agents: ['cloud', 'bloom'], key: 'draft', agent: 'bloom', title: `'${c.title}' 교체 소재 제작`, cta: '신규 소재 제작하기' });
    if (p.status === 'decline') add({ type: 'decline', label: '효율이 떨어진 소재 교체', problem: `'${c.title}' 소재의 ROAS가 목표 아래로 내려갔어요.`, evidence: p.why, direction: '원인을 먼저 확인하고, 필요하면 소재 교체나 예산 조정을 준비해요.', agents: ['cloud', 'block'], key: 'recheck', agent: 'cloud', params: { cpName: p.cams[0].name }, title: `'${p.cams[0].name}' 효율 저하 원인 분석`, cta: '원인 분석 맡기기' });
    if (p.status === 'collecting') out.push({ type: 'watch', label: '신규 광고 성과 관찰', sig: `watch|${id}`, crId: id, wsId: p.wsId, productId: p.productId, ws: ws?.name, problem: `'${c.title}'는 아직 판정할 데이터가 부족해요.`, evidence: p.why, current: cur, direction: '최소 관찰 기간이 지나면 위닝 · 효율 저하 여부를 다시 판정해요.', agents: ['cloud', 'shield'], auto: true });
  }
  // 수익성이 낮은 업체 점검 · 상세페이지 개선 (구매 전환율이 낮은 제품)
  for (const w of WORKSPACES) {
    if (f.wsId !== 'all' && f.wsId !== w.id) continue;
    const t = sum(rowsIn(S, r, { wsId: w.id }));
    const g = goalOf(S, w.id);
    if (t.spend && t.roas < g.breakEvenRoas) {
      const title = `${w.name} 저수익 캠페인 점검`;
      out.push({ type: 'profit', label: '수익성이 낮은 캠페인 점검', sig: `profit|${w.id}`, wsId: w.id, ws: w.name, problem: `${w.name}의 ROAS가 손익분기(${g.breakEvenRoas}%)보다 낮아요.`, evidence: `${rangeOf(f.period, f.custom).label} ROAS ${fmtMetric('roas', t.roas)} · 광고비 ${manwon(t.spend)}`, current: `ROAS ${fmtMetric('roas', t.roas)}`, direction: '캠페인별로 낭비 구간을 찾아 예산 재분배안을 만들어요.', agents: ['cloud', 'block'], key: 'cloud_perf', agent: 'cloud', credits: CREDIT_COST.cloud_perf, title, cta: '점검 맡기기', job: statusOf(title) });
    }
    const cvr = t.clicks ? t.purchases / t.clicks * 100 : null;
    if (cvr != null && cvr < 3) {
      const prod = PRODUCTS.find((x) => x.ws === w.id && x.status === 'selling');
      if (prod) { const title = `${prod.name} 상세페이지 구매 전환 개선`; out.push({ type: 'detail', label: '상세페이지 개선', sig: `detail|${prod.id}`, wsId: w.id, productId: prod.id, ws: w.name, problem: `${prod.name} 광고 클릭 대비 구매 전환율이 ${cvr.toFixed(1)}%로 낮아요.`, evidence: `클릭 ${t.clicks.toLocaleString('ko-KR')}회 · 구매 ${t.purchases.toLocaleString('ko-KR')}건`, current: `구매 전환율 ${cvr.toFixed(1)}%`, direction: '상세페이지 첫 화면과 구매 안내 구간을 고쳐 전환율을 올려요.', agents: ['bloom'], key: 'bloom_detail', agent: 'bloom', credits: CREDIT_COST.bloom_detail, title, cta: '상세페이지 개선 맡기기', job: statusOf(title) }); }
    }
  }
  const rank = { fatigue: 0, decline: 1, profit: 2, expand: 3, detail: 4, watch: 5 };
  return out.sort((a, b) => rank[a.type] - rank[b.type]);
}
function Suggestions({ list, compact }) {
  const { actions } = useStore();
  if (!list.length) return <p className="c2">지금 바로 손볼 개선 업무는 없어요. Scout와 Cloud가 계속 지켜보고 있어요.</p>;
  return (
    <ul className="pf-sug">
      {(compact ? list.slice(0, 4) : list).map((x) => (
        <li key={x.sig}>
          <div className="pf-sug-h"><span className="pf-sug-l">{x.label}</span><span className="t-cap c3">{x.ws}{x.productId ? ` · ${productById(x.productId)?.name}` : ''}</span></div>
          <b>{x.problem}</b>
          <p>{x.evidence}. {x.direction}</p>
          <div className="pf-sug-m">
            <span className="bf-avs">{x.agents.map((a) => <span key={a} title={agName(a)}><AgentAvatar id={a} size={18} /></span>)}</span>
            <span className="t-cap c2">담당 {x.agents.map(agName).join(' · ')}</span>
            <span className="t-cap c3">· 현재 {x.current}</span>
            {x.key && <span className="t-cap c3">· {x.credits ? `예상 ${x.credits} 크레딧` : '크레딧 없음'}</span>}
            <span className="grow" />
            {x.auto ? <span className="pf-auto"><LoaderCircle aria-hidden="true" />자동으로 지켜보는 중</span>
              : x.job ? (<><span className={`pf-auto ${x.job.done ? 'is-done' : ''}`}>{x.job.done ? <Check aria-hidden="true" /> : <LoaderCircle aria-hidden="true" />}{x.job.done ? '완료' : '진행 중'}</span><Button size="sm" variant="ghost" onClick={() => actions.openWork({ projectId: x.job.projectId, jobId: x.job.jobId })}>업무 확인</Button></>)
                : <Button size="sm" variant="secondary" onClick={() => G.delegateTask(x, { label: '성과 개선' })}>{x.cta}</Button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------- 추이 그래프 (한 지표 · 운영 이벤트 표시) ----------
function eventsIn(S, r) {
  const inR = (at) => { const k = String(at || '').slice(0, 10); return k >= r.from && k <= r.to; };
  const ex = (S.executions || []).filter((e) => inR(e.at) && e.campaignId).map((e) => ({ date: String(e.at).slice(0, 10), type: /예산/.test(e.type + e.title) ? '예산 변경' : /중단|일시정지/.test(e.type + e.title) ? '광고 중단' : /소재/.test(e.type + e.title) ? '광고 소재 교체' : /최적화|수정/.test(e.type + e.title) ? '캠페인 최적화' : '신규 광고 집행', title: e.title, jobId: null }));
  const jb = Object.values(S.jobs || {}).filter((j) => !j.driven && ['done', 'partial'].includes(j.status) && inR(j.finishedAt) && ['block', 'block_live', 'block_more', 'recheck', 'create', 'bloom_video'].includes(j.key)).map((j) => ({ date: String(j.finishedAt).slice(0, 10), type: j.key.startsWith('block') ? '신규 광고 집행' : j.key === 'recheck' ? '캠페인 최적화' : '신규 소재 제작', title: j.title, jobId: j.id, projectId: j.projectId, agent: j.agent, wsId: S.projects?.[j.projectId]?.wsId }));
  const pe = (S.perf?.events || []).filter((e) => inR(e.at)).map((e) => ({ date: e.date, type: e.type === 'launch' ? '신규 광고 집행' : e.type === 'creative' ? '신규 소재 제작' : '광고 소재 교체', title: e.title, agent: e.agent }));
  return [...ex, ...jb, ...pe].sort((a, b) => (a.date < b.date ? 1 : -1));
}
function Trend({ S, r, f, match }) {
  const { actions } = useStore();
  const [box, W] = useWidth();
  const [m, setM] = useState('revenue');
  const [hi, setHi] = useState(null);
  const [ev, setEv] = useState(null);
  const days = daysIn(r).slice(-31);
  const data = days.map((d) => ({ d, ...sum(rowsIn(S, { from: d, to: d }, f)) }));
  const evs = eventsIn(S, r).filter((e) => (match ? match(e) : !f.wsId || f.wsId === 'all' || !e.wsId || e.wsId === f.wsId));
  const vals = data.map((x) => x[m] ?? 0);
  const max = Math.max(...vals, 1);
  const H = 200; const PL = 46; const PB = 24; const PT = 20;
  const bw = (W - PL) / data.length;
  const y = (v) => PT + (H - PT - PB) * (1 - v / max);
  const today = keyOf(new Date());
  const cur = hi != null ? data[hi] : null;
  return (
    <section className="pf-box">
      <div className="pf-box-h"><h3 className="h-card">광고 성과 추이</h3><span className="grow" /><Seg label="지표" value={m} onChange={setM} options={[['revenue', '전환 매출'], ['spend', '광고비'], ['roas', 'ROAS'], ['purchases', '구매 전환'], ['cpa', 'CPA']].map(([id, label]) => ({ id, label }))} /></div>
      <div className="bf-chart-w" ref={box}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="pf-svg" role="img" aria-label={`${METRIC[m].label} 일별 추이`} onMouseLeave={() => setHi(null)}>
          {[0, 0.5, 1].map((t) => <g key={t}><line x1={PL} x2={W} y1={y(max * t)} y2={y(max * t)} className="bf-grid" /><text x={PL - 6} y={y(max * t) + 4} className="bf-ax" textAnchor="end">{['revenue', 'spend'].includes(m) ? `${Math.round(max * t / 10000).toLocaleString('ko-KR')}만` : m === 'cpa' ? `${Math.round(max * t / 1000)}천` : Math.round(max * t)}</text></g>)}
          {data.map((x, i) => {
            const v = x[m];
            const w = Math.max(3, Math.min(bw * 0.6, 28)); const bx = PL + i * bw + (bw - w) / 2;
            const yy = v == null ? H - PB : y(v);
            const e = evs.filter((z) => z.date === x.d);
            return (
              <g key={x.d} tabIndex={0} onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} aria-label={`${x.d} ${METRIC[m].label} ${fmtMetric(m, v)}`}>
                <rect x={PL + i * bw} y={PT} width={bw} height={H - PT - PB} fill="transparent" />
                {v != null && <rect x={bx} y={yy} width={w} height={Math.max(2, H - PB - yy)} rx="3" className={`bf-bar ${x.d === today ? 'is-partial' : ''} ${hi === i ? 'is-hi' : ''}`} fill={x.d === today ? 'url(#bf-hatch2)' : undefined} />}
                {e.length > 0 && <g className="pf-ev" onClick={() => setEv(x.d)} role="button" aria-label={`${x.d} 운영 이벤트 ${e.length}개`}><circle cx={bx + w / 2} cy={9} r="7" /><text x={bx + w / 2} y={12.5} textAnchor="middle">{e.length}</text></g>}
                {(i % Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / 56)))) === 0 || i === data.length - 1) && <text x={bx + w / 2} y={H - 6} className="bf-ax" textAnchor="middle">{x.d === today ? '오늘' : `${Number(x.d.slice(5, 7))}/${Number(x.d.slice(8))}`}</text>}
              </g>
            );
          })}
          <defs><pattern id="bf-hatch2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#dbe3f7" /><line x1="0" y1="0" x2="0" y2="6" stroke="#163591" strokeWidth="2" opacity=".35" /></pattern></defs>
        </svg>
        {cur && <div className="bf-tip" style={{ left: `${((PL + hi * bw + bw / 2) / W) * 100}%` }}><b>{cur.d}{cur.d === today ? ' · 집계 중' : ''}</b><span>{METRIC[m].label} {fmtMetric(m, cur[m])}</span><span>광고비 {won(cur.spend)} · ROAS {fmtMetric('roas', cur.roas)}</span></div>}
      </div>
      <div className="pf-evs">
        <span className="t-cap c3">운영 이벤트 {evs.length}개{evs.length ? ' · 그래프의 동그라미를' : ''} {evs.length ? '누르면 그날 실행한 업무를 보여 줘요. 업무 시점과 성과 변화가 겹쳐도 바로 원인이라고 단정하지 않아요.' : ''}</span>
        {(ev ? evs.filter((e) => e.date === ev) : evs.slice(0, 4)).map((e, i) => (
          <div key={i} className="pf-evr"><span className="pf-evt">{e.type}</span><span className="grow ellipsis">{e.title}</span><span className="t-cap c3">{e.date.slice(5).replace('-', '.')}</span>{e.jobId && <button type="button" className="bf-link" onClick={() => actions.openWork({ projectId: e.projectId, jobId: e.jobId })}>실행 내역</button>}</div>
        ))}
        {!evs.length && <span className="t-cap c3">이 기간에 기록된 운영 이벤트가 없어요</span>}
        {ev && <button type="button" className="bf-link" onClick={() => setEv(null)}>전체 이벤트 보기</button>}
      </div>
    </section>
  );
}

// ---------- 전체 성과 ----------
function Overview({ S, r, pr, f, setF, sugg }) {
  const cur = sum(rowsIn(S, r, f));
  const prev = sum(rowsIn(S, pr, f));
  const wsRows = WORKSPACES.filter((w) => f.wsId === 'all' || f.wsId === w.id).map((w) => {
    const ff = { ...f, wsId: w.id };
    const c = sum(rowsIn(S, r, ff)); const p = sum(rowsIn(S, pr, ff)); const g = goalOf(S, w.id);
    const camps = perfCampaigns(S).filter((x) => x.wsId === w.id && x.status === 'active').length;
    return { w, c, p, g, camps, prods: PRODUCTS.filter((x) => x.ws === w.id).length, need: sugg.filter((x) => x.wsId === w.id && !x.auto).length };
  });
  const goalHit = wsRows.filter((x) => x.c.spend && x.c.roas >= x.g.targetRoas).length;
  const withData = wsRows.filter((x) => x.c.spend).length;
  const best = wsRows.filter((x) => x.c.spend).sort((a, b) => b.c.roas - a.c.roas)[0];
  const worst = sugg.find((x) => ['fatigue', 'decline', 'profit'].includes(x.type));
  const running = Object.values(S.jobs || {}).filter((j) => !j.driven && !END.includes(j.status) && (j.perfTask || j.opportunityId)).length;
  const dR = change(cur.roas, prev.roas);
  const kpi = (k, good, extra) => (
    <div className="pf-kpi"><span className="bf-kl">{METRIC[k].label}</span><b className="pf-kv">{fv(k, cur[k])}</b>
      <span className="pf-kp">이전 {fv(k, prev[k])} {f.compare && <Delta v={change(cur[k], prev[k])} good={good} />}</span>{extra}</div>
  );
  return (
    <>
      <section className="pf-ai">
        <AgentAvatar id="master" size={32} />
        <div className="grow">
          <b>{dR == null ? '이전 기간과 비교할 데이터가 부족해요.' : dR >= 3 ? `${r.label} 전체 광고 효율이 개선되고 있어요.` : dR <= -3 ? `${r.label} 전체 광고 효율이 조금 떨어졌어요.` : `${r.label} 전체 광고 효율은 이전 기간과 비슷해요.`}</b>
          <p>{best ? `${best.w.name}이 ROAS ${fmtMetric('roas', best.c.roas)}로 가장 좋은 성과를 내고 있어요. ` : ''}{worst ? `${worst.ws}의 ${worst.problem.replace(/요\.$/, '')}요. ` : ''}{running ? `지금 에이전트가 개선 업무 ${running}개를 진행하고 있고, ` : ''}{sugg.filter((x) => !x.auto && !x.job).length ? `추가로 ${sugg.filter((x) => !x.auto && !x.job).length}개 업무를 제안해요.` : '추가로 제안할 업무는 없어요.'}</p>
        </div>
      </section>
      <div className="pf-kpis">
        {kpi('revenue', 'up')}
        {kpi('spend', 'flat')}
        {kpi('roas', 'up', <span className="pf-goal">{withData ? `목표 달성 ${goalHit}/${withData}곳 (업체별 목표 기준)` : '목표 미설정'}</span>)}
        {kpi('purchases', 'up')}
        {kpi('cpa', 'down')}
        <div className="pf-kpi is-na"><span className="bf-kl">기여이익</span><b className="pf-kv">미확인</b><span className="pf-kp">제품 원가 · 수수료 · 배송비 데이터가 연결되지 않아 계산하지 않아요. 전환 매출에서 광고비만 뺀 금액은 순이익이 아니에요.</span></div>
      </div>
      <p className="t-cap c3 pf-basis">{r.label} · {r.from.replace(/-/g, '.')} ~ {r.to.replace(/-/g, '.')} · 이전 기간 {pr.from.replace(/-/g, '.')} ~ {pr.to.replace(/-/g, '.')} · 매체 전환 매출 합계라 쇼핑몰 실제 매출과 다를 수 있어요</p>
      <Trend S={S} r={r} f={f} />
      <section className="pf-box">
        <div className="pf-box-h"><h3 className="h-card">업체별 성과</h3><span className="t-cap c3">행을 누르면 그 업체로 걸러 봐요</span></div>
        <div className="bf-tbl-w"><table className="bf-tbl pf-tbl">
          <thead><tr><th>업체</th><th>제품</th><th>집행 중 캠페인</th><th>광고비</th><th>전환 매출</th><th>ROAS</th><th>CPA</th><th>구매</th><th>목표</th><th>변화</th><th>개선 필요</th></tr></thead>
          <tbody>{wsRows.map(({ w, c, p, g, camps, prods, need }) => (
            <tr key={w.id} className="is-click" tabIndex={0} onClick={() => setF({ wsId: w.id, productId: 'all' })} onKeyDown={(e) => e.key === 'Enter' && setF({ wsId: w.id, productId: 'all' })}>
              <th scope="row">{w.name}</th><td>{prods}개</td><td>{camps}개</td><td>{manwon(c.spend)}</td><td>{manwon(c.revenue)}</td><td>{fmtMetric('roas', c.roas)}</td><td>{fmtMetric('cpa', c.cpa)}</td><td>{c.purchases.toLocaleString('ko-KR')}건</td>
              <td>{!c.spend ? '미확인' : c.roas >= g.targetRoas ? <span className="pf-ok">달성</span> : <span className="pf-no">미달</span>}</td><td><Delta v={change(c.roas, p.roas)} /></td><td>{need ? `${need}개` : '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="pf-box"><div className="pf-box-h"><h3 className="h-card">Master AI 개선 제안</h3><span className="t-cap c3">승인된 범위의 업무는 자동으로 진행하고, 새 비용이 드는 업무만 여쭤봐요</span></div><Suggestions list={sugg} /></section>
    </>
  );
}

// ---------- 캠페인 ----------
function Campaigns({ S, r, pr, f, open }) {
  const cams = perfCampaigns(S).filter((c) => (f.wsId === 'all' || c.wsId === f.wsId) && (f.productId === 'all' || c.productId === f.productId) && (f.platform === 'all' || c.platform === f.platform));
  const planned = (S.campaigns || []).filter((c) => ['draft', 'pending'].includes(c.status));
  const rows = cams.map((c) => ({ c, ...campaignPerf(S, c, r) }));
  const cnt = (fn) => rows.filter(fn).length;
  return (
    <>
      <div className="pf-sum">
        {[['전체 캠페인', rows.length + planned.length], ['집행 중', cnt((x) => x.c.status === 'active')], ['집행 예정', planned.length], ['일시정지', cnt((x) => x.c.status === 'paused')], ['성과 수집 중', cnt((x) => x.status === 'collecting')], ['개선 필요', cnt((x) => ['decline', 'fatigue'].includes(x.status))]].map(([l, n]) => <div key={l}><span>{l}</span><b>{n}</b></div>)}
      </div>
      <div className="bf-tbl-w"><table className="bf-tbl pf-tbl">
        <thead><tr><th>캠페인</th><th>업체 · 제품</th><th>매체</th><th>목적</th><th>운영 상태</th><th>성과 상태</th><th>일 예산</th><th>집행 금액</th><th>전환 매출</th><th>대표 지표</th><th>목표 대비</th><th>변화</th><th>최근 변경</th></tr></thead>
        <tbody>
          {rows.map(({ c, cur, prev, status }) => {
            const o = OBJECTIVES[c.objective] || OBJECTIVES.sales; const g = goalOf(S, c.wsId);
            return (
              <tr key={c.id} className="is-click" tabIndex={0} onClick={() => open({ type: 'campaign', id: c.id })} onKeyDown={(e) => e.key === 'Enter' && open({ type: 'campaign', id: c.id })}>
                <th scope="row" className="ellipsis">{c.name}</th><td>{wsById(c.wsId)?.name}{c.productId ? ` · ${productById(c.productId)?.name}` : ''}</td><td>{platName(c.platform)}</td><td>{o.label}</td>
                <td>{OPS[c.status] || c.status}</td><td><PStatus id={status} /></td><td>{won(c.dailyBudget)}</td><td>{manwon(cur.spend)}</td><td>{manwon(cur.revenue)}</td>
                <td>{METRIC[o.main]?.label} {fmtMetric(o.main, cur[o.main])}</td><td>{o.main === 'roas' && cur.roas != null ? (cur.roas >= g.targetRoas ? <span className="pf-ok">목표 {g.targetRoas}% 달성</span> : <span className="pf-no">목표 {g.targetRoas}% 미달</span>) : '—'}</td>
                <td><Delta v={change(cur[o.main], prev[o.main])} good={METRIC[o.main]?.good} /></td><td>{c.updatedAt ? String(c.updatedAt).slice(5, 10).replace('-', '.') : c.startDate.slice(5).replace('-', '.')}</td>
              </tr>
            );
          })}
          {planned.map((c) => <tr key={c.id}><th scope="row" className="ellipsis">{c.name}</th><td>—</td><td>{platName(c.platform)}</td><td>{OBJECTIVES[c.objective]?.label || c.objective}</td><td>집행 예정</td><td><PStatus id="collecting" /></td><td>{won(c.dailyBudget)}</td><td colSpan={6} className="c3">집행 전이라 성과가 없어요</td></tr>)}
        </tbody>
      </table></div>
    </>
  );
}
function CampaignDetail({ S, id, r, pr, back }) {
  const { actions } = useStore();
  const c = perfCampaigns(S).find((x) => x.id === id);
  if (!c) return <p className="c2">캠페인을 찾을 수 없어요.</p>;
  const p = campaignPerf(S, c, r); const o = OBJECTIVES[c.objective] || OBJECTIVES.sales; const g = goalOf(S, c.wsId);
  const hist = (S.executions || []).filter((e) => e.campaignId === c.id).slice(0, 6);
  const jobs = Object.values(S.jobs || {}).filter((j) => !j.driven && !END.includes(j.status) && (j.params?.cpName === c.name || (j.title || '').includes(c.name)));
  const sugg = suggestionsOf(S, r, { wsId: c.wsId, productId: 'all', period: '7' }).filter((x) => x.crId ? c.ads.some((a) => a.cr === x.crId) : x.wsId === c.wsId);
  const cr0 = c.ads.find((a) => a.cr)?.cr;
  const ask = () => actions.attachCreatives(cr0 ? [cr0] : [], { prompt: `캠페인 ${c.name}(${c.id}) · ${wsById(c.wsId)?.name} · ${r.label} ${METRIC[o.main].label} ${fmtMetric(o.main, p.cur[o.main])} · 성과 상태 ${STATUS[p.status].label} · ${dataSource(S)} — 이 캠페인을 개선할 방법을 제안해 줘` });
  return (
    <div className="pf-detail">
      <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={back}>캠페인 목록</Button>
      <div className="pf-dh"><div><h2 className="h-sec">{c.name}</h2><p className="c2">{wsById(c.wsId)?.name}{c.productId ? ` · ${productById(c.productId)?.name}` : ''} · {c.platform} · {o.label} · {OPS[c.status]} · 집행 {c.startDate.replace(/-/g, '.')}~</p></div><PStatus id={p.status} /></div>
      <p className="t-cap c2">{p.why}</p>
      <div className="pf-kpis">
        {['spend', 'revenue', o.main, ...o.subs].filter((k, i, a) => a.indexOf(k) === i).map((k) => <div key={k} className="pf-kpi"><span className="bf-kl">{METRIC[k].label}</span><b className="pf-kv">{fv(k, p.cur[k])}</b><span className="pf-kp">이전 {fv(k, p.prev[k])} <Delta v={change(p.cur[k], p.prev[k])} good={METRIC[k].good} /></span></div>)}
        <div className="pf-kpi"><span className="bf-kl">일 예산 · 목표</span><b className="pf-kv">{won(c.dailyBudget)}</b><span className="pf-kp">{o.main === 'roas' ? `목표 ROAS ${g.targetRoas}% · 손익분기 ${g.breakEvenRoas}%` : '구매 전환 목적이 아니라 ROAS 목표를 적용하지 않아요'}</span></div>
      </div>
      <Trend S={S} r={r} f={{ campIds: [c.id] }} match={(e) => (e.title || '').includes(c.name)} />
      <div className="pf-cols">
        <section className="pf-box"><h3 className="h-card">연결된 광고 소재</h3>
          <ul className="pf-crs">{c.ads.filter((a) => a.cr).map((a) => { const cr = creativeById(a.cr); const cp = creativePerf(S, a.cr, r); return cr && <li key={a.cr}><button type="button" onClick={() => actions.openPerf({ tab: 'creatives', detail: { type: 'creative', id: a.cr } })}><span className="pf-th"><CreativeArt c={cr} ratio="1:1" /></span><span className="grow"><b className="ellipsis">{cr.title}</b><span className="t-cap c2">ROAS {fmtMetric('roas', cp?.cur.roas)} · 구매 {cp?.cur.purchases ?? 0}건</span></span>{cp && <PStatus id={cp.status} />}</button></li>; })}{!c.ads.some((a) => a.cr) && <li className="c3 t-cap">검색 광고라 연결된 이미지 · 영상 소재가 없어요</li>}</ul>
        </section>
        <section className="pf-box"><h3 className="h-card">운영 변경 이력 · 담당</h3>
          <p className="t-cap c2"><AgentAvatar id="block" size={16} /> 담당 Block · 승인 범위 안에서 운영하고, 광고 생성 · 변경 · 집행 · 중단은 기존 실행 권한과 광고비 정책을 따라요</p>
          <ul className="pf-hist">{hist.length ? hist.map((e) => <li key={e.id}><span className="t-cap c3">{fmtDateTime(e.at)}</span><span>{e.title}</span></li>) : <li className="t-cap c3">KRILL에서 바꾼 기록이 없어요</li>}</ul>
          {jobs.length > 0 && <p className="t-cap c2">진행 중인 최적화 업무 {jobs.length}개 · {jobs.map((j) => j.title).join(', ')}</p>}
        </section>
      </div>
      <section className="pf-box"><div className="pf-box-h"><h3 className="h-card">AI 운영 제안</h3></div><Suggestions list={sugg} /></section>
      <div className="pf-acts">
        <Button variant="primary" onClick={() => G.delegateTask({ title: `${c.name} 광고 최적화 점검`, key: 'recheck', agent: 'cloud', wsId: c.wsId, productId: c.productId, params: { cpName: c.name } }, { label: '광고 최적화 요청' })}>광고 최적화 요청</Button>
        <Button variant="secondary" icon={Paperclip} onClick={ask}>채팅으로 가져오기</Button>
        <Button variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({})}>에이전트 업무 확인</Button>
      </div>
    </div>
  );
}

// ---------- 소재 성과 ----------
const COLS = [['spend', '광고비'], ['revenue', '전환 매출'], ['roas', 'ROAS'], ['cpa', 'CPA'], ['ctr', 'CTR'], ['purchases', '구매'], ['freq', '노출 빈도']];
function Creatives({ S, r, f, open }) {
  const [st, setSt] = useState('all');
  const [sort, setSort] = useState('roas');
  const [cols, setCols] = useState(['spend', 'revenue', 'roas', 'cpa', 'ctr', 'purchases', 'freq']);
  const [colMenu, setColMenu] = useState(false);
  const rows = ownCreativeIds(S).map((id) => ({ c: creativeById(id), p: creativePerf(S, id, r) })).filter((x) => x.c && x.p && (f.wsId === 'all' || x.p.wsId === f.wsId) && (f.productId === 'all' || x.p.productId === f.productId) && (f.platform === 'all' || x.c.platform === f.platform));
  const cnt = (s) => rows.filter((x) => x.p.status === s).length;
  const list = rows.filter((x) => st === 'all' || x.p.status === st || (st === 'live' && x.p.live)).sort((a, b) => ({ roas: (b.p.cur.roas ?? -1) - (a.p.cur.roas ?? -1), conv: b.p.cur.purchases - a.p.cur.purchases, improve: (change(b.p.cur.roas, b.p.prev.roas) ?? -999) - (change(a.p.cur.roas, a.p.prev.roas) ?? -999), recent: a.c.registeredAt < b.c.registeredAt ? 1 : -1 }[sort]));
  return (
    <>
      <div className="pf-chips" role="group" aria-label="성과 상태">
        {[['all', '전체 자사 소재', rows.length], ['live', '집행 중', rows.filter((x) => x.p.live).length], ['win', '위닝 소재', cnt('win')], ['rising', '성과 상승', cnt('rising')], ['decline', '효율 저하', cnt('decline')], ['fatigue', '소재 피로 의심', cnt('fatigue')], ['collecting', '성과 수집 중', cnt('collecting')]].map(([id, l, n]) => <button key={id} type="button" className="chip" aria-pressed={st === id} onClick={() => setSt(id)}>{l} <b>{n}</b></button>)}
        <span className="grow" />
        <select className="select input pf-sel" aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value)}><option value="roas">ROAS 높은 순</option><option value="conv">구매 전환 많은 순</option><option value="improve">성과 개선순</option><option value="recent">최근 등록순</option></select>
        <div className="pf-colw"><Button size="sm" variant="ghost" icon={Columns3} aria-expanded={colMenu} onClick={() => setColMenu((x) => !x)}>표시 지표</Button>
          {colMenu && <div className="pf-colm" role="group" aria-label="표시 지표">{COLS.map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={cols.includes(k)} onChange={() => setCols((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))} />{l}</label>)}</div>}
        </div>
      </div>
      <div className="bf-tbl-w pf-sticky"><table className="bf-tbl pf-tbl">
        <thead><tr><th>소재</th><th>업체 · 제품</th><th>매체 · 캠페인</th><th>집행 기간</th>{COLS.filter(([k]) => cols.includes(k)).map(([k, l]) => <th key={k}>{l}</th>)}<th>이전 대비 ROAS</th><th>성과 상태</th></tr></thead>
        <tbody>{list.map(({ c, p }) => (
          <tr key={c.id} className="is-click" tabIndex={0} onClick={() => open({ type: 'creative', id: c.id })} onKeyDown={(e) => e.key === 'Enter' && open({ type: 'creative', id: c.id })}>
            <th scope="row"><span className="pf-crn"><span className="pf-th"><CreativeArt c={c} ratio="1:1" /></span><span className="ellipsis">{c.title}</span></span></th>
            <td>{wsById(p.wsId)?.name}{p.productId ? ` · ${productById(p.productId)?.name}` : ''}</td><td>{c.platform} · {p.cams.map((x) => x.name).join(', ').slice(0, 24)}</td><td>{p.startKey.slice(5).replace('-', '.')}~</td>
            {COLS.filter(([k]) => cols.includes(k)).map(([k]) => <td key={k}>{fv(k, p.cur[k])}</td>)}
            <td><Delta v={changeP(p.cur.roas, p.prev.roas)} p /></td><td><PStatus id={p.status} /></td>
          </tr>
        ))}{!list.length && <tr><td colSpan={12} className="c3">조건에 맞는 소재가 없어요</td></tr>}</tbody>
      </table></div>
      <p className="t-cap c3">목표 · 광고 목적 · 데이터 양이 다른 소재를 하나의 기준으로 순위 매기지 않아요. 판정은 업체별 성과 기준을 따라요.</p>
    </>
  );
}
function CreativeDetail({ S, id, r, pr, back }) {
  const { actions } = useStore();
  const c = creativeById(id);
  const p = c && creativePerf(S, id, r);
  if (!c || !p) return <p className="c2">이 소재의 성과 데이터가 없어요.</p>;
  const g = goalOf(S, p.wsId);
  const same = ownCreativeIds(S).filter((x) => x !== id).map((x) => ({ c: creativeById(x), p: creativePerf(S, x, r) })).filter((x) => x.p && x.p.wsId === p.wsId);
  const made = (S.perf?.made || []).filter((m) => m.title.startsWith(c.title.split(' · ')[0]));
  const t = tagsOf(id, S.perf?.analyzed);
  const ask = (prompt) => actions.attachCreatives([id], { prompt: `${prompt} (소재 ${id} · ${wsById(p.wsId)?.name} · ${r.label} ROAS ${fmtMetric('roas', p.cur.roas)} · CPA ${fmtMetric('cpa', p.cur.cpa)} · ${STATUS[p.status].label} · ${dataSource(S)})` });
  return (
    <div className="pf-detail">
      <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={back}>소재 목록</Button>
      <div className="pf-cdh">
        <span className="pf-cdt"><CreativeArt c={c} ratio="4:5" /></span>
        <div className="grow">
          <div className="pf-dh"><div><h2 className="h-sec">{c.title}</h2><p className="c2">{c.brand}{p.productId ? ` · ${productById(p.productId)?.name}` : ''} · {c.platform} · {c.format} · {dataSource(S)}</p></div><PStatus id={p.status} /></div>
          <p className="t-cap c2">{p.why}</p>
          <div className="pf-kpis is-sm">{['spend', 'revenue', 'roas', 'cpa', 'ctr', 'purchases', 'freq'].map((k) => <div key={k} className="pf-kpi"><span className="bf-kl">{METRIC[k].label}</span><b className="pf-kv">{fv(k, p.cur[k])}</b><span className="pf-kp"><Delta v={k === 'roas' ? changeP(p.cur.roas, p.prev.roas) : change(p.cur[k], p.prev[k])} p={k === 'roas'} good={METRIC[k].good} /></span></div>)}</div>
          <p className="t-cap c3">목표 ROAS {g.targetRoas}% {p.cur.roas != null ? (p.cur.roas >= g.targetRoas ? '· 달성' : '· 미달') : ''} · 목표 CPA {won(g.targetCpa)} · {r.label}</p>
        </div>
      </div>
      <Trend S={S} r={r} f={{ cr: id }} match={(e) => p.cams.some((x) => (e.title || '').includes(x.name)) || (e.title || '').includes(c.title)} />
      <div className="pf-cols">
        <section className="pf-box"><h3 className="h-card">캠페인별 성과</h3>
          <ul className="pf-hist">{p.cams.map((x) => { const s = sum(rowsIn(S, r, { cr: id, campId: x.id })); return <li key={x.id}><span className="grow">{x.name}</span><span className="t-cap c2">ROAS {fmtMetric('roas', s.roas)} · 구매 {s.purchases}건 · {OPS[x.status]}</span></li>; })}</ul>
          <h3 className="h-card" style={{ marginTop: 14 }}>같은 업체 소재 비교</h3>
          <ul className="pf-hist">{same.length ? same.map((x) => <li key={x.c.id}><span className="grow ellipsis">{x.c.title}</span><span className="t-cap c2">ROAS {fmtMetric('roas', x.p.cur.roas)}</span><PStatus id={x.p.status} /></li>) : <li className="t-cap c3">비교할 소재가 없어요</li>}</ul>
          <h3 className="h-card" style={{ marginTop: 14 }}>베리에이션 테스트</h3>
          <p className="t-cap c2" style={{ margin: 0 }}>{made.length ? `${made.map((m) => m.title).join(', ')} 제작 완료 · 집행 전이라 결과는 아직 없어요` : '아직 진행한 베리에이션 테스트가 없어요'}</p>
        </section>
        <section className="pf-box"><h3 className="h-card">AI 분석 · 개선 방향</h3>
          <p className="c2" style={{ marginTop: 0 }}>{c.analysis?.summary}</p>
          {t && <p className="t-cap c2">{t.type.join(' · ')} · {t.appeal.join(' · ')} · {t.hook.join(' · ')}</p>}
          <p className="c1">{p.status === 'win' ? '같은 훅과 설득 구조를 유지한 베리에이션으로 신규 고객 캠페인을 넓혀 보세요.' : p.status === 'fatigue' ? '반복 노출이 늘었어요. 첫 3초 장면과 문구를 바꾼 교체 소재를 비교 테스트해 보세요.' : p.status === 'decline' ? '효율이 떨어진 원인을 먼저 확인하고, 소재 교체나 예산 조정을 검토해요.' : p.status === 'collecting' ? '최소 관찰 기간이 지나면 다시 판정해요. 그때까지는 예산을 바꾸지 않아요.' : '지금처럼 운영하면서 다음 소재 테스트 후보를 준비해요.'}</p>
        </section>
      </div>
      <div className="pf-acts">
        <Button variant="primary" onClick={() => G.delegateTask({ title: `'${c.title}' 위닝 요인 분석`, key: 'recheck', agent: 'cloud', wsId: p.wsId, productId: p.productId, params: { cpName: p.cams[0].name } }, { label: '위닝 요인 분석' })}>위닝 요인 분석</Button>
        <Button variant="secondary" onClick={() => G.delegateTask({ title: `위닝 소재 '${c.title}' 베리에이션 제작`, key: 'bloom_video', agent: 'bloom', wsId: p.wsId, productId: p.productId }, { label: '베리에이션 제작' })}>베리에이션 제작</Button>
        <Button variant="secondary" onClick={() => ask('이 소재와 비슷한 신규 소재를 만들어 줘')}>유사 소재 제작</Button>
        <Button variant="secondary" onClick={() => ask('이 소재로 광고 캠페인을 준비해 줘')}>광고 캠페인 준비</Button>
        <Button variant="secondary" icon={LibraryIcon} onClick={() => actions.openPanel({ type: 'creative', creativeId: id, tab: 'overview' })}>광고 라이브러리에서 보기</Button>
        <Button variant="secondary" icon={Paperclip} onClick={() => ask('이 소재의 성과를 보고 다음 업무를 제안해 줘')}>채팅으로 가져오기</Button>
      </div>
    </div>
  );
}

// ---------- AI 임팩트 ----------
const MANUAL_MIN = { flow: 20, flow_report: 40, flow_share: 10, plugin_catchup: 15, cloud: 120, cloud_comp: 45, cloud_perf: 90, cloud_aud: 40, draft: 50, block: 60, block_more: 40, block_check: 15, block_live: 10, recheck: 30, scout: 30, shield_check: 15, shield_review: 20, shield_risk: 15, bloom_video: 180, bloom_detail: 300 };
const minOf = (j) => (j.key === 'create' ? 15 * ((j.params?.idx || [0, 1, 2, 3, 4]).length) : MANUAL_MIN[j.key] || 20);
const ROLE = { cloud: '조사 및 성과 분석', bloom: '전략 및 콘텐츠 제작', flow: '업무 및 데이터 연결', block: '광고 세팅 및 운영 최적화', shield: '품질 검수 및 위험 관리', scout: '신규 업무 및 성장 기회 발견' };
function Impact({ S, r, f }) {
  const { actions } = useStore();
  const inR = (at) => { const k = String(at || '').slice(0, 10); return k >= r.from && k <= r.to; };
  const done = Object.values(S.jobs || {}).filter((j) => !j.driven && ['done', 'partial'].includes(j.status) && inR(j.finishedAt) && (f.wsId === 'all' || S.projects?.[j.projectId]?.wsId === f.wsId)).sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1));
  const by = (keys) => done.filter((j) => keys.includes(j.key));
  const saved = done.reduce((a, j) => a + minOf(j), 0);
  const userMin = done.length * 2;
  const wsN = new Set(done.map((j) => S.projects?.[j.projectId]?.wsId).filter(Boolean)).size;
  const pjN = new Set(done.map((j) => j.projectId)).size;
  const agentCams = perfCampaigns(S).filter((c) => c.source === 'aglow' && (f.wsId === 'all' || c.wsId === f.wsId));
  const ac = sum(rowsIn(S, r, { ...f, campIds: agentCams.map((c) => c.id) }));
  const collecting = agentCams.some((c) => c.status === 'active' && (new Date() - new Date(c.startDate)) / 86400000 < 7);
  const led = (S.bill?.ledger || []).filter((l) => l.kind === 'use' && inR(l.at));
  const byWs = {}; const byKey = {};
  led.forEach((l) => { byWs[l.ws || '기타'] = (byWs[l.ws || '기타'] || 0) + (l.charged || 0); byKey[l.title || l.key || '업무'] = (byKey[l.title || l.key || '업무'] || 0) + (l.charged || 0); });
  const extra = (S.bill?.payments || []).filter((p) => inR(p.at) && p.kind === 'credit' && p.status === 'paid').reduce((a, p) => a + (p.amount || 0), 0);
  const adSpend = sum(rowsIn(S, r, f)).spend;
  return (
    <>
      <div className="bf-hero pf-hero">
        <div><span>완료한 업무</span><b>{done.length}<small>개</small></b><em>실제 업무 실행 결과</em></div>
        <div><span>예상 업무 절감 시간</span><b>{Math.floor(Math.max(0, saved - userMin) / 60)}<small>시간</small> {Math.max(0, saved - userMin) % 60}<small>분</small></b><em>추정치 · 수동 작업 소요 시간 − 사용자 확인 시간</em></div>
        <div><span>신규 광고 소재 제작</span><b>{by(['create']).reduce((a, j) => a + (j.params?.idx || [0, 1, 2, 3, 4]).length, 0) + by(['bloom_video']).length + (S.perf?.made || []).filter((m) => inR(m.registeredAt)).length}<small>종</small></b><em>실제 업무 실행 결과</em></div>
        <div><span>신규 캠페인 세팅</span><b>{agentCams.filter((c) => inR(c.startDate)).length}<small>개</small></b><em>실제 업무 실행 결과</em></div>
      </div>
      <dl className="bf-sub-stats pf-sub">
        <div><dt>광고 운영 최적화</dt><dd>{by(['recheck', 'cloud_perf']).length}회</dd></div>
        <div><dt>자동화된 반복 업무</dt><dd>{by(['flow', 'flow_share', 'flow_report', 'plugin_catchup']).length}건</dd></div>
        <div><dt>동시에 관리한 업체 · 프로젝트</dt><dd>{wsN}곳 · {pjN}개</dd></div>
      </dl>
      <section className="pf-box"><h3 className="h-card">에이전트가 실행한 광고 성과</h3>
        <div className="bf-aa"><div><span>에이전트가 세팅한 캠페인 (누적)</span><b>{agentCams.length}개</b></div><div><span>지금 집행 중</span><b>{agentCams.filter((c) => c.status === 'active').length}개</b></div><div><span>귀속 매출</span><b>{ac.spend ? manwon(ac.revenue) : '미확인'}</b></div></div>
        {collecting ? <Note tone="info" icon={LoaderCircle}><b>성과 수집 중</b> · 최근 집행한 광고는 아직 데이터가 충분하지 않아요. 충분히 쌓이면 다시 분석해요.</Note>
          : ac.spend ? <p className="t-cap c2">ROAS {fmtMetric('roas', ac.roas)} · CPA {fmtMetric('cpa', ac.cpa)} · 구매 {ac.purchases}건</p> : <p className="t-cap c3">이 기간에 에이전트가 집행한 광고가 없어요</p>}
        <div className="bf-three"><div><b>업무 실행 결과</b><span>에이전트가 실제로 수행한 업무</span></div><div><b>관측된 광고 성과</b><span>업무 이후 수집된 광고 데이터 · KRILL만의 효과로 보지 않아요</span></div><div><b>증분 임팩트</b><span>비교 실험 같은 검증 근거가 없어 제공하지 않아요</span></div></div>
      </section>
      <div className="pf-cols">
        <section className="pf-box"><h3 className="h-card">업무 실행 타임라인</h3>
          <ul className="pf-tl">{done.slice(0, 12).map((j) => <li key={j.id}><button type="button" onClick={() => actions.openWork({ projectId: j.projectId, jobId: j.id })}><span className="t-cap c3">{String(j.finishedAt).slice(5, 10).replace('-', '월 ')}일</span><AgentAvatar id={j.agent} size={18} /><b>{agName(j.agent)}</b><span className="grow ellipsis">{j.title}</span><ArrowRight aria-hidden="true" /></button></li>)}{!done.length && <li className="t-cap c3">이 기간에 완료한 업무가 없어요</li>}</ul>
        </section>
        <section className="pf-box"><h3 className="h-card">에이전트별 수행 업무</h3>
          <ul className="pf-hist">{Object.keys(ROLE).map((a) => { const js = done.filter((j) => j.agent === a); return <li key={a}><AgentAvatar id={a} size={18} /><span className="grow"><b>{agName(a)}</b> <span className="t-cap c3">{ROLE[a]}</span><br /><span className="t-cap c2">{js.length ? js.slice(0, 2).map((j) => j.title).join(', ') : '이 기간에 완료한 업무 없음'}</span></span><span className="t-cap">{js.length}개</span></li>; })}</ul>
        </section>
      </div>
      <section className="pf-box"><h3 className="h-card">업무 자원 사용량</h3>
        <div className="bf-res"><div><span>사용한 KRILL 크레딧</span><b>{led.reduce((a, l) => a + (l.charged || 0), 0).toLocaleString('ko-KR')}</b><em>서비스 이용 비용</em></div><div><span>플랜 외 추가 결제</span><b>{won(extra)}</b><em>추가 크레딧 결제</em></div><div><span>광고비 집행</span><b>{manwon(adSpend)}</b><em>광고 계정에서 집행 · KRILL 결제와 별도</em></div><div><span>업체별 크레딧</span><b className="pf-small">{Object.entries(byWs).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}</b><em>업무별 {Object.entries(byKey).slice(0, 3).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}</em></div></div>
      </section>
    </>
  );
}

// ---------- 성과 기준 설정 ----------
function GoalModal({ wsId, onClose }) {
  const { state } = useStore();
  const [w, setW] = useState(wsId === 'all' ? WORKSPACES[0].id : wsId);
  const [v, setV] = useState(() => goalOf(state, w));
  useEffect(() => { setV(goalOf(state, w)); }, [w]);
  return (
    <Modal open title="성과 기준 설정" onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={() => { G.setGoals(w, Object.fromEntries(GOAL_FIELDS.map(([k]) => [k, Number(v[k]) || 0]))); onClose(); }}>저장</Button></>}>
      <p className="c2" style={{ marginTop: 0 }}>업체마다 목표가 달라서 같은 ROAS 기준으로 판정하지 않아요. 저장하면 위닝 · 효율 저하 · 소재 피로 판정이 바로 다시 계산돼요.</p>
      <label className="field"><span className="field-label">업체</span><select className="select input" value={w} onChange={(e) => setW(e.target.value)}>{WORKSPACES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <div className="pf-goals">{GOAL_FIELDS.map(([k, l, u]) => <label key={k} className="field"><span className="field-label">{l} ({u})</span><input className="input" type="number" inputMode="decimal" value={v[k]} onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))} /></label>)}</div>
    </Modal>
  );
}

// ---------- 페이지 ----------
export function PerfPage() {
  const { state: S, actions } = useStore();
  const tab = S.perfTab || 'overview';
  const detail = S.perfDetail || null;
  const [f, setFs] = useState(() => ({ wsId: 'all', productId: 'all', projectId: 'all', platform: 'all', period: '7', custom: { from: '', to: '' }, compare: true, ...(S.perfF || {}) }));
  useEffect(() => { if (S.perfF) setFs((x) => ({ ...x, ...S.perfF })); }, [S.perfFn]);
  const [goal, setGoal] = useState(false);
  const setF = (p) => setFs((x) => ({ ...x, ...p }));
  const r = rangeOf(f.period, f.custom);
  const pr = prevRange(r);
  const proj = f.projectId !== 'all' ? S.projects?.[f.projectId] : null;
  const ff = { wsId: proj?.wsId || f.wsId, productId: proj?.params?.productId || f.productId, platform: f.platform };
  const sugg = useMemo(() => suggestionsOf(S, r, { ...ff, period: f.period, custom: f.custom }), [S.jobs, S.perf, S.brief?.perfTick, f, S.campaigns]);
  const cams = perfCampaigns(S);
  const open = (d) => actions.openPerf({ tab, detail: d });
  const ds = S.perf?.dataState || 'latest';
  const empty = !hasHistory(S) && !cams.length;
  const projects = Object.values(S.projects || {}).filter((p) => p.kind !== 'ops' && (f.wsId === 'all' || p.wsId === f.wsId));
  return (
    <div className="page">
      <div className="page-in pf-page">
        <div className="page-head"><div className="txt"><h1 className="h-page">성과 관리</h1><p>광고 운영 현황과 에이전트가 만들어 낸 결과를 확인하세요.</p></div>
          {!empty && <Button variant="secondary" size="sm" icon={Settings2} onClick={() => setGoal(true)}>성과 기준</Button>}</div>
        {empty ? (
          <section className="pf-empty">
            <AgentAvatar id="master" size={40} />
            <h2 className="h-sec">아직 확인할 수 있는 광고 성과가 없어요.</h2>
            <p className="c2">광고 계정을 연결하거나 첫 광고를 준비해 보세요. 데이터가 없을 때는 매출이나 ROAS를 임의로 보여 주지 않아요.</p>
            <div className="pf-acts"><Button variant="primary" icon={Plug} onClick={() => actions.nav('accounts')}>광고 계정 연결하기</Button><Button variant="secondary" icon={Megaphone} onClick={() => actions.newChat('첫 광고를 준비하고 싶어')}>첫 광고 준비하기</Button><Button variant="secondary" icon={Sparkles} onClick={() => actions.goChat()}>Master AI에게 업무 맡기기</Button></div>
            {S.bill?.plan === 'free' && <p className="t-cap c3">Free 플랜에서는 실제 광고비 지출 없이 광고 세팅 초안까지 만들어 볼 수 있어요.</p>}
          </section>
        ) : (
          <>
            <div className="pf-filters">
              <select className="select input" aria-label="업체" value={f.wsId} onChange={(e) => setF({ wsId: e.target.value, productId: 'all', projectId: 'all' })}><option value="all">전체 업체</option>{WORKSPACES.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
              <select className="select input" aria-label="제품" value={f.productId} onChange={(e) => setF({ productId: e.target.value })}><option value="all">전체 제품</option>{PRODUCTS.filter((p) => f.wsId === 'all' || p.ws === f.wsId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <select className="select input" aria-label="프로젝트" value={f.projectId} onChange={(e) => setF({ projectId: e.target.value })}><option value="all">전체 프로젝트</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
              <select className="select input" aria-label="광고 매체" value={f.platform} onChange={(e) => setF({ platform: e.target.value })}><option value="all">전체 광고 매체</option>{[...new Set(cams.map((c) => c.platform))].map((p) => <option key={p} value={p}>{p}</option>)}</select>
              <select className="select input" aria-label="성과 집계 기간" value={f.period} onChange={(e) => setF({ period: e.target.value })}>{PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              {f.period === 'custom' && <span className="pf-cust"><input className="input" type="date" aria-label="시작일" value={f.custom.from} max={keyOf(new Date())} onChange={(e) => setF({ custom: { ...f.custom, from: e.target.value } })} /><input className="input" type="date" aria-label="종료일" value={f.custom.to} max={keyOf(new Date())} onChange={(e) => setF({ custom: { ...f.custom, to: e.target.value } })} /></span>}
              <label className="check pf-cmp"><input type="checkbox" checked={f.compare} onChange={(e) => setF({ compare: e.target.checked })} />이전 기간 비교</label>
            </div>
            <div className={`pf-ds is-${ds}`} role="status">
              {ds === 'error' ? <CircleAlert aria-hidden="true" /> : ds === 'collecting' ? <LoaderCircle aria-hidden="true" /> : <Check aria-hidden="true" />}
              <span>{ds === 'error' ? `광고 계정 연결 오류 · 마지막 갱신 ${S.perf?.lastSync ? fmtDateTime(S.perf.lastSync) : '확인 필요'} · 기존 데이터는 그대로 보여 줘요` : ds === 'collecting' ? '갱신 중 · 최근 데이터는 성과 수집 중이에요' : `최신 데이터 · ${dataSource(S)} · 마지막 갱신 ${fmtDateTime(S.perf?.lastSync || new Date().toISOString().slice(0, 16))}`}</span>
              {ds === 'error' && <Button size="sm" variant="ghost" onClick={() => actions.nav('accounts')}>광고 계정 확인</Button>}
              {ds !== 'latest' && <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => G.perfTest('refresh')}>다시 받기</Button>}
            </div>
            <Tabs label="성과 관리" value={tab} onChange={(t) => actions.openPerf({ tab: t, detail: null })} tabs={[{ id: 'overview', label: '전체 성과' }, { id: 'campaigns', label: '캠페인' }, { id: 'creatives', label: '소재 성과' }, { id: 'impact', label: 'AI 임팩트' }]} />
            <div className="pf-body">
              {detail?.type === 'campaign' ? <CampaignDetail S={S} id={detail.id} r={r} pr={pr} back={() => actions.openPerf({ tab, detail: null })} />
                : detail?.type === 'creative' ? <CreativeDetail S={S} id={detail.id} r={r} pr={pr} back={() => actions.openPerf({ tab, detail: null })} />
                  : tab === 'campaigns' ? <Campaigns S={S} r={r} pr={pr} f={{ ...ff, wsId: ff.wsId, productId: ff.productId }} open={open} />
                    : tab === 'creatives' ? <Creatives S={S} r={r} f={ff} open={open} />
                      : tab === 'impact' ? <Impact S={S} r={r} f={ff} />
                        : <Overview S={S} r={r} pr={pr} f={{ ...ff, compare: f.compare }} setF={setF} sugg={sugg} />}
            </div>
          </>
        )}
      </div>
      {goal && <GoalModal wsId={f.wsId} onClose={() => setGoal(false)} />}
    </div>
  );
}

// 설정 > 실행 결과 테스트: 성과 관리
export function PerfTests() {
  const { actions } = useStore();
  const run = (k) => { G.perfTest(k); actions.closeModal(); actions.openPerf({ tab: k === 'impact' ? 'impact' : k === 'launch' ? 'campaigns' : ['win', 'decline', 'fatigue'].includes(k) ? 'creatives' : 'overview', detail: null }); };
  const T = [['refresh', '광고 성과 데이터 갱신'], ['win', '신규 위닝 소재 발생'], ['decline', '기존 광고 효율 저하'], ['fatigue', '소재 피로 의심 발생'], ['launch', '신규 광고 집행 완료'], ['collecting', '성과 수집 중 상태'], ['acctError', '광고 계정 연결 오류'], ['made', '신규 소재 제작 완료'], ['scout', 'Scout 개선 업무 발견'], ['impact', 'AI 임팩트 갱신']];
  return (
    <div className="rt-tests">
      <span className="field-label">광고 라이브러리 · 성과 관리</span>
      <div className="row-wrap">{T.map(([k, l]) => <Button key={k} size="sm" variant="secondary" onClick={() => (k === 'scout' || k === 'made' ? (G.perfTest(k), actions.closeModal(), k === 'made' ? actions.nav('library') : actions.goChat()) : run(k))}>{l}</Button>)}</div>
    </div>
  );
}
