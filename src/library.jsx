import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, X, Bookmark, Check, Play, Pause, Images, ChevronLeft, ChevronRight, ScanSearch, Paperclip, Megaphone, Info, RotateCcw, Film, Image as ImageIcon, Plus,
} from 'lucide-react';
import { useStore, accountById } from './store.jsx';
import { Button, IconButton, Dropdown, Tabs, Skeleton, Empty, Note } from './ui.jsx';
import { MediaMark } from './brand.jsx';
import { CreativeArt } from './thumb.jsx';
import { CREATIVES, CATEGORIES, FORMATS, MEDIA, DATA_TODAY } from './data.js';
import { fmtDate, daysBetween, parseDay, secs, won, num } from './utils.js';
import { creativeById } from './agent.js';
import { PanelHeader } from './draft.jsx';

const DATE_OPTS = [{ id: 'all', label: '전체 기간' }, { id: '7', label: '최근 7일' }, { id: '30', label: '최근 30일' }, { id: '90', label: '최근 90일' }];
const SOURCE_OPTS = [{ id: 'all', label: '전체 소재' }, { id: 'own', label: '자사 소재' }, { id: 'external', label: '외부 광고' }];
const SORT_OPTS = [{ id: 'recent', label: '최근 등록순' }, { id: 'perf', label: '성과순' }, { id: 'long', label: '게재 기간순' }];
// 외부 광고는 실제 성과가 공개되지 않아요. 오래 게재되고 변형이 많을수록 반응이 좋은 광고일 가능성이 높아서 공개 신호로만 판단해요.
export function signalOf(c) {
  if (c.activeDays < 7) return { id: 'new', label: '신규', score: 0 };
  const score = c.activeDays / 30 + c.variants / 3;
  return score >= 3 ? { id: 'high', label: '높음', score } : score >= 1.6 ? { id: 'mid', label: '보통', score } : { id: 'low', label: '낮음', score };
}
const perfRank = (c) => (c.perf ? 1000 + c.perf.roas : signalOf(c).score);

function fmtIcon(f) { return f === '영상' ? Film : f === '카루셀' ? Images : ImageIcon; }

function LibPerf({ c }) {
  if (c.perf) {
    return (
      <div className="lperf is-own" aria-label={`${c.perf.period} 성과`}>
        <span><em>ROAS</em><b>{c.perf.roas}%</b></span>
        <span><em>CTR</em><b>{c.perf.ctr}%</b></span>
        <span><em>구매</em><b>{num(c.perf.purchases)}건</b></span>
        <i>{c.perf.period} · 광고 계정</i>
      </div>
    );
  }
  const sg = signalOf(c);
  return (
    <div className={`lperf is-ext sg-${sg.id}`} aria-label={`반응 신호 ${sg.label}`}>
      <span className="lsg"><em>반응 신호</em><b>{sg.label}</b></span>
      <span><em>게재</em><b>{c.activeDays}일</b></span>
      <span><em>변형</em><b>{c.variants}개</b></span>
      <i>공개 정보 기준 · 실제 성과 아님</i>
    </div>
  );
}

export function Library() {
  const { state, actions } = useStore();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [f, setF] = useState({ media: 'all', cat: 'all', fmt: 'all', date: 'all', source: 'all' });
  const [sort, setSort] = useState('recent');
  const [sel, setSel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const err = state.settings.libraryError;

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, [q, f, tab, sort, retry]);

  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    let r = CREATIVES.filter((c) => {
      if (tab === 'fav' && !state.favorites.includes(c.id)) return false;
      if (qq && !`${c.brand} ${c.title} ${c.category} ${c.hook.join(' ')}`.toLowerCase().includes(qq)) return false;
      if (f.media !== 'all' && c.platform !== f.media) return false;
      if (f.cat !== 'all' && c.category !== f.cat) return false;
      if (f.fmt !== 'all' && c.format !== f.fmt) return false;
      if (f.source !== 'all' && c.source !== f.source) return false;
      if (f.date !== 'all' && daysBetween(c.registeredAt, DATA_TODAY) > +f.date) return false;
      return true;
    });
    r = r.sort((a, b) => (sort === 'recent' ? (a.registeredAt < b.registeredAt ? 1 : -1) : sort === 'perf' ? perfRank(b) - perfRank(a) : b.activeDays - a.activeDays));
    return r;
  }, [q, f, tab, sort, state.favorites]);

  const setFilter = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const active = [
    f.media !== 'all' && ['media', f.media],
    f.cat !== 'all' && ['cat', f.cat],
    f.fmt !== 'all' && ['fmt', f.fmt],
    f.date !== 'all' && ['date', DATE_OPTS.find((o) => o.id === f.date).label],
    f.source !== 'all' && ['source', SOURCE_OPTS.find((o) => o.id === f.source).label],
  ].filter(Boolean);
  const reset = () => { setF({ media: 'all', cat: 'all', fmt: 'all', date: 'all', source: 'all' }); setQ(''); };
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
            <p>광고 소재를 탐색하고 AI 분석을 요청하세요. 선택한 소재는 채팅으로 가져와 광고 세팅까지 이어갈 수 있어요.</p>
            <span className="sample"><Info aria-hidden="true" />자사 소재는 광고 계정의 실제 성과를, 외부 광고는 게재 기간과 변형 수로 본 반응 신호를 보여 줘요</span>
          </div>
        </div>
        <Tabs label="라이브러리 보기" value={tab} onChange={(t) => { setTab(t); setSel([]); }} tabs={[{ id: 'all', label: '전체 소재', count: CREATIVES.length }, { id: 'fav', label: '즐겨찾기', count: state.favorites.length }]} />
        <div className="toolbar" style={{ marginTop: 16 }}>
          <div className="input-icon search">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="브랜드, 소재명, 카피로 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="광고 소재 검색" />
            {q && <span className="clear"><IconButton icon={X} label="검색어 지우기" size="sm" tip={false} onClick={() => setQ('')} /></span>}
          </div>
          {dd('media', '광고 매체', MEDIA, '전체 매체')}
          {dd('cat', '업종', CATEGORIES, '전체 업종')}
          {dd('fmt', '광고 형식', FORMATS, '전체 형식')}
          {dd('date', '등록일', DATE_OPTS.slice(1), '전체 기간')}
          {dd('source', '소재 출처', SOURCE_OPTS.slice(1), '전체 소재')}
          <span className="grow" />
          <Dropdown align="right" trigger={{ label: SORT_OPTS.find((o) => o.id === sort).label, aria: '정렬' }} items={SORT_OPTS.map((o) => ({ ...o, checked: sort === o.id }))} onSelect={setSort} />
        </div>
        {(active.length > 0 || q) && (
          <div className="fchips">
            <span className="t-cap c3">{loading ? '불러오는 중' : `${list.length}개 소재`}</span>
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
          tab === 'fav' && !active.length && !q ? (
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
              return (
                <article key={c.id} className={`lcard ${isSel ? 'is-sel' : ''}`} aria-label={`${c.brand} ${c.title}`}>
                  <div className="thumb" style={openId === c.id ? { borderColor: '#0038FF' } : undefined}>
                    <CreativeArt c={c} ratio="4:5" />
                    <button className="open" onClick={() => actions.openPanel({ type: 'creative', creativeId: c.id, tab: 'overview' })} aria-label={`${c.brand} ${c.title} 상세 보기`} />
                    <button className="sel" onClick={() => toggle(c.id)} aria-pressed={isSel} aria-label={isSel ? '선택 해제' : '소재 선택'}>{isSel ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</button>
                    <button className={`fav ${fav ? 'on' : ''}`} onClick={() => actions.toggleFav(c.id)} aria-pressed={fav} aria-label={fav ? '저장 취소' : '저장'}><Bookmark fill={fav ? 'currentColor' : 'none'} aria-hidden="true" /></button>
                    <span className="fmt"><FI aria-hidden="true" />{c.format === '영상' ? secs(c.duration) : c.format === '카루셀' ? `1/${c.slides}` : c.ratio}</span>
                  </div>
                  <div className="meta">
                    <b>{c.brand}</b>
                    <div className="ln"><MediaMark media={c.platform} />{c.platform} · {c.format}{c.source === 'own' && <span className="own">· 자사</span>}</div>
                    <div className="ln">등록 {fmtDate(c.registeredAt)}</div>
                  </div>
                  <LibPerf c={c} />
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
                <dt>소재 출처</dt><dd>{c.source === 'own' ? `자사 소재 · ${acc?.name || '연결 해제된 계정'}` : '외부 광고 (광고 라이브러리)'}</dd>
                <dt>광고 매체</dt><dd>{c.platform}</dd>
                <dt>소재 유형</dt><dd>{c.format}{c.duration ? ` · ${secs(c.duration)}` : ''}{c.slides ? ` · ${c.slides}장` : ''} · {c.ratio}</dd>
                <dt>업종</dt><dd>{c.category}</dd>
                <dt>등록일</dt><dd>{fmtDate(c.registeredAt, true)}</dd>
                <dt>게재 기간</dt><dd>{c.activeDays}일째 게재 중</dd>
                <dt>변형 소재</dt><dd>{c.variants}개</dd>
                <dt>주요 카피</dt><dd>{c.hook.join(' ')}</dd>
              </dl>
            </div>
            <div className="psec">
              <div className="psec-h"><h3>성과 데이터</h3></div>
              {c.source === 'own' ? (
                <>
                  <div className="metrics">
                    <div className="metric"><div className="k">집행 금액</div><div className="v">{won(c.perf.spend)}</div></div>
                    <div className="metric"><div className="k">노출</div><div className="v">{num(c.perf.impressions)}</div></div>
                    <div className="metric"><div className="k">CTR</div><div className="v">{c.perf.ctr}%</div></div>
                    <div className="metric"><div className="k">구매</div><div className="v">{num(c.perf.purchases)}건</div></div>
                    <div className="metric"><div className="k">ROAS</div><div className="v">{c.perf.roas}%</div></div>
                    <div className="metric"><div className="k">CPA</div><div className="v">{won(c.perf.cpa)}</div></div>
                  </div>
                  <p className="t-cap c3" style={{ margin: '8px 0 0' }}>연결된 광고 계정 데이터 · {c.perf.period}</p>
                </>
              ) : (
                <>
                <div className="metrics">
                  <div className="metric"><div className="k">반응 신호</div><div className="v">{signalOf(c).label}</div></div>
                  <div className="metric"><div className="k">게재 기간</div><div className="v">{c.activeDays}일</div></div>
                  <div className="metric"><div className="k">변형 소재</div><div className="v">{c.variants}개</div></div>
                </div>
                <Note tone="neutral" icon={Info} style={{ marginTop: 10 }}>외부 광고라 실제 성과 데이터는 확인할 수 없어요. 반응 신호는 게재 기간과 변형 소재 수로 본 공개 지표예요.</Note>
                </>
              )}
            </div>
          </>
        ) : (
          <>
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
      <div className="panel-f" style={{ flexWrap: 'wrap' }}>
        <Button variant="secondary" icon={Paperclip} onClick={() => actions.attachCreatives([c.id])}>{inChat ? '첨부' : '채팅에 첨부'}</Button>
        <Button variant="secondary" icon={ScanSearch} onClick={() => actions.requestInChat('이 광고 소재를 분석해 줘', [c.id])}>분석 요청</Button>
        <Button variant="primary" icon={Megaphone} style={{ flexBasis: '100%' }} onClick={() => actions.requestInChat(c.source === 'own' ? '이 소재로 메타 광고 세팅해 줘' : '이 소재를 참고해서 메타 광고 세팅해 줘', [c.id])}>
          {c.source === 'own' ? '이 소재로 광고 세팅 요청' : '이 소재를 참고해 세팅 요청'}
        </Button>
      </div>
    </>
  );
}
