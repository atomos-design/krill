// 플랜 및 사용량 — 플랜(업무 처리 능력) · 크레딧(업무 자원) · 결제를 한곳에서 관리해요
// 결제 화면에서는 캐릭터 세계관보다 가격 · 사용 범위 · 적용 시점을 먼저 보여 줘요.
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Minus, CreditCard, Plus, RotateCcw, Trash2, Receipt, CircleCheck, CircleAlert, TriangleAlert, LoaderCircle, Info, Sparkles, Wallet, ArrowRight, Clock, Ban, Zap, Layers, Gauge } from 'lucide-react';
import { G, useStore, threadOf, prefOf, occupies } from './store.jsx';
import { Button, IconButton, Tabs, Modal, Note, Empty, Seg, useBreakpoint } from './ui.jsx';
import { AgentAvatar, Slots } from './agents.jsx';
import { AGENTS, AGENT_ORDER, agentVars } from './team.js';
import { WORKSPACES, wsById } from './workspaces.js';
import { MoneyInput } from './chat.jsx';
import { PLAN_DEFS, PLAN_IDS, PLAN_FEATURES, planDef, planRank, wsLimitText, fmtCr, available, baseLeft, reservedSum, holding, CREDIT_PRICE, BUY_STEPS, BUY_MIN, BUY_MAX, upgradeQuote, renewText, monthKey } from './billing.js';
import { won, fmtDateTime, parseDay } from './utils.js';

const SIM_PAY = '결제는 시뮬레이션이라 실제로 청구되지 않아요.';
const agName = (a) => AGENTS[a]?.name || 'KRILL';
const methodText = (m) => (m ? `${m.label} ·· ${m.last4}` : '');
const priceText = (p) => (p.price ? `월 ${won(p.price)}` : '무료');
const busyOfAgent = (state, a) => Object.values(state.jobs || {}).filter((j) => j.agent === a && occupies(j) && !j.driven).length;
const waitOfAgent = (state, a) => Object.values(state.jobs || {}).filter((j) => j.agent === a && j.status === 'queued').length;
const totalBusy = (state) => Object.values(state.jobs || {}).filter((j) => occupies(j) && !j.driven).length;
const thisMonth = (at) => (at || '').slice(0, 7) === monthKey();

// ---------- 페이지 ----------
export function BillingPage() {
  const { state, actions } = useStore();
  const tab = state.billTab || 'plan';
  if (state.billView === 'compare') return <PlanCompare />;
  return (
    <div className="page">
      <div className="page-in bl-page">
        <div className="page-head">
          <div className="txt">
            <h1 className="h-page">플랜 및 사용량</h1>
            <p>이용 중인 플랜과 에이전트의 업무 사용량을 관리해요.</p>
          </div>
        </div>
        <Tabs label="플랜 및 사용량" value={tab} onChange={(t) => actions.openBilling({ tab: t })} tabs={[{ id: 'plan', label: '내 플랜' }, { id: 'usage', label: '사용량' }, { id: 'credits', label: '크레딧 관리' }, { id: 'pay', label: '결제 관리' }]} />
        <div className="bl-body">
          {tab === 'plan' && <PlanTab />}
          {tab === 'usage' && <UsageTab />}
          {tab === 'credits' && <CreditsTab />}
          {tab === 'pay' && <PayTab />}
        </div>
      </div>
    </div>
  );
}

function PlanTab() {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  const paid = p.price > 0;
  const wsN = WORKSPACES.length;
  const over = p.ws != null && wsN > p.ws;
  return (
    <div className="bl-stack bl-two">
      <section className="bl-card bl-plan" aria-labelledby="bl-plan-t">
        <div className="bl-plan-h">
          <span className="bl-plan-ic"><Layers aria-hidden="true" /></span>
          <span className="grow"><span className="bl-cap">현재 플랜</span><b id="bl-plan-t">{p.name}</b></span>
          <span className={`badge ${b.status === 'canceling' ? 'b-warning' : 'b-success'}`}>{b.status === 'canceling' ? <Clock aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}{!paid ? '무료 이용 중' : b.status === 'canceling' ? '해지 예정' : '구독 중'}</span>
        </div>
        <p className="bl-plan-copy">{p.head} {p.desc}</p>
        <dl className="bl-kv">
          <dt>이용 형태</dt><dd>{paid ? '월간 구독' : '결제 수단 없이 무료로 이용 중'}</dd>
          <dt>다음 갱신일</dt><dd>{renewText(b.renewAt)}{paid ? '' : ' · 무료 크레딧이 다시 채워져요'}</dd>
          <dt>다음 결제 예정</dt><dd>{!paid ? '없음 · 자동 결제나 자동 업그레이드는 일어나지 않아요' : b.status === 'canceling' ? `없음 · ${renewText(b.renewAt)}에 Free로 바뀌어요` : `${won(planDef(b.scheduled?.plan || b.plan).price)} · ${renewText(b.renewAt)}`}</dd>
          <dt>동시 업무</dt><dd>에이전트별 {p.slots}개 · 전체 {p.total}개</dd>
          <dt>월간 크레딧</dt><dd>{fmtCr(p.credits)} 크레딧</dd>
          <dt>업체 등록</dt><dd>{wsN}개 등록 · 한도 {wsLimitText(p)}{over ? ' · 한도를 넘은 업체는 그대로 두고 새 업체 추가만 막아요' : ''}</dd>
        </dl>
        {b.scheduled && b.scheduled.plan !== b.plan && (
          <Note tone="info" icon={Clock}>{renewText(b.scheduled.at)}부터 {planDef(b.scheduled.plan).name} 플랜으로 바뀌어요. 그 전까지는 지금 플랜을 그대로 써요. <button type="button" className="btn-link" onClick={() => { G.cancelScheduled(); actions.toast('예약한 플랜 변경을 취소했어요.', 'info'); }}>변경 취소</button></Note>
        )}
        <div className="bl-acts">
          {paid ? (
            <>
              <Button variant="primary" onClick={() => actions.openBilling({ view: 'compare' })}>플랜 변경하기</Button>
              <Button variant="secondary" onClick={() => actions.openBilling({ tab: 'pay' })}>구독 관리</Button>
            </>
          ) : <Button variant="primary" icon={Sparkles} onClick={() => actions.openBilling({ view: 'compare' })}>플랜 업그레이드</Button>}
        </div>
      </section>
      <CreditSummary />
      <SlotSummary />
    </div>
  );
}

export function CreditSummary({ compact }) {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  const base = b.credits.base;
  const used = b.credits.used;
  const pct = base ? Math.min(100, Math.round((used / base) * 100)) : 0;
  return (
    <section className="bl-card" aria-labelledby="bl-cr-t">
      <h2 id="bl-cr-t" className="bl-h2"><Wallet aria-hidden="true" />남은 크레딧</h2>
      <p className="bl-big"><b>{fmtCr(baseLeft(b))}</b> / {fmtCr(base)} 크레딧</p>
      <div className="bl-bar" role="progressbar" aria-label="기본 제공 크레딧 사용량" aria-valuemin={0} aria-valuemax={base} aria-valuenow={used}><i style={{ width: `${pct}%` }} /></div>
      <p className="bl-sub">이번 달 {fmtCr(used)} 크레딧을 사용했어요.</p>
      <dl className="bl-kv bl-kv-n">
        <dt>플랜 기본 제공</dt><dd>{fmtCr(base)}</dd>
        <dt>추가 구매</dt><dd>{fmtCr(b.credits.extra)}</dd>
        <dt>실행 중 확보</dt><dd>{fmtCr(reservedSum(b))}</dd>
        <dt>지금 사용 가능</dt><dd><b>{fmtCr(available(b))}</b></dd>
        <dt>다음 갱신일</dt><dd>{renewText(b.renewAt)}</dd>
      </dl>
      {!compact && (
        <div className="bl-acts">
          {p.buy ? <Button variant="primary" icon={Plus} onClick={() => actions.setModal({ type: 'credits' })}>크레딧 충전하기</Button> : <Button variant="primary" icon={Sparkles} onClick={() => actions.openBilling({ view: 'compare' })}>플랜 업그레이드</Button>}
          <Button variant="secondary" onClick={() => actions.openBilling({ tab: 'usage' })}>사용량 자세히 보기</Button>
        </div>
      )}
      {!p.buy && !compact && <p className="bl-note">Free 플랜은 크레딧을 추가로 살 수 없어요. 다음 갱신일에 무료 크레딧이 다시 채워져요.</p>}
    </section>
  );
}

function SlotSummary() {
  const { state } = useStore();
  const p = planDef(state.bill.plan);
  const tb = totalBusy(state);
  return (
    <section className="bl-card" aria-labelledby="bl-sl-t">
      <h2 id="bl-sl-t" className="bl-h2"><Gauge aria-hidden="true" />동시 업무 처리 현황</h2>
      <p className="bl-big"><b>{tb}</b> / {p.total} <span>전체 동시 업무</span></p>
      <div className="bl-bar"><i style={{ width: `${Math.min(100, (tb / p.total) * 100)}%` }} /></div>
      <ul className="bl-slots">
        {AGENT_ORDER.map((a) => {
          const u = busyOfAgent(state, a);
          const w = waitOfAgent(state, a);
          return (
            <li key={a} style={agentVars(a)}>
              <AgentAvatar id={a} size={26} />
              <b>{agName(a)}</b>
              <span className="grow" />
              <Slots agent={a} used={u} cap={p.slots} />
              {w > 0 && <span className="bl-wait">대기 {w}</span>}
            </li>
          );
        })}
      </ul>
      <p className="bl-note">에이전트별 한도와 전체 한도를 함께 적용해요. 한도가 차면 새 업무는 대기열에서 차례를 기다려요.</p>
    </section>
  );
}

// ---------- 플랜 비교 ----------
function PlanCompare() {
  const { state, actions } = useStore();
  const b = state.bill;
  const cur = planDef(b.plan);
  return (
    <div className="page">
      <div className="page-in bl-page">
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => actions.openBilling({ view: null })}>플랜 및 사용량</Button>
        <div className="page-head" style={{ marginTop: 12 }}>
          <div className="txt">
            <h1 className="h-page">플랜 비교</h1>
            <p>모든 플랜에서 같은 에이전트 팀과 함께 일해요. 플랜마다 동시에 처리하는 업무 수와 크레딧이 달라요.</p>
          </div>
        </div>
        <div className="bl-cmp" role="list">
          {PLAN_IDS.map((id) => {
            const p = PLAN_DEFS[id];
            const isCur = id === cur.id;
            const up = planRank(id) > planRank(cur.id);
            const sched = b.scheduled?.plan === id;
            return (
              <article key={id} role="listitem" className={`bl-pc ${isCur ? 'is-cur' : ''} ${id === 'pro' ? 'is-rec' : ''}`} aria-label={`${p.name} 플랜`}>
                <div className="bl-pc-h"><b>{p.name}</b>{isCur ? <span className="badge b-neutral">현재 플랜</span> : id === 'pro' && <span className="badge b-info">추천</span>}</div>
                <p className="bl-pc-head">{p.head}</p>
                <p className="bl-pc-desc">{p.desc}</p>
                <p className="bl-pc-price"><b>{p.price ? won(p.price) : '무료'}</b>{p.price ? <span> / 월{id === 'team' ? ' · 팀 단위' : ''}</span> : null}</p>
                <dl className="bl-pc-kv">
                  <dt>월간 크레딧</dt><dd>{fmtCr(p.credits)}</dd>
                  <dt>에이전트별 동시</dt><dd>{p.slots}개</dd>
                  <dt>전체 동시</dt><dd>{p.total}개</dd>
                  <dt>업체 등록</dt><dd>{wsLimitText(p)}</dd>
                </dl>
                <ul className="bl-pc-f">
                  {PLAN_FEATURES.map(([k, f]) => { const v = f(p); const ok = !['제한', '미지원'].includes(v); return <li key={k} className={ok ? '' : 'is-off'}>{ok ? <Check aria-hidden="true" /> : <Minus aria-hidden="true" />}<span className="grow">{k}</span><em>{v}</em></li>; })}
                </ul>
                {isCur ? <Button block variant="secondary" disabled>현재 플랜</Button>
                  : sched ? <Button block variant="secondary" disabled>변경 예약됨</Button>
                    : <Button block variant={up ? 'primary' : 'secondary'} onClick={() => actions.setModal({ type: 'planChange', planId: id })}>{up ? '업그레이드' : '변경 예약'}</Button>}
              </article>
            );
          })}
        </div>
        <p className="bl-foot">가격 · 크레딧 · 동시 업무 수는 확정 전 임시 정책이에요. {SIM_PAY}</p>
      </div>
    </div>
  );
}

// ---------- 결제 수단 고르기 (등록 포함) ----------
function MethodPicker({ value, onChange }) {
  const { state } = useStore();
  const ms = state.bill.methods;
  const [adding, setAdding] = useState(!ms.length);
  const [kind, setKind] = useState('card');
  const [label, setLabel] = useState('');
  useEffect(() => { if (!value && ms.length) onChange((ms.find((m) => m.isDefault) || ms[0]).id); }, [ms.length]);
  return (
    <fieldset className="bl-fs">
      <legend className="field-label">결제 수단</legend>
      {ms.length > 0 && (
        <div className="stack-8" role="radiogroup" aria-label="결제 수단">
          {ms.map((m) => (
            <label key={m.id} className="opt" aria-pressed={value === m.id}>
              <input type="radio" name="bl-method" checked={value === m.id} onChange={() => onChange(m.id)} style={{ accentColor: '#17191e' }} />
              <CreditCard className="bl-opt-i" aria-hidden="true" />
              <span className="o-t"><b>{methodText(m)}</b><span>{m.kind === 'card' ? '신용카드' : '간편결제'}{m.isDefault ? ' · 기본 결제 수단' : ''}</span></span>
            </label>
          ))}
        </div>
      )}
      {adding ? (
        <div className="bl-add">
          <div className="row-wrap" role="radiogroup" aria-label="결제 수단 종류">
            {[['card', '신용카드'], ['easy', '간편결제']].map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
          </div>
          <label className="field-label" htmlFor="bl-mlabel" style={{ marginTop: 10 }}>이름</label>
          <input id="bl-mlabel" className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === 'card' ? '예: 법인 카드' : '예: 간편결제'} maxLength={20} />
          <p className="bl-note">카드번호나 인증 정보는 받지 않아요. 테스트용 결제 수단으로 등록돼요.</p>
          <div className="row-wrap" style={{ gap: 6 }}>
            {ms.length > 0 && <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>취소</Button>}
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => { const id = G.addPayMethod({ kind, label }); onChange(id); setAdding(false); setLabel(''); }}>결제 수단 등록</Button>
          </div>
        </div>
      ) : <Button size="sm" variant="ghost" icon={Plus} onClick={() => setAdding(true)}>결제 수단 추가</Button>}
    </fieldset>
  );
}

// ---------- 플랜 변경 (비교 → 결제 수단 → 최종 확인 → 결제 → 적용) ----------
export function PlanChangeModal({ planId, convId }) {
  const { state, actions } = useStore();
  const b = state.bill;
  // 결제 뒤에도 '어느 플랜에서 어느 플랜으로'를 그대로 보여 주려고 처음 값을 고정해요
  const [fromId] = useState(b.plan);
  const from = planDef(fromId);
  const to = planDef(planId);
  const up = planRank(to.id) > planRank(from.id);
  const [q] = useState(() => upgradeQuote(b, to.id));
  const [step, setStep] = useState('compare');
  const [method, setMethod] = useState(null);
  const [err, setErr] = useState(null);
  const waitingBefore = useMemo(() => Object.values(state.jobs || {}).filter((j) => j.status === 'queued' && ['credit', 'slot'].includes(j.waitKind)).length, []);
  const pay = () => {
    setStep('paying');
    setTimeout(() => {
      const r = G.changePlan(to.id, method, { convId });
      if (r.ok) setStep('done');
      else { setErr(r.reason); setStep('fail'); }
    }, 1300);
  };
  const reserve = () => { G.changePlan(to.id, null); setStep('done'); };
  const row = (k, a, c) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td><b>{c}</b></td></tr>;
  const title = up ? `${to.name} 플랜으로 업그레이드` : to.id === 'free' ? 'Free 플랜으로 변경' : `${to.name} 플랜으로 변경`;
  const footer = step === 'compare' ? (
    <><Button variant="secondary" onClick={actions.closeModal}>취소</Button>{up ? <Button variant="primary" onClick={() => setStep('method')}>다음</Button> : <Button variant="primary" onClick={reserve}>변경 예약</Button>}</>
  ) : step === 'method' ? (
    <><Button variant="secondary" onClick={() => setStep('compare')}>이전</Button><Button variant="primary" disabled={!method} onClick={() => setStep('confirm')}>다음</Button></>
  ) : step === 'confirm' ? (
    <><Button variant="secondary" onClick={() => setStep('method')}>이전</Button><Button variant="primary" onClick={pay}>{won(q.amount)} 결제하기</Button></>
  ) : step === 'paying' ? <Button variant="primary" loading>결제하는 중</Button>
    : step === 'fail' ? <><Button variant="secondary" onClick={() => setStep('method')}>다른 결제 수단</Button><Button variant="primary" onClick={pay}>다시 시도</Button></>
      : <Button variant="primary" onClick={() => { actions.closeModal(); actions.openBilling({ view: null, tab: 'plan' }); }}>완료</Button>;
  return (
    <Modal open size="lg" onClose={step === 'paying' ? undefined : actions.closeModal} title={title} footer={footer}>
      {up && step !== 'done' && step !== 'fail' && <ol className="bl-steps" aria-label="진행 단계">{[['compare', '플랜 비교'], ['method', '결제 수단'], ['confirm', '최종 확인']].map(([k, l], i) => <li key={k} className={step === k || (step === 'paying' && k === 'confirm') ? 'is-on' : ''}><i>{i + 1}</i>{l}</li>)}</ol>}
      {step === 'compare' && (
        <div className="stack-16">
          <table className="bl-tbl">
            <thead><tr><th scope="col"><span className="sr-only">항목</span></th><th scope="col">지금 · {from.name}</th><th scope="col">변경 · {to.name}</th></tr></thead>
            <tbody>
              {row('이용료', priceText(from), priceText(to))}
              {row('월간 크레딧', fmtCr(from.credits), fmtCr(to.credits))}
              {row('에이전트별 동시', `${from.slots}개`, `${to.slots}개`)}
              {row('전체 동시', `${from.total}개`, `${to.total}개`)}
              {row('업체 등록', wsLimitText(from), wsLimitText(to))}
              {row('실제 광고 자동 집행', from.autoSpend ? '가능' : '제한', to.autoSpend ? '가능' : '제한')}
            </tbody>
          </table>
          <dl className="bl-kv">
            <dt>적용 시점</dt><dd>{up ? '결제 완료 즉시' : `다음 갱신일(${renewText(b.renewAt)})부터 · 그 전까지는 지금 플랜 그대로`}</dd>
            <dt>결제 예정 금액</dt><dd>{up ? <><b>{won(q.amount)}</b>{q.prorated ? ` · 남은 ${q.days}일 차액` : ' · 오늘부터 한 달'}</> : to.price ? `지금 결제하지 않아요 · ${renewText(b.renewAt)}부터 월 ${won(to.price)}` : '없어요 · 다음 결제부터 청구하지 않아요'}</dd>
            <dt>크레딧</dt><dd>{up ? (from.price === 0 ? `바로 ${fmtCr(to.credits)} 크레딧이 채워져요` : `차액 ${fmtCr(q.credits)} 크레딧이 바로 더해져요`) : `다음 갱신일부터 월 ${fmtCr(to.credits)} 크레딧`}</dd>
          </dl>
          {!up && <Note tone="neutral" icon={Info}>기존 대화 · 프로젝트 · 결과물 · 업무 기록은 그대로 남아요. 플랜 한도를 넘는 업체와 프로젝트는 지우지 않고 새로 실행하는 범위만 제한해요.</Note>}
          {up && waitingBefore > 0 && <Note tone="info" icon={Info}>지금 크레딧이나 실행 한도 때문에 기다리는 업무가 {waitingBefore}개 있어요. 플랜이 적용되면 실행 조건을 다시 확인해서 이어서 시작해요.</Note>}
        </div>
      )}
      {step === 'method' && <MethodPicker value={method} onChange={setMethod} />}
      {(step === 'confirm' || step === 'paying') && (
        <div className="stack-16">
          <dl className="bl-kv bl-confirm">
            <dt>결제 항목</dt><dd>{from.price === 0 ? `${to.name} 플랜 구독 (월간)` : `${from.name} → ${to.name} 업그레이드 차액`}</dd>
            <dt>결제 금액</dt><dd><b>{won(q.amount)}</b></dd>
            <dt>결제 수단</dt><dd>{methodText(b.methods.find((m) => m.id === method))}</dd>
            <dt>적용 시점</dt><dd>결제 완료 즉시</dd>
            <dt>다음 결제</dt><dd>{renewText(from.price === 0 ? new Date(new Date().setMonth(new Date().getMonth() + 1)) : b.renewAt)} · 월 {won(to.price)}</dd>
          </dl>
          <p className="bl-note">{SIM_PAY}</p>
          {step === 'paying' && <p className="bl-paying" role="status"><LoaderCircle className="spin" aria-hidden="true" />결제하는 중이에요</p>}
        </div>
      )}
      {step === 'fail' && (
        <div className="bl-result is-fail" role="alert">
          <TriangleAlert aria-hidden="true" />
          <b>결제하지 못했어요</b>
          <span>{err === 'declined' ? '카드사에서 승인을 거절했어요 (결제 실패 테스트). 다른 결제 수단을 고르거나 다시 시도해 주세요.' : '결제 수단을 확인해 주세요.'} 플랜은 바뀌지 않았어요.</span>
        </div>
      )}
      {step === 'done' && (
        <div className="bl-result" role="status">
          <CircleCheck aria-hidden="true" />
          <b>{up ? `${to.name} 플랜이 적용됐어요` : `${renewText(b.renewAt)}부터 ${to.name} 플랜으로 바뀌어요`}</b>
          <span>{up ? `크레딧 ${fmtCr(available(state.bill))} · 에이전트별 동시 ${to.slots}개 · 전체 ${to.total}개 실행 한도가 바로 적용됐어요.${waitingBefore ? ' 기다리던 업무를 다시 확인해서 이어서 시작했어요.' : ''}` : '그 전까지는 지금 플랜과 크레딧을 그대로 써요. 예약은 내 플랜에서 취소할 수 있어요.'}</span>
        </div>
      )}
    </Modal>
  );
}

// ---------- 크레딧 충전 ----------
export function CreditChargeModal({ amount: preset, convId }) {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  const [n, setN] = useState(preset ? Math.min(BUY_MAX, Math.max(BUY_MIN, preset)) : 0);
  const [method, setMethod] = useState(null);
  const [step, setStep] = useState('form');
  const [tried, setTried] = useState(false);
  const err = !n ? '충전할 크레딧을 입력해 주세요.' : n < BUY_MIN ? `${fmtCr(BUY_MIN)} 크레딧부터 충전할 수 있어요.` : n > BUY_MAX ? `한 번에 ${fmtCr(BUY_MAX)} 크레딧까지 충전할 수 있어요.` : null;
  const pay = () => {
    setTried(true);
    if (err || !method) return;
    setStep('paying');
    setTimeout(() => {
      const r = G.buyCredits(n, method, { convId });
      if (r.ok) { actions.closeModal(); actions.toast(`크레딧 ${fmtCr(n)}을 충전했어요.`); } else setStep('fail');
    }, 1100);
  };
  if (!p.buy) {
    return (
      <Modal open onClose={actions.closeModal} title="크레딧 충전" footer={<><Button variant="secondary" onClick={actions.closeModal}>닫기</Button><Button variant="primary" icon={Sparkles} onClick={() => { actions.closeModal(); actions.openBilling({ view: 'compare' }); }}>플랜 비교하기</Button></>}>
        <p className="c2" style={{ margin: 0 }}>Free 플랜에서는 크레딧을 추가로 살 수 없어요. 유료 플랜으로 바꾸면 월간 크레딧이 늘고, 필요할 때 추가로 충전할 수 있어요. 무료 크레딧은 {renewText(b.renewAt)}에 다시 채워져요.</p>
      </Modal>
    );
  }
  return (
    <Modal open size="lg" onClose={step === 'paying' ? undefined : actions.closeModal} title="크레딧 충전"
      footer={step === 'paying' ? <Button variant="primary" loading>결제하는 중</Button> : <><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" disabled={!!err || !method} onClick={pay}>{err ? '결제하기' : `${won(n * CREDIT_PRICE)} 결제하기`}</Button></>}>
      <div className="stack-16">
        <p className="c2" style={{ margin: 0 }}>플랜을 변경하지 않고 필요한 크레딧을 추가할 수 있어요.</p>
        <dl className="bl-kv"><dt>현재 보유</dt><dd>{fmtCr(holding(b))} 크레딧 · 지금 사용 가능 {fmtCr(available(b))}</dd></dl>
        <CreditAmount value={n} onChange={setN} error={tried || n ? err : null} />
        <dl className="bl-kv bl-confirm">
          <dt>충전 후 예상</dt><dd><b>{fmtCr(holding(b) + (err ? 0 : n))}</b> 크레딧</dd>
          <dt>최종 결제 금액</dt><dd><b>{won(err ? 0 : n * CREDIT_PRICE)}</b> · 1크레딧당 {CREDIT_PRICE}원</dd>
          <dt>유효기간</dt><dd>추가 구매 크레딧은 구매일부터 1년 동안 써요. 플랜 크레딧을 먼저 쓰고, 부족할 때 추가 구매 크레딧을 써요.</dd>
        </dl>
        <MethodPicker value={method} onChange={setMethod} />
        {step === 'fail' && <Note tone="error" icon={TriangleAlert}>결제하지 못했어요. 카드사에서 승인을 거절했어요 (결제 실패 테스트). 크레딧은 충전되지 않았어요.</Note>}
        <p className="bl-note">{SIM_PAY}</p>
      </div>
    </Modal>
  );
}
function CreditAmount({ value, onChange, error }) {
  const id = 'bl-amt';
  return (
    <div className={`wp-amt bl-amt ${error ? 'is-err' : ''}`}>
      <div className="wp-amt-h">
        <label htmlFor={id}>충전할 크레딧</label>
        <Button size="sm" variant="ghost" icon={RotateCcw} disabled={!value} onClick={() => onChange(0)}>초기화</Button>
      </div>
      <div className="input-suffix">
        <MoneyInput id={id} value={value} onChange={(x) => onChange(Math.min(BUY_MAX, x))} max={BUY_MAX} invalid={!!error} describedBy={`${id}-h`} />
        <span aria-hidden="true">크레딧</span>
      </div>
      <div className="row-wrap wp-steps" role="group" aria-label="충전할 크레딧 더하기">
        {BUY_STEPS.map((st) => <button key={st} type="button" className="chip" disabled={value >= BUY_MAX} onClick={() => onChange(Math.min(BUY_MAX, (value || 0) + st))} aria-label={`${fmtCr(st)} 크레딧 더하기`}>+{fmtCr(st)}</button>)}
      </div>
      <p id={`${id}-h`} className={`wp-amt-help ${error ? 'is-err' : ''}`} aria-live="polite">{error || `${fmtCr(BUY_MIN)} ~ ${fmtCr(BUY_MAX)} 크레딧 · 숫자만 입력할 수 있어요`}</p>
    </div>
  );
}

// ---------- 사용량 ----------
function UsageTab() {
  const { state, actions } = useStore();
  const bp = useBreakpoint();
  const b = state.bill;
  const [period, setPeriod] = useState('month');
  const [ws, setWs] = useState('all');
  const [proj, setProj] = useState('all');
  const [ag, setAg] = useState('all');
  const uses = (b.ledger || []).filter((l) => l.kind === 'use');
  const inPeriod = (l) => (period === 'all' ? true : period === 'month' ? thisMonth(l.at) : (Date.now() - parseDay(l.at)) / 86400000 <= 7);
  const list = uses.filter((l) => inPeriod(l) && (ws === 'all' || l.wsId === ws) && (proj === 'all' || (l.projectId || l.project) === proj) && (ag === 'all' || l.agent === ag));
  const monthUsed = uses.filter((l) => thisMonth(l.at)).reduce((a, l) => a + (l.charged || 0), 0);
  const bought = (b.ledger || []).filter((l) => l.kind === 'purchase' && thisMonth(l.at)).reduce((a, l) => a + (l.credits || 0), 0);
  const doneN = uses.filter((l) => thisMonth(l.at) && ['done', 'partial'].includes(l.jobStatus)).length + Object.values(state.jobs || {}).filter((j) => j.status === 'done' && thisMonth(j.finishedAt) && !b.settled?.[j.id]).length;
  const projects = [...new Map(uses.map((l) => [l.projectId || l.project, l.project])).entries()].filter(([k]) => k);
  const byAgent = AGENT_ORDER.map((a) => ({ a, n: list.filter((l) => l.agent === a).reduce((x, l) => x + (l.charged || 0), 0) }));
  const max = Math.max(1, ...byAgent.map((x) => x.n));
  const total = list.reduce((a, l) => a + (l.charged || 0), 0);
  const SETTLE = { full: '정산 완료', partial: '일부 정산 · 나머지 반환', refund: '차감 없음 · 반환' };
  const JST = { done: '완료', partial: '부분 완료', stopped: '중단', failed: '실패' };
  return (
    <div className="bl-stack">
      <div className="bl-tiles">
        {[['이번 달 사용', fmtCr(monthUsed)], ['남은 크레딧', fmtCr(holding(b))], ['실행 중 확보', fmtCr(reservedSum(b))], ['추가 구매', fmtCr(bought)], ['완료한 업무', `${doneN}개`], ['다음 갱신일', renewText(b.renewAt)]].map(([k, v]) => <div key={k} className="bl-tile"><span>{k}</span><b>{v}</b></div>)}
      </div>
      <div className="bl-filters">
        <Seg label="기간" value={period} onChange={setPeriod} options={[{ id: 'month', label: '이번 달' }, { id: 'week', label: '최근 7일' }, { id: 'all', label: '전체' }]} />
        <select className="select" value={ws} onChange={(e) => setWs(e.target.value)} aria-label="업체"><option value="all">전체 업체</option>{WORKSPACES.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select className="select" value={proj} onChange={(e) => setProj(e.target.value)} aria-label="프로젝트"><option value="all">전체 프로젝트</option>{projects.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <select className="select" value={ag} onChange={(e) => setAg(e.target.value)} aria-label="에이전트"><option value="all">전체 에이전트</option>{AGENT_ORDER.map((a) => <option key={a} value={a}>{agName(a)}</option>)}</select>
      </div>
      <section className="bl-card" aria-labelledby="bl-ag-t">
        <h2 id="bl-ag-t" className="bl-h2">에이전트별 사용량<span className="bl-h2-n">{fmtCr(total)} 크레딧</span></h2>
        <ul className="bl-agbars">
          {byAgent.map(({ a, n }) => (
            <li key={a} style={agentVars(a)}>
              <AgentAvatar id={a} size={26} />
              <b>{agName(a)}</b>
              <span className="bl-agbar"><i style={{ width: `${(n / max) * 100}%` }} /></span>
              <em>{n ? fmtCr(n) : '기본 제공'}</em>
            </li>
          ))}
        </ul>
      </section>
      <section className="bl-card" aria-labelledby="bl-hist-t">
        <h2 id="bl-hist-t" className="bl-h2">상세 사용 이력<span className="bl-h2-n">{list.length}건</span></h2>
        {list.length === 0 ? <p className="bl-note">조건에 맞는 사용 이력이 없어요.</p> : bp === 'mobile' ? (
          <ul className="bl-hist-m">
            {list.slice(0, 60).map((l) => (
              <li key={l.id}>
                <AgentAvatar id={l.agent} size={26} />
                <span className="grow"><b>{l.task}</b><span>{[l.ws, l.product, l.project].filter(Boolean).join(' · ')}</span><span>{fmtDateTime(l.at)} · {JST[l.jobStatus] || l.jobStatus} · {SETTLE[l.settle]}</span></span>
                <em>{l.charged ? `-${fmtCr(l.charged)}` : '0'}</em>
              </li>
            ))}
          </ul>
        ) : (
          <div className="bl-tbl-wrap">
            <table className="bl-tbl bl-hist">
              <thead><tr><th scope="col">실행 일시</th><th scope="col">에이전트</th><th scope="col">업체 · 제품</th><th scope="col">프로젝트</th><th scope="col">수행 업무</th><th scope="col" className="num">크레딧</th><th scope="col">상태</th><th scope="col">정산</th></tr></thead>
              <tbody>
                {list.slice(0, 80).map((l) => (
                  <tr key={l.id}>
                    <td>{fmtDateTime(l.at)}</td>
                    <td><span className="bl-ag"><AgentAvatar id={l.agent} size={20} />{agName(l.agent)}</span></td>
                    <td>{[l.ws, l.product].filter(Boolean).join(' · ') || '—'}</td>
                    <td>{l.project || '—'}</td>
                    <td>{l.task}</td>
                    <td className="num"><b>{fmtCr(l.charged)}</b>{l.reserved !== l.charged ? <span className="c3"> / 확보 {fmtCr(l.reserved)}</span> : null}</td>
                    <td>{JST[l.jobStatus] || l.jobStatus}</td>
                    <td>{SETTLE[l.settle]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="bl-note">광고 매체에서 쓰는 광고비는 KRILL 크레딧과 따로 관리해요. <button type="button" className="btn-link" onClick={() => actions.setModal({ type: 'settings' })}>광고비 및 집행 한도</button></p>
      </section>
    </div>
  );
}

// ---------- 크레딧 관리 ----------
function CreditsTab() {
  const { state, actions } = useStore();
  const b = state.bill;
  const w = prefOf(state, state.userId);
  const p = planDef(b.plan);
  const spent = b.autoBuy?.month === monthKey() ? b.autoBuy.spent : 0;
  const autoOn = w.extraCost === 'auto' && b.methods.length > 0 && p.buy;
  const buys = (b.ledger || []).filter((l) => l.kind === 'purchase').slice(0, 8);
  return (
    <div className="bl-stack bl-two">
      <CreditSummary />
      <section className="bl-card" aria-labelledby="bl-auto-t">
        <h2 id="bl-auto-t" className="bl-h2"><Zap aria-hidden="true" />크레딧 자동 구매</h2>
        <dl className="bl-kv">
          <dt>자동 구매</dt><dd>{autoOn ? '켜짐 · 설정한 한도 안에서 알아서 사용해요' : w.extraCost === 'auto' ? (p.buy ? '꺼짐 · 결제 수단을 등록하면 켜져요' : '꺼짐 · Free 플랜은 추가 구매가 제한돼요') : '꺼짐 · 추가 결제 전에 확인받아요'}</dd>
          <dt>월간 한도</dt><dd>{w.extraCost === 'auto' ? won(w.extraCap) : '—'}</dd>
          <dt>이번 달 자동 구매</dt><dd>{won(spent)}</dd>
          <dt>남은 한도</dt><dd>{w.extraCost === 'auto' ? won(Math.max(0, w.extraCap - spent)) : '—'}</dd>
        </dl>
        <div className="bl-acts"><Button variant="secondary" onClick={() => actions.setModal({ type: 'settings' })}>추가 비용 설정 바꾸기</Button></div>
      </section>
      <section className="bl-card" aria-labelledby="bl-rule-t">
        <h2 id="bl-rule-t" className="bl-h2"><Info aria-hidden="true" />크레딧은 이렇게 써요</h2>
        <ul className="bl-rules">
          <li>보유한 크레딧 안에서는 확인 없이 바로 써요. 업무를 시작하기 전에 KRILL이 예상 크레딧을 산정해요.</li>
          <li>여러 에이전트가 함께 일할 때는 필요한 크레딧을 먼저 확보하고, 끝나면 실제 사용량만 정산해요. 남은 확보분은 돌려받아요.</li>
          <li>오류로 멈춘 업무와 같은 업무의 중복 실행은 차감하지 않아요. 중단한 업무는 진행한 만큼만 정산해요.</li>
          <li>내부 검수와 에이전트 사이의 업무 전달, 일반 대화는 차감하지 않아요. 광고 매체 광고비는 크레딧과 따로예요.</li>
        </ul>
      </section>
      {buys.length > 0 && (
        <section className="bl-card" aria-labelledby="bl-buy-t">
          <h2 id="bl-buy-t" className="bl-h2">충전 내역</h2>
          <ul className="bl-list">{buys.map((l) => <li key={l.id}><span className="grow"><b>+{fmtCr(l.credits)} 크레딧</b><span>{fmtDateTime(l.at)}{l.auto ? ' · 자동 구매' : ''}</span></span><em>{won(l.amount)}</em></li>)}</ul>
        </section>
      )}
      <section className="bl-card bl-test" aria-labelledby="bl-test-t">
        <h2 id="bl-test-t" className="bl-h2">월간 갱신 테스트</h2>
        <p className="bl-note">다음 갱신일({renewText(b.renewAt)})을 지금 적용해요. 예약된 플랜 변경이 반영되고 기본 크레딧이 다시 채워져요. 쓰지 않은 기본 크레딧은 넘어가지 않아요.</p>
        <div className="bl-acts"><Button variant="secondary" icon={RotateCcw} onClick={() => { const r = G.simulateRenewal(); actions.toast(r.ok ? '월간 갱신을 적용했어요.' : '갱신 결제에 실패했어요. 결제 수단을 확인해 주세요.', r.ok ? 'success' : 'warning'); }}>지금 갱신 적용</Button></div>
      </section>
    </div>
  );
}

// ---------- 결제 관리 ----------
function PayTab() {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  const w = prefOf(state, state.userId);
  const spent = b.autoBuy?.month === monthKey() ? b.autoBuy.spent : 0;
  return (
    <div className="bl-stack">
      <section className="bl-card" aria-labelledby="bl-sub-t">
        <h2 id="bl-sub-t" className="bl-h2"><Layers aria-hidden="true" />구독 관리</h2>
        <dl className="bl-kv">
          <dt>현재 구독</dt><dd>{p.name}{p.price ? ` · 월 ${won(p.price)}` : ' · 무료'}</dd>
          <dt>다음 결제일</dt><dd>{p.price && b.status !== 'canceling' ? renewText(b.renewAt) : '없음'}</dd>
          <dt>다음 결제 예정</dt><dd>{p.price && b.status !== 'canceling' ? won(planDef(b.scheduled?.plan || b.plan).price) : '없음'}</dd>
          <dt>예약된 변경</dt><dd>{b.scheduled ? `${renewText(b.scheduled.at)}부터 ${planDef(b.scheduled.plan).name}` : '없음'}</dd>
        </dl>
        <div className="bl-acts">
          <Button variant="secondary" onClick={() => actions.openBilling({ view: 'compare' })}>{p.price ? '플랜 변경하기' : '플랜 업그레이드'}</Button>
          {p.price > 0 && (b.status === 'canceling'
            ? <Button variant="primary" onClick={() => { G.resumeSubscription(); actions.toast('구독을 다시 이어가요.'); }}>구독 재개</Button>
            : <Button variant="ghost" onClick={() => actions.setModal({ type: 'cancelSub' })}>구독 해지</Button>)}
        </div>
      </section>
      <section className="bl-card" aria-labelledby="bl-pm-t">
        <h2 id="bl-pm-t" className="bl-h2"><CreditCard aria-hidden="true" />결제 수단</h2>
        {b.methods.length ? (
          <ul className="bl-list">
            {b.methods.map((m) => (
              <li key={m.id}>
                <CreditCard className="bl-li-i" aria-hidden="true" />
                <span className="grow"><b>{methodText(m)}</b><span>{m.kind === 'card' ? '신용카드' : '간편결제'}{m.isDefault ? ' · 기본 결제 수단' : ''}</span></span>
                {!m.isDefault && <Button size="sm" variant="ghost" onClick={() => G.setDefaultPayMethod(m.id)}>기본으로</Button>}
                <IconButton icon={Trash2} label={`${methodText(m)} 삭제`} size="sm" onClick={() => { G.removePayMethod(m.id); actions.toast('결제 수단을 삭제했어요.', 'info'); }} />
              </li>
            ))}
          </ul>
        ) : <p className="bl-note">등록된 결제 수단이 없어요. 결제 수단이 없으면 자동 결제와 자동 업그레이드는 일어나지 않아요.</p>}
        <div className="bl-acts"><Button variant="secondary" icon={Plus} onClick={() => actions.setModal({ type: 'payMethod' })}>결제 수단 추가</Button></div>
      </section>
      <section className="bl-card" aria-labelledby="bl-ab-t">
        <h2 id="bl-ab-t" className="bl-h2"><Zap aria-hidden="true" />추가 결제 관리</h2>
        <dl className="bl-kv">
          <dt>크레딧 자동 구매</dt><dd>{w.extraCost === 'auto' && b.methods.length && p.buy ? '켜짐' : '꺼짐'}</dd>
          <dt>월간 추가 결제 한도</dt><dd>{w.extraCost === 'auto' ? won(w.extraCap) : '—'}</dd>
          <dt>이번 달 추가 결제</dt><dd>{won(spent)}</dd>
          <dt>남은 추가 결제 한도</dt><dd>{w.extraCost === 'auto' ? won(Math.max(0, w.extraCap - spent)) : '—'}</dd>
        </dl>
        <div className="bl-acts"><Button variant="secondary" onClick={() => actions.setModal({ type: 'settings' })}>설정 바꾸기</Button></div>
        <p className="bl-note">광고비 집행 내역과 한도는 '광고비 및 집행 한도'에서 따로 관리해요.</p>
      </section>
      <section className="bl-card" aria-labelledby="bl-ph-t">
        <h2 id="bl-ph-t" className="bl-h2"><Receipt aria-hidden="true" />결제 내역</h2>
        {b.payments.length ? (
          <ul className="bl-list">
            {b.payments.slice(0, 30).map((x) => (
              <li key={x.id}>
                <span className="grow"><b>{x.item}</b><span>{fmtDateTime(x.at)} · {x.method}{x.auto ? ' · 자동 구매' : ''}</span></span>
                <span className={`badge ${x.status === 'paid' ? 'b-success' : 'b-error'}`}>{x.status === 'paid' ? '결제 완료' : '결제 실패'}</span>
                <em>{won(x.amount)}</em>
                {x.status === 'paid' && <Button size="sm" variant="ghost" onClick={() => actions.setModal({ type: 'receipt', paymentId: x.id })}>영수증</Button>}
              </li>
            ))}
          </ul>
        ) : <p className="bl-note">아직 결제 내역이 없어요.</p>}
        <label className="check bl-failtest"><input type="checkbox" checked={!!b.failNext} onChange={(e) => G.setPayFail(e.target.checked)} />다음 결제를 실패로 테스트하기</label>
      </section>
    </div>
  );
}

export function PayMethodModal() {
  const { actions } = useStore();
  const [kind, setKind] = useState('card');
  const [label, setLabel] = useState('');
  return (
    <Modal open onClose={actions.closeModal} title="결제 수단 추가" footer={<><Button variant="secondary" onClick={actions.closeModal}>취소</Button><Button variant="primary" onClick={() => { G.addPayMethod({ kind, label }); actions.closeModal(); actions.toast('결제 수단을 등록했어요.'); }}>등록</Button></>}>
      <div className="stack-12">
        <div className="row-wrap" role="radiogroup" aria-label="결제 수단 종류">{[['card', '신용카드'], ['easy', '간편결제']].map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
        <label className="field-label" htmlFor="pm-label">이름</label>
        <input id="pm-label" className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === 'card' ? '예: 법인 카드' : '예: 간편결제'} maxLength={20} data-autofocus />
        <p className="bl-note">카드번호나 인증 정보는 받지 않아요. 테스트용 결제 수단으로 등록돼요.</p>
      </div>
    </Modal>
  );
}
export function ReceiptModal({ paymentId }) {
  const { state, actions } = useStore();
  const x = state.bill.payments.find((y) => y.id === paymentId);
  if (!x) return null;
  return (
    <Modal open onClose={actions.closeModal} title="영수증" footer={<Button variant="primary" onClick={actions.closeModal}>닫기</Button>}>
      <dl className="bl-kv">
        <dt>영수증 번호</dt><dd>{x.receipt}</dd>
        <dt>결제 일시</dt><dd>{fmtDateTime(x.at)}</dd>
        <dt>결제 항목</dt><dd>{x.item}</dd>
        <dt>결제 금액</dt><dd><b>{won(x.amount)}</b></dd>
        <dt>결제 수단</dt><dd>{x.method}</dd>
        <dt>판매자</dt><dd>ATOMOS · KRILL</dd>
      </dl>
      <p className="bl-note" style={{ marginTop: 12 }}>{SIM_PAY}</p>
    </Modal>
  );
}
export function CancelSubModal() {
  const { state, actions } = useStore();
  const b = state.bill;
  return (
    <Modal open onClose={actions.closeModal} title="구독을 해지할까요?" footer={<><Button variant="secondary" onClick={actions.closeModal}>유지하기</Button><Button variant="danger-solid" onClick={() => { G.cancelSubscription(); actions.closeModal(); actions.toast(`${renewText(b.renewAt)}에 Free 플랜으로 바뀌어요.`, 'info'); }}>구독 해지</Button></>}>
      <p className="c2" style={{ margin: 0 }}>이미 결제한 기간이 끝나는 {renewText(b.renewAt)}까지는 {planDef(b.plan).name} 플랜을 그대로 써요. 그 뒤에는 Free 플랜으로 바뀌고, 대화 · 프로젝트 · 결과물은 그대로 남아요.</p>
    </Modal>
  );
}

// ---------- 채팅 카드 ----------
export function CreditEstMsg({ m }) {
  const { state } = useStore();
  const after = m.balance - m.total;
  return (
    <div className="mcard crc">
      <div className="mcard-h"><Wallet aria-hidden="true" /><b>예상 사용량</b><span className="grow" /><span className="t-cap c3">{planDef(m.plan).name} 플랜</span></div>
      <div className="mcard-b">
        <ul className="crc-l">
          {m.items.map((x) => <li key={x.agent} style={agentVars(x.agent)}><AgentAvatar id={x.agent} size={24} /><span className="grow"><b>{agName(x.agent)}</b><span>{x.label}</span></span><em className={x.credits ? '' : 'is-free'}>{x.credits ? `${fmtCr(x.credits)} 크레딧` : '기본 제공'}</em></li>)}
        </ul>
        <dl className="crc-kv">
          <dt>예상 사용량</dt><dd><b>{fmtCr(m.total)} 크레딧</b></dd>
          <dt>현재 보유량</dt><dd>{fmtCr(m.balance)} 크레딧</dd>
          <dt>완료 후 예상 잔액</dt><dd className={after < 0 ? 'is-short' : ''}>{after < 0 ? `${fmtCr(-after)} 크레딧 부족` : `${fmtCr(after)} 크레딧`}</dd>
        </dl>
      </div>
    </div>
  );
}

export function CreditMsg({ m, convId }) {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  const waiting = Object.values(state.jobs || {}).filter((j) => j.convId === convId && j.status === 'queued' && j.waitKind === 'credit');
  const need = waiting.reduce((a, j) => a + (j.key === 'create' ? 10 * (j.params?.idx || [0, 1, 2, 3, 4]).length : ({ bloom_video: 50, bloom_detail: 80, cloud: 15, cloud_perf: 10, cloud_comp: 3, cloud_aud: 2, draft: 2, block: 5, block_more: 5, flow_report: 5, recheck: 3 }[j.key] || 0)), 0);
  const short = Math.max(0, need - available(b));
  const buyN = Math.max(BUY_MIN, Math.ceil(short / 100) * 100);
  const open = m.status === 'pending' && waiting.length > 0;
  const w = prefOf(state, state.userId);
  const spent = b.autoBuy?.month === monthKey() ? b.autoBuy.spent : 0;
  const open0 = m.status === 'pending' && waiting.length > 0;
  const kind = open0 && m.kind === 'free' && p.id !== 'free' ? 'paid' : m.kind;
  const titles = waiting.slice(0, 3).map((j) => `${agName(j.agent)} · ${j.title}`);
  const done = !waiting.length || m.status !== 'pending';
  const doneText = m.status === 'cancelled' ? '기다리던 업무를 취소했어요 · 차감된 크레딧은 없어요' : m.decided === 'wait' ? `다음 갱신일(${renewText(b.renewAt)})까지 기다려요` : m.decided === 'partial' ? '지금 크레딧으로 할 수 있는 업무만 진행해요' : !waiting.length ? '크레딧이 채워져서 기다리던 업무를 이어서 했어요' : '';
  return (
    <div className={`mcard crc ${open ? 'is-act' : ''}`}>
      <div className="mcard-h"><CircleAlert aria-hidden="true" className={open ? 'ic-warn' : ''} /><b>{kind === 'free' ? '무료 크레딧이 부족해요' : kind === 'cap' ? '추가 결제 한도를 넘었어요' : '크레딧이 부족해요'}</b><span className="grow" />{done ? <span className="badge b-neutral">{!waiting.length ? '해결됨' : '결정함'}</span> : <span className="badge b-warning"><Clock aria-hidden="true" />{waiting.length}개 대기</span>}</div>
      <div className="mcard-b">
        <dl className="papp-kv">
          {kind === 'free' ? (
            <>
              <dt>현재 플랜</dt><dd>Free · 월 {fmtCr(p.credits)} 크레딧</dd>
              <dt>무료 크레딧 잔액</dt><dd>{fmtCr(available(b))} 크레딧</dd>
              <dt>다음 갱신일</dt><dd>{renewText(b.renewAt)}</dd>
              <dt>대기 중인 업무</dt><dd>{waiting.length}개{titles.length ? ` · ${titles.join(', ')}` : ''}</dd>
            </>
          ) : (
            <>
              <dt>현재 보유</dt><dd>{fmtCr(available(b))} 크레딧</dd>
              <dt>필요한 크레딧</dt><dd>{fmtCr(need)} 크레딧</dd>
              <dt>부족한 크레딧</dt><dd><b>{fmtCr(short)} 크레딧</b></dd>
              {kind === 'cap' ? <><dt>추가 결제 한도</dt><dd>이번 달 {won(spent)} / 월 {won(w.extraCap)}</dd></> : null}
              <dt>예상 추가 구매</dt><dd>{fmtCr(buyN)} 크레딧 · {won(buyN * CREDIT_PRICE)}</dd>
              <dt>영향받는 업무</dt><dd>{titles.join(', ') || '없음'}</dd>
            </>
          )}
        </dl>
        {done && doneText && <p className="crc-done"><CircleCheck aria-hidden="true" />{doneText}</p>}
      </div>
      {open && (
        <div className="mcard-f crc-f">
          {kind === 'free' ? (
            <>
              <Button size="sm" variant="primary" icon={Sparkles} onClick={() => actions.openBilling({ view: 'compare' })}>플랜 업그레이드</Button>
              <Button size="sm" variant="secondary" onClick={() => G.creditDecision(convId, m.id, 'wait')}>다음 갱신일까지 기다리기</Button>
              <Button size="sm" variant="ghost" onClick={() => G.cancelCreditJobs(convId, m.id)}>대기 업무 취소</Button>
            </>
          ) : kind === 'cap' ? (
            <>
              <Button size="sm" variant="primary" onClick={() => { const r = G.approveCreditOnce(convId, m.id); actions.toast(r.ok ? `크레딧 ${fmtCr(r.n)}을 이번만 구매했어요.` : '결제하지 못했어요. 결제 수단을 확인해 주세요.', r.ok ? 'success' : 'warning'); }}>이번만 {won(buyN * CREDIT_PRICE)} 구매 승인</Button>
              <Button size="sm" variant="secondary" onClick={() => actions.setModal({ type: 'settings' })}>한도 바꾸기</Button>
              <Button size="sm" variant="ghost" onClick={() => G.cancelCreditJobs(convId, m.id)}>해당 업무 중단하기</Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="primary" icon={Plus} onClick={() => actions.setModal({ type: 'credits', amount: buyN, convId })}>추가 크레딧 구매하기</Button>
              <Button size="sm" variant="secondary" onClick={() => actions.openBilling({ view: 'compare' })}>플랜 업그레이드</Button>
              <Button size="sm" variant="ghost" onClick={() => G.creditDecision(convId, m.id, 'partial')}>현재 크레딧으로 가능한 업무만 진행하기</Button>
              <Button size="sm" variant="ghost" onClick={() => G.cancelCreditJobs(convId, m.id)}>해당 업무 중단하기</Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function SlotsMsg({ m, convId }) {
  const { state, actions } = useStore();
  const p = planDef(state.bill.plan);
  const a = m.agent;
  const used = m.kind === 'total' ? totalBusy(state) : busyOfAgent(state, a);
  const cap = m.kind === 'total' ? p.total : p.slots;
  const waiting = m.kind === 'total' ? Object.values(state.jobs || {}).filter((j) => j.status === 'queued' && j.waitKind === 'slot').length : waitOfAgent(state, a);
  const open = m.status === 'pending';
  const top = p.id === 'team';
  return (
    <div className="mcard crc">
      <div className="mcard-h"><Gauge aria-hidden="true" /><b>{m.kind === 'total' ? '전체 동시 실행 한도에 도달했어요' : `${agName(a)}의 실행 슬롯이 모두 쓰이고 있어요`}</b></div>
      <div className="mcard-b">
        <dl className="papp-kv">
          <dt>{m.kind === 'total' ? '범위' : '현재 에이전트'}</dt><dd>{m.kind === 'total' ? '에이전트 팀 전체' : <span className="row" style={{ gap: 6 }}><AgentAvatar id={a} size={20} />{agName(a)} · {AGENTS[a]?.role}</span>}</dd>
          <dt>사용 중인 슬롯</dt><dd><span className="row" style={{ gap: 8 }}>{m.kind !== 'total' && <Slots agent={a} used={used} cap={cap} />}{m.kind === 'total' && <b>{used} / {cap}</b>}</span></dd>
          <dt>최대 슬롯</dt><dd>{cap}개 · {p.name} 플랜</dd>
          <dt>대기 중인 업무</dt><dd>{waiting}개 · 앞 업무가 끝나는 대로 자동으로 시작해요</dd>
        </dl>
      </div>
      {open && !top && (
        <div className="mcard-f crc-f">
          <Button size="sm" variant="secondary" onClick={() => { G.slotDecision(convId, m.id); actions.openBilling({ view: 'compare' }); }}>더 많은 업무를 동시에 진행하기</Button>
          <Button size="sm" variant="ghost" onClick={() => G.slotDecision(convId, m.id)}>기존 플랜으로 계속 진행하기</Button>
        </div>
      )}
    </div>
  );
}

// 설정 화면의 플랜 요약
export function PlanBrief() {
  const { state, actions } = useStore();
  const b = state.bill;
  const p = planDef(b.plan);
  return (
    <div className="bl-brief">
      <span className="grow"><b>{p.name} 플랜 · {fmtCr(available(b))} 크레딧</b><span>에이전트별 동시 {p.slots}개 · 전체 {p.total}개 · 월 {fmtCr(p.credits)} 크레딧 · 다음 갱신 {renewText(b.renewAt)}</span></span>
      <Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => { actions.closeModal(); actions.openBilling({ tab: 'plan' }); }}>플랜 및 사용량</Button>
    </div>
  );
}
