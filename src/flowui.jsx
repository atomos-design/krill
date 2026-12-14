// 에이전트 업무 · 플로우 보기 — 프로젝트(상위 업무)별 과업 플로우 캔버스, 과업 상세 패널, 프로젝트 요약
// 노드는 에이전트가 하는 개별 과업이고, 연결선은 결과물이 전달되는 선행 관계예요. 사용자가 노드나 연결을 편집하지 않아요.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CircleAlert, LoaderCircle, Clock, Pause, CircleCheck, CircleX, Ban, SkipForward, CircleDashed, Plus, Minus, Maximize, X, ChevronRight, ChevronDown,
  MonitorPlay, MessageSquare, ArrowRight, Layers, Sparkles, Target, Expand, Shrink, Crosshair, ListChecks, Flag, RotateCcw, Coins,
} from 'lucide-react';
import { G, useStore } from './store.jsx';
import { AGENTS, agentVars } from './team.js';
import { AgentAvatar, ToolScreen, Scaled, modeOf, MODE_LABEL, Controls, StatusVeil } from './agents.jsx';
import { Button, IconButton, useBreakpoint } from './ui.jsx';
import { fmtTime, fmtDate, josa } from './utils.js';
import { fmtCr } from './billing.js';
import { productById, wsById } from './workspaces.js';
import { workOfProject } from './works.js';
import {
  NODE_ST, nodeSt, waitInfo, stageOf, stageLong, outputsOf, outputState, flowJobsOf, scoutJobsOf, worksOfProject, buildGraph, downstream, rootBlocker, directBlocker, summarize, edgeGoods, jobCredit,
} from './flow.js';

const ST_ICON = { planned: CircleDashed, running: LoaderCircle, waiting: Clock, ask: CircleAlert, paused: Pause, done: CircleCheck, failed: CircleX, cancelled: Ban, skipped: SkipForward };
export function NodeStIcon({ st }) {
  const I = ST_ICON[st] || Clock;
  return <I className={`fst-i fst-${st} ${st === 'running' ? 'spin' : ''}`} aria-hidden="true" />;
}
const isEnd = (j) => ['done', 'partial', 'failed', 'stopped'].includes(j.status);
const an = (id) => AGENTS[id]?.name || 'KRILL';
const NEW_MS = 3 * 60 * 1000;
const whenOf = (at) => (at ? `${fmtDate(at.slice(0, 10)).slice(5)} ${fmtTime(at)}` : '—');

// 노드 한 줄 진행 정보
function nodeLine(g, j) {
  const st = nodeSt(j);
  if (st === 'running') return j.status === 'user_control' ? '직접 제어 중' : `${Math.min(j.step + 1, j.stepsN || 1)}/${j.stepsN || 1}단계 · ${j.action || '진행 중'}`;
  if (st === 'paused' || st === 'failed' || st === 'ask') {
    const n = downstream(g, j.id).length;
    const w = waitInfo(j);
    return n ? `후속 과업 ${n}개 대기 중` : w?.type || NODE_ST[st].label;
  }
  if (st === 'waiting') {
    const w = waitInfo(j);
    const d = directBlocker(g, j.id);
    return j.waitKind === 'dep' && d ? `${an(d.agent)} 결과 대기` : w?.type || '대기';
  }
  if (st === 'done') { const n = (j.artifacts || []).length; return `${j.finishedAt ? `${fmtTime(j.finishedAt)} 완료` : '완료'}${n ? ` · 결과물 ${n}개` : ''}`; }
  if (st === 'planned') return '실행 예정';
  return NODE_ST[st].label;
}

// ---------- 과업 노드 ----------
function FlowNode({ j, g, sum, sel, dim, onSelect, style }) {
  const st = nodeSt(j);
  const fresh = j.addedAt && Date.now() - new Date(j.addedAt).getTime() < NEW_MS;
  return (
    <button type="button" className={`fn fn-${st} ${sel ? 'is-sel' : ''} ${dim ? 'is-dim' : ''}`} style={{ ...agentVars(j.agent), ...style }} onClick={(e) => { e.stopPropagation(); onSelect(j.id); }} aria-pressed={sel} aria-label={`${an(j.agent)} · ${j.title} · ${NODE_ST[st].label}`} data-node={j.id}>
      <span className="fn-h">
        <AgentAvatar id={j.agent} size={22} />
        <b className="fn-ag">{an(j.agent)}</b>
        {fresh && <span className="fn-new">새로 추가</span>}
        {j.version > 1 && <span className="fn-ver">v{j.version}</span>}
        <span className={`fn-st fst-${st}`}><NodeStIcon st={st} />{NODE_ST[st].label}</span>
      </span>
      <b className="fn-t">{j.title}</b>
      <span className="fn-m">{nodeLine(g, j, sum)}</span>
    </button>
  );
}

// ---------- 레이아웃 ----------
const W = 216; const H = 104; const GX = 70; const GY = 18;
function layout(g, jobs, expanded) {
  const maxL = jobs.length ? Math.max(...jobs.map((j) => g.level[j.id])) : 0;
  // 다른 과업과 연결되지 않은 독립 과업(예: Scout가 추가한 과업)은 완료 그룹 판단에서 빼요
  const solo = (j) => !(g.preds[j.id] || []).length && !(g.succs[j.id] || []).length && jobs.length > 1;
  const levels = Array.from({ length: maxL + 1 }, (_, i) => jobs.filter((j) => g.level[j.id] === i && !solo(j)));
  // 앞쪽의 완료된 단계는 하나의 그룹으로 접어요 (뒤에 아직 끝나지 않은 단계가 있을 때만)
  let k = -1;
  for (let i = 0; i < levels.length; i += 1) {
    const rest = levels.slice(i + 1).flat();
    if (levels[i].length && levels[i].every((j) => ['done', 'cancelled', 'skipped'].includes(nodeSt(j))) && rest.some((j) => !['done', 'cancelled', 'skipped'].includes(nodeSt(j)))) k = i; else break;
  }
  const grouped = k >= 0 && levels.slice(0, k + 1).flat().length >= 3 && !expanded ? levels.slice(0, k + 1).flat() : [];
  const gset = new Set(grouped.map((j) => j.id));
  const colOf = (j) => (gset.has(j.id) ? 1 : grouped.length ? g.level[j.id] - k + 1 : g.level[j.id] + 1);
  const cols = {};
  const put = (c, it) => { (cols[c] = cols[c] || []).push(it); };
  put(0, { id: 'master', type: 'master' });
  if (grouped.length) put(1, { id: 'group', type: 'group', jobs: grouped });
  jobs.filter((j) => !gset.has(j.id)).forEach((j) => put(colOf(j), { id: j.id, type: 'job', j }));
  const lastCol = Math.max(...Object.keys(cols).map(Number));
  put(lastCol + 1, { id: 'final', type: 'final' });
  // 열 안의 순서: 선행 과업의 평균 위치(바리센터)로 정렬해 선이 덜 엇갈리게 해요
  const vid = (id) => (gset.has(id) ? 'group' : id);
  const yIdx = {};
  const nCols = lastCol + 2;
  for (let c = 0; c < nCols; c += 1) {
    const list = cols[c] || [];
    if (c > 0) {
      const bc = (it) => {
        if (it.type !== 'job') return 0;
        const ps = (g.preds[it.id] || []).map(vid).filter((p) => yIdx[p] != null);
        return ps.length ? ps.reduce((a, p) => a + yIdx[p], 0) / ps.length : 0;
      };
      list.sort((a, b) => bc(a) - bc(b) || (a.j?.ord ?? 0) - (b.j?.ord ?? 0) || ((a.j?.createdAt || '') < (b.j?.createdAt || '') ? -1 : 1));
    }
    list.forEach((it, i) => { yIdx[it.id] = i - (list.length - 1) / 2; });
  }
  const maxN = Math.max(...Object.values(cols).map((l) => l.length));
  const totalH = maxN * H + (maxN - 1) * GY;
  const pos = {};
  for (let c = 0; c < nCols; c += 1) {
    const list = cols[c] || [];
    const h = list.length * H + (list.length - 1) * GY;
    list.forEach((it, i) => { pos[it.id] = { x: c * (W + GX), y: (totalH - h) / 2 + i * (H + GY), it }; });
  }
  // 연결선 (그룹 안의 과업은 그룹에서 이어져요)
  const seen = new Set();
  const edges = [];
  for (const e of g.edges) {
    const a = vid(e.from); const b = vid(e.to);
    if (a === b) continue;
    const key = `${a}>${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ ...e, a, b, key });
  }
  const firstIds = (cols[1] || []).filter((it) => it.type === 'group' || !(g.preds[it.id] || []).length).map((it) => it.id);
  const rootJobs = jobs.filter((j) => !gset.has(j.id) && !(g.preds[j.id] || []).length).map((j) => j.id);
  [...new Set([...firstIds, ...rootJobs])].forEach((id) => edges.push({ key: `master>${id}`, a: 'master', b: id, kind: 'plan' }));
  const sinks = jobs.filter((j) => !(g.succs[j.id] || []).length).map((j) => vid(j.id));
  [...new Set(sinks)].forEach((id) => edges.push({ key: `${id}>final`, a: id, b: 'final', kind: 'result' }));
  return { pos, edges, width: nCols * W + (nCols - 1) * GX, height: totalH, grouped, k };
}

// 연결선 상태: 전달 완료(실선) · 대기(점선) · 전달 중(모션) · 차단(주황)
function edgeCls(g, e, hardBlocked) {
  if (e.kind === 'plan') return 'done';
  const from = e.a === 'group' ? null : g.byId[e.a];
  const to = e.b === 'final' ? null : g.byId[e.b];
  const fs = from ? nodeSt(from) : 'done';
  const ts = to ? nodeSt(to) : null;
  if (to && isEnd(to) && fs === 'done') return 'done';
  if (from && ['paused', 'failed', 'ask'].includes(fs) && (!to || !isEnd(to))) return 'blocked';
  if (from && fs === 'waiting' && hardBlocked.has(from.id) && (!to || !isEnd(to))) return 'blocked';
  if (fs === 'done' && ts === 'running') return 'flowing';
  if (fs === 'done') return 'done';
  return 'wait';
}
const EDGE_LABEL = { done: '전달 완료', wait: '전달 대기', flowing: '전달 중', blocked: '차단됨' };

// ---------- 캔버스 (데스크톱 · 태블릿) ----------
function FlowCanvas({ g, jobs, sum, sel, onSelect, agentF, statusF, expanded, setExpanded, focus, fitKey, masterLabel, finalInfo, startId }) {
  const { state } = useStore();
  const L = useMemo(() => layout(g, jobs, expanded), [g, jobs, expanded]);
  const box = useRef(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [pop, setPop] = useState(null);
  const drag = useRef(null);
  const hardBlocked = useMemo(() => {
    const s = new Set();
    jobs.forEach((j) => { const r = rootBlocker(g, j.id); if (r && r.id !== j.id && ['paused', 'failed', 'ask'].includes(nodeSt(r))) s.add(j.id); });
    return s;
  }, [g, jobs]);
  const fit = (smart) => {
    const el = box.current;
    if (!el) return;
    const cw = el.clientWidth; const ch = el.clientHeight;
    const k = Math.max(0.35, Math.min(1, (cw - 48) / L.width, (ch - 48) / L.height));
    // 전체가 너무 작게 보이면 지금 진행 위치(대기 원인 · 실행 중 과업)를 읽기 좋은 크기로 보여 줘요
    const p = smart && k < 0.62 && startId && (L.pos[startId] || L.pos.group);
    if (p) {
      const k2 = 0.74;
      setView({ k: k2, x: Math.min(24, Math.max(cw - L.width * k2 - 24, cw / 2 - (p.x + W / 2) * k2)), y: Math.max(24 - (L.height * k2 - ch + 48), Math.min(24, ch / 2 - (p.y + H / 2) * k2)) });
      return;
    }
    setView({ k, x: (cw - L.width * k) / 2, y: Math.max(24, (ch - L.height * k) / 2) });
  };
  // 처음 열 때 · 프로젝트를 바꿀 때만 화면에 맞춰요 (상태가 바뀌어도 보고 있는 위치는 그대로)
  useLayoutEffect(() => { fit(true); }, [fitKey]);
  // 과업을 고르면(상세 패널이 열려 캔버스가 좁아져도) 그 과업이 보이게 해요
  useEffect(() => {
    if (!sel) return undefined;
    const t = setTimeout(() => {
      const el = box.current; const p = L.pos[sel];
      if (!el || !p) return;
      setView((v) => {
        const x0 = p.x * v.k + v.x; const y0 = p.y * v.k + v.y; const x1 = x0 + W * v.k; const y1 = y0 + H * v.k;
        if (x0 >= 8 && y0 >= 56 && x1 <= el.clientWidth - 8 && y1 <= el.clientHeight - 8) return v;
        return { ...v, x: el.clientWidth / 2 - (p.x + W / 2) * v.k, y: el.clientHeight / 2 - (p.y + H / 2) * v.k };
      });
    }, 80);
    return () => clearTimeout(t);
  }, [sel]);
  // 특정 과업으로 이동 (최초 대기 원인 확인)
  useEffect(() => {
    if (!focus?.id) return;
    const p = L.pos[focus.id] || (L.grouped.some((j) => j.id === focus.id) ? L.pos.group : null);
    const el = box.current;
    if (!p || !el) return;
    setView((v) => { const k = Math.max(v.k, 0.8); return { k, x: el.clientWidth / 2 - (p.x + W / 2) * k, y: el.clientHeight / 2 - (p.y + H / 2) * k }; });
  }, [focus?.n]);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - r.left; const my = e.clientY - r.top;
        setView((v) => { const k = Math.min(1.6, Math.max(0.3, v.k * (e.deltaY < 0 ? 1.1 : 0.9))); return { k, x: mx - ((mx - v.x) / v.k) * k, y: my - ((my - v.y) / v.k) * k }; });
      } else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const zoom = (f) => { const el = box.current; const cx = el.clientWidth / 2; const cy = el.clientHeight / 2; setView((v) => { const k = Math.min(1.6, Math.max(0.3, v.k * f)); return { k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k }; }); };
  const onDown = (e) => {
    if (e.target.closest('.fn, .fg, .fm, .ff, .fe-hit, .fc-tools, .fe-pop')) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 3) d.moved = true;
    setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
  };
  const onUp = () => { const d = drag.current; drag.current = null; if (d && !d.moved) { setPop(null); } };
  const rel = (e) => sel && (e.a === sel || e.b === sel || (sel && L.grouped.some((j) => j.id === sel) && (e.a === 'group' || e.b === 'group')));
  const dimOf = (j) => (agentF !== 'all' && j.agent !== agentF) || (statusF && !statusF(j));
  const pt = (id, side) => { const p = L.pos[id]; return p ? { x: p.x + (side === 'out' ? W : 0), y: p.y + H / 2 } : null; };
  const onEdge = (e, ev) => {
    ev.stopPropagation();
    if (e.kind === 'plan' || e.kind === 'result' || e.a === 'group') { setPop(null); return; }
    const a = pt(e.a, 'out'); const b = pt(e.b, 'in');
    setPop({ key: e.key, x: ((a.x + b.x) / 2) * view.k + view.x, y: ((a.y + b.y) / 2) * view.k + view.y, e });
  };
  return (
    <div className="fc" ref={box} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { drag.current = null; }}>
      <div className="fc-layer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, width: L.width, height: L.height }}>
        <svg className="fc-svg" width={L.width} height={L.height} aria-hidden="true">
          <defs>
            {['done', 'wait', 'flowing', 'blocked', 'rel'].map((c) => <marker key={c} id={`fa-${c}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" className={`fa fa-${c}`} /></marker>)}
          </defs>
          {L.edges.map((e) => {
            const a = pt(e.a, 'out'); const b = pt(e.b, 'in');
            if (!a || !b) return null;
            const cls = edgeCls(g, e, hardBlocked);
            const r = rel(e);
            const dx = Math.max(36, (b.x - a.x) / 2);
            const d = `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
            return (
              <g key={e.key} className={`fe fe-${cls} ${e.kind === 'revise' ? 'fe-rev' : ''} ${e.kind === 'found' ? 'fe-found' : ''} ${r ? 'is-rel' : sel ? 'is-far' : ''}`}>
                <path d={d} className="fe-line" markerEnd={`url(#fa-${r ? 'rel' : cls})`} />
                {e.kind !== 'plan' && e.kind !== 'result' && e.a !== 'group' && <path d={d} className="fe-hit" onClick={(ev) => onEdge(e, ev)} onPointerDown={(ev) => ev.stopPropagation()}><title>{`${an(g.byId[e.a]?.agent)} → ${an(g.byId[e.b]?.agent)} · ${EDGE_LABEL[cls]}`}</title></path>}
              </g>
            );
          })}
        </svg>
        {Object.values(L.pos).map(({ x, y, it }) => {
          const style = { left: x, top: y, width: W, height: H };
          if (it.type === 'master') return <button key="m" type="button" className={`fm ${sel === 'master' ? 'is-sel' : ''}`} style={{ ...style, ...agentVars('master') }} onClick={(e) => { e.stopPropagation(); onSelect('master'); }}><span className="fn-h"><AgentAvatar id="master" size={22} /><b className="fn-ag">KRILL</b><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />계획 완료</span></span><b className="fn-t">업무 계획 수립</b><span className="fn-m">{masterLabel}</span></button>;
          if (it.type === 'final') return <div key="f" className={`ff ${finalInfo.done ? 'is-done' : ''}`} style={style}><span className="fn-h"><Flag aria-hidden="true" /><b className="fn-ag">최종 업무 결과</b></span><b className="fn-t">{finalInfo.title}</b><span className="fn-m">{finalInfo.sub}</span></div>;
          if (it.type === 'group') {
            const ags = [...new Set(it.jobs.map((j) => j.agent))];
            const stages = [...new Set(it.jobs.map(stageOf))];
            return (
              <button key="g" type="button" className="fg" style={style} onClick={(e) => { e.stopPropagation(); setExpanded(true); }} aria-label={`완료 과업 ${it.jobs.length}개 펼쳐보기`}>
                <span className="fn-h"><span className="fg-ags">{ags.map((a) => <AgentAvatar key={a} id={a} size={20} />)}</span><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />완료 {it.jobs.length}개</span></span>
                <b className="fn-t">{stages.every((s) => ['연결', '분석', '기획', '점검', '탐색'].includes(s)) ? '초기 정보 수집 및 분석' : `${stages.join(' · ')} 단계`}</b>
                <span className="fn-m">{ags.map(an).join(' · ')} · <u>펼쳐보기</u></span>
              </button>
            );
          }
          return <FlowNode key={it.id} j={it.j} g={g} sum={sum} sel={sel === it.id} dim={dimOf(it.j)} onSelect={onSelect} style={style} />;
        })}
      </div>
      <div className="fc-tools" role="group" aria-label="캔버스 보기">
        <IconButton icon={Minus} label="축소" onClick={() => zoom(0.85)} />
        <span className="fc-zoom">{Math.round(view.k * 100)}%</span>
        <IconButton icon={Plus} label="확대" onClick={() => zoom(1.15)} />
        <IconButton icon={Maximize} label="전체 화면 맞춤" onClick={() => fit(false)} />
        {(L.grouped.length > 0 || expanded) && <Button size="sm" variant="ghost" icon={expanded ? Shrink : Expand} onClick={() => setExpanded(!expanded)}>{expanded ? '완료 과업 접기' : '완료 과업 펼치기'}</Button>}
      </div>
      <p className="fc-hint t-cap c3">끌어서 이동 · Ctrl(⌘) + 스크롤로 확대 · 연결선을 누르면 전달되는 결과물을 볼 수 있어요</p>
      {pop && (() => {
        const a = g.byId[pop.e.a]; const b = g.byId[pop.e.b];
        if (!a || !b) return null;
        const cls = edgeCls(g, pop.e, hardBlocked);
        return (
          <div className="fe-pop" style={{ left: Math.min(pop.x, (box.current?.clientWidth || 600) - 280), top: pop.y + 10 }} role="dialog" aria-label="전달되는 결과물">
            <div className="fe-pop-h"><b>{an(a.agent)} → {an(b.agent)}</b><span className={`fe-tag fe-tag-${cls}`}>{EDGE_LABEL[cls]}</span><IconButton icon={X} label="닫기" onClick={() => setPop(null)} /></div>
            <p className="t-cap c3">{a.title} → {b.title}</p>
            <ul>{edgeGoods(state, a, b).map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        );
      })()}
    </div>
  );
}

// ---------- 세로형 플로우 (모바일) ----------
function FlowVertical({ g, jobs, sum, sel, onSelect, agentF, statusF, expanded, setExpanded, masterLabel, finalInfo }) {
  const L = useMemo(() => layout(g, jobs, expanded), [g, jobs, expanded]);
  const cols = {};
  Object.values(L.pos).forEach((p) => { const c = Math.round(p.x / (W + GX)); (cols[c] = cols[c] || []).push(p); });
  const keys = Object.keys(cols).map(Number).sort((a, b) => a - b);
  const dimOf = (j) => (agentF !== 'all' && j.agent !== agentF) || (statusF && !statusF(j));
  return (
    <ol className="fv">
      {keys.map((c, i) => {
        const list = cols[c].sort((a, b) => a.y - b.y).map((p) => p.it);
        const head = list[0].type === 'master' ? '업무 계획' : list[0].type === 'final' ? '최종 결과' : list[0].type === 'group' ? '완료된 단계' : `${i}단계 · ${[...new Set(list.map((x) => stageOf(x.j)))].join(' · ')}${list.length > 1 ? ` · 동시에 ${list.length}개` : ''}`;
        return (
          <li key={c} className="fv-step">
            <span className="fv-h t-cap">{head}</span>
            <div className="fv-items">
              {list.map((it) => {
                if (it.type === 'master') return <button key="m" type="button" className={`fm fv-n ${sel === 'master' ? 'is-sel' : ''}`} style={agentVars('master')} onClick={() => onSelect('master')}><span className="fn-h"><AgentAvatar id="master" size={22} /><b className="fn-ag">KRILL</b><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />계획 완료</span></span><b className="fn-t">업무 계획 수립</b><span className="fn-m">{masterLabel}</span></button>;
                if (it.type === 'final') return <div key="f" className={`ff fv-n ${finalInfo.done ? 'is-done' : ''}`}><span className="fn-h"><Flag aria-hidden="true" /><b className="fn-ag">최종 업무 결과</b></span><b className="fn-t">{finalInfo.title}</b><span className="fn-m">{finalInfo.sub}</span></div>;
                if (it.type === 'group') return <button key="g" type="button" className="fg fv-n" onClick={() => setExpanded(true)}><span className="fn-h"><span className="fg-ags">{[...new Set(it.jobs.map((j) => j.agent))].map((a) => <AgentAvatar key={a} id={a} size={20} />)}</span><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />완료 {it.jobs.length}개</span></span><b className="fn-t">초기 정보 수집 및 분석</b><span className="fn-m"><u>펼쳐보기</u></span></button>;
                return <FlowNode key={it.id} j={it.j} g={g} sum={sum} sel={sel === it.id} dim={dimOf(it.j)} onSelect={onSelect} style={{}} />;
              })}
            </div>
          </li>
        );
      })}
      {expanded && L.k >= 0 && <li><Button size="sm" variant="ghost" icon={Shrink} onClick={() => setExpanded(false)}>완료 과업 접기</Button></li>}
    </ol>
  );
}

// ---------- 과업 상세 패널 ----------
function JobLink({ j, onSelect, note }) {
  const st = nodeSt(j);
  return (
    <li style={agentVars(j.agent)}>
      <button type="button" onClick={() => onSelect(j.id)}>
        <AgentAvatar id={j.agent} size={20} />
        <span className="grow"><b className="ellipsis">{j.title}</b><span className="ellipsis c3">{an(j.agent)}{note ? ` · ${note}` : ''}</span></span>
        <span className={`fn-st fst-${st}`}><NodeStIcon st={st} />{NODE_ST[st].label}</span>
      </button>
    </li>
  );
}
const OST_KEY = { '생성 예정': 'plan', '제작 중': 'make', '제작 완료': 'made', '검수 중': 'review', '전달 완료': 'sent', '수정 필요': 'fix' };
function TaskPanel({ j, g, onSelect, onClose }) {
  const { state, actions } = useStore();
  const st = nodeSt(j);
  const wi = waitInfo(j);
  const root = ['waiting', 'planned'].includes(st) ? rootBlocker(g, j.id) : null;
  const direct = directBlocker(g, j.id);
  const preds = (g.preds[j.id] || []).map((id) => g.byId[id]).filter(Boolean);
  const succs = (g.succs[j.id] || []).map((id) => g.byId[id]).filter(Boolean);
  const aff = downstream(g, j.id);
  const outs = outputsOf(state, j);
  const ost = outputState(j, succs);
  const pr = j.projectId && state.projects?.[j.projectId];
  const np = pr?.productId && productById(pr.productId);
  const est = jobCredit(j);
  const used = j.credit?.state === 'settled' ? (j.credit.charged ?? j.credit.cost ?? est) : 0;
  const mode = modeOf(j);
  const orig = j.revOf && state.jobs?.[j.revOf];
  return (
    <div className="ftp" style={agentVars(j.agent)}>
      <div className="ftp-h">
        <AgentAvatar id={j.agent} size={40} />
        <div className="grow"><span className="t-cap c3">{an(j.agent)} · {AGENTS[j.agent]?.role}</span><b className="ftp-t">{j.title}</b></div>
        <IconButton icon={X} label="과업 상세 닫기" onClick={onClose} />
      </div>
      <div className="ftp-b">
        <div className="ftp-meta">
          <span className={`fn-st fst-${st} is-lg`}><NodeStIcon st={st} />{NODE_ST[st].label}{j.version > 1 ? ` · v${j.version}` : ''}</span>
          <dl>
            <dt>업체 · 제품</dt><dd>{wsById(pr?.wsId)?.name || pr?.brand || '—'}{np ? ` · ${np.name}` : ''}</dd>
            <dt>프로젝트</dt><dd>{pr?.title || '—'}</dd>
            <dt>시작 · 완료</dt><dd>{j.startedAt ? whenOf(j.startedAt) : '시작 전'} · {j.finishedAt ? whenOf(j.finishedAt) : j.startedAt ? '진행 중' : '—'}</dd>
            <dt>크레딧</dt><dd>{est ? `예상 ${fmtCr(est)} · 사용 ${fmtCr(used)}` : '크레딧이 들지 않아요'}</dd>
          </dl>
        </div>
        {(wi || root) && (
          <section className={`ftp-wait ${wi?.mode === 'user' || (root && waitInfo(root)?.mode === 'user') ? 'is-user' : ''}`}>
            <h4><Clock aria-hidden="true" />{st === 'paused' || st === 'failed' || st === 'ask' ? '멈춘 이유' : '대기 원인'}</h4>
            {wi && <p><b>{wi.type}</b>{wi.why ? ` · ${wi.why}` : ''}</p>}
            {direct && st !== 'paused' && <p className="c2">직접적인 대기 원인 · {an(direct.agent)}의 {direct.title} {NODE_ST[nodeSt(direct)].label}</p>}
            {root && root.id !== direct?.id && <p className="c2">최초 대기 원인 · {an(root.agent)}의 {root.title} {NODE_ST[nodeSt(root)].label}</p>}
            {root && root.id === direct?.id && <p className="c2">최초 대기 원인도 같은 과업이에요</p>}
            <p className="t-cap c3">{(root ? waitInfo(root) : wi)?.mode === 'user' ? '이 과업만 기다리고, 관련 없는 다른 과업은 계속 진행해요.' : (wi?.hint || '조건이 충족되면 자동으로 이어서 해요.')}</p>
            {root && <Button size="sm" variant="secondary" icon={Crosshair} onClick={() => onSelect(root.id, true)}>최초 대기 원인 확인</Button>}
          </section>
        )}
        {j.revise && <p className="ftp-note is-rev"><RotateCcw aria-hidden="true" />수정 필요 · {j.revise.reason} · 수정 과업으로 다시 만들어요</p>}
        {orig && <p className="ftp-note"><RotateCcw aria-hidden="true" />{j.revReason ? `${j.revReason} · ` : ''}{orig.title}의 수정 과업이에요 · 이전 실행 기록은 그대로 남아요</p>}
        <section className="ftp-sec">
          <h4><MonitorPlay aria-hidden="true" />실제 업무 화면<span className={`ftp-mode m-${mode}`}>{mode === 'live' ? '실시간' : mode === 'snapshot' ? `마지막 저장 화면${j.updatedAt ? ` · ${fmtTime(j.updatedAt)}` : ''}` : MODE_LABEL[mode]}</span></h4>
          <div className="ftp-screen">
            <Scaled w={640} h={400}><ToolScreen j={j} mode={mode === 'activity' ? 'snapshot' : mode} /></Scaled>
            <StatusVeil j={j} compact />
          </div>
          {j.stepsN > 0 && (
            <div className="ftp-prog">
              <span className="wkd-bar"><i style={{ width: `${Math.round((Math.min(j.step, j.stepsN) / j.stepsN) * 100)}%` }} /></span>
              <span className="t-cap c3">{Math.min(j.step, j.stepsN)}/{j.stepsN}단계 · {j.action}</span>
            </div>
          )}
        </section>
        <section className="ftp-sec">
          <h4>전달받은 정보 <span className="c3">{preds.length ? `${preds.length}개 과업에서` : ''}</span></h4>
          {preds.length ? (
            <ul className="ftp-io">
              {preds.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onSelect(p.id)} style={agentVars(p.agent)}>
                    <AgentAvatar id={p.agent} size={18} /><span className="grow"><span className="c3 t-cap">{an(p.agent)} · {p.title}</span><b>{edgeGoods(state, p, j).join(' · ')}</b></span>
                    <span className="t-cap c3">{['done', 'partial'].includes(p.status) ? '받음' : '대기'}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="t-cap c3">KRILL의 업무 계획에서 바로 시작한 과업이에요.</p>}
        </section>
        <section className="ftp-sec">
          <h4>전달할 결과물 <span className={`ftp-ost o-${OST_KEY[ost] || 'plan'}`}>{ost}</span></h4>
          {outs.length ? <ul className="wkd-arts">{outs.map((o, i) => <li key={i}><Layers aria-hidden="true" className="c3" style={{ width: 16, height: 16 }} /><span className="grow"><b className="ellipsis">{o.label}</b>{o.sub && <span className="ellipsis c3">{o.sub}</span>}</span></li>)}</ul> : <p className="t-cap c3">따로 전달하는 결과물이 없어요.</p>}
        </section>
        <section className="ftp-sec">
          <h4>연결된 과업</h4>
          {preds.length > 0 && <><span className="ftp-sub">선행 과업</span><ul className="ftp-links">{preds.map((p) => <JobLink key={p.id} j={p} onSelect={onSelect} />)}</ul></>}
          {succs.length > 0 && <><span className="ftp-sub">바로 이어지는 과업</span><ul className="ftp-links">{succs.map((p) => <JobLink key={p.id} j={p} onSelect={onSelect} />)}</ul></>}
          {aff.length > 0 && <p className="t-cap c3">이 과업의 영향을 받는 후속 과업 {aff.length}개 · {aff.slice(0, 4).map((x) => x.title).join(', ')}{aff.length > 4 ? ' 외' : ''}</p>}
          {!preds.length && !succs.length && <p className="t-cap c3">다른 과업과 결과물을 주고받지 않는 독립 과업이에요.</p>}
        </section>
        <section className="ftp-sec">
          <h4>업무 실행 기록</h4>
          <ol className="ftp-log">{(j.log || []).slice(-6).reverse().map((l, i) => <li key={i} className={`lg-${l.s}`}><time>{fmtTime(l.at)}</time><span>{l.t}</span></li>)}</ol>
        </section>
        <section className="ftp-sec ftp-ctl">
          <h4>업무 제어</h4>
          {!isEnd(j) && aff.length > 0 && <p className="t-cap c3">이 과업을 멈추거나 중단하면 후속 과업 {aff.length}개가 기다리거나 시작하지 않아요.</p>}
          <div className="row-wrap">
            <Controls j={j} size="sm" full />
            <Button size="sm" variant="ghost" icon={Expand} onClick={() => actions.openWork({ projectId: j.projectId || null, jobId: j.id })}>업무 화면 확대</Button>
            <Button size="sm" variant="ghost" icon={MessageSquare} onClick={() => actions.newChat(`'${j.title}' 과업을 이렇게 바꿔 줘: `)}>KRILL에게 수정 요청</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
function MasterPanel({ pr, w, sum, agentsN, onClose }) {
  const { actions } = useStore();
  return (
    <div className="ftp" style={agentVars('master')}>
      <div className="ftp-h">
        <AgentAvatar id="master" size={40} />
        <div className="grow"><span className="t-cap c3">KRILL · 업무 총괄</span><b className="ftp-t">업무 계획 수립</b></div>
        <IconButton icon={X} label="닫기" onClick={onClose} />
      </div>
      <div className="ftp-b">
        <section className="ftp-sec">
          <h4>요청</h4>
          <p className="wkd-p">{w?.request ? `“${w.request}”` : pr?.title}</p>
        </section>
        <section className="ftp-sec">
          <h4>계획</h4>
          <p className="wkd-p">과업 {sum.total}개를 에이전트 {agentsN}명에게 나눠 맡겼어요. 서로의 결과물이 필요 없는 과업은 동시에 진행하고, 결과물이 필요한 과업은 선행 과업이 끝나면 자동으로 시작해요.</p>
          <p className="t-cap c3" style={{ marginTop: 8 }}>주요 단계 · {sum.chain.join(' → ')}</p>
        </section>
        <section className="ftp-sec">
          <h4>계획 바꾸기</h4>
          <p className="t-cap c3">과업을 직접 연결하거나 순서를 바꾸지 않아도 돼요. 바꾸고 싶은 방향을 말씀해 주시면 KRILL이 과업을 다시 구성해요.</p>
          <Button size="sm" variant="secondary" icon={MessageSquare} onClick={() => actions.newChat(`${pr?.title || '이 프로젝트'} 계획을 이렇게 바꿔 줘: `)}>KRILL에게 요청</Button>
        </section>
      </div>
    </div>
  );
}

// ---------- Scout 탐색 영역 ----------
function ScoutCard({ pid, onSelect }) {
  const { state } = useStore();
  const sj = scoutJobsOf(state, pid);
  const opps = Object.values(state.opportunities || {}).filter((o) => o.projectId === pid);
  const added = Object.values(state.projects?.[pid]?.jobs || {}).map((id) => state.jobs?.[id]).filter((j) => j?.foundBy && j.addedAt);
  if (!sj.length && !opps.length && !added.length) return null;
  const run = sj.find((j) => ['running', 'reviewing'].includes(j.status));
  const pr = state.projects?.[pid];
  const items = [
    ...added.map((j) => ({ id: j.id, title: j.title, why: j.foundWhy || 'Scout가 진행 중에 찾은 일', rel: '기존 프로젝트의 추가 과업', dec: '자동 배정 · 승인된 범위 안', cr: jobCredit(j), job: j })),
    ...opps.map((o) => ({ id: o.id, title: o.title, why: o.reason, rel: o.status === 'new' || o.status === 'later' ? '사용자에게 업무 제안' : '독립적인 신규 업무', dec: o.status === 'new' ? '사용자 확인 대기' : o.status === 'later' ? '나중에 보기' : o.status === 'dismissed' ? '맡기지 않음' : o.auto ? '자동 배정 · 조회만 해요' : '사용자가 맡김', cr: 0, job: o.jobId ? state.jobs?.[o.jobId] : null })),
  ];
  return (
    <section className="fsc" style={agentVars('scout')} aria-label="Scout 탐색">
      <div className="fsc-h">
        <AgentAvatar id="scout" size={26} />
        <span className="grow"><b>Scout 탐색</b><span className="t-cap c3">{run ? `${pr?.brand || ''} ${pr?.product || ''} 살펴보는 중` : `${pr?.brand || ''} ${pr?.product || ''} · 고정 순서와 별개로 새 업무를 찾아요`}</span></span>
      </div>
      {items.length ? (
        <ul className="fsc-l">
          {items.slice(0, 4).map((x) => (
            <li key={x.id}>
              <button type="button" disabled={!x.job || x.job.projectId !== pid} onClick={() => x.job && onSelect(x.job.id)}>
                <Sparkles aria-hidden="true" />
                <span className="grow"><b className="ellipsis">{x.title}</b><span className="c3 t-cap">{x.why}</span><span className="fsc-tags"><em>{x.rel}</em><em>{x.dec}</em><em>{x.cr ? `예상 ${fmtCr(x.cr)} 크레딧` : '크레딧 없음'}</em></span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="t-cap c3">아직 새로 찾은 업무가 없어요. 실행이 정해지지 않은 제안은 진행률에 넣지 않아요.</p>}
    </section>
  );
}

// ---------- 프로젝트(상위 업무) 플로우 ----------
function finalOf(state, pr, sum, w) {
  const done = sum.counted > 0 && sum.done === sum.counted;
  if (pr?.kind === 'ops' || !pr) return { title: w?.title || '업무 결과', sub: done ? '모든 과업을 마쳤어요' : `과업 ${sum.counted - sum.done}개 남음`, done };
  const t = { live: '광고 집행 중', needs_approval: pr.execMode === 'run' ? '광고 준비 완료 · 활성화 승인 대기' : '광고 준비 완료 · 일시중지', done: '광고 세팅 완료 · 일시중지' }[pr.status];
  return { title: t || (pr.execMode === 'run' ? '광고 세팅 · 집행' : '광고 세팅 · 일시중지 상태'), sub: t ? '목표를 달성했어요' : `완료 과업 ${sum.done}/${sum.counted}`, done: !!t || done };
}
const STATUS_F = { all: null, running: (j) => nodeSt(j) === 'running', ask: (j) => ['ask', 'paused', 'failed'].includes(nodeSt(j)), waiting: (j) => ['waiting', 'planned'].includes(nodeSt(j)), done: (j) => ['done', 'cancelled', 'skipped'].includes(nodeSt(j)) };
export function FlowArea({ pid, workId, agentF, statusKey }) {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const pr = state.projects?.[pid];
  const jobs = flowJobsOf(state, pid, workId);
  const g = useMemo(() => buildGraph(jobs), [jobs.map((j) => `${j.id}:${j.status}:${j.waitKind}:${(j.deps || []).join(',')}`).join('|')]);
  const sum = summarize(g, jobs);
  const w = worksOfProject(state, pid).find((x) => x.id === workId) || workOfProject(state, pid);
  const [sel, setSel] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [focus, setFocus] = useState(null);
  const wrapRef = useRef(null);
  useEffect(() => { setSel(null); setExpanded(false); }, [pid, workId]);
  const select = (id, focusIt) => {
    if (id && id !== 'master') {
      const L0 = layout(g, jobs, false);
      if (L0.grouped.some((j) => j.id === id)) setExpanded(true);
    }
    setSel(id);
    if (focusIt) {
      setFocus({ id, n: Date.now() });
      setTimeout(() => { const el = wrapRef.current?.querySelector(`[data-node="${id}"]`) || wrapRef.current; el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
    }
  };
  const ws = wsById(pr?.wsId);
  const np = pr?.productId && productById(pr.productId);
  const top = sum.blockers[0];
  const topW = top && waitInfo(top.job);
  const selJob = sel && sel !== 'master' ? state.jobs?.[sel] : null;
  const masterLabel = `과업 ${sum.total}개 · 에이전트 ${new Set(jobs.map((j) => j.agent)).size}명에게 배정`;
  const finalInfo = finalOf(state, pr, sum, w);
  const side = bp === 'desktop';
  if (!pr) return null;
  const headline = top ? (nodeSt(top.job) === 'paused' ? `${stageLong(stageOf(top.job))} 단계가 일시정지되어 있어요.` : nodeSt(top.job) === 'failed' ? `${stageLong(stageOf(top.job))} 단계에서 오류가 났어요.` : nodeSt(top.job) === 'ask' ? `${stageLong(stageOf(top.job))} 단계에 확인이 필요해요.` : `${stageLong(stageOf(top.job))} 단계가 ${topW?.type || '대기'} 중이에요.`) : null;
  const nextStages = top ? [...new Set(top.affected.map(stageOf))].slice(0, 2).map(stageLong) : [];
  const panel = sel === 'master' ? <MasterPanel pr={pr} w={w} sum={sum} agentsN={new Set(jobs.map((j) => j.agent)).size} onClose={() => setSel(null)} /> : selJob && g.byId[selJob.id] ? <TaskPanel j={selJob} g={g} onSelect={select} onClose={() => setSel(null)} /> : null;
  return (
    <div className="fa">
      <section className="fs" aria-label="진행 현황">
        <div className="fs-main">
          <span className="t-cap c3">{ws?.name || pr.brand}{np ? ` · ${np.name}` : ''} · {pr.title}</span>
          <b className="fs-t">{w?.title || pr.title}</b>
          <span className="fs-goal c2">{w?.goal || ''}</span>
        </div>
        <div className="fs-nums">
          <div className="fs-pct"><b>{sum.done}/{sum.counted}</b><span className="t-cap c3">완료 과업 · {sum.pct}%</span></div>
          <span className="wkd-bar fs-bar" role="progressbar" aria-valuemin={0} aria-valuemax={sum.counted} aria-valuenow={sum.done} aria-label="완료 과업 비율"><i style={{ width: `${sum.pct}%` }} /></span>
          <span className="fs-cnt">{[['running', '실행 중'], ['waiting', '대기'], ['ask', '확인 필요'], ['paused', '일시정지'], ['failed', '실패']].map(([k, l]) => (sum[k] ? <span key={k} className={`fst-t fst-${k}`}>{l} {sum[k]}</span> : null))}{sum.planned ? <span className="fst-t">실행 예정 {sum.planned}</span> : null}</span>
          <span className="t-cap c3">진행률은 완료한 과업 수 기준이에요 · 작업 시간과 달라요</span>
        </div>
        <div className="fs-stage">
          <span className="t-cap c3">현재 단계</span>
          <b>{sum.stage ? stageLong(sum.stage) : '모든 과업 완료'}</b>
          <span className="fs-chain">{sum.chain.map((s, i) => <span key={s} className={s === sum.stage ? 'is-on' : ''}>{i > 0 && <ArrowRight aria-hidden="true" />}{s}</span>)}</span>
        </div>
      </section>
      {top && (
        <div className={`fb ${topW?.mode === 'user' ? 'is-user' : 'is-auto'}`} role="status">
          <NodeStIcon st={nodeSt(top.job)} />
          <span className="grow">
            <b>{headline}</b>
            <span>{an(top.job.agent)}의 {top.job.title}{topW?.type === '일시정지 사유 확인 필요' ? ' · 일시정지 사유 확인 필요' : topW?.why ? ` · ${topW.why}` : ''}{nextStages.length ? ` · 완료되면 ${nextStages.length > 1 ? `${josa(nextStages[0], '와', '과')} ${josa(nextStages[1], '이', '가')}` : josa(nextStages[0], '이', '가')} 이어져요` : ''}</span>
            <span className="t-cap">영향받는 후속 과업 {top.affected.length}개{topW?.mode === 'auto' ? ' · 조건이 충족되면 자동으로 이어서 해요' : ''}{sum.blockers.length > 1 ? ` · 다른 대기 원인 ${sum.blockers.length - 1}개` : ''}</span>
          </span>
          <Button size="sm" variant="secondary" icon={Crosshair} onClick={() => select(top.job.id, true)}>대기 원인 확인</Button>
          <Button size="sm" variant="ghost" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: pid, jobId: top.job.id })}>해당 과업 보기</Button>
        </div>
      )}
      {!jobs.length ? <p className="conv-empty" style={{ padding: 24 }}>이 상위 업무에는 아직 과업이 없어요.</p> : (
        <div className={`fw ${side && panel ? 'has-panel' : ''}`} ref={wrapRef}>
          {bp === 'mobile'
            ? <FlowVertical g={g} jobs={jobs} sum={sum} sel={sel} onSelect={select} agentF={agentF} statusF={STATUS_F[statusKey]} expanded={expanded} setExpanded={setExpanded} masterLabel={masterLabel} finalInfo={finalInfo} />
            : <FlowCanvas g={g} jobs={jobs} sum={sum} sel={sel} onSelect={select} agentF={agentF} statusF={STATUS_F[statusKey]} expanded={expanded} setExpanded={setExpanded} focus={focus} fitKey={`${pid}|${workId}|${expanded}`} masterLabel={masterLabel} finalInfo={finalInfo} startId={top?.job.id || sum.runJobs[0]?.id || null} />}
          {side && panel && <aside className="fw-panel" aria-label="과업 상세">{panel}</aside>}
        </div>
      )}
      <ScoutCard pid={pid} onSelect={(id) => select(id, true)} />
      {!side && panel && (
        <>
          <div className="sheet-scrim" onClick={() => setSel(null)} aria-hidden="true" />
          <aside className="fw-sheet" aria-label="과업 상세" role="dialog">{panel}</aside>
        </>
      )}
    </div>
  );
}

// ---------- 과업 플로우 미리보기 (요약 카드) ----------
// 그리드 카드의 화면 미리보기처럼, 실제 플로우를 축소해서 지금 진행 위치를 보여 줘요 (누를 수 없는 미리보기)
function MiniNode({ j, g, style }) {
  const st = nodeSt(j);
  return (
    <div className={`fn fn-${st}`} style={{ ...agentVars(j.agent), ...style }} aria-hidden="true">
      <span className="fn-h"><AgentAvatar id={j.agent} size={22} /><b className="fn-ag">{an(j.agent)}</b><span className={`fn-st fst-${st}`}><NodeStIcon st={st} />{NODE_ST[st].label}</span></span>
      <b className="fn-t">{j.title}</b>
      <span className="fn-m">{nodeLine(g, j)}</span>
    </div>
  );
}
function FlowMini({ g, jobs, startId, finalInfo }) {
  const L = useMemo(() => layout(g, jobs, false), [g, jobs]);
  const ref = useRef(null);
  const [w, setW] = useState(360);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 360));
    ro.observe(el);
    setW(el.clientWidth || 360);
    return () => ro.disconnect();
  }, []);
  const h = Math.round(w * 0.56);
  const fitK = Math.min((w - 24) / L.width, (h - 24) / L.height);
  let k; let x; let y;
  if (fitK >= 0.3) { k = Math.min(fitK, 0.6); x = (w - L.width * k) / 2; y = (h - L.height * k) / 2; } else {
    // 전체가 너무 작아지면 지금 진행 위치(대기 원인 · 실행 중 과업)를 중심으로 보여 줘요
    k = 0.34;
    const p = L.pos[startId] || L.pos.group || L.pos.master;
    const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    x = clamp(w / 2 - (p.x + W / 2) * k, w - L.width * k - 12, 12);
    y = clamp(h / 2 - (p.y + H / 2) * k, h - L.height * k - 12, 12);
  }
  const hard = new Set(jobs.filter((j) => { const r = rootBlocker(g, j.id); return r && r.id !== j.id && ['paused', 'failed', 'ask'].includes(nodeSt(r)); }).map((j) => j.id));
  const pt = (id, side) => { const p = L.pos[id]; return p ? { x: p.x + (side === 'out' ? W : 0), y: p.y + H / 2 } : null; };
  return (
    <div className="fmini" ref={ref} style={{ height: h }}>
      <div className="fc-layer" style={{ transform: `translate(${x}px, ${y}px) scale(${k})`, width: L.width, height: L.height }}>
        <svg className="fc-svg" width={L.width} height={L.height} aria-hidden="true">
          {L.edges.map((e) => {
            const a = pt(e.a, 'out'); const b = pt(e.b, 'in');
            if (!a || !b) return null;
            const dx = Math.max(36, (b.x - a.x) / 2);
            return <g key={e.key} className={`fe fe-${edgeCls(g, e, hard)}`}><path d={`M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`} className="fe-line" /></g>;
          })}
        </svg>
        {Object.values(L.pos).map(({ x: px, y: py, it }) => {
          const style = { left: px, top: py, width: W, height: H };
          if (it.type === 'master') return <div key="m" className="fm" style={{ ...style, ...agentVars('master') }} aria-hidden="true"><span className="fn-h"><AgentAvatar id="master" size={22} /><b className="fn-ag">KRILL</b><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />계획 완료</span></span><b className="fn-t">업무 계획 수립</b><span className="fn-m">과업 {jobs.length}개 배정</span></div>;
          if (it.type === 'final') return <div key="f" className={`ff ${finalInfo.done ? 'is-done' : ''}`} style={style} aria-hidden="true"><span className="fn-h"><Flag aria-hidden="true" /><b className="fn-ag">최종 업무 결과</b></span><b className="fn-t">{finalInfo.title}</b><span className="fn-m">{finalInfo.sub}</span></div>;
          if (it.type === 'group') return <div key="g" className="fg" style={style} aria-hidden="true"><span className="fn-h"><span className="fg-ags">{[...new Set(it.jobs.map((j) => j.agent))].map((a) => <AgentAvatar key={a} id={a} size={20} />)}</span><span className="fn-st fst-done"><CircleCheck className="fst-i fst-done" aria-hidden="true" />완료 {it.jobs.length}개</span></span><b className="fn-t">초기 정보 수집 및 분석</b><span className="fn-m">{[...new Set(it.jobs.map((j) => an(j.agent)))].join(' · ')}</span></div>;
          return <MiniNode key={it.id} j={it.j} g={g} style={style} />;
        })}
      </div>
    </div>
  );
}

// ---------- 전체 프로젝트 요약 ----------
export function FlowProjects({ projects, onOpen }) {
  const { state } = useStore();
  if (!projects.length) return null;
  return (
    <div className="fp-grid">
      {projects.map((p) => {
        const w = workOfProject(state, p.id) || worksOfProject(state, p.id)[0];
        const jobs = flowJobsOf(state, p.id, w?.id);
        if (!jobs.length) return null;
        const g = buildGraph(jobs);
        const sum = summarize(g, jobs);
        const top = sum.blockers[0];
        const np = p.productId && productById(p.productId);
        const ask = sum.ask + sum.failed > 0;
        const others = worksOfProject(state, p.id).length - 1;
        const live = sum.runJobs.length > 0;
        const start = top?.job.id || sum.runJobs[0]?.id || jobs.find((j) => !['done', 'cancelled', 'skipped'].includes(nodeSt(j)))?.id || null;
        return (
          <article key={p.id} className={`fp ${ask ? 'is-ask' : ''} ${top ? 'is-block' : ''}`}>
            <button type="button" className="jc-prev fp-prev" onClick={() => onOpen(p.id, w?.id)} aria-label={`${w?.title || p.title} 과업 플로우 보기`}>
              <FlowMini g={g} jobs={jobs} startId={start} finalInfo={finalOf(state, p, sum, w)} />
              <span className={`jc-mode m-${live ? 'live' : 'snapshot'}`}>{live && <i aria-hidden="true" />}{live ? 'Live' : '스냅샷'}</span>
            </button>
            <div className="fp-b">
            <span className="t-cap c3">{wsById(p.wsId)?.name || p.brand}{np ? ` · ${np.name}` : ''}</span>
            <b className="fp-t">{w?.title || p.title}</b>
            <span className="t-cap c3">{p.title}{others > 0 ? ` · 상위 업무 ${others + 1}개` : ''}</span>
            <div className="fp-row"><b>{sum.done}/{sum.counted}</b><span className="c3 t-cap">완료 과업 · {sum.pct}%</span><span className="grow" />{sum.agents.length > 0 && <span className="fp-ags" aria-label={`실행 중: ${sum.agents.map(an).join(', ')}`}>{sum.agents.map((a) => <AgentAvatar key={a} id={a} size={20} />)}</span>}</div>
            <span className="wkd-bar"><i style={{ width: `${sum.pct}%` }} /></span>
            <p className="fp-now"><span className="c3">현재 단계</span> {sum.stage ? `${stageLong(sum.stage)}${top && top.job && stageOf(top.job) === sum.stage ? ` ${NODE_ST[nodeSt(top.job)].label}` : sum.runJobs.length ? ' 중' : ''}` : '모든 과업 완료'}</p>
            {top && <p className={`fp-block ${waitInfo(top.job)?.mode === 'user' ? 'is-user' : ''}`}><NodeStIcon st={nodeSt(top.job)} />{an(top.job.agent)} {top.job.title} · {waitInfo(top.job)?.type || NODE_ST[nodeSt(top.job)].label}{top.affected.length ? ` · 후속 ${top.affected.length}개 대기` : ''}</p>}
            <span className="fs-chain">{sum.chain.map((s, i) => <span key={s} className={s === sum.stage ? 'is-on' : ''}>{i > 0 && <ArrowRight aria-hidden="true" />}{s}</span>)}</span>
            <Button size="sm" variant={ask ? 'primary' : 'secondary'} icon={ListChecks} onClick={() => onOpen(p.id, w?.id)}>과업 플로우 보기</Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

// ---------- 설정 > 실행 결과 테스트: 에이전트 업무 플로우 ----------
export function FlowTests() {
  const { state, actions } = useStore();
  const [msg, setMsg] = useState('');
  const simPerm = (state.platforms || []).some((p) => p.accounts.some((a) => a.permSim));
  const run = (k) => {
    const pid = state.workProject && state.projects?.[state.workProject] ? state.workProject : null;
    const r = G.flowTest(k, pid);
    if (!r?.ok) { setMsg(r?.msg || '지금은 확인할 수 없어요'); return; }
    actions.closeModal();
    if (r.send) { actions.goChat(); setTimeout(() => actions.send(r.send), 200); return; }
    actions.openWork({ projectId: r.projectId || pid || null, jobId: null });
  };
  const T = [
    ['start', 'A·B 순차 · 병렬 실행 (새 프로젝트)'], ['pause', 'C·E 소재 제작 일시정지'], ['resume', 'D 업무 재개'], ['scout', 'F Scout 신규 과업 추가'],
    ['revise', 'G Shield 수정 요청'], ['slot', state.simCap ? 'H 동시 실행 한도 되돌리기' : 'H 실행 슬롯 부족'], ['perm', simPerm ? 'I 실행 권한 승인' : 'I 광고 집행 권한 부족'],
  ];
  return (
    <div className="rt-tests">
      <span className="field-label">에이전트 업무 플로우</span>
      <div className="row-wrap">{T.map(([k, l]) => <Button key={k} size="sm" variant={(k === 'slot' && state.simCap) || (k === 'perm' && simPerm) ? 'primary' : 'secondary'} onClick={() => run(k)}>{l}</Button>)}</div>
      <p className="t-cap c3">{msg || '에이전트 업무 화면에서 보고 있는 프로젝트에 먼저 적용해요'}</p>
    </div>
  );
}
