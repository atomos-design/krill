import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, X, Bookmark, Check, Play, Pause, Images, ChevronLeft, ChevronRight, ScanSearch, Paperclip, Megaphone, Info, RotateCcw, Film, Image as ImageIcon, Plus,
  Trophy, TrendingUp, TrendingDown, Minus, TriangleAlert, LoaderCircle, CircleDashed, Radar, ExternalLink, Sparkles, Layers, CalendarClock, Repeat, Radio, ChartNoAxesCombined, ArrowRight,
} from 'lucide-react';
import { useStore, accountById, G } from './store.jsx';
import { Button, IconButton, Dropdown, Tabs, Skeleton, Empty, Note } from './ui.jsx';
import { MediaMark } from './brand.jsx';
import { CreativeArt } from './thumb.jsx';
import { CREATIVES, CATEGORIES, FORMATS, MEDIA, DATA_TODAY } from './data.js';
import { fmtDate, daysBetween, parseDay, secs, won, num } from './utils.js';
import { creativeById } from './agent.js';
import { PanelHeader } from './draft.jsx';
import { creativePerf, rangeOf, OBJECTIVES, METRIC, fmtMetric, change, changeP, dataSource, extSignals, signalLabel, EXT_SIGNALS, SIGNAL_META, SIGNAL_RULES, observedDays, reuseCount, extDataOk, rowsIn, sum as perfSum, daysIn, tagsOf, topTags, allTagValues, TAG_GROUPS, hasHistory, ownCreativeIds, acctOn, STATUS as PSTATUS } from './perf.js';
import { productById, WORKSPACES } from './workspaces.js';

const DATE_OPTS = [{ id: 'all', label: '전체 기간' }, { id: '7', label: '최근 7일' }, { id: '30', label: '최근 30일' }, { id: '90', label: '최근 90일' }];
const SOURCE_OPTS = [{ id: 'all', label: '전체 소재' }, { id: 'own', label: '자사 소재' }, { id: 'external', label: '외부 광고' }];
// 탭마다 정렬 기준이 달라요. 자사 실제 성과와 외부 운영 신호를 같은 점수로 섞지 않아요.
function fmtIcon(f) { return f === '영상' ? Film : f === '카루셀' ? Images : ImageIcon; }
const SORTS = {
  all: [{ id: 'recent', label: '최근 등록순' }, { id: 'updated', label: '최근 갱신순' }],
  own: [{ id: 'recent', label: '최근 등록순' }, { id: 'roas', label: 'ROAS 높은 순' }, { id: 'conv', label: '구매 전환 많은 순' }, { id: 'improve', label: '성과 개선순' }],
  ext: [{ id: 'found', label: '최근 발견순' }, { id: 'long', label: '게재 기간 긴 순' }, { id: 'variants', label: '관련 소재 많은 순' }],
};
SORTS.fav = SORTS.all;
const OWN_FILTERS = [['win', '위닝 소재'], ['rising', '성과 상승'], ['decline', '효율 저하'], ['fatigue', '소재 피로 의심'], ['collecting', '성과 수집 중']];
const ST_ICON = { trophy: Trophy, up: TrendingUp, down: TrendingDown, flat: Minus, warn: TriangleAlert, load: LoaderCircle, hold: CircleDashed };
export function PerfStatus({ id, size = 'sm' }) {
  const m = PSTATUS[id] || PSTATUS.hold;
  const I = ST_ICON[m.icon];
  return <span className={`pst is-${m.tone} is-${size}`}><I aria-hidden="true" />{m.label}</span>;
}
// ---------- 운영 신호 · 성과 표시 ----------
const SIG_ICON = { sparkles: Sparkles, layers: Layers, calendar: CalendarClock, repeat: Repeat, radio: Radio };
export function SigChip({ id, size, compact }) {
  const m = SIGNAL_META[id];
  if (!m) return null;
  const I = SIG_ICON[m.icon];
  // 썸네일에 신호가 2개면 두 번째는 아이콘만 보여 줘요 (이름은 운영 정보 영역과 툴팁에 있어요)
  if (compact) return <span className="sigc is-ic" style={{ '--sc': m.color }} title={m.label} role="img" aria-label={m.label}><I aria-hidden="true" /></span>;
  return <span className={`sigc ${size === 'lg' ? 'is-lg' : ''}`} style={{ '--sc': m.color }}><I aria-hidden="true" />{m.label}</span>;
}
// 숫자와 단위를 나눠서 보여 줘요 (숫자 강조)
function splitMetric(k, v) {
  const u = METRIC[k]?.unit;
  if (u === 'won') return v >= 100000 ? [(Math.round(v / 1000) / 10).toLocaleString('ko-KR'), '만원'] : [Math.round(v).toLocaleString('ko-KR'), '원'];
  if (u === '%') return [k === 'roas' ? Math.round(v).toLocaleString('ko-KR') : (Math.round(v * 10) / 10).toLocaleString('ko-KR'), '%'];
  if (k === 'freq') return [(Math.round(v * 10) / 10).toFixed(1), '회'];
  return [Math.round(v).toLocaleString('ko-KR'), u || ''];
}
function Num({ k, v }) {
  if (v == null || Number.isNaN(v)) return <span className="lops-v is-na">미확인</span>;
  const [n, u] = splitMetric(k, v);
  return <span className="lops-v"><b>{n}</b><small>{u}</small></span>;
}
// 실제 일별 성과가 있을 때만 그려요
function Spark({ pts, label }) {
  const v = pts.filter((x) => x != null);
  if (v.length < 3) return null;
  const W = 64; const H = 22;
  const mn = Math.min(...v); const mx = Math.max(...v); const rg = mx - mn || 1;
  const xy = pts.map((x, i) => (x == null ? null : [(i / (pts.length - 1)) * W, H - 2 - ((x - mn) / rg) * (H - 4)])).filter(Boolean);
  return (
    <svg className="lspark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="2.2" fill="currentColor" />
    </svg>
  );
}
const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
// 관련 소재가 여러 개일 때: 겹친 카드 모양 (관련 소재 썸네일은 확보하지 않아서 그래픽으로만 보여 줘요)
const Stack = () => <span className="lstack" aria-hidden="true"><i /><i /><i /></span>;

function LibOps({ c, state }) {
  if (c.source === 'own') {
    const r = rangeOf('7');
    const p = creativePerf(state, c.id, r);
    if (!p || !p.cur.spend) {
      return (
        <div className="lops is-own is-empty">
          <div className="lops-g">
            <div className="lops-c"><span className="lops-k">ROAS</span><span className="lops-v is-na">수집 중</span></div>
            <div className="lops-c"><span className="lops-k">구매 전환</span><span className="lops-v is-na">수집 중</span></div>
          </div>
          <div className="lops-f"><span className="c3">{c.made ? '아직 집행 전인 소재예요' : '최근 7일 집행 기록 없음'}</span></div>
          <span className="lops-s">{c.made ? 'KRILL 제작 소재' : `최근 7일 · ${dataSource(state).replace(' 실제 성과', '')}`}</span>
        </div>
      );
    }
    const obj = OBJECTIVES[p.cams[0].objective] || OBJECTIVES.sales;
    const main = obj.main;
    const sub = obj.subs[1] || obj.subs[0];
    const d = main === 'roas' ? changeP(p.cur.roas, p.prev.roas) : change(p.cur[main], p.prev[main]);
    const hold = ['collecting', 'hold'].includes(p.status);
    const good = d == null || hold || Math.abs(d) < 0.5 ? 'flat' : (d > 0) === (METRIC[main].good !== 'down') ? 'up' : 'down';
    const pts = daysIn(r).map((day) => { const t = perfSum(rowsIn(state, { from: day, to: day }, { cr: c.id })); return t.spend ? t[main] : null; });
    return (
      <div className="lops is-own">
        <div className="lops-g">
          <div className="lops-c is-main"><span className="lops-k">{METRIC[main].label}</span><Num k={main} v={p.cur[main]} /></div>
          <div className="lops-c"><span className="lops-k">{METRIC[sub].label}</span><Num k={sub} v={p.cur[sub]} /></div>
        </div>
        <div className="lops-f">
          <span className={`lops-d is-${good}`}>{hold || d == null ? '비교 데이터 부족' : `이전 대비 ${d > 0 ? '+' : ''}${d}${main === 'roas' ? '%p' : '%'}`}</span>
          <Spark pts={pts} label={`최근 7일 ${METRIC[main].label} 추이`} />
        </div>
        <span className="lops-s">최근 7일 · {dataSource(state).replace(' 실제 성과', '')}</span>
      </div>
    );
  }
  const sg = extSignals(c);
  const ok = extDataOk(c);
  const has = (k) => sg.includes(k);
  const sty = (k) => (has(k) ? { '--sc': SIGNAL_META[k].color } : undefined);
  return (
    <div className="lops is-ext">
      <div className="lops-g">
        <div className={`lops-c ${has('long') ? 'is-sig' : ''}`} style={sty('long')}>
          <span className="lops-k">{has('long') && <CalendarClock aria-hidden="true" />}게재 기간</span>
          {c.activeDays != null ? <span className="lops-v"><b>{c.activeDays}</b><small>일</small></span> : <span className="lops-v is-na">확인 중</span>}
        </div>
        <div className={`lops-c ${has('expand') ? 'is-sig' : ''}`} style={sty('expand')}>
          <span className="lops-k">{has('expand') && <Layers aria-hidden="true" />}관련 소재</span>
          {c.variants != null ? <span className="lops-v"><b>{c.variants}</b><small>개</small>{has('expand') && <Stack />}</span> : <span className="lops-v is-na">확인 중</span>}
        </div>
      </div>
      <div className="lops-f">
        {!ok ? <span className="c3">운영 정보 확인 중</span>
          : has('new') ? <span className="lops-sig" style={{ '--sc': SIGNAL_META.new.color }}><Sparkles aria-hidden="true" />최초 관찰 {md(c.registeredAt)}</span>
            : has('repeat') ? <span className="lops-sig" style={{ '--sc': SIGNAL_META.repeat.color }}><Repeat aria-hidden="true" />반복 활용 {reuseCount(c)}회</span>
              : !sg.length ? <span className="c3">별도 운영 신호 없음</span>
                : <span className="c3">최초 관찰 {md(c.registeredAt)}</span>}
      </div>
      <span className="lops-s">공개 정보 · 실제 성과 아님</span>
    </div>
  );
}

// 빠른 필터 — 카드와 같은 아이콘 · 색
const QF_META = {
  all: { label: '전체' },
  new: { sig: true }, expand: { sig: true }, long: { sig: true }, repeat: { sig: true },
  win: { label: '위닝 소재', color: '#A26C0A', icon: Trophy },
  improve: { label: '개선 필요', color: '#C0561A', icon: TriangleAlert },
};
const QF_BY_TAB = { own: ['all', 'win', 'improve'], ext: ['all', 'new', 'expand', 'long', 'repeat'] };
const qfOf = (tab) => QF_BY_TAB[tab] || ['all', 'new', 'expand', 'long', 'repeat', 'win', 'improve'];

function productName(c, state) {
  const p = c.source === 'own' ? creativePerf(state, c.id, rangeOf('7')) : null;
  const pid = p?.productId || c.productId;
  if (pid) return productById(pid)?.name || '';
  return c.title.split(' · ')[0];
}

export function Library() {
  const { state, actions } = useStore();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const EMPTY_F = { media: 'all', cat: 'all', fmt: 'all', date: 'all', source: 'all', ctype: 'all', appeal: 'all', hookt: 'all', pst: 'all', sig: 'all' };
  const [f, setF] = useState(EMPTY_F);
  const [sort, setSort] = useState('recent');
  const [qf, setQf] = useState('all');
  const [sel, setSel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const err = state.settings.libraryError;

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, [q, f, tab, sort, retry, qf]);

  // 자사 광고: 연결된 광고 계정의 소재 · KRILL로 만든 소재만 보여요 (처음 사용하는 사용자는 계정을 연결하면 생겨요)
  const ownVisible = (c) => c.made || ownCreativeIds(state).includes(c.id) || (acctOn(state, c.accountId) && WORKSPACES.some((w) => w.name === c.brand));
  const pool = CREATIVES.filter((c) => c.source !== 'own' || ownVisible(c));
  const counts = { all: pool.length, own: pool.filter((c) => c.source === 'own').length, ext: pool.filter((c) => c.source !== 'own').length, fav: state.favorites.length };
  const sorts = SORTS[tab] || SORTS.all;
  const sortId = sorts.some((o) => o.id === sort) ? sort : sorts[0].id;
  const perfOf = useMemo(() => Object.fromEntries(pool.filter((c) => c.source === 'own').map((c) => [c.id, creativePerf(state, c.id, rangeOf('7'))])), [state.brief?.perfTick, state.perf, state.campaigns, pool.length]);
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let r = pool.filter((c) => {
      if (tab === 'fav' && !state.favorites.includes(c.id)) return false;
      if (tab === 'own' && c.source !== 'own') return false;
      if (tab === 'ext' && c.source === 'own') return false;
      if (qq && !`${c.brand} ${c.title} ${c.category} ${c.hook.join(' ')} ${c.primaryText || ''}`.toLowerCase().includes(qq)) return false;
      if (f.media !== 'all' && c.platform !== f.media) return false;
      if (f.cat !== 'all' && c.category !== f.cat) return false;
      if (f.fmt !== 'all' && c.format !== f.fmt) return false;
      if (f.source !== 'all' && c.source !== f.source) return false;
      if (f.date !== 'all' && daysBetween(c.registeredAt, DATA_TODAY) > +f.date) return false;
      const tg = tagsOf(c.id, state.perf?.analyzed);
      if (f.ctype !== 'all' && !tg?.type.includes(f.ctype)) return false;
      if (f.appeal !== 'all' && !tg?.appeal.includes(f.appeal)) return false;
      if (f.hookt !== 'all' && !tg?.hook.includes(f.hookt)) return false;
      if (tab === 'own' && f.pst !== 'all' && (perfOf[c.id]?.status || 'collecting') !== f.pst) return false;
      if (tab === 'ext' && f.sig !== 'all' && !extSignals(c).includes(f.sig)) return false;
      return true;
    });
    // 빠른 필터: 여러 신호가 있는 광고는 해당하는 필터마다 나와요
    const qcount = Object.fromEntries(qfOf(tab).map((id) => [id, r.filter((c) => qfMatch(c, id)).length]));
    r = r.filter((c) => qfMatch(c, qfOf(tab).includes(qf) ? qf : 'all'));
    const roasOf = (c) => perfOf[c.id]?.cur.roas ?? -1;
    const cmp = {
      recent: (a, b) => (a.registeredAt < b.registeredAt ? 1 : -1),
      updated: (a, b) => ((perfOf[b.id] ? 1 : 0) - (perfOf[a.id] ? 1 : 0)) || (a.registeredAt < b.registeredAt ? 1 : -1),
      roas: (a, b) => roasOf(b) - roasOf(a),
      conv: (a, b) => (perfOf[b.id]?.cur.purchases ?? -1) - (perfOf[a.id]?.cur.purchases ?? -1),
      improve: (a, b) => (change(perfOf[b.id]?.cur.roas, perfOf[b.id]?.prev.roas) ?? -999) - (change(perfOf[a.id]?.cur.roas, perfOf[a.id]?.prev.roas) ?? -999),
      found: (a, b) => (a.registeredAt < b.registeredAt ? 1 : -1),
      long: (a, b) => b.activeDays - a.activeDays,
      variants: (a, b) => b.variants - a.variants,
    }[sortId];
    return Object.assign(r.sort(cmp), { qcount });
  }, [q, f, tab, sortId, state.favorites, perfOf, pool.length, state.perf?.analyzed, qf]);
  function qfMatch(c, id) {
    if (id === 'all') return true;
    if (QF_META[id]?.sig) return c.source !== 'own' && extSignals(c).includes(id);
    const st = c.source === 'own' ? perfOf[c.id]?.status : null;
    if (id === 'win') return st === 'win';
    if (id === 'improve') return st === 'decline' || st === 'fatigue';
    return true;
  }

  const setFilter = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const active = [
    f.media !== 'all' && ['media', f.media],
    f.cat !== 'all' && ['cat', f.cat],
    f.fmt !== 'all' && ['fmt', f.fmt],
    f.date !== 'all' && ['date', DATE_OPTS.find((o) => o.id === f.date).label],
    f.source !== 'all' && ['source', SOURCE_OPTS.find((o) => o.id === f.source).label],
    f.ctype !== 'all' && ['ctype', f.ctype], f.appeal !== 'all' && ['appeal', f.appeal], f.hookt !== 'all' && ['hookt', f.hookt],
    tab === 'own' && f.pst !== 'all' && ['pst', OWN_FILTERS.find(([k]) => k === f.pst)[1]],
    tab === 'ext' && f.sig !== 'all' && ['sig', signalLabel(f.sig)],
  ].filter(Boolean);
  const reset = () => { setF(EMPTY_F); setQ(''); setQf('all'); };
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const openId = state.panel?.type === 'creative' ? state.panel.creativeId : null;

  const dd = (k, label, opts, allLabel) => (
    <Dropdown
      trigger={{ label: f[k] === 'all' ? label : opts.find((o) => (o.id || o) === f[k])?.label || f[k], set: f[k] !== 'all', aria: `${label} 필터` }}
      items={[{ id: 'all', label: allLabel, checked: f[k] === 'all' }, ...opts.map((o) => ({ id: o.id || o, label: o.label || o, checked: f[k] === (o.id || o) }))]}
      onSelect={(v) => setFilter(k, v)}
    />
  );

  return (
    <div className="page">
      <div className="page-in">
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">광고 라이브러리</h1>
            <p>성과가 좋은 광고와 새로운 콘텐츠 기회를 발견하세요. AI가 광고를 분석하고 우리 제품에 맞는 광고로 발전시켜요.</p>
            <div className="lnote">
              {tab !== 'ext' && <span><ChartNoAxesCombined aria-hidden="true" /><b>자사 광고</b>연결된 광고 계정 · ATMS에서 확인한 실제 성과예요.</span>}
              {tab !== 'own' && <span><Radar aria-hidden="true" /><b>외부 광고</b>공개 광고 라이브러리에서 확인한 운영 특징이에요. 실제 성과(ROAS · 전환)는 확인할 수 없고, 신호 색은 성과의 좋고 나쁨이 아니에요. 관련 소재 수는 원본을 포함한 같은 광고의 변형 수예요.</span>}
            </div>
          </div>
        </div>
        <Tabs label="라이브러리 보기" value={tab} onChange={(t) => { setTab(t); setSel([]); }} tabs={[{ id: 'all', label: '전체 소재', count: counts.all }, { id: 'own', label: '자사 광고', count: counts.own }, { id: 'ext', label: '외부 광고', count: counts.ext }, { id: 'fav', label: '즐겨찾기', count: counts.fav }]} />
        <div className="lqf" role="group" aria-label="빠른 필터">
          {qfOf(tab).map((id) => {
            const m = QF_META[id];
            const sm = m.sig ? SIGNAL_META[id] : null;
            const I = sm ? SIG_ICON[sm.icon] : m.icon;
            const color = sm ? sm.color : m.color;
            const on = (qfOf(tab).includes(qf) ? qf : 'all') === id;
            return (
              <button key={id} type="button" className={`lqf-b ${on ? 'is-on' : ''}`} aria-pressed={on} style={color ? { '--sc': color } : undefined} onClick={() => setQf(id)}>
                {I && <I aria-hidden="true" />}{sm ? sm.label : m.label}{!loading && <span className="lqf-n">{list.qcount?.[id] ?? 0}</span>}
              </button>
            );
          })}
        </div>
        <div className="toolbar" style={{ marginTop: 12 }}>
          <div className="input-icon search">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="브랜드, 소재명, 카피로 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="광고 소재 검색" />
            {q && <span className="clear"><IconButton icon={X} label="검색어 지우기" size="sm" tip={false} onClick={() => setQ('')} /></span>}
          </div>
          {dd('media', '광고 매체', MEDIA, '전체 매체')}
          {dd('cat', '업종', CATEGORIES, '전체 업종')}
          {dd('fmt', '광고 형식', FORMATS, '전체 형식')}
          {dd('date', '등록일', DATE_OPTS.slice(1), '전체 기간')}
          {tab !== 'own' && tab !== 'ext' && dd('source', '소재 출처', SOURCE_OPTS.slice(1), '전체 소재')}
          {dd('ctype', '콘텐츠 유형', allTagValues('type'), '전체 유형')}
          {dd('appeal', '핵심 소구점', allTagValues('appeal'), '전체 소구점')}
          {dd('hookt', '후킹 방식', allTagValues('hook'), '전체 후킹')}
          {tab === 'own' && dd('pst', '성과 상태', OWN_FILTERS.map(([id, label]) => ({ id, label })), '전체 상태')}
          {tab === 'ext' && dd('sig', '운영 신호', EXT_SIGNALS.map(([id, label]) => ({ id, label })), '전체 신호')}
          <span className="grow" />
          <Dropdown align="right" trigger={{ label: sorts.find((o) => o.id === sortId).label, aria: '정렬' }} items={sorts.map((o) => ({ ...o, checked: sortId === o.id }))} onSelect={setSort} />
        </div>
        {(active.length > 0 || q || qf !== 'all') && (
          <div className="fchips">
            <span className="t-cap c3">{loading ? '불러오는 중' : `${list.length}개 소재`}</span>
            {qf !== 'all' && qfOf(tab).includes(qf) && <button className="fchip" onClick={() => setQf('all')} aria-label={`${QF_META[qf].sig ? SIGNAL_META[qf].label : QF_META[qf].label} 필터 해제`}>{QF_META[qf].sig ? SIGNAL_META[qf].label : QF_META[qf].label}<X aria-hidden="true" /></button>}
            {active.map(([k, v]) => <button key={k} className="fchip" onClick={() => setFilter(k, 'all')} aria-label={`${v} 필터 해제`}>{v}<X aria-hidden="true" /></button>)}
            <button className="btn-link" onClick={reset}><RotateCcw aria-hidden="true" />초기화</button>
          </div>
        )}

        {err ? (
          <Empty
            kind="error"
            title="광고 소재를 불러오지 못했어요"
            desc="일시적인 문제일 수 있어요. 잠시 후 다시 시도해 주세요."
            actions={<><Button variant="secondary" icon={RotateCcw} onClick={() => setRetry((n) => n + 1)}>다시 시도</Button><Button variant="ghost" onClick={() => actions.setModal({ type: 'settings' })}>설정 열기</Button></>}
          />
        ) : loading ? (
          <div className="lgrid" aria-busy="true" aria-label="소재 불러오는 중">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="lcard">
                <Skeleton h="auto" r={10} style={{ aspectRatio: '4 / 5' }} />
                <Skeleton w="60%" h={14} />
                <Skeleton w="80%" h={12} />
              </div>
            ))}
          </div>
        ) : list.length === 0 ? (
          tab === 'own' && !counts.own ? (
            <Empty title="아직 자사 광고가 없어요" desc="광고 계정을 연결하거나 첫 광고를 집행하면 실제 성과와 함께 여기에 모여요." actions={<><Button variant="primary" onClick={() => actions.nav('accounts')}>광고 계정 연결하기</Button><Button variant="secondary" onClick={() => actions.newChat('첫 광고를 준비하고 싶어')}>첫 광고 준비하기</Button></>} />
          ) : tab === 'fav' && !active.length && !q ? (
            <Empty title="즐겨찾기한 소재가 없어요" desc="소재 썸네일의 저장 버튼을 누르면 여기에서 다시 볼 수 있어요." actions={<Button variant="secondary" onClick={() => setTab('all')}>전체 소재 보기</Button>} />
          ) : (
            <Empty title="조건에 맞는 소재가 없어요" desc="검색어나 필터를 바꿔 보세요. AI 채팅에서 원하는 소재를 설명해도 찾아드려요." actions={<><Button variant="secondary" onClick={reset}>필터 초기화</Button><Button variant="ghost" onClick={() => actions.newChat(`${q || '반응이 좋은'} 광고 소재 찾아줘`)}>AI에게 찾아달라고 하기</Button></>} />
          )
        ) : (
          <div className={`lgrid ${sel.length ? 'selecting' : ''}`}>
            {list.map((c) => {
              const isSel = sel.includes(c.id);
              const fav = state.favorites.includes(c.id);
              const FI = fmtIcon(c.format);
              const own = c.source === 'own';
              const pst = own ? perfOf[c.id] : null;
              const sigs = own ? [] : extSignals(c).slice(0, 2);
              const openDetail = () => actions.openPanel({ type: 'creative', creativeId: c.id, tab: 'overview' });
              return (
                <article key={c.id} className={`lcard ${isSel ? 'is-sel' : ''}`} aria-label={`${c.brand} ${c.title}`}>
                  <div className="thumb" style={openId === c.id ? { borderColor: '#0038FF' } : undefined}>
                    <CreativeArt c={c} ratio="4:5" />
                    <button className="open" onClick={openDetail} aria-label={`${c.brand} ${c.title} 상세 보기`} />
                    <span className="lsig">{own ? <PerfStatus id={pst?.cur.spend ? pst.status : 'collecting'} /> : sigs.map((id, i) => <SigChip key={id} id={id} compact={i > 0} />)}</span>
                    <button className="sel" onClick={() => toggle(c.id)} aria-pressed={isSel} aria-label={isSel ? '선택 해제' : '소재 선택'}>{isSel ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</button>
                    <button className={`fav ${fav ? 'on' : ''}`} onClick={() => actions.toggleFav(c.id)} aria-pressed={fav} aria-label={fav ? '저장 취소' : '저장'}><Bookmark fill={fav ? 'currentColor' : 'none'} aria-hidden="true" /></button>
                    <span className="fmt"><FI aria-hidden="true" />{c.format === '영상' ? secs(c.duration) : c.format === '카루셀' ? `1/${c.slides}` : c.ratio}</span>
                    {own && pst?.cur.spend
                      ? <button type="button" className="lhov" onClick={() => actions.openPerf({ tab: 'creatives', detail: { type: 'creative', id: c.id } })}>상세 성과 보기<ArrowRight aria-hidden="true" /></button>
                      : <button type="button" className="lhov" onClick={() => actions.openPanel({ type: 'creative', creativeId: c.id, tab: 'analysis' })}>소재 분석 보기<ArrowRight aria-hidden="true" /></button>}
                  </div>
                  <button type="button" className="lbody" onClick={openDetail} aria-label={`${c.brand} ${c.title} 상세 보기`}>
                    <span className="meta">
                      <b>{c.brand}<span className="lprod">{productName(c, state)}</span></b>
                      <span className="ln"><MediaMark media={c.platform} />{c.platform} · {c.format} · {own ? <span className="own">자사 광고</span> : '외부 광고'}</span>
                      <span className="ln">등록 {fmtDate(c.registeredAt)}</span>
                      <span className="ltags">{topTags(c.id, state.perf?.analyzed)?.slice(0, 2).map((t) => <span key={t}>{t}</span>) || <span className="is-pending">AI 분석 전</span>}</span>
                    </span>
                    <LibOps c={c} state={state} />
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {sel.length > 0 && (
          <div className="selbar" role="region" aria-label="선택한 소재 작업">
            <span className="n">{sel.length}개 선택</span>
            <Button size="sm" variant="secondary" icon={ScanSearch} onClick={() => { actions.requestInChat('선택한 광고 소재를 분석해 줘', sel); setSel([]); }}>AI 분석 요청</Button>
            <Button size="sm" variant="secondary" icon={Paperclip} onClick={() => { actions.attachCreatives(sel); setSel([]); }}>채팅에 첨부</Button>
            <Button size="sm" variant="primary" icon={Megaphone} onClick={() => { actions.requestInChat('선택한 소재로 메타 광고 세팅해 줘', sel); setSel([]); }}>이 소재로 광고 세팅</Button>
            <IconButton icon={X} label="선택 해제" size="sm" tip={false} onClick={() => setSel([])} />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Preview player ----------
function Player({ c, pos, setPos }) {
  const [playing, setPlaying] = useState(false);
  const wide = c.ratio === '16:9';
  useEffect(() => {
    if (!playing || c.format !== '영상') return;
    const t = setInterval(() => setPos((p) => (p + 0.1 >= c.duration ? 0 : +(p + 0.1).toFixed(1))), 100);
    return () => clearInterval(t);
  }, [playing, c.id]);
  useEffect(() => { setPlaying(false); }, [c.id]);
  const seg = c.analysis.structure.find((s) => (c.format === '카루셀' ? pos >= s.s && pos <= s.e : pos >= s.s && pos < s.e)) || c.analysis.structure[0];
  const lines = c.format === '카루셀' && pos > 1 ? [seg.t.replace(/^\d+(~\d+)?장 · /, ''), ''] : undefined;
  const [rw, rh] = c.ratio.split(':').map(Number);
  const frame = wide ? { width: '100%', aspectRatio: `${rw} / ${rh}` } : { height: 340, aspectRatio: `${rw} / ${rh}`, maxWidth: '100%' };
  return (
    <div className="player" style={{ padding: wide ? 0 : '16px 0' }}>
      <div style={{ position: 'relative', ...frame, borderRadius: wide ? 0 : 6, overflow: 'hidden' }}>
        <CreativeArt c={c} lines={lines} title={`${c.brand} 광고 미리보기`} />
        {c.format === '영상' && (
          <>
            <div style={{ position: 'absolute', left: 8, right: 8, top: 8, display: 'flex', justifyContent: 'center' }}>
              <span style={{ background: 'rgba(8,15,36,.72)', color: '#fff', fontSize: 11, padding: '3px 8px', borderRadius: 5 }}>장면 · {seg.t}</span>
            </div>
            <div className="player-ctl">
              <button onClick={() => setPlaying(!playing)} aria-label={playing ? '일시정지' : '재생'}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</button>
              <div
                className="bar"
                role="slider"
                tabIndex={0}
                aria-label="재생 위치"
                aria-valuemin={0}
                aria-valuemax={c.duration}
                aria-valuenow={Math.floor(pos)}
                onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos(+(((e.clientX - r.left) / r.width) * c.duration).toFixed(1)); }}
                onKeyDown={(e) => { if (e.key === 'ArrowRight') setPos(Math.min(c.duration, pos + 1)); if (e.key === 'ArrowLeft') setPos(Math.max(0, pos - 1)); }}
              >
                <i style={{ width: `${(pos / c.duration) * 100}%` }} />
              </div>
              <span className="tm">{secs(pos)} / {secs(c.duration)}</span>
            </div>
          </>
        )}
        {c.format === '카루셀' && (
          <>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 6, pointerEvents: 'none' }}>
              <button className="ibtn ibtn-sm" style={{ background: 'rgba(255,255,255,.9)', pointerEvents: 'auto' }} disabled={pos <= 1} onClick={() => setPos(pos - 1)} aria-label="이전 장"><ChevronLeft aria-hidden="true" /></button>
              <button className="ibtn ibtn-sm" style={{ background: 'rgba(255,255,255,.9)', pointerEvents: 'auto' }} disabled={pos >= c.slides} onClick={() => setPos(pos + 1)} aria-label="다음 장"><ChevronRight aria-hidden="true" /></button>
            </div>
            <span style={{ position: 'absolute', right: 8, top: 8, background: 'rgba(8,15,36,.72)', color: '#fff', fontSize: 11, padding: '3px 8px', borderRadius: 5 }}>{pos} / {c.slides}</span>
          </>
        )}
      </div>
    </div>
  );
}

function PanelPerf({ c, state, actions }) {
  if (c.source !== 'own') {
    const sg = extSignals(c);
    return (
      <>
        <div className="metrics">
          <div className="metric"><div className="k">운영 신호</div><div className="v sm lp-sigs">{sg.length ? sg.map((id) => <SigChip key={id} id={id} />) : extDataOk(c) ? '별도 운영 신호 없음' : '확인 중'}</div></div>
          <div className="metric"><div className="k">확인된 게재 기간</div><div className="v">{c.activeDays}일</div></div>
          <div className="metric"><div className="k">관련 소재</div><div className="v">{c.variants}개</div></div>
        </div>
        <p className="t-cap c3" style={{ margin: '8px 0 0' }}>최초 관찰 {md(c.registeredAt)}{reuseCount(c) >= SIGNAL_RULES.repeatMin ? ` · 반복 활용 ${reuseCount(c)}회` : ''} · 관련 소재 수는 원본을 포함해요</p>
        <Note tone="neutral" icon={Info} style={{ marginTop: 10 }}>공개 정보 기반 · 실제 성과 미확인이에요. 오래 게재되거나 변형이 많아도 성과가 좋다는 뜻은 아니에요.</Note>
        <a className="btn btn-ghost btn-sm lp-src" href={c.platform === 'TikTok' ? `https://library.tiktok.com/ads?query=${encodeURIComponent(c.brand)}` : ['Google', 'YouTube'].includes(c.platform) ? `https://adstransparency.google.com/?region=KR&query=${encodeURIComponent(c.brand)}` : `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=KR&q=${encodeURIComponent(c.brand)}`} target="_blank" rel="noreferrer noopener">공개 원본 광고 보기<ExternalLink aria-hidden="true" /></a>
      </>
    );
  }
  const p = creativePerf(state, c.id, rangeOf('7'));
  if (!p || !p.cur.spend) return <p className="c2" style={{ margin: 0 }}>{c.made ? '아직 집행 전인 소재예요. 캠페인에 넣어 집행하면 성과가 쌓여요.' : '최근 7일 성과 데이터가 없어요.'}</p>;
  const k = (key) => <div className="metric"><div className="k">{METRIC[key].label}</div><div className="v">{fmtMetric(key, p.cur[key])}</div></div>;
  return (
    <>
      <div className="lp-st"><PerfStatus id={p.status} /><span className="t-cap c2">{p.why}</span></div>
      <div className="metrics">{['spend', 'revenue', 'roas', 'purchases', 'cpa', 'ctr'].map(k)}</div>
      <p className="t-cap c3" style={{ margin: '8px 0 10px' }}>최근 7일 · {dataSource(state)}</p>
      <Button size="sm" variant="secondary" onClick={() => actions.openPerf({ tab: 'creatives', detail: { type: 'creative', id: c.id } })}>상세 성과 보기</Button>
    </>
  );
}
const AI_FIELDS = [['Hook', '초반 후킹 요소'], ['Pain Point', '고객 문제 · 불편'], ['Appeal', '핵심 소구점'], ['Target', '예상 타깃 고객'], ['Proof', '구매 설득 요소'], ['Structure', '콘텐츠 구성'], ['CTA', '행동 유도 방식'], ['Visual', '시각적 표현']];
function ContentAnalysis({ c, state }) {
  const t = tagsOf(c.id, state.perf?.analyzed);
  const a = c.analysis || {};
  if (!t) {
    return (
      <div className="psec">
        <div className="psec-h"><h3>AI 콘텐츠 분석</h3></div>
        <p className="c2" style={{ margin: '0 0 10px' }}>아직 Cloud가 분석하지 않은 소재예요. 분석 전에는 태그를 만들지 않아요.</p>
        <Button size="sm" variant="secondary" icon={ScanSearch} onClick={() => G.analyzeTags(c.id)}>AI 소재 분석하기</Button>
      </div>
    );
  }
  const v = { Hook: (a.hooks || [])[0] || t.hook.join(', '), 'Pain Point': t.pain, Appeal: (a.appeals || []).map((x) => x.t).join(' · ') || t.appeal.join(' · '), Target: t.target, Proof: t.proof.join(' · '), Structure: (a.structure || []).map((x) => x.t).join(' → '), CTA: a.cta ? `${a.cta.text} · ${a.cta.d}` : '미확인', Visual: a.tone || '미확인' };
  return (
    <div className="psec">
      <div className="psec-h"><h3>AI 콘텐츠 분석</h3></div>
      <div className="ca-tags">{TAG_GROUPS.map(([g, label]) => <span key={g}><em>{label}</em>{t[g].join(' · ')}</span>)}</div>
      <dl className="kv ca-kv">{AI_FIELDS.map(([k, d]) => <React.Fragment key={k}><dt title={d}>{k}</dt><dd>{v[k]}</dd></React.Fragment>)}</dl>
      <div className="psec-h" style={{ marginTop: 14 }}><h3>AI 인사이트</h3></div>
      <ul className="ca-ins">
        <li><b>참고할 만한 특징</b>{a.summary}</li>
        <li><b>자사 제품에 적용할 요소</b>{`${t.hook[0]} 방식의 첫 장면과 '${t.proof[0]}'로 설득하는 구성을 우리 제품의 소구점에 맞춰 바꿔 써 보세요.`}</li>
        <li><b>개선 가능한 요소</b>{t.type.includes('정보 전달형') ? '정보가 많아 첫 장면의 메시지가 약해요. 한 가지 결과를 먼저 보여 주면 좋아요.' : '마지막 장면의 혜택 · 행동 유도가 짧아요. 가격 혜택이나 구매 이유를 한 번 더 보여 주면 좋아요.'}</li>
        <li><b>추가 검증이 필요한 가설</b>{`'${t.appeal[0]}' 소구가 ${t.target}에게 가장 잘 먹히는지, 다른 소구점과 나눠 테스트해 봐야 해요.`}</li>
      </ul>
    </div>
  );
}

export function CreativePanel({ creativeId, tab: initTab }) {
  const { state, actions } = useStore();
  const c = creativeById(creativeId);
  const [tab, setTab] = useState(initTab || 'overview');
  const [pos, setPos] = useState(c?.format === '카루셀' ? 1 : 0);
  useEffect(() => { setTab(initTab || 'overview'); setPos(c?.format === '카루셀' ? 1 : 0); }, [creativeId, initTab]);
  if (!c) return null;
  const a = c.analysis;
  const fav = state.favorites.includes(c.id);
  const acc = c.accountId && accountById(state, c.accountId);
  const inChat = state.route === 'chat' || state.route === 'home';
  const bodyRef = useRef(null);
  const seek = (v) => { setPos(v); bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <>
      <PanelHeader
        title={`${c.brand} · ${c.title}`}
        onClose={actions.closePanel}
        extra={<IconButton icon={Bookmark} label={fav ? '저장 취소' : '저장'} on={fav} onClick={() => actions.toggleFav(c.id)} />}
      />
      <div className="panel-b" ref={bodyRef}>
        <Player c={c} pos={pos} setPos={setPos} />
        <div style={{ padding: '0 8px' }}>
          <Tabs label="소재 상세" value={tab} onChange={setTab} tabs={[{ id: 'overview', label: '기본 정보' }, { id: 'analysis', label: 'AI 분석' }]} />
        </div>
        {tab === 'overview' ? (
          <>
            <div className="psec">
              <dl className="kv">
                <dt>브랜드</dt><dd>{c.brand}</dd>
                <dt>제품</dt><dd>{productName(c, state) || '—'}</dd>
                <dt>소재 출처</dt><dd>{c.source === 'own' ? `자사 소재 · ${acc?.name || '연결 해제된 계정'}` : '외부 광고 (광고 라이브러리)'}</dd>
                <dt>광고 매체</dt><dd>{c.platform}</dd>
                <dt>소재 유형</dt><dd>{c.format}{c.duration ? ` · ${secs(c.duration)}` : ''}{c.slides ? ` · ${c.slides}장` : ''} · {c.ratio}</dd>
                <dt>업종</dt><dd>{c.category}</dd>
                <dt>등록일</dt><dd>{fmtDate(c.registeredAt, true)}</dd>
                <dt>게재 기간</dt><dd>{c.activeDays}일째 게재 중</dd>
                <dt>변형 소재</dt><dd>{c.variants}개</dd>
                <dt>주요 카피</dt><dd>{c.hook.join(' ')}</dd>
                {c.landingUrl && <><dt>연결 페이지</dt><dd className="ellipsis">{c.landingUrl.replace('https://', '')}</dd></>}
                <dt>데이터 출처</dt><dd>{c.source === 'own' ? dataSource(state) : '공개 광고 라이브러리 · 공개 정보 기반'}</dd>
              </dl>
            </div>
            <div className="psec">
              <div className="psec-h"><h3>성과 데이터</h3></div>
              <PanelPerf c={c} state={state} actions={actions} />
            </div>
          </>
        ) : (
          <>
            <ContentAnalysis c={c} state={state} />
            <div className="psec">
              <Note tone="info" icon={Info}>AI 분석은 화면 구성과 메시지 같은 콘텐츠 특성을 바탕으로 한 해석이에요. {c.source === 'external' ? '실제 성과와는 무관해요.' : '성과 데이터는 기본 정보 탭에서 따로 확인하세요.'}</Note>
              <div className="psec-h" style={{ marginTop: 16, marginBottom: 6 }}><h3>AI 분석 요약</h3></div>
              <p style={{ margin: 0 }}>{a.summary}</p>
            </div>
            <div className="psec">
              <div className="psec-h" style={{ marginBottom: 4 }}><h3>주요 소구점</h3></div>
              {a.appeals.map((x, i) => (
                <div className="appeal" key={x.t}><span className="n">{i + 1}</span><div><b>{x.t}</b><span>{x.d}</span></div></div>
              ))}
            </div>
            <div className="psec">
              <div className="psec-h" style={{ marginBottom: 4 }}><h3>콘텐츠 구성</h3>{c.format !== '이미지' && <span className="t-cap c3">누르면 미리보기가 이동해요</span>}</div>
              <ol className="timeline">
                {a.structure.map((s) => {
                  const cur = c.format === '영상' ? pos >= s.s && pos < s.e : c.format === '카루셀' ? pos >= s.s && pos <= s.e : false;
                  return (
                    <li key={s.t} style={{ listStyle: 'none' }}>
                      <button className="seg-row" aria-current={cur || undefined} onClick={() => c.format !== '이미지' && seek(s.s || (c.format === '카루셀' ? 1 : 0))}>
                        <span className="at">{c.format === '영상' ? `${secs(s.s)}–${secs(s.e)}` : c.format === '카루셀' ? (s.s === s.e ? `${s.s}장` : `${s.s}–${s.e}장`) : '전체'}</span>
                        <span><b>{s.t}</b><span>{s.d}</span></span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <div className="psec">
              <dl className="kv">
                <dt>후킹 요소</dt><dd>{a.hooks.join(', ')}</dd>
                <dt>CTA</dt><dd>{a.cta.text}<div className="t-cap c3">{a.cta.d}</div></dd>
                <dt>톤 · 무드</dt><dd>{a.tone}</dd>
              </dl>
            </div>
          </>
        )}
      </div>
      <div className="panel-f lp-acts">
        <Button variant="primary" icon={Megaphone} className="lp-wide" onClick={() => actions.requestInChat(c.source === 'own' ? '이 소재를 우리 제품에 맞게 다시 제작해 줘' : '이 광고의 콘텐츠 구조와 표현 전략을 참고해서 우리 제품 광고를 새로 제작해 줘. 원본을 그대로 복제하지는 마', [c.id])}>우리 제품에 맞게 제작하기</Button>
        <Button variant="secondary" size="sm" onClick={() => actions.requestInChat('이 소재로 광고 베리에이션을 만들어 줘', [c.id])}>광고 베리에이션 만들기</Button>
        <Button variant="secondary" size="sm" onClick={() => actions.requestInChat(c.source === 'own' ? '이 소재로 광고 캠페인을 준비해 줘' : '이 소재를 참고해서 광고 캠페인을 준비해 줘', [c.id])}>광고 캠페인 준비하기</Button>
        <Button variant="secondary" size="sm" icon={ScanSearch} onClick={() => { G.analyzeTags(c.id); actions.requestInChat('이 광고 소재를 분석해 줘', [c.id]); }}>AI 소재 분석하기</Button>
        <Button variant="secondary" size="sm" onClick={() => actions.newChat(`'${c.title}'과 비슷한 소재 찾아줘`)}>유사 소재 찾아보기</Button>
        <Button variant="secondary" size="sm" icon={Paperclip} onClick={() => actions.attachCreatives([c.id])}>{inChat ? '첨부' : '채팅으로 가져오기'}</Button>
      </div>
    </>
  );
}
