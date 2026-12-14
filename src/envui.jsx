// 업무 환경 설정 — 채팅 안의 입력 카드 · 광고 계정 연결 창 · 진행 상태 카드
import React, { useEffect, useRef, useState } from 'react';
import {
  Check, Circle, CircleCheck, CircleAlert, Globe, Plus, X, Search, FileUp, PencilLine, Link2, ShieldCheck, Sparkles, LoaderCircle, ChevronDown, ChevronUp, Minus,
  Building2, Package, MonitorPlay, Eye, PenSquare, Rocket, RotateCcw, Database, Target, Wallet, Puzzle, CalendarClock, CreditCard, ArrowRight, BookOpen,
} from 'lucide-react';
import { G, useStore, MAIN, prefOf, planOf } from './store.jsx';
import { Button, IconButton, Modal, Note } from './ui.jsx';
import { Bubble, RichText, WorkPrefsForm, AmountPanel } from './chat.jsx';
import { AgentAvatar } from './agents.jsx';
import { AGENTS, aiCreativesOf } from './team.js';
import { PlatformMark } from './brand.jsx';
import { PluginMark } from './pluginsui.jsx';
import { CreativeArt } from './thumb.jsx';
import { creativeById } from './agent.js';
import { PLATFORM_META, PLATFORM_JOBS } from './data.js';
import { WORKSPACES, PRODUCTS, WS_CATS, wsById, wsOfAcct, allWorkspaces } from './workspaces.js';
import { PLUGIN_BY, connsOf } from './plugins.js';
import { normWork, workErrors, SPEND_STEPS, LIMITS, modeOf } from './autonomy.js';
import { fmtCr, available } from './billing.js';
import {
  PURPOSES, purposeById, findUrls, connectedAccts, universeOf, suggestWs, API_PERM, ACCT_ST, dataChecks, GOAL_TYPES, goalLabel, goalFields, GOAL_FIELD_META, breakEvenOf,
  ENV_STEPS, STEP_ST, stepStates, stepDoneN, readiness, envActive, hasPerfData,
} from './env.js';
import { won, josa } from './utils.js';

const ADS = ['meta', 'google', 'tiktok', 'naver', 'kakao', 'atms'];
const SRC = { urls: '판매 사이트', names: '공개 정보', cafe24: '카페24', file: '제품 소개서', manual: '직접 등록', account: '광고 계정' };
const focusComposer = (e) => { const ta = e.currentTarget.closest('.chat')?.querySelector('.composer textarea'); if (ta) ta.focus(); };
const isDone = (m) => !!(m.resolved || m.cancelled);
// 단계별 아이콘 (업무 환경 설정 전용 이미지)
export const ENV_ICON = { setup: 'img/envi-setup.webp', biz: 'img/envi-biz.webp', ads: 'img/envi-link.webp', data: 'img/envi-data.webp', goal: 'img/envi-goal.webp', spend: 'img/envi-spend.webp' };
export const EnvIcon = ({ step = 'setup', size = 28 }) => <img className="env-ic" src={ENV_ICON[step] || ENV_ICON.setup} alt="" width={size} height={size} aria-hidden="true" />;
// 업무 환경 설정 카드 머리: 어떤 단계인지 · 지금 답이 필요한지
export function EnvHead({ step, label, active }) {
  return (
    <div className="envh">
      <EnvIcon step={step} size={30} />
      <span className="envh-t"><span className="envh-k">업무 환경 설정</span><b>{label}</b></span>
      {active && <span className="envh-need"><i aria-hidden="true" />답변이 필요해요</span>}
    </div>
  );
}
const Cancelled = ({ m }) => (m.cancelled ? <p className="q-note">다른 요청으로 넘어갔어요. 위쪽 업무 환경 카드에서 이어서 할 수 있어요.</p> : null);

// ---------- 1) 업무 목적 ----------
function EnvPurpose({ m, convId }) {
  const done = isDone(m);
  const [sel, setSel] = useState([]);
  const shown = m.values?.ids || sel;
  const toggle = (id) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const submit = () => G.envAnswer(convId, m.id, { ids: sel, text: '' }, sel.map((id) => purposeById(id).label).join('\n'));
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="setup" label="맡길 업무 정하기" active={!done} />
        <p className="envc-q" id={`ep-${m.id}`}>맡기고 싶은 일을 모두 골라 주세요</p>
        <div className="env-opts" role="group" aria-labelledby={`ep-${m.id}`}>
          {PURPOSES.map((p) => {
            const on = shown.includes(p.id);
            return (
              <label key={p.id} className={`env-opt ${on ? 'is-on' : ''}`}>
                <input type="checkbox" checked={on} disabled={done} onChange={() => toggle(p.id)} />
                <span className="env-ck" aria-hidden="true">{on && <Check />}</span>
                <span className="grow">{p.label}</span>
              </label>
            );
          })}
          {!done && <button type="button" className="env-opt is-free" onClick={focusComposer}><PencilLine aria-hidden="true" /><span className="grow">직접 입력하기</span></button>}
        </div>
        {done ? (m.values?.text && !m.values?.ids?.length ? <p className="envc-done">채팅으로 답했어요</p> : null) : (
          <div className="envc-f">
            <span className="t-cap c3 grow">채팅창에 하고 싶은 일을 편하게 적어도 돼요</span>
            <Button variant="primary" size="sm" disabled={!sel.length} onClick={submit}>{sel.length ? `${sel.length}개 선택 완료` : '선택 완료'}</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// ---------- 2) 업체 · 제품 ----------
function EnvBiz({ m, convId }) {
  const done = isDone(m);
  const [urls, setUrls] = useState(['']);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState(m.mode === 'manual');
  const [mf, setMf] = useState({ name: '', siteUrl: '', cat: '기타', products: [{ name: '', price: '' }] });
  const [mErr, setMErr] = useState('');
  const fileRef = useRef(null);
  const send = (v, label) => G.envAnswer(convId, m.id, v, label);
  const submitUrls = () => {
    const list = urls.map((u) => u.trim()).filter(Boolean);
    if (!list.length) { setErr('판매 사이트나 제품 페이지 주소를 입력해 주세요.'); return; }
    const found = list.map((u) => findUrls(u)[0]).filter(Boolean);
    if (found.length < list.length) { setErr('주소 형식을 확인해 주세요. 예: brand.co.kr'); return; }
    send({ kind: 'urls', urls: found }, list.join('\n'));
  };
  const submitManual = () => {
    const prods = mf.products.filter((p) => p.name.trim());
    if (!mf.name.trim()) { setMErr('업체명을 입력해 주세요.'); return; }
    if (!prods.length) { setMErr('제품을 하나 이상 입력해 주세요.'); return; }
    if (mf.siteUrl.trim() && !findUrls(mf.siteUrl).length) { setMErr('사이트 주소를 확인해 주세요. 예: brand.co.kr'); return; }
    send({ kind: 'manual', ws: { name: mf.name.trim(), siteUrl: mf.siteUrl.trim() ? `https://${findUrls(mf.siteUrl)[0].host}` : '', cat: mf.cat }, products: prods }, `직접 등록할게요 · ${mf.name.trim()} · 제품 ${prods.length}개`);
  };
  const v = m.values;
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="biz" label="업체 및 제품 등록" active={!done} />
        {done ? (
          <p className="envc-done">{v ? (v.kind === 'urls' ? `보낸 주소 · ${v.urls.map((u) => u.host + (u.path || '')).join(', ')}` : v.kind === 'manual' ? `직접 등록 · ${v.ws.name}` : v.kind === 'file' ? `제품 소개서 · ${v.name}` : v.kind === 'cafe24' ? '카페24 쇼핑몰 연결' : v.kind === 'names' ? '업체 이름으로 찾기' : v.kind === 'manualAsk' ? '직접 등록하기' : v.kind === 'later' ? '나중에 설정하기' : '등록 마치기') : '다른 요청으로 넘어갔어요'}</p>
        ) : !manual ? (
          <div className="env-urls">
            <label className="field-label" htmlFor={`eu-${m.id}-0`}>판매 사이트 · 제품 페이지 주소</label>
            {urls.map((u, i) => (
              <div className="env-url" key={i}>
                <Globe aria-hidden="true" />
                <input id={`eu-${m.id}-${i}`} className="input" type="url" inputMode="url" value={u} placeholder={i === 0 ? 'https://내쇼핑몰.co.kr' : '다른 업체나 제품 페이지 주소'} aria-invalid={!!err || undefined}
                  onChange={(e) => { setErr(''); setUrls((x) => x.map((y, k) => (k === i ? e.target.value : y))); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitUrls(); } }} />
                {i > 0 && <IconButton icon={X} size="sm" label="주소 지우기" onClick={() => setUrls((x) => x.filter((_, k) => k !== i))} />}
              </div>
            ))}
            {urls.length < 6 && <button type="button" className="env-add" onClick={() => setUrls((x) => [...x, ''])}><Plus aria-hidden="true" />여러 업체 · 제품 주소 더 넣기</button>}
            {err && <p className="env-err" role="alert">{err}</p>}
            <div className="envc-f"><span className="t-cap c3 grow">공개된 페이지와 연결한 서비스에서 볼 수 있는 정보만 모아요</span><Button variant="primary" size="sm" icon={Search} onClick={submitUrls}>정보 찾기</Button></div>
          </div>
        ) : (
          <div className="env-man">
            <div className="env-grid2">
              <label className="field"><span className="field-label">업체명</span><input className="input" value={mf.name} maxLength={30} placeholder="예: 우리 브랜드" onChange={(e) => { setMErr(''); setMf((x) => ({ ...x, name: e.target.value })); }} /></label>
              <label className="field"><span className="field-label">카테고리</span><select className="select input" value={mf.cat} onChange={(e) => setMf((x) => ({ ...x, cat: e.target.value }))}>{WS_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            <label className="field"><span className="field-label">판매 사이트 <span className="c3">(선택)</span></span><input className="input" type="url" inputMode="url" value={mf.siteUrl} placeholder="https://" onChange={(e) => { setMErr(''); setMf((x) => ({ ...x, siteUrl: e.target.value })); }} /></label>
            <p className="field-label" style={{ marginBottom: 6 }}>제품</p>
            {mf.products.map((p, i) => (
              <div className="env-prow" key={i}>
                <input className="input" aria-label={`제품 ${i + 1} 이름`} placeholder="제품명" value={p.name} onChange={(e) => { setMErr(''); setMf((x) => ({ ...x, products: x.products.map((y, k) => (k === i ? { ...y, name: e.target.value } : y)) })); }} />
                <input className="input env-price" aria-label={`제품 ${i + 1} 가격`} placeholder="가격 (선택)" value={p.price} onChange={(e) => setMf((x) => ({ ...x, products: x.products.map((y, k) => (k === i ? { ...y, price: e.target.value } : y)) }))} />
                {i > 0 && <IconButton icon={X} size="sm" label="제품 지우기" onClick={() => setMf((x) => ({ ...x, products: x.products.filter((_, k) => k !== i) }))} />}
              </div>
            ))}
            {mf.products.length < 8 && <button type="button" className="env-add" onClick={() => setMf((x) => ({ ...x, products: [...x.products, { name: '', price: '' }] }))}><Plus aria-hidden="true" />제품 더 넣기</button>}
            {mErr && <p className="env-err" role="alert">{mErr}</p>}
            <div className="envc-f"><span className="grow" /><Button variant="primary" size="sm" onClick={submitManual}>이 정보로 등록하기</Button></div>
          </div>
        )}
        {!done && (
          <div className="env-alt" role="group" aria-label="다른 방법으로 알려 주기">
            <button type="button" className="env-alt-b" onClick={() => send({ kind: 'cafe24' }, '카페24 쇼핑몰을 연결할게요')}><PluginMark id="cafe24" size={20} />카페24 쇼핑몰 연결</button>
            <button type="button" className="env-alt-b" onClick={() => fileRef.current?.click()}><FileUp aria-hidden="true" />제품 소개서 올리기</button>
            <button type="button" className="env-alt-b" aria-pressed={manual} onClick={() => setManual((x) => !x)}><PencilLine aria-hidden="true" />{manual ? '주소로 찾기' : '직접 등록하기'}</button>
            <button type="button" className="env-alt-b is-quiet" onClick={() => send({ kind: m.more ? 'done' : 'later' }, m.more ? '등록 마칠게요' : '나중에 설정할게요')}>{m.more ? '등록 마치기' : '나중에 설정하기'}</button>
            <input ref={fileRef} type="file" hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.hwp,.xlsx,.png,.jpg,.jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) send({ kind: 'file', name: f.name }, `제품 소개서를 올렸어요 · ${f.name}`); e.target.value = ''; }} />
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// 작업 중 카드
function EnvWork({ m }) {
  const ags = [...new Set(m.steps.map((s) => s.agent))];
  return (
    <div className={`envw ${m.done ? 'is-done' : ''}`} role="status" aria-live="polite">
      <div className="envw-h">
        <span className="envw-avs">{ags.map((a) => <AgentAvatar key={a} id={a} size={22} />)}</span>
        <b className="grow">{m.title}</b>
        {m.done ? <span className="envw-ok"><Check aria-hidden="true" />완료</span> : <LoaderCircle className="spin envw-sp" aria-label="진행 중" />}
      </div>
      <ol className="envw-s">
        {m.steps.map((s, i) => {
          const d = i < m.step || m.done;
          const run = !d && i === m.step;
          return <li key={i} className={d ? 'is-done' : run ? 'is-run' : ''}><span className="envw-ic">{d ? <Check aria-hidden="true" /> : run ? <LoaderCircle className="spin" aria-hidden="true" /> : <Circle aria-hidden="true" />}</span><span>{AGENTS[s.agent]?.name} · {s.t}</span></li>;
        })}
      </ol>
    </div>
  );
}

function ProdThumb({ p }) {
  const id = p.id && aiCreativesOf(p.id)[0];
  const c = id && creativeById(id);
  return <span className="env-pthumb" aria-hidden="true">{c ? <CreativeArt c={c} ratio="1:1" lines={['']} /> : <Package />}</span>;
}

// ---------- 2-2) 찾은 업체 · 제품 확인 ----------
function EnvBizConfirm({ m, convId }) {
  const { state, actions } = useStore();
  const done = isDone(m);
  const [cands, setCands] = useState(() => JSON.parse(JSON.stringify(m.values?.cands || m.cands)));
  const plan = planOf(state);
  const have = state.env?.ws || [];
  const room = plan.ws == null ? Infinity : plan.ws - have.length;
  let used = 0;
  const over = new Set();
  for (const c of cands) {
    if (c.skip) continue;
    const isNew = c.kind === 'new' || !have.includes(c.wsId);
    if (!isNew || done) continue;
    if (used >= room) over.add(c.key); else used += 1;
  }
  const up = (key, patch) => setCands((x) => x.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const upP = (key, pk, patch) => setCands((x) => x.map((c) => (c.key === key ? { ...c, products: c.products.map((p) => (p.key === pk ? { ...p, ...patch } : p)) } : c)));
  const addP = (key) => setCands((x) => x.map((c) => (c.key === key ? { ...c, products: [...c.products, { key: `n${Date.now()}`, name: '', price: '', pick: true, edit: true }] } : c)));
  const live = cands.filter((c) => !c.skip && !over.has(c.key));
  const nProd = live.reduce((a, c) => a + c.products.filter((p) => p.pick && !p.dup && String(p.name || '').trim()).length, 0);
  const nWs = live.filter((c) => c.kind === 'new' || !have.includes(c.wsId)).length;
  const badName = live.some((c) => !String(c.name || '').trim());
  const submit = (more) => G.envAnswer(convId, m.id, { cands: cands.map((c) => (over.has(c.key) ? { ...c, skip: true } : c)), more }, more ? '이대로 등록하고 다른 사이트도 추가할게요' : '이대로 등록할게요');
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="biz" label="찾은 업체 · 제품 확인" active={!done} />
        {cands.map((c) => {
          const off = c.skip || over.has(c.key);
          const editName = !done && !c.dup;
          return (
            <section key={c.key} className={`env-cand ${off ? 'is-off' : ''}`} aria-label={c.name}>
              <div className="env-cand-h">
                <span className="env-cand-ic"><Building2 aria-hidden="true" /></span>
                <span className="grow env-cand-m">
                  {editName ? <input className="input env-name" value={c.name} maxLength={30} aria-label="업체명" onChange={(e) => up(c.key, { name: e.target.value })} /> : <b>{c.name}</b>}
                  <span className="t-cap c3">{c.host || '사이트 없음'} · {SRC[c.src] || '판매 사이트'}{c.assets ? ` · 기존 광고 소재 ${c.assets}개` : ''}</span>
                </span>
                {editName ? <select className="select input env-cat" value={c.cat} aria-label={`${c.name} 카테고리`} onChange={(e) => up(c.key, { cat: e.target.value })}>{[...new Set([c.cat, ...WS_CATS])].map((x) => <option key={x}>{x}</option>)}</select> : <span className="env-tag">{c.cat}</span>}
                {!c.dup && !done && <label className="check env-cand-on"><input type="checkbox" checked={!off} disabled={over.has(c.key)} onChange={() => up(c.key, { skip: !c.skip })} />등록</label>}
              </div>
              {c.dup && <p className="env-note">이미 등록된 업체예요 · 새로 찾은 제품만 더해요</p>}
              {over.has(c.key) && <p className="env-note is-warn">{plan.name} 플랜은 업체를 {plan.ws}곳까지 등록할 수 있어요. <button type="button" className="bf-link" onClick={() => actions.openBilling({ tab: 'plan' })}>플랜 보기</button></p>}
              {c.fail && <p className="env-note">공개된 상품 목록을 찾지 못했어요 · 제품을 직접 적어 주세요</p>}
              <ul className="env-prods">
                {c.products.map((p) => (
                  <li key={p.key} className={p.dup ? 'is-dup' : ''}>
                    <input type="checkbox" checked={!!p.pick && !p.dup} disabled={done || p.dup || off} aria-label={`${p.name || '새 제품'} 등록`} onChange={() => upP(c.key, p.key, { pick: !p.pick })} />
                    <ProdThumb p={p} />
                    {p.edit && !done ? (
                      <span className="grow env-prow">
                        <input className="input" placeholder="제품명" aria-label="제품명" value={p.name} onChange={(e) => upP(c.key, p.key, { name: e.target.value })} />
                        <input className="input env-price" placeholder="가격 (선택)" aria-label="가격" value={p.price} onChange={(e) => upP(c.key, p.key, { price: e.target.value })} />
                      </span>
                    ) : (
                      <span className="grow env-prod-m">
                        <b>{p.name}</b>
                        <span className="t-cap c2">{[p.price, p.spec].filter(Boolean).join(' · ') || '가격 정보 없음'}</span>
                        {p.appeals?.length > 0 && <span className="ltags">{p.appeals.slice(0, 3).map((a) => <span key={a}>{a}</span>)}</span>}
                      </span>
                    )}
                    {p.dup && <em className="env-tag">등록됨</em>}
                  </li>
                ))}
              </ul>
              {!done && !off && (c.kind === 'new' || c.fail) && <button type="button" className="env-add" onClick={() => addP(c.key)}><Plus aria-hidden="true" />제품 추가</button>}
            </section>
          );
        })}
        {done ? <p className="envc-done">{m.values?.more ? '등록하고 다른 사이트를 더 찾았어요' : '확인한 업체와 제품을 등록했어요'}</p> : (
          <div className="envc-f">
            <span className="t-cap c3 grow">{badName ? '업체명을 입력해 주세요' : `업체 ${nWs}곳 · 제품 ${nProd}개를 등록해요`}</span>
            <Button size="sm" variant="secondary" disabled={badName || (!nProd && !nWs)} onClick={() => submit(true)}>등록하고 더 추가</Button>
            <Button size="sm" variant="primary" disabled={badName || (!nProd && !nWs)} onClick={() => submit(false)}>등록하기</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// ---------- 3) 광고 계정 ----------
function PlatStatus({ ac, id }) {
  const mine = ac.filter((a) => a.platform === id);
  if (!mine.length) return <span className="env-pst">연결 안 됨</span>;
  const warn = mine.some((a) => a.conn === 'expired');
  return <span className={`env-pst ${warn ? 'is-warn' : 'is-on'}`}>{warn ? <CircleAlert aria-hidden="true" /> : <Check aria-hidden="true" />}{warn ? '확인 필요' : '연결됨'} · 계정 {mine.length}개</span>;
}
function EnvAds({ m, convId }) {
  const { state, actions } = useStore();
  const done = isDone(m);
  const ac = connectedAccts(state);
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="ads" label="광고 계정 연결" active={!done} />
        <ul className="env-plats">
          {ADS.map((id) => {
            const pm = PLATFORM_META[id];
            const n = ac.filter((a) => a.platform === id).length;
            return (
              <li key={id} className={`env-plat ${n ? 'is-on' : ''}`}>
                <PlatformMark id={id} size="lg" />
                <span className="grow env-plat-m"><b>{pm.name}</b><span className="t-cap c3">{PLATFORM_JOBS[id]}</span><PlatStatus ac={ac} id={id} /></span>
                <Button size="sm" variant={n ? 'ghost' : 'secondary'} icon={n ? Plus : Link2} onClick={() => actions.setModal({ type: 'connect', platformId: id })} aria-label={`${pm.name} ${n ? '계정 추가' : '연결하기'}`}>{n ? '계정 추가' : '연결하기'}</Button>
              </li>
            );
          })}
          <li className="env-plat is-soon">
            <span className="pmark pmark-lg is-soon" aria-hidden="true"><Plus /></span>
            <span className="grow env-plat-m"><b>추후 지원 매체</b><span className="t-cap c3">새 매체가 지원되면 여기에서 바로 연결할 수 있어요</span></span>
            <span className="env-pst">준비 중</span>
          </li>
        </ul>
        <p className="env-guard"><ShieldCheck aria-hidden="true" />광고 계정을 연결한다고 광고비가 바로 지출되지는 않아요. 승인된 권한과 예산 안에서만 광고를 실행해요.</p>
        {done ? <p className="envc-done">{m.values === 'later' && !ac.length ? '나중에 연결하기로 했어요' : `광고 계정 ${ac.length}개 연결`}</p> : (
          <div className="envc-f">
            <span className="grow" />
            <Button size="sm" variant="ghost" onClick={() => G.envAnswer(convId, m.id, 'later', '광고 계정은 나중에 연결할게요')}>나중에 연결하기</Button>
            <Button size="sm" variant="primary" disabled={!ac.length} onClick={() => G.envAnswer(convId, m.id, 'done', `광고 계정 ${ac.length}개를 연결했어요`)}>{ac.length ? `연결 완료 · 계정 ${ac.length}개` : '연결 완료'}</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// 광고 매체 인증 → 계정 고르기 → 업체 연결 (실제 로그인 화면이나 아이디 · 비밀번호 입력은 없어요)
export function EnvConnectModal({ platformId }) {
  const { state, actions } = useStore();
  const pm = PLATFORM_META[platformId];
  const plan = planOf(state);
  const uni = universeOf(platformId);
  const [step, setStep] = useState('scope');
  const [manage, setManage] = useState(true);
  const [run, setRun] = useState(false);
  // 플랜의 업체 한도 안에서만 새 업체로 등록해요 (처음 사용하는 사용자)
  const scoped = !!state.env && !state.env.legacy && state.prefs?.startMode === 'new';
  const roomOf = () => (plan.ws == null ? Infinity : plan.ws - (state.env?.ws.length || 0));
  const [rows, setRows] = useState(() => {
    const conn = connectedAccts(state);
    let room = roomOf();
    const regd = new Set();
    return uni.map((a) => {
      const used = conn.find((x) => x.id === a.id);
      const sg = suggestWs(a);
      let ok = !sg.register || !scoped || regd.has(sg.wsId) || room > 0;
      if (sg.register && scoped && ok && !regd.has(sg.wsId)) { regd.add(sg.wsId); room -= 1; }
      if (!scoped && sg.register) ok = false;
      return { id: a.id, pick: !used && a.st === 'active' && ok, wsId: ok ? sg.wsId : null, register: ok && sg.register, sure: ok && sg.sure, used: used ? used.platform : null, usedWs: used ? wsOfAcct(used)?.name || '' : '', limited: !ok && sg.register && scoped };
    });
  });
  const regPicked = new Set(rows.filter((r) => r.pick && !r.used && r.register).map((r) => r.wsId));
  const regFull = (wsId) => scoped && !regPicked.has(wsId) && regPicked.size >= roomOf();
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const start = () => { setStep('auth'); timer.current = setTimeout(() => setStep('pick'), 1700); };
  const cancel = () => { clearTimeout(timer.current); setStep('cancelled'); };
  const up = (id, patch) => setRows((x) => x.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const picked = rows.filter((r) => r.pick && !r.used);
  const noWs = picked.filter((r) => !r.wsId);
  const save = () => {
    setStep('saving');
    timer.current = setTimeout(() => {
      const n = G.envConnect(platformId, { rows: picked.map((r) => ({ accountId: r.id, wsId: r.wsId, register: r.register })), scopes: { manage, run } });
      actions.closeModal();
      actions.toast(`${pm.name} 계정 ${n}개를 연결했어요.`, 'success');
    }, 700);
  };
  const nameOfWs = (id) => wsById(id)?.name || allWorkspaces().find((w) => w.id === id)?.name || '';
  const footer = step === 'scope' ? <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={start}>{pm.short}에서 인증하기</Button></>
    : step === 'auth' ? <Button variant="secondary" onClick={cancel}>인증 취소</Button>
      : step === 'cancelled' ? <><Button variant="secondary" onClick={actions.closeModal}>닫기</Button><Button variant="primary" icon={RotateCcw} onClick={start}>다시 인증하기</Button></>
        : step === 'pick' ? (uni.length ? <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" disabled={!picked.length || noWs.length > 0} onClick={save}>{picked.length ? `계정 ${picked.length}개 연결` : '계정 연결'}</Button></> : <><Button variant="secondary" onClick={actions.closeModal}>닫기</Button><Button variant="primary" icon={RotateCcw} onClick={start}>다른 계정으로 인증</Button></>)
          : <Button variant="primary" loading>연결 중</Button>;
  return (
    <Modal open size={step === 'pick' && uni.length ? 'lg' : undefined} onClose={step === 'auth' || step === 'saving' ? undefined : actions.closeModal} title={`${pm.name} 연결`} icon={<PlatformMark id={platformId} size="lg" />} footer={footer}>
      {step === 'scope' && (
        <div className="stack-16">
          <p className="c2" style={{ margin: 0 }}>{pm.name} 공식 로그인 창에서 인증하고 KRILL에 줄 권한을 승인해요. KRILL은 광고 계정의 아이디나 비밀번호를 받지 않아요.</p>
          <fieldset className="env-scope">
            <legend className="field-label">KRILL에 허용할 권한</legend>
            <label className="opt" style={{ cursor: 'default' }}><input type="checkbox" checked disabled /><span className="o-t"><b><Eye aria-hidden="true" />조회 (필수)</b><span>캠페인 · 광고 소재 · 성과 · 광고비와 예산 · 전환 데이터 조회</span></span></label>
            <label className="opt"><input type="checkbox" checked={manage} onChange={(e) => { setManage(e.target.checked); if (!e.target.checked) setRun(false); }} /><span className="o-t"><b><PenSquare aria-hidden="true" />광고 관리</b><span>캠페인 · 광고 세트 생성, 광고 소재 등록, 설정 수정, 캠페인 초안 준비</span></span></label>
            <label className="opt"><input type="checkbox" checked={run} disabled={!manage} onChange={(e) => setRun(e.target.checked)} /><span className="o-t"><b><Rocket aria-hidden="true" />실제 집행</b><span>신규 광고 활성화 · 광고비 사용 · 예산 변경 · 운영 최적화 · 일시정지</span></span></label>
          </fieldset>
          <Note tone="neutral" icon={ShieldCheck}>{plan.autoSpend ? '실제 집행은 매체에서 승인한 권한과 KRILL에서 정한 광고비 범위를 모두 지킬 때만 해요.' : `${plan.name} 플랜에서는 실제 광고 자동 집행 대신 광고 세팅 초안까지 준비해요.`}</Note>
        </div>
      )}
      {step === 'auth' && (
        <div className="empty" style={{ padding: '24px 0' }}>
          <LoaderCircle className="spin" width="28" height="28" color="#0038FF" aria-hidden="true" />
          <p className="h-card">{pm.short} 인증을 기다리고 있어요</p>
          <p className="c2">인증 창에서 계정을 고르고 권한을 승인하면 자동으로 이어져요.</p>
        </div>
      )}
      {step === 'cancelled' && <Note tone="warning" icon={CircleAlert}>{pm.short} 인증을 취소했어요. 연결된 계정은 없어요. 다시 인증하거나 다른 매체를 먼저 연결할 수 있어요.</Note>}
      {step === 'pick' && !uni.length && <Note tone="warning" icon={CircleAlert}>이 계정으로 접근할 수 있는 {pm.short} 광고 계정이 없어요. 광고 계정 관리자 권한이 있는 계정으로 다시 인증하거나 다른 매체를 연결해 주세요.</Note>}
      {step === 'pick' && uni.length > 0 && (
        <div className="stack-12">
          <p className="c2" style={{ margin: 0 }}>접근할 수 있는 광고 계정 {uni.length}개를 찾았어요. 연결할 계정과 업체를 확인해 주세요. 업체는 광고 계정 이름을 보고 {josa(AGENTS.master.name, '이', '가')} 먼저 골랐어요.</p>
          <ul className="env-accs" aria-label="연결할 광고 계정">
            {uni.map((a) => {
              const r = rows.find((x) => x.id === a.id);
              const wsName = r.wsId ? nameOfWs(r.wsId) : '';
              const mismatch = r.pick && !r.used && r.wsId && wsName && wsName !== a.brand;
              const regOpt = suggestWs(a);
              return (
                <li key={a.id} className={`env-acc ${r.used ? 'is-used' : ''} ${r.pick && !r.used ? 'is-on' : ''}`}>
                  <label className="env-acc-ck"><input type="checkbox" checked={r.pick && !r.used} disabled={!!r.used} onChange={() => up(a.id, { pick: !r.pick })} aria-label={`${a.name} 연결`} /></label>
                  <div className="env-acc-m">
                    <b>{a.name}</b>
                    <span className="t-cap c3">{a.biz} · ID {a.extId}</span>
                    <span className="env-acc-tags">
                      <span className="env-tag">{API_PERM[a.api]}</span>
                      <span className={`env-tag ${a.st !== 'active' ? 'is-warn' : ''}`}>{a.st === 'expired' ? '권한 만료 · 다시 승인 필요' : ACCT_ST[a.st]}</span>
                      <span className="env-tag">{a.currency} · {a.tz}</span>
                    </span>
                    {r.used && <span className="t-cap c3">이미 연결된 계정이에요 · {PLATFORM_META[r.used].short}{r.usedWs ? ` · ${r.usedWs}` : ''}</span>}
                  </div>
                  {!r.used && (
                    <div className="env-acc-ws">
                      <select className="select input" aria-label={`${a.name} 연결할 업체`} value={r.wsId ? `${r.register ? 'reg:' : ''}${r.wsId}` : ''} onChange={(e) => { const v = e.target.value; up(a.id, v.startsWith('reg:') ? { wsId: v.slice(4), register: true, sure: false, pick: true } : { wsId: v || null, register: false, sure: false, pick: v ? true : r.pick }); }}>
                        <option value="">연결할 업체 선택</option>
                        {WORKSPACES.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                        {regOpt.register && scoped && <option value={`reg:${regOpt.wsId}`} disabled={regFull(regOpt.wsId)}>{nameOfWs(regOpt.wsId)} · 새 업체로 등록{regFull(regOpt.wsId) ? ` (${plan.name} 플랜 한도)` : ''}</option>}
                      </select>
                      {r.sure && r.wsId && <span className="env-ai"><Sparkles aria-hidden="true" />{r.register ? 'AI 추천 · 새 업체' : 'AI 추천'}</span>}
                    </div>
                  )}
                  {r.limited && !r.used && !r.wsId && <p className="env-note env-acc-n">'{a.brand}' 업체가 아직 등록되지 않았어요. {plan.name} 플랜은 업체를 {plan.ws}곳까지 등록할 수 있어서, 연결하려면 등록된 업체를 고르거나 플랜을 바꿔 주세요.</p>}
                  {mismatch && <p className="env-note is-warn env-acc-n">계정 이름은 '{a.brand}'인데 '{wsName}'에 연결해요. 다른 업체의 광고 데이터가 섞이지 않게 확인해 주세요.</p>}
                </li>
              );
            })}
          </ul>
          {noWs.length > 0 && <p className="env-err" role="alert">연결할 업체를 골라 주세요 · {noWs.length}개 계정</p>}
        </div>
      )}
      {step === 'saving' && <p className="c2">계정을 연결하고 있어요.</p>}
    </Modal>
  );
}

// 권한 확인 결과 (Shield)
function EnvPerm() {
  const { state } = useStore();
  const ac = connectedAccts(state);
  const plan = planOf(state);
  const w = prefOf(state, 'u1');
  const runOf = (a) => (a.conn === 'expired' ? '연결 만료' : a.perm !== 'write' ? '권한 없음 · 분석만' : !plan.autoSpend ? `${plan.name} 플랜 · 초안까지` : w.adSpend === 'auto' ? `일 ${won(w.spendCap)} 안에서` : '집행 전 확인');
  return (
    <div className="mcard envp">
      <div className="mcard-h"><EnvIcon step="ads" size={24} /><span className="envh-k">업무 환경 설정</span><b>광고 계정 권한 확인</b><span className="grow" /><AgentAvatar id="shield" size={20} /></div>
      <div className="mcard-b">
        <ul className="envp-l">
          {ac.map((a) => (
            <li key={a.id}>
              <PlatformMark id={a.platform} />
              <span className="grow envp-m"><b>{a.name}</b><span className="t-cap c3">{wsOfAcct(a)?.name || '업체 미지정'}</span></span>
              <span className="envp-r">
                <span className="perm on"><Check aria-hidden="true" />조회</span>
                <span className={`perm ${a.perm === 'write' ? 'on' : 'off'}`}>{a.perm === 'write' ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}광고 관리</span>
                <span className={`env-tag ${a.conn === 'expired' ? 'is-warn' : ''}`}>실제 집행 · {runOf(a)}</span>
                {a.conn === 'expired' && <Button size="sm" variant="primary" icon={Link2} onClick={() => G.reconnectAccount(a.id)}>다시 연결</Button>}
              </span>
            </li>
          ))}
        </ul>
        <p className="scope-note"><ShieldCheck aria-hidden="true" />매체에서 승인한 권한과 KRILL에서 허용한 실행 권한을 모두 충족해야 업무를 실행해요.</p>
      </div>
    </div>
  );
}

// 성과 데이터 환경 (Flow 확인 결과)
const GUIDE = {
  meta: ['Meta 이벤트 관리자에서 데이터 세트(픽셀)를 만들어요.', '판매 사이트에 픽셀 코드를 설치하거나 카페24 앱으로 연결해요.', '구매 이벤트가 들어오는지 테스트 이벤트로 확인해요.'],
  google: ['Google Ads의 [목표 · 전환]에서 구매 전환 액션을 만들어요.', '판매 사이트에 전환 태그를 설치하거나 GA4 전환을 가져와요.', '전환 상태가 [기록 중]으로 바뀌는지 확인해요.'],
  tiktok: ['TikTok 이벤트 관리자에서 픽셀을 만들어요.', '판매 사이트에 픽셀 코드를 설치해요.', '구매 완료 이벤트를 테스트해요.'],
};
function EnvData() {
  const { state, actions } = useStore();
  const d = dataChecks(state);
  const [guide, setGuide] = useState(null);
  const ok = (on, label, warn) => <li className={on ? 'is-ok' : warn ? 'is-warn' : ''}>{on ? <Check aria-hidden="true" /> : warn ? <CircleAlert aria-hidden="true" /> : <Minus aria-hidden="true" />}<span>{label}</span></li>;
  return (
    <div className="mcard envd">
      <div className="mcard-h"><EnvIcon step="data" size={24} /><span className="envh-k">업무 환경 설정</span><b>성과 데이터 환경</b><span className="grow" /><AgentAvatar id="flow" size={20} /></div>
      <div className="mcard-b">
        {d.map((x) => (
          <section key={x.id} className="envd-a" aria-label={x.name}>
            <p className="envd-h"><PlatformMark id={x.platform} /><b>{x.name}</b><span className="t-cap c3">{x.noData ? '집행 기록 없음' : `캠페인 ${x.campaigns}개 · 집행 중 ${x.live}개 · 소재 ${x.creatives}개`}</span></p>
            <ul className="envd-l">
              {ok(x.spend, '광고비 · 예산', !x.noData)}
              {ok(x.conv, x.conv ? '구매 전환' : x.noData ? '구매 전환 · 데이터 없음' : '구매 전환 · 분석 제한', !x.noData)}
              {ok(x.revenue, '광고 전환 매출', !x.noData)}
              {ok(x.tracking === 'ok', x.tracking === 'ok' ? x.trackName : `${x.trackName} 미설정`, true)}
              {ok(x.catalog, x.catalog ? '상품 카탈로그' : '상품 카탈로그 없음 · 선택')}
              {ok(x.ga, x.ga ? 'GA4 연결됨' : 'GA4 미연결 · 선택')}
              {ok(x.sales, x.sales ? '판매 데이터 (카페24)' : '판매 데이터 미연결 · 선택')}
              {ok(!x.expired, x.expired ? '연결 만료' : `집계 기준 · ${x.tz}`, true)}
            </ul>
            {x.tracking !== 'ok' && !x.noData && (
              <div className="envd-g">
                <button type="button" className="bf-link" aria-expanded={guide === x.id} onClick={() => setGuide(guide === x.id ? null : x.id)}><BookOpen aria-hidden="true" />전환 추적 설정 가이드</button>
                {guide === x.id && <ol>{(GUIDE[x.platform] || GUIDE.meta).map((t) => <li key={t}>{t}</li>)}</ol>}
              </div>
            )}
          </section>
        ))}
        {d.some((x) => !x.ga) && <div className="mcard-f" style={{ padding: 0, border: 0 }}><Button size="sm" variant="secondary" icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: 'ga' })}>Google Analytics 연결</Button></div>}
      </div>
    </div>
  );
}

// 에이전트 초기 분석
const JST = { running: '진행 중', reviewing: '검수 중', queued: '대기', paused: '일시정지', done: '완료', partial: '부분 완료', failed: '실패', stopped: '중단', needs_approval: '확인 필요', needs_input: '확인 필요' };
function EnvTeam({ m }) {
  const { state, actions } = useStore();
  const jobs = (m.jobIds || []).map((id) => state.jobs?.[id]).filter(Boolean);
  const n = jobs.filter((j) => ['done', 'partial'].includes(j.status)).length;
  return (
    <div className="mcard envt">
      <div className="mcard-h"><EnvIcon step="data" size={24} /><span className="envh-k">업무 환경 설정</span><b>초기 정보 수집</b><span className="grow" /><span className="t-cap c3">{n}/{jobs.length} 완료</span></div>
      <ul className="envt-l">
        {jobs.map((j) => (
          <li key={j.id}>
            <AgentAvatar id={j.agent} size={24} />
            <span className="grow envt-m"><b>{AGENTS[j.agent]?.name} · {j.title}</b><span className="t-cap c3">{['running', 'reviewing'].includes(j.status) ? j.action : JST[j.status] === '대기' && j.waitReason ? j.waitReason : AGENTS[j.agent]?.role}</span></span>
            <span className={`envt-st is-${j.status}`}>{['running', 'reviewing'].includes(j.status) && <LoaderCircle className="spin" aria-hidden="true" />}{['done', 'partial'].includes(j.status) && <Check aria-hidden="true" />}{JST[j.status] || j.status}</span>
          </li>
        ))}
      </ul>
      <div className="mcard-f"><Button size="sm" variant="secondary" icon={MonitorPlay} onClick={() => actions.openWork({ projectId: m.projectId })}>Back Stage에서 보기</Button></div>
    </div>
  );
}

// ---------- 6) 목표 ----------
function EnvGoal({ m, convId }) {
  const done = isDone(m);
  const v0 = m.values;
  const [types, setTypes] = useState(v0?.types || []);
  const [f, setF] = useState(() => ({ targetRoas: m.saved?.targetRoas ?? '', targetCpa: m.saved?.targetCpa ?? '', targetRevenue: '', targetPurchases: '', targetNewCustomers: '', margin: '', ...(v0 || {}) }));
  const [ai, setAi] = useState(false);
  const fields = goalFields(types);
  const be = breakEvenOf(f.margin);
  const toggle = (id) => setTypes((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const fill = () => { setF((x) => ({ ...x, targetRoas: x.targetRoas || m.prop.targetRoas || '', targetCpa: x.targetCpa || m.prop.targetCpa || '', targetPurchases: types.includes('sales') ? x.targetPurchases || m.prop.targetPurchases || '' : x.targetPurchases })); setAi(true); };
  const submit = () => {
    const ts = types.length ? types : ['ai'];
    const label = [ts.filter((x) => x !== 'ai').map(goalLabel).join(', ') || 'AI가 운영 방향 제안하기', f.targetRoas && `목표 ROAS ${f.targetRoas}%`, f.targetCpa && `목표 CPA ${Number(String(f.targetCpa).replace(/\D/g, '')).toLocaleString('ko-KR')}원`].filter(Boolean).join(' · ');
    G.envAnswer(convId, m.id, { types: ts, ...f, ai: ai || ts.includes('ai') }, label);
  };
  const num = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value.replace(/[^\d.]/g, '').slice(0, 9) }));
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="goal" label="광고 운영 목표 설정" active={!done} />
        <p className="envc-q" id={`eg-${m.id}`}>어떤 목표로 광고를 운영할까요? 여러 개를 골라도 돼요</p>
        <div className="env-chips" role="group" aria-labelledby={`eg-${m.id}`}>
          {GOAL_TYPES.map((g) => <button key={g.id} type="button" className={`chip ${g.id === 'ai' ? 'is-ai' : ''}`} aria-pressed={types.includes(g.id)} disabled={done} onClick={() => toggle(g.id)}>{g.id === 'ai' && <Sparkles aria-hidden="true" />}{g.label}</button>)}
        </div>
        {m.saved && !done && <Note tone="neutral" icon={Target}>저장된 목표가 있어요 · {m.saved.ws} 목표 ROAS {m.saved.targetRoas || '—'}% · 목표 CPA {m.saved.targetCpa ? won(m.saved.targetCpa) : '—'}. 맞는지 확인하고 필요하면 고쳐 주세요.</Note>}
        <div className="env-prop">
          <Sparkles aria-hidden="true" />
          <span className="grow"><b>AI 제안 · 목표 ROAS {m.prop.targetRoas}% · 목표 CPA {won(m.prop.targetCpa)}</b><span className="t-cap c2">{m.prop.note}</span></span>
          {!done && <Button size="sm" variant="secondary" onClick={fill}>제안 채우기</Button>}
        </div>
        <div className="env-gf">
          {fields.map((k) => (
            <label key={k} className="field">
              <span className="field-label">{GOAL_FIELD_META[k].label} <span className="c3">(선택)</span></span>
              <span className="input-suffix"><input className="input" inputMode="decimal" value={f[k]} disabled={done} onChange={num(k)} placeholder={k === 'targetRoas' ? String(m.prop.targetRoas) : k === 'targetCpa' ? String(m.prop.targetCpa) : ''} /><span aria-hidden="true">{GOAL_FIELD_META[k].unit}</span></span>
              {k === 'margin' && <span className="field-hint">{be ? `손익분기 ROAS ${be}%` : '마진을 모르면 비워 두세요. 손익분기 ROAS와 순이익은 계산하지 않아요.'}</span>}
            </label>
          ))}
        </div>
        <p className="t-cap c3" style={{ margin: 0 }}>목표값을 모르면 비워 두세요. 확보된 데이터로 AI가 초안을 채워요.</p>
        {done ? <p className="envc-done">{v0?.skip ? '나중에 정하기로 했어요' : '목표를 저장했어요'}</p> : (
          <div className="envc-f">
            <span className="grow" />
            <Button size="sm" variant="ghost" onClick={() => G.envAnswer(convId, m.id, { skip: true }, '목표는 나중에 정할게요')}>나중에 정하기</Button>
            <Button size="sm" variant="primary" onClick={submit}>목표 저장</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// ---------- 7) 광고비 · 실행 권한 ----------
function EnvSpend({ m, convId }) {
  const { state } = useStore();
  const done = isDone(m);
  const [v, setV] = useState(() => normWork(m.values || m.initial));
  const [monthly, setMonthly] = useState(m.values?.monthlyCap ?? m.initial?.monthlyCap ?? 0);
  const shown = m.values ? normWork(m.values) : v;
  const errs = workErrors(v);
  const mErr = v.adSpend === 'auto' && monthly > 0 && monthly < v.spendCap ? '월간 한도는 일간 한도보다 커야 해요.' : null;
  const plan = planOf(state);
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc setupc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="spend" label="광고비 및 실행 권한 설정" active={!done} />
        <WorkPrefsForm value={shown} onChange={setV} disabled={done} hideMode />
        {shown.adSpend === 'auto' && (
          <AmountPanel id={`env-m-${m.id}`} label="월간 광고비 집행 한도" prefix="월간 광고비 집행 한도에" value={done ? m.values?.monthlyCap || 0 : monthly} steps={SPEND_STEPS} max={LIMITS.spend.max * 31} disabled={done}
            onChange={setMonthly} error={mErr} help="이번 달 집행 합계가 이 금액에 닿으면 더 집행하기 전에 여쭤봐요. 0원이면 일간 한도만 따라요." />
        )}
        {!plan.autoSpend && <p className="wp-warn">{plan.name} 플랜에서는 실제 광고 자동 집행 대신 세팅 초안까지 준비해요. 결제 수단 없이도 범위를 저장할 수 있어요.</p>}
        {done ? <p className="envc-done">{m.values?.skip ? '나중에 정하기로 했어요' : '이 범위로 저장했어요'}</p> : (
          <div className="envc-f">
            <span className="grow" />
            <Button size="sm" variant="ghost" onClick={() => G.envAnswer(convId, m.id, { skip: true }, '광고비 범위는 나중에 정할게요')}>나중에 정하기</Button>
            <Button size="sm" variant="primary" disabled={Object.keys(errs).length > 0 || !!mErr} onClick={() => G.envAnswer(convId, m.id, { ...v, monthlyCap: v.adSpend === 'auto' ? monthly : 0 }, '이 범위로 저장할게요')}>이 범위로 저장</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// ---------- 8) 플러그인 ----------
function EnvPlugins({ m, convId }) {
  const { state, actions } = useStore();
  const done = isDone(m);
  return (
    <>
      <Bubble><RichText text={m.text} /></Bubble>
      <div className={`envc ${done ? 'is-done' : 'is-act'}`}>
        <EnvHead step="setup" label="필요한 서비스 연결" active={!done} />
        <ul className="env-plg">
          {m.list.map((x) => {
            const pl = PLUGIN_BY[x.id];
            const on = connsOf(state.plug, x.id).some((c) => c.status === 'connected');
            return (
              <li key={x.id}>
                <PluginMark id={x.id} size={32} />
                <span className="grow env-plat-m"><b>{pl.name}</b><span className="t-cap c3">{x.why}</span></span>
                {on ? <span className="env-pst is-on"><Check aria-hidden="true" />연결됨</span> : <Button size="sm" variant="secondary" icon={Link2} onClick={() => actions.setModal({ type: 'pluginConnect', pluginId: x.id })}>연결하기</Button>}
              </li>
            );
          })}
        </ul>
        {done ? <p className="envc-done">다음 단계로 넘어갔어요</p> : (
          <div className="envc-f">
            <span className="t-cap c3 grow">업무 중에 필요해지면 그때 다시 여쭤볼게요</span>
            <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => G.envAnswer(convId, m.id, 'next', '다음으로 넘어갈게요')}>다음으로</Button>
          </div>
        )}
        <Cancelled m={m} />
      </div>
    </>
  );
}

// ---------- 9) 환경 설정 요약 ----------
function EnvSummary() {
  const { state, actions } = useStore();
  const ac = connectedAccts(state);
  const w = prefOf(state, 'u1');
  const plan = planOf(state);
  const e = state.env;
  const g = e?.goal;
  const d = dataChecks(state);
  const perfN = d.filter((x) => !x.noData && !x.expired).length;
  const r = state.routine;
  const plats = [...new Set(ac.map((a) => PLATFORM_META[a.platform]?.short))];
  const rows = [
    [Building2, '등록된 업체', `${WORKSPACES.length}곳`, WORKSPACES.map((x) => x.name).join(', ') || '없음'],
    [Package, '등록된 제품', `${PRODUCTS.length}개`, PRODUCTS.slice(0, 3).map((x) => x.name).join(', ') + (PRODUCTS.length > 3 ? ` 외 ${PRODUCTS.length - 3}개` : '')],
    [Link2, '연결된 광고 계정', `${ac.length}개`, plats.join(' · ') || '연결 안 됨'],
    [Database, '확보된 성과 데이터', perfN ? `계정 ${perfN}개` : '없음', perfN ? (d.some((x) => x.tracking !== 'ok' && !x.noData) ? '일부 계정 전환 추적 미설정' : '광고비 · 전환 · 매출') : '계정을 연결하면 확보해요'],
    [Target, '광고 운영 목표', g ? (g.types.filter((x) => x !== 'ai').map(goalLabel)[0] || 'AI 제안') : '미설정', g ? [g.targetRoas && `ROAS ${g.targetRoas}%`, g.targetCpa && `CPA ${won(g.targetCpa)}`].filter(Boolean).join(' · ') : '업종 기본 기준으로 판정'],
    [Wallet, '광고비 사용 범위', w.adSpend === 'auto' ? `일 ${won(w.spendCap)}` : '집행 전 확인', w.extraCost === 'auto' ? `추가 결제 월 ${won(w.extraCap)}까지` : '추가 결제 전 확인'],
    [ShieldCheck, '자동 실행 권한', modeOf(w.mode).label, !plan.autoSpend ? `${plan.name} 플랜 · 실제 집행은 초안까지` : ac.some((a) => a.perm === 'write') ? '광고 관리 권한 있음' : '조회 권한만'],
    [CalendarClock, '업무 루틴', r && !r.skipped && (r.morning || r.evening) ? `${r.start || '09:00'} ~ ${r.end || '18:00'}` : '설정 안 함', r && !r.skipped && (r.morning || r.evening) ? [r.morning && '아침 브리핑', r.evening && '퇴근 브리핑'].filter(Boolean).join(' · ') : '업무 루틴에서 켤 수 있어요'],
    [CreditCard, '이용 플랜 · 잔여 크레딧', plan.name, `${fmtCr(available(state.bill))} 크레딧 남음`],
  ];
  const rd = readiness(state);
  return (
    <div className="mcard envs">
      <div className="mcard-h"><EnvIcon step="setup" size={24} /><span className="envh-k">업무 환경 설정</span><b>업무 환경 요약</b></div>
      <dl className="envs-g">
        {rows.map(([I, k, v, sub]) => <div key={k}><dt><I aria-hidden="true" />{k}</dt><dd><b>{v}</b><span>{sub}</span></dd></div>)}
      </dl>
      <div className="envs-rd">
        <p className="t-cap c3">업무별 준비 상태</p>
        <ul>{rd.map((x) => <li key={x.id} className={x.ok ? 'is-ok' : ''}>{x.ok ? <Check aria-hidden="true" /> : <Minus aria-hidden="true" />}<span>{x.label}</span>{!x.ok && <em>{x.need} 필요</em>}</li>)}</ul>
      </div>
      <div className="mcard-f">
        <Button size="sm" variant="secondary" onClick={() => actions.nav('workspaces')}>업체 및 제품</Button>
        <Button size="sm" variant="secondary" onClick={() => actions.nav('accounts')}>광고 계정 연동</Button>
        {hasPerfData(state) && <Button size="sm" variant="secondary" onClick={() => actions.openPerf({ tab: 'overview', detail: null })}>성과 관리</Button>}
      </div>
    </div>
  );
}

export function EnvMsg({ m, convId }) {
  switch (m.type) {
    case 'env_purpose': return <EnvPurpose m={m} convId={convId} />;
    case 'env_biz': return <EnvBiz m={m} convId={convId} />;
    case 'env_work': return <EnvWork m={m} />;
    case 'env_bizconfirm': return <EnvBizConfirm m={m} convId={convId} />;
    case 'env_ads': return <EnvAds m={m} convId={convId} />;
    case 'env_perm': return <EnvPerm />;
    case 'env_data': return <EnvData />;
    case 'env_team': return <EnvTeam m={m} />;
    case 'env_goal': return <EnvGoal m={m} convId={convId} />;
    case 'env_spend': return <EnvSpend m={m} convId={convId} />;
    case 'env_plugins': return <EnvPlugins m={m} convId={convId} />;
    case 'env_summary': return <EnvSummary />;
    default: return null;
  }
}

// ---------- 진행 상태 (채팅 위쪽, 접을 수 있어요) ----------
export function EnvBar() {
  const { state, actions } = useStore();
  const e = state.env;
  if (!envActive(state) || state.userId !== 'u1' || !state.prefs?.onbDone) return null;
  if (e.status === 'idle' && !e.purposes.length) return null;
  if (e.status === 'done' && e.barHidden) return null;
  const st = stepStates(state);
  const n = stepDoneN(st);
  const open = !!e.barOpen;
  const done = e.status === 'done';
  const pend = state.conversations.find((c) => c.id === MAIN)?.ctx?.pending;
  const asking = pend && /^env_/.test(pend.kind || '');
  const next = ENV_STEPS.find((s) => ['need', 'more'].includes(st[s.id]));
  const go = (step) => { const r = G.envResume(MAIN, step); if (r?.msgId) actions.openConv(MAIN, { msgId: r.msgId }); else actions.goChat?.(); };
  return (
    <div className={`envbar-frame ${asking ? 'is-ask' : ''} ${done ? 'is-done' : ''}`}>
    <section className={`envbar ${open ? 'is-open' : ''} ${done ? 'is-done' : ''}`} aria-label="업무 환경 설정 진행 상태">
      <div className="envbar-h">
        <span className="envbar-ic" aria-hidden="true"><EnvIcon step="setup" size={34} />{done && <CircleCheck className="envbar-ok" />}</span>
        <span className="grow envbar-t">
          <b>{done ? '업무 환경 준비 완료' : '업무 환경 설정'}</b>
          <span className="t-cap c2">{n}/{ENV_STEPS.length} 완료{!done && next ? ` · 다음: ${next.label}` : ''}{done && next ? ` · 추가 확인: ${next.label}` : ''}</span>
        </span>
        <span className="envbar-dots" aria-hidden="true">{ENV_STEPS.map((s) => <i key={s.id} className={`is-${st[s.id]}`} />)}</span>
        {!done && <Button size="sm" variant="primary" className={asking ? 'envbar-go is-ask' : 'envbar-go'} onClick={() => go(null)}>{asking ? '답하러 가기' : e.status === 'active' ? '진행 중' : '이어서 설정하기'}</Button>}
        <IconButton icon={open ? ChevronUp : ChevronDown} size="sm" label={open ? '설정 상태 접기' : '설정 상태 펼치기'} aria-expanded={open} onClick={() => G.envBar({ barOpen: !open })} />
        {done && <IconButton icon={X} size="sm" label="업무 환경 카드 닫기" onClick={() => G.envBar({ barHidden: true, barOpen: false })} />}
      </div>
      {open && (
        <div className="envbar-b">
          <ul className="envbar-steps">
            {ENV_STEPS.map((s) => {
              const k = st[s.id];
              return (
                <li key={s.id} className={`is-${k}`}>
                  <EnvIcon step={s.id} size={26} />
                  <span className="grow">{s.label}</span>
                  <span className={`env-st is-${STEP_ST[k].tone}`}>{k === 'checking' && <LoaderCircle className="spin" aria-hidden="true" />}{STEP_ST[k].label}</span>
                  <button type="button" className="bf-link" disabled={k === 'checking'} onClick={() => go(s.id)}>{k === 'done' ? '다시 보기' : '설정하기'}</button>
                </li>
              );
            })}
          </ul>
          <div className="envbar-rd">
            <p className="t-cap c3">업무별 준비 상태 · 준비된 업무는 지금 바로 맡길 수 있어요</p>
            <ul>{readiness(state).map((x) => <li key={x.id} className={x.ok ? 'is-ok' : ''}>{x.ok ? <Check aria-hidden="true" /> : <Minus aria-hidden="true" />}<span>{x.label}</span>{!x.ok && <em>{x.need} 필요</em>}</li>)}</ul>
          </div>
          <div className="envbar-f"><button type="button" className="bf-link" onClick={() => { G.envBar({ barOpen: false }); G.envRestart(MAIN); }}><RotateCcw aria-hidden="true" />처음부터 다시 설정하기</button></div>
        </div>
      )}
    </section>
    </div>
  );
}
