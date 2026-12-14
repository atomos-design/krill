// 첫 사용 · 다이브 온보딩
// 브랜드 스토리(더 깊은 곳으로 → COLLECT · CONNECT · CREATE → BLOOM)를 따라 수면에서 심해로 내려가요.
// 마지막에 같은 대화 스레드에서 온보딩 대화가 이어져요.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowDown, ChevronUp, ChevronLeft, Sparkles, LogIn, Globe, LoaderCircle, CircleAlert, ShieldCheck, Wallet, MonitorPlay, Layers, Check, Sunrise, Sunset } from 'lucide-react';
import { G, useStore, POLICY_VERSION } from './store.jsx';
import { Button, Modal } from './ui.jsx';
import { WorkPrefsForm } from './chat.jsx';
import { AgentAvatar } from './agents.jsx';
import { normWork, workErrors } from './autonomy.js';
import { josa } from './utils.js';
import { Family, Wordmark, Abloo, LogoMark } from './brand.jsx';
import { AGENTS, DEFAULT_AI_NAME, agentVars } from './team.js';
import { IMG } from './assets.js';
import { DaysPicker, TimePair } from './briefui.jsx';
import { routineErrors, hmLabel, localTz } from './routine.js';

const STOPS = [
  {
    depth: 0, zone: 'SURFACE', tag: '수면',
    title: '모두가 더 높은 곳을 향할 때,\n우리는 더 깊은 곳으로 향합니다.',
    desc: '아직 발견되지 않은 작은 가능성들이 모여\n더 큰 성장을 만들어냅니다.',
    cta: '깊은 곳으로 내려가기',
  },
  {
    depth: 200, zone: 'COLLECT', tag: '작은 가능성을 모으는 곳',
    title: '흩어진 정보를 하나로',
    desc: '시장과 광고 성과, 업무 기록 속에서\n필요한 정보를 모으고 새로운 기회를 찾아요.',
    cta: '더 깊이',
  },
  {
    depth: 1000, zone: 'CONNECT', tag: '서로 다른 전문성을 잇는 곳',
    title: '각자의 전문성이\n하나로 연결돼요.',
    desc: '에이전트들은 필요한 정보와 업무 결과를 공유하며\n하나의 목표를 향해 함께 움직여요.',
    cta: '더 깊이',
  },
  {
    depth: 4000, zone: 'CREATE', tag: '함께 움직여 결과를 만드는 곳',
    title: '작은 전문성이 모여,\n더 큰 가능성으로.',
    desc: '에이전트들이 스스로 판단하고 협업하며\n복잡한 마케팅 업무를 해결해요.\n당신은 목표만 알려 주세요.',
    cta: '나만의 AI 팀 만나기',
  },
];

// 깊이 숫자가 내려가며 늘어나요
function useCount(target) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dur = reduce ? 1 : 1100;
    let raf;
    const tick = (t) => {
      const k = Math.min(1, (t - start) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setV(Math.round(a + (target - a) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

// 1,000m: Flow를 가운데 두고 에이전트와 ADMAX 업무 도구가 이어진 네트워크 (실제 계정 연결 상태는 표시하지 않아요)
const NET = [
  { id: 'cloud', x: -150, y: -78 }, { id: 'bloom', x: 0, y: -122 }, { id: 'block', x: 150, y: -78 },
  { id: 'shield', x: 150, y: 80 }, { id: 'admax', x: 0, y: 124 }, { id: 'scout', x: -150, y: 80 },
];
function Connect() {
  return (
    <div className="dv-art dv-connect">
      <svg className="dv-lines" viewBox="-200 -150 400 300" aria-hidden="true">
        {NET.map((n, i) => { const m = NET[(i + 1) % NET.length]; return <line key={`r${n.id}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} className="dv-ring" style={{ animationDelay: `${1 + i * 0.1}s` }} />; })}
        {NET.map((n, i) => (
          <g key={n.id}>
            <line x1="0" y1="0" x2={n.x} y2={n.y} className="dv-line" style={{ animationDelay: `${0.5 + i * 0.12}s` }} />
            <line x1="0" y1="0" x2={n.x} y2={n.y} className="dv-pulse" style={{ animationDelay: `${1.4 + i * 0.37}s` }} />
          </g>
        ))}
      </svg>
      <span className="dv-hub" aria-hidden="true"><Family kind="flow" size={70} /></span>
      <ul className="dv-nodes" aria-label="연결되는 에이전트와 업무 도구">
        {NET.map((n, i) => (
          <li key={n.id} className={`dv-node nd-${n.id}`} style={{ transform: `translate(${n.x}px, ${n.y}px)`, animationDelay: `${0.45 + i * 0.12}s` }}>
            <span className="dv-tile">{n.id === 'admax' ? <b className="dv-admax">ADMAX</b> : <Family kind={n.id} size={40} />}</span>
            <b>{n.id === 'admax' ? '업무 도구' : AGENTS[n.id].name}</b>
            <span>{n.id === 'admax' ? 'ADMAX' : AGENTS[n.id].verb}</span>
          </li>
        ))}
      </ul>
      <span className="sr-only">Flow를 중심으로 Cloud, Bloom, Block, Shield, Scout와 ADMAX 업무 도구가 정보를 주고받아요.</span>
    </div>
  );
}

// 200m: Cloud와 Scout가 흩어진 정보 신호를 가운데로 모아요
const SIGNALS = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.3; const r = 150 + (i % 3) * 40; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, d: (i * 0.41) % 3.2 }; });
function Collect() {
  return (
    <div className="dv-collect" aria-hidden="true">
      {SIGNALS.map((p, i) => <i key={i} style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, animationDelay: `${0.9 + p.d}s` }} />)}
    </div>
  );
}

// 단계별 배경(Figma 이미지 생성)과 주인공 포즈(캐릭터 시트 3D 렌더)
// at: 배경 이미지 안에서 주인공의 발 위치(0~1), h: 이미지 높이 대비 키, px: 좁은 화면에서 보여 줄 가로 위치, align: 넓은 화면의 글 정렬
const IW = 1536;
const IH = 864;
const SCENES = [
  { bg: IMG.surface, pose: 'hero', at: [0.5, 0.87], h: 0.4, px: 0.5, align: 'left' },
  { bg: IMG.collect, pose: 'tablet', at: [0.5, 0.758], h: 0.26, px: 0.5, align: 'right', crew: [['cloud', -0.115, -0.012], ['scout', 0.118, -0.004]] },
  { bg: IMG.connect, pose: null, graph: [0.5, 0.56], px: 0.12, align: 'left' },
  { bg: IMG.create, pose: 'crouch', at: [0.6, 0.875], h: 0.2, px: 0.72, align: 'left' },
];
function frame(g, sc) {
  const s = Math.max(g.w / IW, g.h / IH);
  const iw = IW * s;
  const ih = IH * s;
  const narrow = g.w / g.h < 1.2;
  const px = narrow ? sc.px : 0.5;
  return { iw, ih, px, narrow, ox: (g.w - iw) * px, oy: g.h - ih };
}

// preview: 데이터를 초기화하지 않고 화면만 보여 줘요. 끝내거나 닫으면 원래 화면으로 돌아가요.
export function Dive({ preview = false, onClose, start = 0 }) {
  const { actions } = useStore();
  const [step, setStep] = useState(start);
  const [rush, setRush] = useState(0);
  const lock = useRef(0);
  const touch = useRef(null);
  const cur = STOPS[step];
  const last = step === STOPS.length - 1;
  const depth = useCount(cur.depth);
  const go = (n) => {
    if (n < 0 || n >= STOPS.length || n === step) return;
    const now = Date.now();
    if (now - lock.current < 700) return;
    lock.current = now;
    setStep(n);
    setRush((r) => r + 1);
  };
  const finish = () => (preview ? onClose?.() : actions.finishBrand());
  const next = () => (last ? finish() : go(step + 1));
  const onKey = (e) => {
    if (preview && e.key === 'Escape') { e.preventDefault(); finish(); return; }
    if (['ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); go(step + 1); }
    if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(step - 1); }
  };
  const onWheel = (e) => { if (Math.abs(e.deltaY) > 30) go(step + (e.deltaY > 0 ? 1 : -1)); };
  const onTouchStart = (e) => { touch.current = e.touches[0].clientY; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dy = e.changedTouches[0].clientY - touch.current;
    touch.current = null;
    if (Math.abs(dy) > 60) go(step + (dy < 0 ? 1 : -1));
  };
  const box = useRef(null);
  const stageRef = useRef(null);
  const copyRef = useRef(null);
  const footRef = useRef(null);
  const [g, setG] = useState(null);
  useEffect(() => { box.current?.focus(); }, []);
  // 화면 크기에 맞춰 배경 속 바닥 위치를 계산해 주인공을 세워요
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      const st = stageRef.current;
      const cp = copyRef.current;
      const ft = footRef.current;
      setG({ w: el.clientWidth, h: el.clientHeight, copyBottom: st && cp ? st.offsetTop + cp.offsetTop + cp.offsetHeight : 0, footTop: ft ? ft.offsetTop : el.clientHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (copyRef.current) ro.observe(copyRef.current);
    return () => ro.disconnect();
  }, [step]);
  const sc = SCENES[step];
  let char = null;
  if (g && sc.pose) {
    const f = frame(g, sc);
    let feetY = f.oy + sc.at[1] * f.ih;
    let hh = sc.h * f.ih;
    if (f.narrow) {
      feetY = Math.min(feetY, g.footTop - 4);
      hh = Math.max(96, Math.min(hh, feetY - g.copyBottom - 16));
    }
    char = { left: f.ox + sc.at[0] * f.iw, top: feetY, height: hh };
  }
  // 200m: 주인공 양옆의 Cloud · Scout
  const crew = g && char && sc.crew ? sc.crew.map(([kind, dx, dy]) => {
    const f = frame(g, sc);
    const h = Math.max(54, char.height * 0.5);
    return { kind, left: char.left + dx * f.iw * (f.narrow ? 0.62 : 1), top: char.top + dy * f.ih, height: h };
  }) : [];
  let graph = null;
  if (g && sc.graph) {
    const f = frame(g, sc);
    if (!f.narrow) graph = { left: f.ox + sc.graph[0] * f.iw, top: f.oy + sc.graph[1] * f.ih };
  }
  return (
    <div className={`dive dv-s${step} dv-al-${sc.align} ${step < 2 ? 'is-light' : ''}`} role="dialog" aria-modal="true" aria-label="KRILL 다이브 · 시작하기" tabIndex={-1} ref={box} onKeyDown={onKey} onWheel={onWheel} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {SCENES.map((x, i) => <div key={x.bg} className={`dv-bg b${i} ${i === step ? 'is-on' : i < step ? 'is-past' : ''}`} style={{ backgroundImage: `url(${x.bg})`, backgroundPosition: `${(g ? frame(g, x).px : 0.5) * 100}% 100%` }} aria-hidden="true" />)}
      <div className="dv-scrim" aria-hidden="true" />
      <div className="dv-snow" aria-hidden="true">{Array.from({ length: 22 }).map((_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.9) % 11}s`, animationDuration: `${12 + (i % 6) * 2}s`, width: 4 + (i % 4) * 3, height: 4 + (i % 4) * 3 }} />)}</div>
      {rush > 0 && <div className="dv-rush" key={rush} aria-hidden="true">{Array.from({ length: 16 }).map((_, i) => <i key={i} style={{ left: `${(i * 53 + 7) % 100}%`, animationDelay: `${(i % 5) * 0.06}s` }} />)}</div>}

      <header className="dv-top">
        {step > 0 && <Wordmark size={19} inverse={step > 1} />}
        <span className="grow" />
        {preview ? <button type="button" className="dv-skip" onClick={finish}>닫기</button> : <button type="button" className="dv-skip" onClick={finish}><LogIn aria-hidden="true" />{last ? '로그인' : '건너뛰기 · 로그인'}</button>}
      </header>

      <nav className="dv-gauge" aria-label="수심 단계">
        <button type="button" className="dv-up" disabled={step === 0} onClick={() => go(step - 1)} aria-label="이전 수심으로 올라가기"><ChevronUp aria-hidden="true" /></button>
        <div className="dv-track">
          {STOPS.map((s, i) => (
            <button type="button" key={s.zone} className={`dv-tick ${i <= step ? 'on' : ''} ${i === step ? 'is-cur' : ''}`} style={{ top: `${(i / (STOPS.length - 1)) * 100}%` }} onClick={() => go(i)} aria-label={`${s.depth.toLocaleString()}m ${s.zone}${i === step ? ' · 지금 보는 단계' : i < step ? ' · 지나온 단계' : ''}`} aria-current={i === step ? 'step' : undefined}>
              <em>{s.depth.toLocaleString()}m</em>
            </button>
          ))}
          <span className="dv-mark" style={{ top: `${(step / (STOPS.length - 1)) * 100}%` }} aria-hidden="true" />
        </div>
      </nav>

      {crew.map((c, i) => (
        <div key={`${step}-${c.kind}`} className={`dv-crew dv-crew-${c.kind}`} style={{ left: c.left, top: c.top, height: c.height, animationDelay: `${0.5 + i * 0.2}s` }} aria-hidden="true">
          <Family kind={c.kind} size={Math.round(c.height)} />
          <span>{AGENTS[c.kind].name}</span>
        </div>
      ))}
      {char && sc.crew && <div className="dv-collect-at" key={`col${step}`} style={{ left: char.left, top: char.top - char.height * 0.52 }}><Collect /></div>}
      {char && (
        <div className={`dv-char dv-char-${sc.pose}`} key={`c${step}`} style={{ left: char.left, top: char.top, height: char.height }} aria-hidden="true">
          <Abloo pose={sc.pose} height="100%" label="" />
        </div>
      )}

      {graph && <div className="dv-graph" key={`g${step}`} style={graph}><Connect /></div>}

      <main className="dv-stage" key={step} ref={stageRef}>
        <div className="dv-depth" aria-label={`${cur.depth.toLocaleString()}m · ${cur.zone}`}><b aria-hidden="true">{depth.toLocaleString()}</b><span aria-hidden="true">m</span><em aria-hidden="true">· {cur.zone}</em></div>
        <div className="dv-copy" aria-live="polite" ref={copyRef}>
          {step === 0 ? (
            <div className="dv-brand"><Wordmark size={44} /><span>AI Marketing Agents by ATOMOS</span></div>
          ) : <span className="dv-tag">{cur.tag}</span>}
          <h1 className="dv-title">{cur.title}</h1>
          <p className="dv-desc">{cur.desc}</p>
        </div>
        {step === 2 && !graph && <div className="dv-hero"><Connect /></div>}
      </main>

      <footer className="dv-foot" ref={footRef}>
        {last ? (
          <button type="button" className="dv-start" onClick={next}><Sparkles aria-hidden="true" />{cur.cta}</button>
        ) : (
          <button type="button" className="dv-next" onClick={next}>
            <span className="dv-next-c"><ArrowDown aria-hidden="true" /></span>
            <span>{cur.cta}</span>
          </button>
        )}
        {last && <p className="dv-note">Small Agents. Collective Intelligence.</p>}
      </footer>
    </div>
  );
}

// ---------- 인증 · 개인화 (ONB-05 ~ ONB-09) ----------
// 심해 배경 위에 정돈된 패널로 이어져요. 단계는 이 브라우저에 저장돼서 새로 고침해도 이어서 해요.
const P_STEPS = [['name', 'AI 이름'], ['team', '팀 소개'], ['policy', '실행 방식'], ['routine', '업무 루틴']];
function OnbShell({ label, step, wide, children }) {
  const idx = P_STEPS.findIndex(([k]) => k === (step === 'cost' ? 'policy' : step));
  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label={label}>
      <div className="onb-bg" aria-hidden="true">
        <span className="onb-glow"><LogoMark size={220} /></span>
        <div className="dv-snow">{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i * 1.3) % 11}s`, animationDuration: `${14 + (i % 5) * 2}s`, width: 3 + (i % 3) * 3, height: 3 + (i % 3) * 3 }} />)}</div>
      </div>
      <header className="onb-top">
        <Wordmark size={18} inverse />
        <span className="grow" />
        {idx >= 0 && (
          <ol className="onb-steps" aria-label="시작 준비 단계">
            {P_STEPS.map(([k, l], i) => <li key={k} className={i < idx ? 'is-done' : i === idx ? 'is-cur' : ''} aria-current={i === idx ? 'step' : undefined}><i aria-hidden="true">{i < idx ? <Check /> : i + 1}</i><span>{l}</span></li>)}
          </ol>
        )}
      </header>
      <main className="onb-main">
        <section className={`onb-card ${wide ? 'is-wide' : ''}`} key={step}>{children}</section>
      </main>
    </div>
  );
}

function AuthStep() {
  const { state, actions } = useStore();
  const back = state.prefs.onbDone; // 로그아웃했던 기존 회원
  const [email, setEmail] = useState(state.prefs.authEmail || '');
  const [agree, setAgree] = useState({ terms: back, privacy: back, news: false });
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [tried, setTried] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const req = agree.terms && agree.privacy;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const all = agree.terms && agree.privacy && agree.news;
  const go = (provider) => {
    if (busy) return;
    setTried(provider); setErr(null);
    if (!req) return;
    if (provider === 'email' && !emailOk) return;
    setBusy(provider);
    timer.current = setTimeout(() => {
      setBusy(null);
      // 프로토타입: 'fail'로 시작하는 이메일은 인증 실패를 보여 줘요
      if (provider === 'email' && /^fail/i.test(email.trim())) { setErr('로그인하지 못했어요. 네트워크 연결을 확인하고 다시 시도해 주세요. 입력한 내용은 그대로 있어요.'); return; }
      G.signIn({ provider, email: provider === 'google' ? 'seoyeon.lee@atomos.co.kr' : email.trim() });
    }, 900);
  };
  const tick = (k) => (e) => setAgree({ ...agree, [k]: e.target.checked });
  return (
    <OnbShell label="로그인 · 회원가입" step="auth">
      {!back && <button type="button" className="onb-back" onClick={actions.backToBrand}><ChevronUp aria-hidden="true" />4,000m로 돌아가기</button>}
      <h1 className="onb-t">{back ? '다시 오셨네요.\n이어서 함께 일해 볼까요?' : '이제, 함께 일할 AI를\n만나볼까요?'}</h1>
      <p className="onb-d">{back ? `로그인하면 ${AGENTS.master.name}과 에이전트들이 하던 업무 공간으로 바로 돌아가요.` : '나만의 KRILL 업무 공간을 만들고 에이전트들과 함께 시작해 보세요.'}</p>
      <div className="onb-auth">
        <button type="button" className="onb-sso" onClick={() => go('google')} disabled={!!busy} aria-busy={busy === 'google'}>
          {busy === 'google' ? <LoaderCircle className="spin" aria-hidden="true" /> : <Globe aria-hidden="true" />}{busy === 'google' ? '확인하는 중' : 'Google 계정으로 계속하기'}
        </button>
        <div className="onb-or"><span>또는</span></div>
        <form onSubmit={(e) => { e.preventDefault(); go('email'); }} noValidate>
          <label className="onb-lbl" htmlFor="onb-email">이메일</label>
          <div className="onb-row">
            <input id="onb-email" className="input input-lg" type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={tried === 'email' && !emailOk} aria-describedby="onb-email-e" />
            <Button variant="primary" type="submit" disabled={!!busy}>{busy === 'email' ? '확인하는 중' : '이메일로 계속하기'}</Button>
          </div>
          {tried === 'email' && !emailOk && <p id="onb-email-e" className="field-err"><CircleAlert aria-hidden="true" />이메일 주소를 확인해 주세요.</p>}
        </form>
      </div>
      {back ? <p className="onb-sub"><ShieldCheck aria-hidden="true" />이전에 동의한 약관이 그대로 적용돼요.</p> : (
        <fieldset className="onb-terms">
          <legend className="sr-only">약관 동의</legend>
          <label className="onb-ck is-all"><input type="checkbox" checked={all} onChange={(e) => setAgree({ terms: e.target.checked, privacy: e.target.checked, news: e.target.checked })} /><span>모두 동의해요</span></label>
          <label className="onb-ck"><input type="checkbox" checked={agree.terms} onChange={tick('terms')} /><span><em className="f-req">필수</em>이용약관 동의</span><button type="button" className="onb-link" onClick={() => actions.toast('약관 본문은 준비 중이에요.', 'info')}>보기</button></label>
          <label className="onb-ck"><input type="checkbox" checked={agree.privacy} onChange={tick('privacy')} /><span><em className="f-req">필수</em>개인정보 처리방침 동의</span><button type="button" className="onb-link" onClick={() => actions.toast('처리방침 본문은 준비 중이에요.', 'info')}>보기</button></label>
          <label className="onb-ck"><input type="checkbox" checked={agree.news} onChange={tick('news')} /><span><em className="f-opt">선택</em>새 기능 · 혜택 소식 받기</span></label>
          {tried && !req && <p className="field-err" role="alert"><CircleAlert aria-hidden="true" />필수 약관에 동의해 주세요.</p>}
        </fieldset>
      )}
      {err && <p className="field-err onb-err" role="alert"><CircleAlert aria-hidden="true" />{err}</p>}
      <p className="onb-note">로그인만으로 플랜 결제나 광고 계정 권한 승인이 되지 않아요.</p>
    </OnbShell>
  );
}

const NAME_OK = /^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 ]+$/;
export function nameError(v) {
  const t = v.trim().replace(/\s+/g, ' ');
  if (t && !NAME_OK.test(t)) return '한글 · 영문 · 숫자 · 띄어쓰기만 쓸 수 있어요.';
  if (t.length > 16) return '16자까지 쓸 수 있어요.';
  return null;
}
export function AiNameField({ value, onChange, onSubmit, id = 'ai-name' }) {
  const t = value.trim().replace(/\s+/g, ' ');
  const err = nameError(value);
  return (
    <div className="onb-name">
      <label className="onb-lbl" htmlFor={id}>나의 AI 이름</label>
      <div className="onb-namein">
        <input id={id} className="input input-lg" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && t && !err) onSubmit?.(); }} placeholder="이름을 입력해 주세요" maxLength={24} autoComplete="off" aria-invalid={!!err} aria-describedby={`${id}-h`} data-autofocus />
        <span className={`onb-cnt ${t.length > 16 ? 'is-over' : ''}`} aria-hidden="true">{t.length}/16</span>
      </div>
      {err ? <p id={`${id}-h`} className="field-err" role="alert"><CircleAlert aria-hidden="true" />{err}</p> : <p id={`${id}-h`} className="onb-help">1~16자 · 한글 · 영문 · 숫자 · 띄어쓰기. 나중에 설정에서 바꿀 수 있어요.</p>}
    </div>
  );
}
function NameStep() {
  const { state } = useStore();
  const [v, setV] = useState(state.prefs.aiName || '');
  const t = v.trim().replace(/\s+/g, ' ');
  const err = nameError(v);
  const save = (n) => { G.setAiName(n); G.setOnbStep('team'); };
  return (
    <OnbShell label="AI 이름 정하기" step="name">
      <div className="onb-hero"><Abloo pose="hero" height={148} float label="" /></div>
      <h1 className="onb-t">{'앞으로 함께 일할 저에게\n이름을 지어 주세요.'}</h1>
      <p className="onb-d">저는 목표를 이해하고 에이전트들과 함께 업무를 해결하는 당신의 AI 파트너예요.</p>
      <AiNameField value={v} onChange={setV} onSubmit={() => save(t)} />
      <div className="onb-acts">
        <Button variant="primary" className="onb-go" disabled={!t || !!err} onClick={() => save(t)}>이 이름으로 시작하기</Button>
        <Button variant="ghost" onClick={() => save('')}>기본 이름({DEFAULT_AI_NAME})으로 시작하기</Button>
      </div>
    </OnbShell>
  );
}

const TEAM_ORDER = ['cloud', 'bloom', 'flow', 'block', 'shield', 'scout'];
function TeamStep() {
  const name = AGENTS.master.name;
  const next = (how) => { G.setOnbStep('policy'); setTeamSeen(how); };
  return (
    <OnbShell label="에이전트 팀 소개" step="team" wide>
      <p className="onb-say"><AgentAvatar id="master" size={28} /><span>이제 저를 {josa(name, '이라고', '라고')} 불러 주세요. 함께 새로운 가능성을 찾아볼게요.</span></p>
      <h1 className="onb-t">저와 함께 일하는 에이전트들을 소개할게요.</h1>
      <p className="onb-d">각자의 전문성을 가진 에이전트들이 정보를 공유하며 하나의 목표를 향해 움직여요. 필요한 일을 판단하고 맡기는 과정은 제가 알아서 할게요.</p>
      <div className="onb-team">
        <article className="onb-ag is-master" style={agentVars('master')}>
          <AgentAvatar id="master" size={52} />
          <div><b>{name}<em>Lead</em></b><span className="onb-role">업무 총괄 · 의사결정</span><p>{AGENTS.master.desc}</p></div>
        </article>
        {TEAM_ORDER.map((id) => (
          <article key={id} className="onb-ag" style={agentVars(id)}>
            <AgentAvatar id={id} size={44} />
            <div><b>{AGENTS[id].name}<em>{AGENTS[id].verb}</em></b><span className="onb-role">{AGENTS[id].role}</span><p>{AGENTS[id].desc}</p></div>
          </article>
        ))}
      </div>
      <div className="onb-acts is-row">
        <Button variant="ghost" icon={ChevronLeft} onClick={() => G.setOnbStep('name')}>이전</Button>
        <span className="grow" />
        <Button variant="ghost" onClick={() => next('skipped')}>건너뛰기</Button>
        <Button variant="primary" className="onb-go" onClick={() => next('viewed')}>우리 팀과 함께하기</Button>
      </div>
    </OnbShell>
  );
}
const setTeamSeen = (how) => G.setOnbMeta({ teamSeen: how });

const POLICY = [
  [Sparkles, '자율 실행', '이용 중인 플랜과 설정된 권한 범위에서 알아서 진행해요.'],
  [ShieldCheck, '품질 관리', '문제가 발견되면 가능한 범위에서 스스로 수정하고 다시 확인해요.'],
  [Wallet, '비용과 권한', '추가 결제나 새로운 권한, 승인 범위를 벗어나는 중요한 결정이 필요할 때만 여쭤봐요.'],
  [MonitorPlay, '업무 관찰', '에이전트들이 일하는 모습은 언제든 업무 화면에서 확인할 수 있어요.'],
  [Layers, '부분 대기', '확인이 필요한 일이 생겨도 가능한 다른 업무는 계속 진행해요.'],
];
function PolicyStep() {
  const accept = (to) => { G.setOnbMeta({ policyVersion: POLICY_VERSION, policyAt: new Date().toISOString(), onbPending: { from: 'policy' } }); G.setOnbStep(to === 'cost' ? 'cost' : 'routine'); };
  return (
    <OnbShell label="자율 실행 정책 안내" step="policy">
      <h1 className="onb-t">업무는 저희에게 맡겨 주세요.</h1>
      <p className="onb-d">필요한 정보를 찾고, 에이전트들과 함께 업무를 진행한 뒤 결과를 확인해요. 정해진 범위 안에서는 스스로 판단하고 실행할게요.</p>
      <ul className="onb-policy">
        {POLICY.map(([I, k, d]) => <li key={k}><span className="onb-pi"><I aria-hidden="true" /></span><span><b>{k}</b><span>{d}</span></span></li>)}
      </ul>
      <dl className="onb-default">
        <div><dt>플랜 외 추가 비용</dt><dd>추가 결제 전 확인받기</dd></div>
        <div><dt>광고비 집행</dt><dd>광고비 집행 전 확인받기</dd></div>
      </dl>
      <p className="onb-note">처음에는 두 비용 모두 확인을 받아요. 이 안내를 확인해도 자동 결제나 실제 광고 집행에 동의하는 것은 아니에요. · 정책 {POLICY_VERSION}</p>
      <div className="onb-acts is-row">
        <Button variant="ghost" icon={ChevronLeft} onClick={() => G.setOnbStep('team')}>이전</Button>
        <span className="grow" />
        <Button variant="secondary" onClick={() => accept('cost')}>비용 및 실행 권한 설정</Button>
        <Button variant="primary" className="onb-go" onClick={() => accept('go')}>알아서 진행하기</Button>
      </div>
    </OnbShell>
  );
}

function CostStep() {
  const { state } = useStore();
  const [v, setV] = useState(() => ({ ...normWork(state.prefs), extraCost: 'ask', adSpend: 'ask' }));
  const errs = workErrors(v);
  const bad = Object.keys(errs).length > 0;
  return (
    <OnbShell label="비용 및 실행 권한 설정" step="cost" wide>
      <h1 className="onb-t">사용할 수 있는 비용의 범위를 정해 주세요.</h1>
      <p className="onb-d">설정한 한도와 권한 안에서 업무를 진행하고, 이를 넘는 비용이 필요하면 먼저 확인할게요. 이용 중인 플랜에 포함된 업무는 따로 확인하지 않아요.</p>
      <div className="onb-cost"><WorkPrefsForm value={v} onChange={setV} hideMode /></div>
      {bad && <p className="field-err" role="alert"><CircleAlert aria-hidden="true" />알아서 쓰려면 한도를 입력해 주세요. 0원이면 '확인받기'를 골라 주세요.</p>}
      <p className="onb-note">한도는 바로 결제되는 금액이 아니라 자동으로 쓸 수 있는 상한이에요. 광고비 자동 집행은 광고 계정 연결과 집행 권한이 확인된 뒤에 적용돼요.</p>
      <div className="onb-acts is-row">
        <Button variant="ghost" icon={ChevronLeft} onClick={() => G.setOnbStep('policy')}>이전</Button>
        <span className="grow" />
        <Button variant="secondary" onClick={() => { G.setOnbMeta({ onbPending: { from: 'cost', skipped: true } }); G.setOnbStep('routine'); }}>나중에 설정하기</Button>
        <Button variant="primary" className="onb-go" disabled={bad} onClick={() => { G.setOnbMeta({ onbPending: { from: 'cost', work: v } }); G.setOnbStep('routine'); }}>이 설정으로 다음</Button>
      </div>
    </OnbShell>
  );
}

// 개인화 마지막 단계: 업무 루틴 (선택) — 건너뛰면 정기 브리핑은 꺼 두고, 설정에서 언제든 켤 수 있어요
function RoutineStep() {
  const { state } = useStore();
  const pend = state.prefs.onbPending || { from: 'policy' };
  const [v, setV] = useState(() => ({ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }));
  const errs = routineErrors({ ...state.routine, ...v });
  const finish = (on) => {
    if (on) G.saveRoutine({ ...v, morning: true, evening: true, offHours: true, alerts: true, channels: ['chat'], targets: 'all', tz: state.routine?.tz || localTz() }, { quiet: true });
    else G.skipRoutine();
    G.completeOnboarding(pend.work ? { work: pend.work } : pend.skipped ? { skipped: true } : {});
  };
  return (
    <OnbShell label="업무 루틴 설정" step="routine">
      <p className="onb-say"><AgentAvatar id="master" size={28} /><span>매일 업무를 시작할 때 필요한 인사이트를 가져오고, 퇴근할 때는 오늘 만들어 낸 결과를 정리해 드릴게요. 평소 업무 시간을 알려주시겠어요?</span></p>
      <h1 className="onb-t">평소 업무 시간을 알려 주세요.</h1>
      <span className="field-label">근무 요일</span>
      <DaysPicker value={v.days} onChange={(days) => setV((x) => ({ ...x, days }))} />
      {errs.days && <p className="field-err" role="alert">{errs.days}</p>}
      <TimePair value={v} onChange={(x) => setV((y) => ({ ...y, start: x.start, end: x.end }))} />
      {errs.time && <p className="field-err" role="alert">{errs.time}</p>}
      <ul className="onb-brief">
        <li><span className="onb-bi is-am"><Sunrise aria-hidden="true" /></span><span><b>{hmLabel(v.start)} · 아침 브리핑</b><span>어제의 광고 성과, 오늘의 마케팅 인사이트, 지금 하면 좋은 업무를 먼저 가져와요.</span></span></li>
        <li><span className="onb-bi is-pm"><Sunset aria-hidden="true" /></span><span><b>{hmLabel(v.end)} · 퇴근 브리핑</b><span>오늘 에이전트들이 한 일과 광고 성과, 다음 업무일에 이어 할 일을 정리해요.</span></span></li>
      </ul>
      <p className="onb-note">업무 시간은 브리핑을 보내는 기준이에요. 퇴근 시간 이후에도 승인된 업무와 광고 모니터링은 이어서 하고, 설정에서 언제든 바꿀 수 있어요.</p>
      <div className="onb-acts is-row">
        <Button variant="ghost" icon={ChevronLeft} onClick={() => G.setOnbStep(pend.from === 'cost' ? 'cost' : 'policy')}>이전</Button>
        <span className="grow" />
        <Button variant="secondary" onClick={() => finish(false)}>나중에 설정하기</Button>
        <Button variant="primary" className="onb-go" disabled={Object.keys(errs).length > 0} onClick={() => finish(true)}>이 시간으로 설정하기</Button>
      </div>
    </OnbShell>
  );
}

// 온보딩 전 시작 화면: 어떤 상태로 시작할지 골라요
export function StartPicker() {
  const opts = [
    { id: 'new', icon: Sparkles, t: '처음 사용하는 사용자', d: '심해 탐험 온보딩부터 시작해요. 로그인, AI 이름, 에이전트 소개, 실행 방식, 업무 루틴을 차례로 정해요.', tags: ['Free 플랜', '빈 대화', '온보딩 전체'] },
    { id: 'pro', icon: MonitorPlay, t: '숙련된 사용자', d: '이미 KRILL을 쓰고 있는 상태로 바로 시작해요. 지난 대화와 진행 중인 프로젝트, 업무 루틴과 브리핑 기록이 채워져 있어요.', tags: ['Pro 플랜', '업체 4곳', '진행 중인 프로젝트'] },
  ];
  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="시작 방식 선택">
      <div className="onb-bg" aria-hidden="true">
        <span className="onb-glow"><LogoMark size={220} /></span>
        <div className="dv-snow">{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i * 1.3) % 11}s`, animationDuration: `${14 + (i % 5) * 2}s`, width: 3 + (i % 3) * 3, height: 3 + (i % 3) * 3 }} />)}</div>
      </div>
      <header className="onb-top"><Wordmark size={18} inverse /></header>
      <main className="onb-main">
        <section className="onb-card is-wide sp-card">
          <h1 className="onb-t">어떤 사용자로 시작할까요?</h1>
          <p className="onb-d">고른 상태에 맞춰 KRILL을 준비해 둘게요.</p>
          <div className="sp-opts">
            {opts.map((o) => (
              <button key={o.id} type="button" className={`sp-opt is-${o.id}`} onClick={() => G.startAs(o.id)}>
                <span className="sp-ic"><o.icon aria-hidden="true" /></span>
                <b>{o.t}</b>
                <span className="sp-d">{o.d}</span>
                <span className="sp-tags">{o.tags.map((t) => <span key={t}>{t}</span>)}</span>
                <span className="sp-go">{o.id === 'new' ? '온보딩 시작하기' : '바로 시작하기'}<ArrowRight aria-hidden="true" /></span>
              </button>
            ))}
          </div>
          <p className="onb-note">설정에서 언제든 처음 사용자 · 숙련된 사용자 화면으로 다시 시작할 수 있어요.</p>
        </section>
      </main>
    </div>
  );
}

export function OnbGate() {
  const { state } = useStore();
  const p = state.prefs;
  if (!p.authed) return <AuthStep />;
  if (p.onbDone) return null;
  const step = p.onbStep || 'name';
  if (step === 'team') return <TeamStep />;
  if (step === 'policy') return <PolicyStep />;
  if (step === 'cost') return <CostStep />;
  if (step === 'routine') return <RoutineStep />;
  return <NameStep />;
}

// 설정에서 AI 이름 바꾸기
export function AiNameModal() {
  const { state, actions } = useStore();
  const [v, setV] = useState(state.prefs.aiName || '');
  const t = v.trim().replace(/\s+/g, ' ');
  const err = nameError(v);
  const save = (n) => { G.setAiName(n); actions.closeModal(); actions.toast(`이제 ${josa(n || DEFAULT_AI_NAME, '이라고', '라고')} 불러 주세요.`, 'success'); };
  return (
    <Modal open onClose={actions.closeModal} title="AI 이름 바꾸기" footer={<><Button variant="ghost" onClick={() => save('')}>기본 이름으로</Button><span className="grow" /><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" disabled={!t || !!err} onClick={() => save(t)}>저장</Button></>}>
      <div className="stack-16">
        <p className="c2" style={{ margin: 0 }}>채팅에서 부르는 이름만 바뀌어요. 서비스 이름(KRILL)과 에이전트 이름은 그대로예요.</p>
        <AiNameField id="ai-name-m" value={v} onChange={setV} onSubmit={() => save(t)} />
      </div>
    </Modal>
  );
}
